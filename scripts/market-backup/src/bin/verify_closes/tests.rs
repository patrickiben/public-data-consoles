use super::*;
use std::collections::BTreeSet;

fn date(s: &str) -> NaiveDate {
    s.parse().unwrap()
}
fn days() -> Window {
    window(date("2026-12-28")).unwrap()
}

#[test]
fn covers_exactly_the_console_universe() {
    let html = include_str!("../../../../../consoles/resilience-telemetry/index.html");
    let raw = html
        .split_once("const SNAP = withDays(")
        .unwrap()
        .1
        .split_once(");")
        .unwrap()
        .0;
    let snap: Value = serde_json::from_str(raw).unwrap();
    let actual: BTreeSet<_> = snap
        .as_object()
        .unwrap()
        .iter()
        .filter(|(_, v)| !matches!(v["cls"].as_str(), Some("crypto" | "fx" | "vol")))
        .map(|(s, _)| s.as_str())
        .collect();
    assert_eq!(actual, NAMES.into_iter().collect());
    assert!(NAMES.windows(2).all(|w| w[0] < w[1]));
    let routing = html
        .split_once("function dailySource(id)")
        .unwrap()
        .1
        .split_once("function sessionLag(")
        .unwrap()
        .0;
    let equities = STOCKS.map(|s| format!("'{s}'")).join(",");
    assert!(routing.contains(&format!("if([{equities}].includes(id))return ['Pubmarks','https://pubmarks.github.io/datasets/stocks/'+id+'/ohlcv.csv']")));
    assert!(routing
        .contains("return ['ETFIQ','https://etfiq.com/data/series/'+id.toLowerCase()+'.json']"));
    for s in NAMES {
        assert!(html.contains(if STOCKS.contains(&s) {
            "https://pubmarks.github.io/datasets/stocks/"
        } else {
            "https://etfiq.com/data/series/"
        }));
        if STOCKS.contains(&s) {
            assert_eq!(
                comparator(s),
                format!("https://pubmarks.github.io/datasets/stocks/{s}/ohlcv.csv")
            );
        } else {
            assert_eq!(
                comparator(s),
                format!("https://etfiq.com/data/series/{}.json", s.to_lowercase())
            );
        }
    }
}

#[test]
fn uses_the_exchange_calendar_and_only_due_dates() {
    assert_eq!(
        days().map(|d| d.to_string()),
        [
            "2026-12-18",
            "2026-12-21",
            "2026-12-22",
            "2026-12-23",
            "2026-12-24",
            "2026-12-28"
        ]
    );
    for (utc, expected) in [
        ("2026-11-27", "2026-11-25"),
        ("2026-11-28", "2026-11-27"),
        ("2026-12-28", "2026-12-24"),
        ("2026-12-30", "2026-12-29"),
        ("2027-01-02", "2026-12-31"),
        ("2027-03-27", "2027-03-25"),
    ] {
        assert_eq!(target(date(utc), None).unwrap(), date(expected));
    }
    assert!(window(date("2026-12-25")).is_err());
    let utc = date("2026-12-30");
    assert_eq!(target(utc, Some("2026-12-28")).unwrap(), date("2026-12-28"));
    for s in ["2026-12-25", "2026-12-30", "2026-12-18", "bad"] {
        assert!(target(utc, Some(s)).is_err());
    }
}

fn response() -> Value {
    let mut rows = Vec::new();
    for d in days() {
        for s in NAMES {
            rows.push(json!({"date":d.to_string(),"act_symbol":s,"close":"100.0000"}));
        }
    }
    json!({"query_execution_status":"Success","query_execution_message":"",
      "repository_owner":"post-no-preference","repository_name":"stocks","commit_ref":"master",
      "sql_query":query(&days()),"rows":rows})
}
fn parse(v: &Value) -> Result<Grid> {
    decode(&serde_json::to_vec(v).unwrap(), &days())
}

#[test]
fn shuffled_rows_retain_their_date_and_ticker() {
    let mut v = response();
    let rows = v["rows"].as_array_mut().unwrap();
    for (i, row) in rows.iter_mut().enumerate() {
        row["close"] = json!((1000 + i).to_string());
    }
    rows.reverse();
    let grid = parse(&v).unwrap();
    assert_eq!(grid["AAPL"][0], Some(1000.0));
    assert_eq!(grid["MSFT"][3], Some(1155.0));
    assert_eq!(grid["XLV"][5], Some(1257.0));
    for (i, s) in NAMES.iter().enumerate() {
        for j in 0..6 {
            assert_eq!(grid[*s][j], Some((1000 + 43 * j + i) as f64));
        }
    }
}

#[test]
fn rejects_failed_truncated_wrong_and_duplicate_results() {
    let v = response();
    assert_eq!(parse(&v).unwrap().len(), 43);
    for (field, bad) in [
        ("query_execution_status", "Error"),
        ("query_execution_status", "RowLimit"),
        ("repository_owner", "other"),
        ("repository_name", "other"),
        ("commit_ref", "test"),
        ("query_execution_message", "timeout"),
        ("sql_query", "SELECT 1"),
    ] {
        let mut wrong = v.clone();
        wrong[field] = json!(bad);
        assert!(parse(&wrong).is_err());
    }
    let mut dup = v.clone();
    dup["rows"][1] = dup["rows"][0].clone();
    assert!(parse(&dup).is_err());
    for (key, bad) in [
        ("date", "2026-12-29"),
        ("act_symbol", "VIX"),
        ("close", "NaN"),
        ("close", "0"),
        ("close", "-1"),
        ("close", "1e5"),
    ] {
        let mut wrong = v.clone();
        wrong["rows"][0][key] = json!(bad);
        assert!(parse(&wrong).is_err());
    }
    assert!(decode(b"{", &days()).is_err());
    assert!(decode(&vec![0; MAX + 1], &days()).is_err());
}

