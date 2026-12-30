"""Response generation integrity without writing application entrypoints."""
import importlib.util
import hashlib
import json
from pathlib import Path
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("response_embed", ROOT / "scripts/embed_response_plans.py")
embed = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(embed)


class ResponseEmbedding(unittest.TestCase):
    def test_repeated_labels_are_local_to_each_finder_render(self):
        source = (ROOT / "response-plans" / "plain-wording.js").read_text()
        body = source.split("function apply(panel)")[1].split("function start()")[0]
        self.assertEqual(body.count("var labels = new Map();"), 1)
        self.assertIn("labels.get(text)", body)
        self.assertIn("labels.set(text, next)", body)
        manifest = json.loads((ROOT / "response-plans" / "manifest.json").read_text())
        for row in manifest["consoles"]:
            page = (ROOT / "consoles" / row["slug"] / "index.html").read_text()
            self.assertEqual(source.strip() in page, bool(row.get("plainWording")), row["slug"])

    def test_rust_kernel_inputs_and_assembly(self):
        folder = ROOT / "scripts" / "console-kernels"
        expected = {"lib.rs", "market.rs", "market_tests.rs", "spatial.rs", "loader.js", "deferred.js",
                    "core.b64", "market.b64", "spatial.b64", "spatial-loader.js", "../response_bundles.rs",
                    "../../response-plans/bundle-index.json"}
        for line in (folder / "SHA256SUMS").read_text().splitlines():
            checksum, name = line.split("  ", 1)
            self.assertIn(name, expected)
            expected.remove(name)
            self.assertEqual(hashlib.sha256((folder / name).read_bytes()).hexdigest(), checksum, name)
        self.assertFalse(expected)
        self.assertFalse(embed.IDLE_KERNELS & embed.INTENT_KERNELS)
        deferred = embed.IDLE_KERNELS | embed.INTENT_KERNELS
        pages = list((ROOT / "consoles").glob("*/index.html"))
        self.assertFalse(deferred & embed.SPATIAL_KERNELS)
        self.assertEqual(len(deferred | embed.SPATIAL_KERNELS), 25)
        self.assertLessEqual(deferred, {p.parent.name for p in pages})
        for page in pages:
            with self.subTest(slug=page.parent.name):
                text = page.read_text()
                self.assertEqual(text.count(embed.kernel_script(ROOT, page.parent.name)), 1)
                self.assertNotIn("__CONSOLE_WASM__", text)
                self.assertEqual(text.count("root.ConsoleKernels = {"), 1)
                loader = embed.kernel_script(ROOT, page.parent.name)
                lazy = page.parent.name in deferred
                self.assertEqual("await WebAssembly.instantiate(" in loader, lazy)
                self.assertEqual("new WebAssembly.Module(" in loader, not lazy)
                self.assertEqual("root.prepareSpatialKernel = prepare" in loader,
                                 page.parent.name in embed.SPATIAL_KERNELS)
                self.assertEqual("root.requestAnimationFrame" in loader,
                                 lazy or page.parent.name in embed.SPATIAL_KERNELS)
                self.assertNotIn("__CONSOLE_", loader)
                self.assertNotIn("__ON_INTENT__", loader)
                self.assertNotIn("__SPATIAL_SCHEDULE__", loader)
                if page.parent.name in embed.SPATIAL_KERNELS:
                    self.assertEqual("requestIdleCallback" in loader, page.parent.name == "community-resilience")
                self.assertNotIn("get:prepare", loader)

    def test_only_operator_views_include_partial_renderer(self):
        source = (ROOT / "response-plans/core.js").read_text()
        for entry in json.loads((ROOT / "response-plans/manifest.json").read_text())["consoles"]:
            slug = entry["slug"]
            if entry.get("native"):
                continue
            body = embed.renderer(slug, source)
            self.assertEqual("if (swap)" in body, slug in embed.OPERATOR_VIEWS, slug)
            if slug in embed.OPERATOR_VIEWS:
                self.assertIn("'" + slug + "'", body.split("if (payload && [")[1].split("].includes(payload.slug)")[0])
            self.assertNotIn("@switch", body)
            self.assertNotIn("@full", body)
        for marker in ("// @switch", "/* @full", "@end */", "// @shared-indented", "// @end-shared"):
            with self.assertRaises(ValueError):
                embed.renderer("quake-consequence", source.replace(marker, "", 1))

    def test_specialized_response_pages(self):
        source = ROOT / "response-plans"
        manifest = json.loads((source / "manifest.json").read_text())
        pages, inputs = embed.bundle_index(source, manifest)
        self.assertEqual(set(pages), {e["slug"] for e in manifest["consoles"] if not e["native"]})
        use_domain = {"va-strain", "nhs-scotland-strain", "resilience-telemetry", "quake-consequence"}
        use_series = {"us-grid-strain", "quake-consequence", "river-flood-network", "river-flood-propagation"}
        common, domain, observed = [(source / f).read_text() for f in ("core.js", "domain-helpers.js", "observed-series.js")]
        for slug, row in pages.items():
            with self.subTest(slug=slug):
                adapter = (source / "adapters" / (slug + ".js")).read_text()
                core, block = embed.specialize(slug, row, inputs, adapter, common, domain, observed)
                html = (ROOT / "consoles" / slug / "index.html").read_text()
                self.assertIn(core.rstrip(), html)
                self.assertIn(block.rstrip(), html)
                self.assertEqual(domain.rstrip() in core, slug in use_domain)
                self.assertEqual(observed.rstrip() in core, slug in use_series)
                self.assertEqual(block.count("R.registerPrioritizer("), 1)
                self.assertIn(f"R.registerPrioritizer('{slug}',", block)
                self.assertTrue(block.endswith(adapter))
                family = core.split("const families = Object.freeze({", 1)[1].split("});", 1)[0]
                self.assertEqual(family.count("': '"), 1)
                self.assertIn(f"'{slug}': '", family)
                with self.assertRaises(ValueError):
                    embed.specialize(slug, dict(row, domain=not row["domain"]), inputs, adapter, common, domain, observed)

    def test_specialized_response_rejects_drift_and_incomplete_coverage(self):
        source = ROOT / "response-plans"
        manifest = json.loads((source / "manifest.json").read_text())
        pages, inputs = embed.bundle_index(source, manifest)
        with tempfile.TemporaryDirectory() as temp:
            copy = Path(temp)
            (copy / "priorities").mkdir()
            for name, data in inputs.items():
                (copy / name).write_bytes(data)
            (copy / "bundle-index.json").write_bytes((source / "bundle-index.json").read_bytes())
            self.assertEqual(embed.bundle_index(copy, manifest)[0], pages)
            with self.assertRaisesRegex(ValueError, "coverage"):
                embed.bundle_index(copy, dict(manifest, consoles=manifest["consoles"][1:]))
            (copy / "action-context.js").write_bytes(inputs["action-context.js"] + b" ")
            with self.assertRaisesRegex(ValueError, "Stale range index"):
                embed.bundle_index(copy, manifest)
        self.assertEqual(embed.fragments(b"abcd", [[0, 1], [3, 4]]), ["a", "d"])
        for bad in ([], [[1, 4]], [[0, 2]], [[0, 3], [1, 4]], [[0, 5]], [[0, True]]):
            with self.assertRaises(ValueError):
                embed.fragments(b"abcd", bad)

    def test_manifest_covers_every_current_console_once_and_native_coastal(self):
        entries = json.loads((ROOT / "response-plans/manifest.json").read_text())["consoles"]
        self.assertEqual(len(entries), len({e["slug"] for e in entries}))
        self.assertEqual({e["slug"] for e in entries}, {p.parent.name for p in (ROOT / "consoles").glob("*/index.html")})
        self.assertTrue(next(e for e in entries if e["slug"] == "coastal-water-resilience")["native"])
        self.assertTrue(all(e["method"] for e in entries))
        for entry in entries:
            if not entry.get("native"):
                self.assertIn(entry["prioritySource"], {"priorities/hazards.js", "priorities/health.js", "priorities/tools.js"})
                self.assertTrue((ROOT / "response-plans" / entry["prioritySource"]).is_file())

    def test_generation_is_idempotent_preserves_original_program_and_detects_drift(self):
        original = '<!doctype html><html><head><title>Example</title></head><body>Original<script>window.original=42;</script></body></html>'
        first = embed.build(original, {}, "window.shared=1;", "#console-response{color:red}", "window.adapter=1;")
        self.assertEqual(first, embed.build(first, {}, "window.shared=1;", "#console-response{color:red}", "window.adapter=1;"))
        self.assertIn("window.original=42;", first)
        self.assertLess(first.index("window.shared=1;"), first.index("window.original=42;"))
        self.assertGreater(first.index("window.adapter=1;"), first.index("window.original=42;"))
        self.assertNotEqual(first, embed.build(first, {}, "window.shared=2;", "#console-response{color:red}", "window.adapter=1;"))
        self.assertEqual(first.count('id="console-response"'), 1)

    def test_native_console_is_not_given_a_duplicate_plan(self):
        html = "<head></head><body>Existing native response</body>"
        self.assertEqual(embed.build(html, {"native": True}, "", "", ""), html)

    def test_help_embeds_without_a_second_plan_and_refuses_broken_markers(self):
        original = "<head></head><body>Existing native response</body>"
        first = embed.embed_help(original, "window.help=1;", ".help{color:white}")
        self.assertEqual(first, embed.embed_help(first, "window.help=1;", ".help{color:white}"))
        self.assertIn("Existing native response", first)
        self.assertNotIn('id="console-response"', first)
        self.assertNotEqual(first, embed.embed_help(first, "window.help=2;", ".help{color:white}"))
        with self.assertRaises(ValueError):
            embed.embed_help(original + "<!-- CONSOLE_METRIC_HELP_START -->", "", "")
        with self.assertRaises(ValueError):
            embed.embed_help(original, "</script>", "")

    def test_ambiguous_anchors_and_closing_source_tags_are_refused(self):
        for html in ("<head></head><body></body><body></body>", "<head></head><body>"):
            with self.assertRaises(ValueError):
                embed.build(html, {}, "x", "x", "x")
        with self.assertRaises(ValueError):
            embed.build("<head></head><body></body>", {}, "</script>", "", "")

    def test_malformed_generated_markers_are_refused(self):
        with self.assertRaises(ValueError):
            embed.strip_blocks("<!-- CONSOLE_RESPONSE_HEAD_START -->broken")

    def test_all_sources_validate_before_any_output_is_written(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "response-plans/adapters").mkdir(parents=True)
            for slug in ("a", "b"):
                (root / "consoles" / slug).mkdir(parents=True)
                (root / "response-plans/adapters" / (slug + ".js")).write_text("window.adapter=1;")
            good = root / "consoles/a/index.html"
            good.write_text("<head></head><body>Keep me</body>")
            (root / "consoles/b/index.html").write_text("<head></head><body>Broken")
            for name in ("core.js", "action-context.js", "domain-helpers.js", "observed-series.js", "style.css", "metric-help.js", "metric-help.css"):
                (root / "response-plans" / name).write_text("")
            (root / "response-plans/manifest.json").write_text(json.dumps({"consoles": [{"slug": slug, "method": "test"} for slug in ("a", "b")]}))
            with self.assertRaises(ValueError):
                embed.generate(root)
            self.assertEqual(good.read_text(), "<head></head><body>Keep me</body>")

    def test_priority_source_drift_and_missing_source_are_checked_before_writes(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source = root / "response-plans"
            (source / "adapters").mkdir(parents=True)
            (source / "priorities").mkdir()
            (root / "consoles/a").mkdir(parents=True)
            page = root / "consoles/a/index.html"
            page.write_text("<head></head><body>Original</body>")
            for name in ("core.js", "action-context.js", "domain-helpers.js", "observed-series.js", "style.css", "metric-help.js", "metric-help.css"):
                (source / name).write_text("")
            (source / "adapters/a.js").write_text("window.adapter=1;")
            priority = source / "priorities/tools.js"
            priority.write_text("window.priority=1;")
            (source / "manifest.json").write_text(json.dumps({"consoles": [{"slug": "a", "method": "test", "prioritySource": "priorities/tools.js"}]}))
            self.assertTrue(embed.generate(root))
            self.assertLess(page.read_text().index("window.priority=1"), page.read_text().index("window.adapter=1"))
            original = page.read_text()
            priority.write_text("window.priority=2;")
            self.assertFalse(embed.generate(root, check=True))
            self.assertEqual(page.read_text(), original)
            priority.unlink()
            with self.assertRaises(OSError):
                embed.generate(root)
            self.assertEqual(page.read_text(), original)
