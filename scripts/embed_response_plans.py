#!/usr/bin/env python3
"""Deterministically inline the maintained response layer into standalone consoles."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
KINDS = ("HEAD", "MOUNT", "ADAPTER")


def block(kind, content):
    return f"<!-- CONSOLE_RESPONSE_{kind}_START -->\n{content}\n<!-- CONSOLE_RESPONSE_{kind}_END -->"


def strip_blocks(html):
    for kind in KINDS:
        pattern = rf"<!-- CONSOLE_RESPONSE_{kind}_START -->.*?<!-- CONSOLE_RESPONSE_{kind}_END -->\n?"
        starts = html.count(f"<!-- CONSOLE_RESPONSE_{kind}_START -->")
        ends = html.count(f"<!-- CONSOLE_RESPONSE_{kind}_END -->")
        if starts != ends or starts > 1:
            raise ValueError(f"Malformed/duplicate response {kind} markers")
        html = re.sub(pattern, "", html, flags=re.S)
    return html


def embed_help(html, script, style):
    start, end = "<!-- CONSOLE_METRIC_HELP_START -->", "<!-- CONSOLE_METRIC_HELP_END -->"
    if html.count(start) != html.count(end) or html.count(start) > 1:
        raise ValueError("Malformed/duplicate metric help markers")
    html = re.sub(re.escape(start) + ".*?" + re.escape(end) + r"\n?", "", html, flags=re.S)
    if "</script" in script.lower() or "</style" in style.lower():
        raise ValueError("Metric help source must not close its enclosing HTML element")
    anchors = list(re.finditer(r"</head\s*>", html, flags=re.I))
    if len(anchors) != 1:
        raise ValueError("Expected exactly one metric help head anchor")
    block = start + "\n<style>\n" + style.rstrip() + "\n</style>\n<script>\n" + script.rstrip() + "\n</script>\n" + end + "\n"
    at = anchors[0].start()
    return html[:at] + block + html[at:]


def build(html, entry, core, style, adapter):
    if entry.get("native"):
        if "CONSOLE_RESPONSE_" in html:
            raise ValueError("Native console contains generated response blocks")
        return html
    html = strip_blocks(html)
    if "</script" in core.lower() or "</script" in adapter.lower() or "</style" in style.lower():
        raise ValueError("Maintainer source must not close its enclosing HTML element")
    head = block("HEAD", "<style>\n" + style.rstrip() + "\n</style>\n<script>\n" + core.rstrip() + "\n</script>")
    mount = block("MOUNT", '<section id="console-response" aria-labelledby="console-response-title"></section>\n<a id="console-response-shortcut" href="#console-response">Response plan</a>')
    end = block("ADAPTER", "<script>\n" + adapter.rstrip() + "\n</script>")
    for pattern, content, before in [(r"</head\s*>", head, True), (r"<body\b[^>]*>", mount, False), (r"</body\s*>", end, True)]:
        matches = list(re.finditer(pattern, html, flags=re.I))
        if len(matches) != 1:
            raise ValueError("Expected exactly one HTML insertion anchor: " + pattern)
        match = matches[0]
        at = match.start() if before else match.end()
        html = html[:at] + content + "\n" + html[at:]
    return html


# Pages whose embedded metric help must contain no em dash (U+2014).
NO_EM_DASH_PAGES = {"community-resilience"}


# Unversioned miniature manifests support fixtures and standalone adapters.
# Production manifests require the Rust selector's reviewed byte ranges.
def bundle_index(source, manifest):
    if "schemaVersion" not in manifest:
        return {}, {}
    index = json.loads((source / "bundle-index.json").read_text(encoding="utf-8"))
    pages = index["pages"]
    expected = {e["slug"]: e["prioritySource"] for e in manifest["consoles"] if not e.get("native")}
    if {slug: row["source"] for slug, row in pages.items()} != expected:
        raise ValueError("Response bundle coverage differs from the manifest")
    names = {"action-context.js", "priorities/health.js", "priorities/tools.js", "priorities/hazards.js"}
    if set(index["sha256"]) != names:
        raise ValueError("Unexpected response bundle inputs")
    inputs = {name: (source / name).read_text(encoding="utf-8").encode("utf-8") for name in names}
    for name, data in inputs.items():
        if hashlib.sha256(data).hexdigest() != index["sha256"][name]:
            raise ValueError(f"Stale range index for {name}. Regenerate response-plans/bundle-index.json")
    return pages, inputs


def fragments(data, spans):
    previous = 0
    parts = []
    for start, end in spans:
        if type(start) is not int or type(end) is not int or not previous <= start < end <= len(data):
            raise ValueError("Invalid response bundle range")
        parts.append(data[start:end].decode("utf-8"))
        previous = end
    if not parts or previous != len(data) or spans[0][0] != 0:
        raise ValueError("Missing response bundle boundaries")
    return parts


OPERATOR_VIEWS = {
    "antimicrobial-resistance", "global-outbreak-tracker", "quake-consequence",
    "resilience-telemetry", "usaid-consequence",
}


def renderer(slug, source):
    """Select only the renderer used on this page. Keep shared markup in one place."""
    partial = slug in OPERATOR_VIEWS
    # core.js also runs directly in the browser fixtures. Its switch path is
    # executable JS and the equivalent full-render branches are block comments.
    code, choices = re.subn(r"^// @switch\n(.*?)^/\* @full\n(.*?)^@end \*/\n",
                            lambda m: m[1] if partial else m[2], source, flags=re.M | re.S)
    code, sections = re.subn(r"^// @shared-indented\n(.*?)^// @end-shared\n",
                             lambda m: m[1] if partial else re.sub(r"^  ", "", m[1], flags=re.M),
                             code, flags=re.M | re.S)
    if (choices, sections) != (16, 3) or re.search(r"^(/\* @full|// @switch|@end |// @shared-indented|// @end-shared)", code, re.M):
        raise ValueError("Invalid audience renderer boundaries")
    return code


def finder_wording(slug, source):
    """Reuse repeated labels in the clinic checklist without growing other finders."""
    code, count = re.subn(r"^// @repeated\n(.*?)^/\* @direct\n(.*?)^@end \*/\n",
                          lambda m: m[1] if slug == "free-clinic-finder" else m[2],
                          source, flags=re.M | re.S)
    if count != 1 or re.search(r"^(// @repeated|/\* @direct|@end \*/)", code, re.M):
        raise ValueError("Invalid finder wording boundaries")
    return code


def specialize(slug, row, inputs, adapter, common, domain, observed):
    if not re.fullmatch(r"[a-z0-9-]+", slug) or not re.fullmatch(r"[a-z]+", row["handler"]):
        raise ValueError("Invalid response bundle binding")
    if row["domain"] is not (".domain" in adapter) or row["observed"] is not ("observedSeries" in adapter):
        raise ValueError(f"Response dependencies changed for {slug}. Regenerate response-plans/bundle-index.json")
    context = "".join(fragments(inputs["action-context.js"], row["context"]))
    parts = fragments(inputs[row["source"]], row["priority"])
    handler = row["handler"]
    if f"'{slug}': '" not in context or f"function {handler}(" not in "".join(parts):
        raise ValueError(f"Missing handler or action family for {slug}")
    if handler == "reference" and row["source"] == "priorities/tools.js":
        handler = f"input=>reference(input,references['{slug}'])"
    parts.insert(-1, f"  R.registerPrioritizer('{slug}',{handler});\n")
    core = [renderer(slug, common), context]
    if row["domain"]:
        core.append(domain)
    if row["observed"]:
        core.append(observed)
    return "\n".join(core), "".join(parts) + "\n" + adapter


# Prepare after paint for pages with automatic numerical reads or remote updates.
# Wait for user intent where there is no useful recurring job on a passive visit.
IDLE_KERNELS = {
    "global-demographic-transition", "global-health-atlas", "global-health-systems",
    "global-immunization", "global-maternal-child-health", "global-mental-health",
    "global-ncd-burden", "global-wash", "global-outbreak-tracker",
    "us-respiratory-surveillance", "usaid-consequence",
    "quake-consequence", "river-flood-network", "river-flood-propagation",
    "us-local-hazards", "prescription-savings",
}
INTENT_KERNELS = {
    "antimicrobial-resistance", "global-cancer", "global-ntds",
    "medical-cost-abroad", "medical-debt-assistant", "free-clinic-finder",
    "va-strain",
}
SPATIAL_KERNELS = {"coastal-water-resilience", "community-resilience"}


def kernel_script(root, slug):
    directory = root / "scripts" / "console-kernels"
    name = "spatial" if slug in SPATIAL_KERNELS else "market" if slug == "resilience-telemetry" else "core"
    template = (directory / "loader.js").read_text(encoding="utf-8")
    payload = (directory / (name + ".b64")).read_text(encoding="ascii").strip()
    if template.count("__CONSOLE_WASM__") != 1 or not base64.b64decode(payload, validate=True).startswith(b"\x00asm\x01\x00\x00\x00"):
        raise ValueError("Invalid console module " + name)
    if template.count("__CONSOLE_INSTANCE__") != 1:
        raise ValueError("Missing or duplicate module initializer")
    body = template.replace("__CONSOLE_WASM__", payload)
    imports = "{env: {log: Math.log, sqrt: Math.sqrt}}"
    if slug in SPATIAL_KERNELS:
        boundary = (directory / "spatial-loader.js").read_text(encoding="utf-8")
        # The forecast can supply a level automatically, including on
        # Inventory. Give Coastal a post-frame task even on a busy tab.
        schedule = "root.setTimeout(prepare, 0);"
        if slug == "community-resilience":
            schedule = "if (root.requestIdleCallback) root.requestIdleCallback(prepare, {timeout: 1500});\n      else " + schedule
        boundary = boundary.replace("__SPATIAL_SCHEDULE__", schedule)
        imports = "{env: {sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, asin: Math.asin}}"
        instance = "new WebAssembly.Instance(new WebAssembly.Module(bytes), " + imports + ").exports"
        return boundary.replace("__CONSOLE_LOADER__", body.replace("__CONSOLE_INSTANCE__", instance).rstrip()) + "\n"
    if slug in IDLE_KERNELS or slug in INTENT_KERNELS:
        boundary = (directory / "deferred.js").read_text(encoding="utf-8")
        instance = "(await WebAssembly.instantiate(bytes, " + imports + ")).instance.exports"
        return (boundary.replace("__ON_INTENT__", json.dumps(slug in INTENT_KERNELS))
                .replace("__CONSOLE_LOADER__", body.replace("__CONSOLE_INSTANCE__", instance).rstrip()) + "\n")
    instance = "new WebAssembly.Instance(new WebAssembly.Module(bytes),\n      " + imports + ").exports"
    comment, body = body.split("\n", 1)
    return comment + """