fn stock() -> Vec<u8> {
    let mut s = "date,open,high,low,close,volume\n".to_owned();
    for d in days() {
        s += &format!("{d},100,101,99,100,200\n");
    }
    s.into_bytes()
}
fn fund(s: &str) -> Value {
    json!({"ticker":s,"schemaVersion":1,"cite":{"publisher":"ETFIQ"},
      "source":{"close":"Tiingo"},"closeBasis":"split adjusted to today's share basis, in dollars",
      "checks":{"suspectDays":[]},"count":6,"first":"2026-12-18","last":"2026-12-28",
      "asOf":"2026-12-28","dates":days().map(|d|d.to_string()),"close":[100,100,100,100,100,100]})
}
fn download(s: &str) -> Result<Vec<u8>> {
    if STOCKS.contains(&s) {
        Ok(stock())
    } else {
        Ok(serde_json::to_vec(&fund(s)).unwrap())
    }
}

#[test]
fn only_full_coverage_passes_and_one_failure_does_not_stop_others() {
    let mut v = response();
    let mut g = parse(&v).unwrap();
    assert!(check_all(&days(), days()[5], &g, download).is_empty());
    g.get_mut("AAPL").unwrap()[0] = None;
    g.get_mut("MSFT").unwrap()[5] = Some(101.0);
    g.get_mut("NVDA").unwrap()[2] = Some(50.0);
    g.get_mut("SPY").unwrap()[5] = None;
    let bad = check_all(&days(), days()[5], &g, |s| {
        if s == "IWM" {
            Err("Unavailable")
        } else {
            download(s)
        }
    });
    assert_eq!(bad.len(), 5);
    assert_eq!(bad["Closing prices disagree at join"], ["NVDA"]);
    assert_eq!(bad["DoltHub prior session missing"], ["AAPL"]);
    assert_eq!(bad["Target close differs"], ["MSFT"]);
    assert_eq!(bad["DoltHub target close missing"], ["SPY"]);
    assert_eq!(bad["Unavailable"], ["IWM"]);
    v["rows"].as_array_mut().unwrap().truncate(5 * 43);
    let absent = check_all(&days(), days()[5], &parse(&v).unwrap(), |_| {
        panic!("No valid targets")
    });
    assert_eq!(absent["DoltHub target close missing"], NAMES);
}

#[test]
fn price_basis_wrong_day_and_precision() {
    let d = days();
    let mut expected = [100.0; 6];
    expected[5] = 100.005;
    assert!(compare("NVDA", &d, d[5], expected, &stock()).is_ok());
    expected[5] = 100.005002;
    assert!(compare("NVDA", &d, d[5], expected, &stock()).is_err());
    let mut ft = fund("SPY");
    assert!(compare("QQQ", &d, d[5], [100.0; 6], ft.to_string().as_bytes()).is_err());
    ft["closeBasis"] = json!("total return");
    assert!(compare("SPY", &d, d[5], [100.0; 6], ft.to_string().as_bytes()).is_err());
    let old = String::from_utf8(stock())
        .unwrap()
        .lines()
        .take(6)
        .collect::<Vec<_>>()
        .join("\n");
    assert!(compare("AAPL", &d, d[5], [100.0; 6], old.as_bytes()).is_err());
    let future = String::from_utf8(stock())
        .unwrap()
        .replace("2026-12-28", "2026-12-29");
    assert!(compare("AAPL", &d, d[5], [100.0; 6], future.as_bytes()).is_err());
}

#[test]
fn an_extra_published_session_cannot_replace_the_requested_one() {
    let d = days();
    let later = date("2026-12-29");
    let mut bytes = stock();
    bytes.extend_from_slice(b"2026-12-29,104,106,104,105,200\n");
    assert!(compare("NVDA", &d, later, [100.0; 6], &bytes).is_ok());
    assert!(compare("NVDA", &d, d[5], [100.0; 6], &bytes).is_err());
    let mut expected = [100.0; 6];
    expected[5] = 105.0;
    assert_eq!(
        compare("NVDA", &d, later, expected, &bytes),
        Err("Target close differs")
    );
    let mut fund = fund("TLT");
    fund["asOf"] = json!("2026-12-29");
    fund["last"] = fund["asOf"].clone();
    fund["count"] = json!(7);
    fund["dates"]
        .as_array_mut()
        .unwrap()
        .push(json!("2026-12-29"));
    fund["close"].as_array_mut().unwrap().push(json!(105.0));
    assert!(compare("TLT", &d, later, [100.0; 6], fund.to_string().as_bytes()).is_ok());
    fund["dates"][5] = json!("2026-12-29");
    assert!(compare("TLT", &d, later, [100.0; 6], fund.to_string().as_bytes()).is_err());
}
