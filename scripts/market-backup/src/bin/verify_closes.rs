//! Read-only, overnight comparison of the dashboard's daily US fallback histories.
//! The browser and repository never receive quotes from this job.
use chrono::{Datelike, NaiveDate};
use market_backup::{missing, validate};
use serde_json::{json, Value};
use std::{
    collections::BTreeMap,
    env, fs,
    path::Path,
    process::{Command, ExitCode, Stdio},
    thread,
    time::{Duration, SystemTime, UNIX_EPOCH},
};

const STOCKS: [&str; 3] = ["AAPL", "MSFT", "NVDA"];
const NAMES: [&str; 43] = [
    "AAPL", "ACWX", "BNDX", "BWX", "CORN", "DBC", "EEM", "EFA", "EMB", "EMLC", "EWC", "EWG", "EWJ",
    "EWT", "EWU", "EWW", "EWY", "EWZ", "GLD", "HYG", "IBND", "IGV", "INDA", "IWM", "LQD", "MCHI",
    "MSFT", "NVDA", "QQQ", "SHV", "SPY", "TLT", "USO", "UUP", "VCIT", "VGK", "XLE", "XLF", "XLI",
    "XLK", "XLP", "XLU", "XLV",
];
const DOLT: &str = "https://www.dolthub.com/api/v1alpha1/post-no-preference/stocks/master";
const TOLERANCE: f64 = 0.005001;
const MAX: usize = 2 * 1024 * 1024;
type Result<T> = std::result::Result<T, &'static str>;
type Window = [NaiveDate; 6];
type Grid = BTreeMap<String, [Option<f64>; 6]>;

#[cfg(test)]
#[path = "verify_closes/tests.rs"]
mod tests;

fn stock_day(d: NaiveDate) -> bool {
    let i = (d - NaiveDate::from_ymd_opt(1970, 1, 1).unwrap()).num_days() as i32;
    missing(i - 1, i) == 1
}

fn previous(mut d: NaiveDate) -> Result<NaiveDate> {
    for _ in 0..7 {
        d = d.pred_opt().ok_or("Calendar underflow")?;
        if stock_day(d) {
            return Ok(d);
        }
    }
    Err("Check the exchange calendar")
}

fn window(target: NaiveDate) -> Result<Window> {
    if !stock_day(target) || !(2026..=2100).contains(&target.year()) {
        return Err("Expected a supported US trading session");
    }
    let mut out = [target; 6];
    for i in (0..5).rev() {
        out[i] = previous(out[i + 1])?;
    }
    Ok(out)
}

// Run overnight, after the US session and the UTC date rollover. Never infer
// the expected session from either provider's last observation.
fn target(today_utc: NaiveDate, requested: Option<&str>) -> Result<NaiveDate> {
    let last = previous(today_utc)?;
    let Some(s) = requested else { return Ok(last) };
    let d: NaiveDate = s.parse().map_err(|_| "Use YYYY-MM-DD")?;
    if d.to_string() != s || (d != last && d != previous(last)?) {
        return Err(
            "A manual check must select one of the last two completed UTC dates with US trading",
        );
    }
    Ok(d)
}

fn quoted(values: impl IntoIterator<Item = impl ToString>) -> String {
    values
        .into_iter()
        .map(|x| format!("'{}'", x.to_string()))
        .collect::<Vec<_>>()
        .join(",")
}

