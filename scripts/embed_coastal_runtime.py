#!/usr/bin/env python3
"""Keep Coastal's public-data planning engine portable and independently testable."""
import argparse
import base64
import gzip
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / 'consoles/coastal-water-resilience/index.html'
START = '<!-- BEGIN PUBLIC COASTAL PLANNING -->'
END = '<!-- END PUBLIC COASTAL PLANNING -->'

def inventory_blocks(html):
    """Keep each public inventory available when the page is saved offline."""
    data = TARGET.parent / 'data'
    blocks = []
    for name in ('WAFR-Pinellas-2026-11-02', 'IWR-Run-68', 'FGS-Pinellas-2026-12-19'):
        raw = (data / 'dep' / (name + '.geojson')).read_bytes()
        if json.loads(raw)['name'] != name:
            raise ValueError('Unexpected inventory ' + name)
        start = '<script type="application/octet-stream" id="dep-' + name + '">'
        # zlib versions can differ. Preserve the encoding if all decoded bytes match.
        old = re.findall(re.escape(start) + r'([A-Za-z0-9+/=]+)</script>', html)
        if len(old) == 1 and gzip.decompress(base64.b64decode(old[0], validate=True)) == raw:
            encoded = old[0]
        else:
            encoded = base64.b64encode(gzip.compress(raw, mtime=0)).decode('ascii')
        blocks.append(start + encoded + '</script>')
    return '\n'.join(blocks)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    modules = ['planning', 'frozen-rules', 'allocation', 'decisions']
    source = '\n'.join((ROOT / f'public-data-runtime/coastal-{name}.js').read_text().strip()
                       for name in modules)
    pairs = (TARGET.parent / 'data/peak-pairs.json').read_text().strip()
    if '</script' in pairs.lower():
        raise ValueError('Unexpected markup in archive')
    archive = '<script type="application/json" id="dp-archive">' + pairs + '</script>'
    html = TARGET.read_text()
    runtime = ROOT / 'public-data-runtime'
    helpers = '\n'.join((runtime / name).read_text().strip()
                        for name in ('duke-pinellas.js', 'coastal-backups.js'))
    if '</script' in helpers.lower():
        raise ValueError('Unexpected script terminator in context helpers')
    block = '\n'.join([START, archive, inventory_blocks(html), '<script>', source, helpers, '</script>', END])
    catalog = json.loads((TARGET.parent / 'data/context-sources.json').read_text())['sources']
    encoded = json.dumps(catalog, separators=(',', ':')).replace('</', '<\\/')
    pattern = r'(<script type="application/json" id="coastal-context-sources">).*?(</script>)'
    updated, count = re.subn(pattern, lambda m: m[1] + encoded + m[2], html, flags=re.S)
    if count != 1:
        raise ValueError('Expected one Coastal context catalog')
    if START not in html:
        if args.check:
            parser.exit(1, 'Missing embedded public Coastal engine\n')
        anchor = '<script>\n/* ===== SYNTHETIC NETWORK'
        assert html.count(anchor) == 1
        updated = updated.replace(anchor, block + '\n' + anchor)
    else:
        assert html.count(START) == html.count(END) == 1
        a, b = updated.index(START), updated.index(END) + len(END)
        updated = updated[:a] + block + updated[b:]
    if args.check and updated != html:
        parser.exit(1, 'Public Coastal engine differs from its canonical source\n')
    if not args.check and updated != html:
        TARGET.write_text(updated)
    print('PASS: canonical public Coastal planning engine matches standalone HTML' if args.check else 'Embedded public Coastal planning engine')

if __name__ == '__main__':
    main()
