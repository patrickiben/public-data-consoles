# Console calculations in Rust

All 36 standalone consoles include a small WebAssembly module built from [lib.rs](lib.rs). The browser loads it from the same HTML file. A separate download or local compiler is unnecessary. Browsers with WebAssembly disabled retain the existing calculations.

| Pages | Work performed in Rust |
| --- | --- |
| 34 shared response plans | Index the ten diagnostic IDs, detect duplicates and calculate empirical Wasserstein distance where requested. The [bundle selector](../response_bundles.rs) also chooses the applicable action text and priority handlers at build time. |
| Coastal Water Resilience and Community Resilience | Calculate geographic connected components, nearest-neighbor symmetry and frontier exposure in one pair traversal, plus the empirical distance. The host reuses pair distances only while the ordered coordinates match. |
| Market Stress Telemetry | In addition to its shared response plan and [price validator](../market-backup/README.md), calculate lagged associations, directional differences, pointwise thresholds from 160 rotations and the network summaries. |

The modules perform synchronous calculations in a single page. The buffer is scratch space. Copy results before invoking another function. The market module imports the browser’s logarithm and square root. These must be synchronous built-ins without callbacks. Inputs beyond a module’s supported size use the previous path. Source requests, dates, interaction and drawing remain in the host application.

## Verify a rebuild

From the repository root use Rust 1.100.1, the `wasm32-unknown-unknown` target and a fresh temporary directory. The commands below use Bash and the system SHA-256 and Base64 utilities on macOS. On Linux use `base64 -d` in place of `base64 -D`.

```bash
set -euo pipefail
out=$(mktemp -d)
src="$PWD/scripts/console-kernels"
flags=(-O -C overflow-checks=yes -D warnings --edition=2021)
checked_build() {
  local target=$1
  shift
  rustc "$@" --emit=metadata -o "$target.rmeta"
  test -f "$target.rmeta"
  rustc "$@" -o "$target"
}
checked_build "$out/units" "$src/lib.rs" "${flags[@]}" --test --cfg=spatial --cfg=market
"$out/units"
checked_build "$out/selector" scripts/response_bundles.rs "${flags[@]}"
"$out/selector" --check
for variant in core spatial market; do
  cfg=()
  if [[ "$variant" != core ]]; then cfg+=("--cfg=$variant"); fi
  checked_build "$out/$variant.wasm" "$src/lib.rs" "${flags[@]}" \
    --crate-type=cdylib --target=wasm32-unknown-unknown -Cstrip=symbols \
    -Cpanic=abort -Clto=fat -Ccodegen-units=1 "--remap-path-prefix=$src=/kernel" \
    "${cfg[@]}"
  base64 -D < "$src/$variant.b64" | cmp - "$out/$variant.wasm"
done
(cd "$src" && shasum -a 256 -c SHA256SUMS)
python3 scripts/embed_response_plans.py --check
python3 -m unittest discover -s tests
npm test
```

For an intentional change, regenerate the affected Base64 files as a single line per module. Regenerate the [bundle index](../../response-plans/bundle-index.json) from the selector’s standard output if its source ranges change. Check the index and update the affected entries in [SHA256SUMS](SHA256SUMS) after verifying the build. Run the response generator without `--check` to synchronize the standalone pages, then repeat the checks. The stored digests detect drift. Source-to-binary equivalence requires the rebuild comparison above.