fn query(days: &Window) -> String {
    format!("SELECT date,act_symbol,close FROM ohlcv WHERE date IN ({}) AND act_symbol IN ({}) ORDER BY date,act_symbol LIMIT {}",
        quoted(days),quoted(NAMES),days.len()*NAMES.len()+1)
}
fn decode(body: &[u8], days: &Window) -> Result<Grid> {
    if body.len() > MAX {
        return Err("Oversized DoltHub response");
    }
    let v: Value = serde_json::from_slice(body).map_err(|_| "Invalid DoltHub JSON")?;
    if v["query_execution_status"] != "Success" || v["query_execution_message"] != "" {
        return Err("DoltHub query failed or timed out");
    }
    if v["repository_owner"] != "post-no-preference"
        || v["repository_name"] != "stocks"
        || v["commit_ref"] != "master"
        || v["sql_query"] != query(days)
    {
        return Err("Unexpected DoltHub repository, branch or query");
    }
    let rows = v["rows"].as_array().ok_or("Missing DoltHub rows")?;
    let mut grid: Grid = NAMES.iter().map(|s| (s.to_string(), [None; 6])).collect();
    for row in rows {
        let s = row["act_symbol"].as_str().ok_or("No symbol")?;
        let prices = grid.get_mut(s).ok_or("Unexpected DoltHub symbol")?;
        let i = days
            .iter()
            .position(|d| row["date"] == d.to_string())
            .ok_or("Unexpected DoltHub date")?;
        let raw = row["close"].as_str().ok_or("No numeric DoltHub close")?;
        if !raw.bytes().all(|b| b.is_ascii_digit() || b == b'.') {
            return Err("Malformed DoltHub close");
        }
        let c: f64 = raw.parse().map_err(|_| "Malformed DoltHub close")?;
        if !(c > 0.0 && c <= 1_000_000.0) || prices[i].replace(c).is_some() {
            return Err("Invalid or duplicate DoltHub price");
        }
    }
    Ok(grid)
}

fn comparator(s: &str) -> String {
    if STOCKS.contains(&s) {
        format!("https://pubmarks.github.io/datasets/stocks/{s}/ohlcv.csv")
    } else {
        format!(
            "https://etfiq.com/data/series/{}.json",
            s.to_ascii_lowercase()
        )
    }
}

fn six(row: &[Option<f64>; 6]) -> Result<[f64; 6]> {
    if row[5].is_none() {
        return Err("DoltHub target close missing");
    }
    if row[..5].contains(&None) {
        return Err("DoltHub prior session missing");
    }
    Ok(row.map(Option::unwrap))
}

fn compare(
    s: &str,
    days: &Window,
    through: NaiveDate,
    expected: [f64; 6],
    payload: &[u8],
) -> Result<()> {
    if payload.len() > MAX {
        return Err("Oversized comparator");
    }
    let body = std::str::from_utf8(payload).map_err(|_| "Invalid comparator encoding")?;
    // Reuse the browser's own basis, quality, chronology and five-close checks.
    // Supplying the previous five DoltHub closes as anchors prevents a split,
    // gap or incompatible history from silently passing on a single price.
    let anchors: Vec<_> = (0..5)
        .map(|i| json!([days[i].to_string(), expected[i]]))
        .collect();
    // A manual replay can select the preceding session even if a feed
    // already contains the latest completed session. Validate that row as
    // well, but only compare the close at the requested date.
    let day = through.to_string();
    let header = json!({"id":s,"today":day,"through":day,"anchor":anchors});
    let result = validate(format!("{header}\n{body}").as_bytes())?;
    let checked: Value =
        serde_json::from_str(&result).map_err(|_| "Unexpected validation result")?;
    let rows = checked["pairs"]
        .as_array()
        .ok_or("Missing validation result")?;
    if !(1..=2).contains(&rows.len())
        || rows[0][0].as_i64()
            != Some(
                days[5]
                    .and_hms_opt(0, 0, 0)
                    .unwrap()
                    .and_utc()
                    .timestamp_millis(),
            )
    {
        return Err("Comparator target close missing");
    }
    let price = rows[0][1].as_f64().ok_or("Comparator close missing")?;
    if (price - expected[5]).abs() > TOLERANCE {
        return Err("Target close differs");
    }
    Ok(())
}

fn get(url: &str, sql: Option<&str>) -> Result<Vec<u8>> {
    let mut c = Command::new("/usr/bin/curl");
    c.env_clear()
        .stdin(Stdio::null())
        .stderr(Stdio::null())
        .args([
            "-q",
            "--silent",
            "--fail",
            "--proto",
            "=https",
            "--max-filesize",
            &MAX.to_string(),
            "--connect-timeout",
            "10",
            "--max-time",
            if sql.is_some() { "90" } else { "15" },
            "--write-out",
            "%{http_code}",
        ]);
    if let Some(q) = sql {
        c.args(["--get", "--data-urlencode", &format!("q={q}")]);
    }
    let out = c.arg(url).output().map_err(|_| "Cannot start curl")?;
    if !out.status.success() {
        return Err("Download failed");
    }
    let data = out
        .stdout
        .strip_suffix(b"200")
        .ok_or("Unexpected HTTP status")?;
    if data.len() > MAX || data.is_empty() {
        return Err("Empty or oversized response");
    }
    Ok(data.to_vec())
}

