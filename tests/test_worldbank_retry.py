"""Exercise WDI retry boundaries and publication guards without network access."""
import http.client
import importlib.util
import io
import json
from pathlib import Path
import socket
import ssl
import unittest
from unittest.mock import Mock, call, patch
from urllib.error import HTTPError, URLError


SPEC = importlib.util.spec_from_file_location(
    "refresh_worldbank_context",
    Path(__file__).resolve().parents[1] / "scripts" / "refresh_worldbank_context.py",
)
wdi = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(wdi)


class WDIFetchTests(unittest.TestCase):
    url = "https://api.worldbank.org/v2/"

    def setUp(self):
        self.fetch = self.enterContext(patch.object(wdi.urllib.request, "urlopen"))
        self.sleep = self.enterContext(patch.object(wdi.time, "sleep"))
        self.enterContext(patch.object(wdi.sys, "stderr", io.StringIO()))

    def error(self, code, headers=None):
        return HTTPError(self.url, code, "failure", headers or {}, io.BytesIO())

    def test_transient_then_success(self):
        for failure in [TimeoutError(), URLError(TimeoutError()), ConnectionResetError(),
                        URLError(socket.gaierror(socket.EAI_AGAIN, "retry")),
                        self.error(502), self.error(503), self.error(504)]:
            with self.subTest(failure=str(failure)):
                self.fetch.reset_mock()
                self.sleep.reset_mock()
                self.fetch.side_effect = [failure, io.BytesIO(b"ok")]
                self.assertEqual(wdi.read_page(self.url), b"ok")
                self.assertEqual(self.fetch.call_args_list, [call(self.url, timeout=60)] * 2)
                self.sleep.assert_called_once_with(2)

    def test_partial_body_is_discarded_and_server_delay_respected(self):
        partial = io.BytesIO(b"partial")
        partial.read = Mock(side_effect=http.client.IncompleteRead(b"partial"))
        self.fetch.side_effect = [partial, self.error(429, {"Retry-After": "8"}), io.BytesIO(b"fresh")]
        self.assertEqual(wdi.read_page(self.url), b"fresh")
        self.assertTrue(partial.closed)
        self.assertEqual(self.sleep.call_args_list, [call(2), call(8)])

    def test_bounded_failure_keeps_last_good_data(self):
        self.fetch.side_effect = TimeoutError()
        with patch.object(wdi.sys, "argv", ["refresh_worldbank_context.py"]), patch.object(wdi, "OUT") as out:
            with self.assertRaises(TimeoutError):
                wdi.main()
            out.with_suffix.assert_not_called()
            out.write_text.assert_not_called()
        self.assertEqual(self.fetch.call_count, 3)
        self.assertEqual(self.sleep.call_args_list, [call(2), call(4)])

    def test_do_not_retry_permanent_errors_or_shorten_requested_delays(self):
        for failure in [self.error(403), self.error(429, {"Retry-After": "31"}),
                        self.error(503, {"Retry-After": "invalid"}),
                        URLError(ssl.SSLCertVerificationError()), URLError("bad URL")]:
            with self.subTest(failure=str(failure)):
                self.fetch.reset_mock()
                self.fetch.side_effect = failure
                with self.assertRaises(type(failure)):
                    wdi.read_page(self.url)
                self.fetch.assert_called_once()
                self.sleep.assert_not_called()

    def test_bad_data_is_not_a_transport_retry(self):
        for body, reason in [(b"bad", json.JSONDecodeError),
                             (b'[{"page":2,"pages":2,"total":1},[]]', ValueError)]:
            with self.subTest(body=body):
                self.fetch.reset_mock()
                self.fetch.return_value = io.BytesIO(body)
                with self.assertRaises(reason):
                    wdi.collect()
                self.fetch.assert_called_once()
                self.sleep.assert_not_called()

    def test_reject_older_edition_and_withdrawn_value_after_timeout(self):
        previous = json.loads(wdi.OUT.read_text())
        for mode, reason in [("old", "Older source edition"), ("missing", "Prior denominator withdrawn")]:
            with self.subTest(mode=mode):
                replies = [TimeoutError()]
                for key, indicator in wdi.IND.items():
                    rows = [{"countryiso3code": code, "indicator": {"id": indicator}, "date": y, "value": value}
                            for code, record in previous["countries"].items()
                            for y, value in record[key].items()]
                    edition = previous["sourceUpdatedAt"][key]
                    if key == "population":
                        if mode == "old":
                            edition = "2000-01-01"
                        else:
                            next(r for r in rows if r["value"] is not None)["value"] = None
                    meta = {"page": 1, "pages": 1, "total": len(rows), "lastupdated": edition}
                    replies.append(io.BytesIO(json.dumps([meta, rows]).encode()))
                self.fetch.side_effect = replies
                with self.assertRaisesRegex(ValueError, reason):
                    wdi.collect()


if __name__ == "__main__":
    unittest.main()
