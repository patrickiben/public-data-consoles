"""Public visitors must not inherit a provider credential requirement."""
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]


def check_tile_referrers(case, text):
    # A page-wide policy or a tile option can suppress the map's Referer.
    # A privacy setting on a link to a help service affects only that click.
    for tag in re.findall(r"<meta\b[^>]*>", text, re.I):
        if re.search(r"""\bname\s*=\s*["']?referrer\b""", tag, re.I):
            case.assertNotRegex(tag, r"""(?i)\bcontent\s*=\s*["']?no-referrer(?=["'\s/>])""")
    layers = re.findall(r"\bL\.tileLayer\s*\((.*?)\)\s*(?=[.;]|$)", text, re.S)
    case.assertEqual(len(layers), len(re.findall(r"\bL\.tileLayer\s*\(", text)))
    for source in layers + re.findall(r"<img\b[^>]*>", text, re.I):
        case.assertNotRegex(source, r"""(?i)\breferrerpolicy["']?\s*[:=]\s*["']?no-referrer(?=["'\s/>},]|$)""")


class KeylessCatalog(unittest.TestCase):
    def test_no_key_gated_basemap_providers_or_setup_prompts(self):
        forbidden = (
            "basemaps.cartocdn.com", "api.mapbox.com", "api.maptiler.com",
            "api key required", "key needed", "one-time setup: your free",
        )
        for page in (ROOT / "consoles").rglob("*.html"):
            with self.subTest(page=str(page.relative_to(ROOT))):
                text = page.read_text().lower()
                for value in forbidden:
                    self.assertNotIn(value, text)

    def test_raster_maps_use_keyless_tiles_with_visible_attribution(self):
        maps = []
        for page in (ROOT / "consoles").rglob("*.html"):
            text = page.read_text()
            urls = re.findall(r"L\.tileLayer\s*\(\s*['\"]([^'\"]+)", text)
            self.assertEqual(len(urls), len(re.findall(r"\bL\.tileLayer\s*\(", text)), str(page))
            for url in urls:
                maps.append(page)
                self.assertEqual(url, "https://tile.openstreetmap.org/{z}/{x}/{y}.png")
                self.assertIn("https://www.openstreetmap.org/copyright", text)
                self.assertIn("OpenStreetMap", text)
            if urls:
                check_tile_referrers(self, text)
        self.assertGreaterEqual(len(maps), 5)

    def test_link_privacy_and_tile_policy_are_independent(self):
        link = '<a href="https://example.org/" referrerpolicy="no-referrer">Help</a>'
        layer = "L.tileLayer('tiles', {maxZoom:19});"
        check_tile_referrers(self, link + layer)
        check_tile_referrers(self, '<meta name="referrer" content="no-referrer-when-downgrade">' + layer)
        for changed in (
            '<meta name="referrer" content="no-referrer">' + layer,
            "<META CONTENT='no-referrer' NAME='referrer'>" + layer,
            "L.tileLayer('tiles', {referrerPolicy: 'no-referrer'});",
            """L.tileLayer('tiles', {"referrerPolicy":"no-referrer"}).addTo(map);""",
            '<img src="tiles" referrerpolicy="no-referrer">' + layer,
        ):
            with self.subTest(source=changed), self.assertRaises(AssertionError):
                check_tile_referrers(self, link + changed)

    def test_air_quality_uses_public_observations_without_credentials(self):
        text = (ROOT / "consoles/us-local-hazards/index.html").read_text()
        self.assertIn("https://files.airnowtech.org/airnow/today/reportingarea.dat", text)
        self.assertNotIn("AIRNOW_KEY", text)
        self.assertNotIn("www.airnowapi.org/aq/", text)

    def test_grid_opens_on_data_instead_of_a_credential_gate(self):
        text = (ROOT / "consoles/us-grid-strain/index.html").read_text()
        self.assertNotRegex(text, r'id=["\']gate["\']')
        self.assertIn("snapshot", text.lower())


if __name__ == "__main__":
    unittest.main()