fn repeat<T>(attempts: usize, mut read: impl FnMut() -> Result<T>) -> Result<T> {
    for n in 1..attempts {
        match read() {
            Ok(value) => return Ok(value),
            Err(_) => thread::sleep(Duration::from_secs(3 * n as u64)),
        }
    }
    read()
}

fn check_all(
    days: &Window,
    through: NaiveDate,
    grid: &Grid,
    mut fetch: impl FnMut(&str) -> Result<Vec<u8>>,
) -> BTreeMap<&'static str, Vec<&'static str>> {
    let mut errors = BTreeMap::new();
    for s in NAMES {
        let check = grid
            .get(s)
            .ok_or("Missing symbol")
            .and_then(six)
            .and_then(|row| compare(s, days, through, row, &fetch(s)?));
        if let Err(reason) = check {
            errors.entry(reason).or_insert_with(Vec::new).push(s);
        }
    }
    errors
}

fn run() -> Result<()> {
    let args: Vec<_> = env::args().skip(1).collect();
    let (explicit, fixture) = match args.as_slice() {
        [] => (None, None),
        [flag, s] if flag == "--session" => (Some(s.as_str()), None),
        [flag, s, dir] if flag == "--offline" => (Some(s.as_str()), Some(Path::new(dir))),
        _ => {
            return Err(
                "Usage: verify_closes [--session YYYY-MM-DD | --offline YYYY-MM-DD DIRECTORY]",
            )
        }
    };
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|_| "Missing UTC clock")?;
    let today = chrono::DateTime::from_timestamp(now.as_secs() as i64, 0)
        .ok_or("Bad UTC clock")?
        .date_naive();
    let date = match fixture {
        Some(_) => explicit
            .unwrap()
            .parse()
            .map_err(|_| "Invalid offline date")?,
        None => target(today, explicit)?,
    };
    let days = window(date)?;
    println!("## US close verification for {date}");
    if fixture.is_some() {
        println!("\nOffline replay of saved files.");
    } else if explicit.is_some() {
        println!(
            "\nManual session check. The latest overnight target is {}.",
            previous(today)?
        );
    }
    println!("\nComparing 3 stocks from Pubmarks and 40 funds from ETFIQ with [post-no-preference/stocks](https://www.dolthub.com/repositories/post-no-preference/stocks) on DoltHub. Each match requires five preceding sessions from {} and the target close. No prices are published or changed.\n",days[0]);
    println!("This check covers daily fallback files. Providers may share upstream data. Splits can cause price differences.\n");
    let grid = if let Some(p) = fixture {
        decode(
            &fs::read(p.join("dolt.json")).map_err(|_| "Missing offline DoltHub file")?,
            &days,
        )?
    } else {
        let sql = query(&days);
        repeat(3, || decode(&get(DOLT, Some(&sql))?, &days))?
    };
    let through = if fixture.is_some() {
        date
    } else {
        previous(today)?
    };
    let errors = check_all(&days, through, &grid, |s| {
        if let Some(p) = fixture {
            return fs::read(p.join(s)).map_err(|_| "Missing offline file");
        }
        thread::sleep(Duration::from_millis(300));
        repeat(2, || get(&comparator(s), None))
    });
    let failed: usize = errors.values().map(Vec::len).sum();
    println!(
        "**{} of 43 matched** across all six sessions.\n",
        NAMES.len() - failed
    );
    for (reason, names) in errors {
        println!("- {reason} — {}", names.join(", "));
    }
    if failed > 0 {
        return Err("Incomplete or conflicting comparisons. Review the affected symbols.");
    }
    Ok(())
}

fn main() -> ExitCode {
    match run() {
        Ok(()) => ExitCode::SUCCESS,
        Err(reason) => {
            println!("\n**Verification failed.** {reason}");
            ExitCode::FAILURE
        }
    }
}