(function(root) {
  'use strict';
  if (typeof WebAssembly === 'undefined' || typeof atob !== 'function') return;
""" + body.replace("__CONSOLE_INSTANCE__", instance) + "})(globalThis);\n\n"


def generate(root=ROOT, check=False):
    source = root / "response-plans"
    manifest = json.loads((source / "manifest.json").read_text())
    entries = manifest["consoles"]
    actual = {p.parent.name for p in (root / "consoles").glob("*/index.html")}
    slugs = [entry["slug"] for entry in entries]
    if len(slugs) != len(set(slugs)) or set(slugs) != actual:
        raise ValueError("Manifest must list every console exactly once")
    rows, inputs = bundle_index(source, manifest)
    common = (source / "core.js").read_text()
    domain = (source / "domain-helpers.js").read_text()
    observed = (source / "observed-series.js").read_text()
    fallback = "" if rows else "\n".join((common, (source / "action-context.js").read_text(), domain, observed))
    style = (source / "style.css").read_text()
    help_script = (source / "metric-help.js").read_text()
    help_style = (source / "metric-help.css").read_text()
    outputs = {}
    for entry in entries:
        page = root / "consoles" / entry["slug"] / "index.html"
        adapter_path = source / "adapters" / (entry["slug"] + ".js")
        if not entry.get("method"):
            raise ValueError("Every console needs an explicit method applicability explanation")
        adapter = "" if entry.get("native") else adapter_path.read_text()
        core = fallback
        if not entry.get("native") and entry.get("prioritySource"):
            priority = source / entry["prioritySource"]
            if priority.resolve().parent != (source / "priorities").resolve():
                raise ValueError("Priority source must be in response-plans/priorities")
            if rows:
                slug = entry["slug"]
                core, adapter = specialize(slug, rows[slug], inputs, adapter, common, domain, observed)
            else:
                adapter = priority.read_text() + "\n" + adapter
        if entry.get("plainWording"):
            wording = (source / "plain-wording.js").read_text()
            adapter = adapter + "\n" + finder_wording(entry["slug"], wording)
        original = page.read_text()
        page_help = help_script
        if entry["slug"] in NO_EM_DASH_PAGES:
            # This page's brief forbids em dashes even in code strings; the shared source keeps its text so other pages stay unchanged.
            page_help = help_script.replace(" \u2014 ", ": ").replace("\u2014", "-").replace("Contamination AUC", "Exposure AUC").replace("the probability of contamination or damage", "the probability of damage")
        if rows:
            page_help = kernel_script(root, entry["slug"]) + page_help
        expected = embed_help(build(original, entry, core, style, adapter), page_help, help_style)
        if expected != original:
            outputs[page] = expected
    guide = source / "guide.html"
    if guide.exists():
        original = guide.read_text()
        expected = embed_help(original, help_script, help_style)
        if expected != original:
            outputs[guide] = expected
    if check:
        for page in outputs:
            print("Stale response blocks: " + str(page.relative_to(root)), file=sys.stderr)
        return not outputs
    # Validate every file and anchor before writing any application page.
    for page, html in outputs.items():
        page.write_text(html)
    print(f"Response blocks synchronized: {len(outputs)} updated; {len(entries)} covered")
    return True


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    try:
        ok = generate(check=args.check)
    except (OSError, ValueError, KeyError) as exc:
        parser.exit(1, "Response generation failed: " + str(exc) + "\n")
    if not ok:
        parser.exit(1, "Run python scripts/embed_response_plans.py to synchronize maintained sources.\n")


if __name__ == "__main__":
    main()
