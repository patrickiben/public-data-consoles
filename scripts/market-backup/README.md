# Daily price checks for Market Stress Telemetry

The browser downloads public daily files for local analysis. The console holds the last accepted history in memory. The source files, individual stock prices and credentials stay out of this package. The [data guide](../../consoles/resilience-telemetry/wiki.html#s16) describes coverage and timing.

## Overnight verification

[View the overnight reports](https://github.com/patrickiben/public-data-consoles/actions/workflows/verify-market.yml) to see which US session was checked, how many instruments matched and which ones need review. GitHub Actions schedules the check for 10:47 UTC Tuesday through Saturday. The target is the latest US stock session before the current UTC date. A holiday can repeat the previous target. Check the date on the report because scheduled runs can be delayed.

The [read-only checker](src/bin/verify_closes.rs) compares the daily fallback files for Apple, Microsoft and NVIDIA from [Pubmarks](https://github.com/Pubmarks/datasets) and 40 funds from [ETFIQ](https://etfiq.com/) with the daily close column in [post-no-preference/stocks on DoltHub](https://www.dolthub.com/repositories/post-no-preference/stocks). The publisher describes the database and its [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) terms in the [database documentation](https://www.dolthub.com/repositories/post-no-preference/stocks/doc/master).

A pass requires 258 comparisons. Each instrument must match on the target date and the five preceding trading sessions within $0.005001 per close. A missing day, conflicting price, failed request or malformed response fails the run. Start with the reported date, then check for delayed publication, splits and corrections before investigating a discrepancy. The job never fills a missing observation, changes the dashboard or publishes quotes.

Agreement measures consistency across daily files. The providers may share upstream sources. The check does not certify an official closing auction, a particular browser session, or the freshness of VIX, foreign exchange or crypto.

Use **Run workflow** to retry after a late publication. Leave the session blank for the latest overnight target or enter either of the most recent two eligible session dates in YYYY-MM-DD format. To run the same checks locally from this directory with Rust and `/usr/bin/curl` installed, use the following commands.

```sh
cargo test --locked --all-targets
cargo run --locked --bin verify_closes
```

## Browser verification

The Rust library has no network access. It accepts a small metadata header with the symbol, UTC date and five prior closes followed by a newline and the response body. It returns validated observations in milliseconds and price units or a rejection reason. The browser checks the primary ticker, bounds response sizes, validates its trading calendar and stages each result until the refresh finishes. It preserves previous data on a failed or canceled request.

The regular U.S. stock calendar includes early closes as sessions. An exceptional closure can cause a rejected extension. Check the exchange calendar before changing this rule. A later stock split can also make prices incompatible across the join. Keep the retained basis until the historical series has been reviewed. For VIX, a Yahoo observation beyond the published Cboe series is provisional.

## Session timing

The host reads the New York date and minute once per refresh. The Rust module counts a trading day 30 minutes after the closing bell. It applies the [NYSE calendar](https://www.nyse.com/trade/hours-calendars) for holidays and early closes. Check for exceptional closures and calendar changes when updating the snapshot. The ceiling limits eligible dates. The network still requires observations on a common date.

For a missing final stock or fund close, the host can send the original quote response with `kind` set to `closing-print`. Both the New York clock and provider session must agree on the closing time. The validator checks the instrument, currency, daily interval, opening timestamp, high, low, volume, exact regular-market timestamp and five preceding closes. A qualifying price remains provisional until a daily observation replaces it. This path excludes VIX.

## Rebuild the embedded module

Run from this directory with Rust 1.100.1 and the `wasm32-unknown-unknown` target installed. The lockfile pins all dependencies. The release build uses the following path mappings for the default Cargo home.

```sh
cargo test --locked --test history
cargo build --locked --release --lib --target wasm32-unknown-unknown \
  --config "build.rustflags=[\"--remap-path-prefix=$HOME/.cargo/registry/src=registry\",\"--remap-path-prefix=$HOME=home\"]"
```

The output is `target/wasm32-unknown-unknown/release/market_backup.wasm`. Encode those bytes as a single line of base64 in `HISTORY_CHECK` in [the standalone console](../../consoles/resilience-telemetry/index.html). Check that decoding the constant yields exactly the compiled bytes. Keep the source, lockfile, [dependency notices](THIRD_PARTY.txt) and embedded copy together. Run `node tests/native-market-reliability.mjs` from the repository root with Playwright and its browser installed. The tests exercise the actual embedded module with synthetic responses, including rejected files and conflicting VIX closes.
