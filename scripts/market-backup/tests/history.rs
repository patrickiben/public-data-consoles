use market_backup::validate;
use serde_json::{json,Value};

#[test]
fn primary_calendar(){
    use chrono::NaiveDate;
    use market_backup::daily_step;
    let day=|s:&str|s.parse::<NaiveDate>().unwrap().signed_duration_since("1970-01-01".parse().unwrap()).num_days() as i32;
    let step=|a:&str,b:&str,vix:bool| daily_step(day(a),day(b),vix);
    assert!(step("2026-11-25","2026-11-27",false));
    assert!(step("2026-11-25","2026-11-26",true));
    assert!(!step("2026-11-25","2026-11-26",false));
    assert!(!step("2026-11-25","2026-11-30",true));
    assert!(!step("2026-11-27","2026-11-28",true));
    assert!(step("2026-12-24","2026-12-28",false));
    assert!(step("2027-03-25","2027-03-29",false));
    assert!(!step("2027-03-25","2027-03-30",false));
    assert!(!daily_step(i32::MIN,i32::MAX,true));
}

fn sample(ticker:&str)->Value {
    json!({"ticker":ticker,"schemaVersion":1,"cite":{"publisher":"ETFIQ"},
        "closeBasis":"split adjusted to today's share basis, in dollars",
        "source":{"close":"Tiingo"},"checks":{"suspectDays":[]},"count":7,
        "first":"2026-11-19","last":"2026-11-30","asOf":"2026-11-30",
        "dates":["2026-11-19","2026-11-20","2026-11-23","2026-11-24","2026-11-25","2026-11-27","2026-11-30"],
        "close":[100,102,103,104,105,106,107],"tri":[3,4,5,6,7,8,9]})
}
fn load(id:&str,today:&str,body:&str)->Result<Value,&'static str>{
    let head=json!({"id":id,"today":today,"anchor":[["2026-11-19",100],["2026-11-20",102],
        ["2026-11-23",103],["2026-11-24",104],["2026-11-25",105]]});
    validate(format!("{head}\n{body}").as_bytes()).map(|s|serde_json::from_str(&s).unwrap())
}
#[test]
fn holiday_and_cutoff(){
    let body=sample("SPY").to_string();
    let result=load("SPY","2026-12-01",&body).unwrap();
    assert_eq!(result["pairs"].as_array().unwrap().len(),2);
    assert_eq!(result["pairs"][0][1],106.0);
    assert!(load("SPY","2026-11-29",&body).is_err());
    assert!(load("SPY","2026-12-03",&body).is_err());
    assert!(load("SPY","2026-12-01","").is_err());
}
#[test]
fn refuses_malformed_or_incompatible_fund(){
    for (path,val) in [("/ticker",json!("DIA")),("/closeBasis",json!("total return")),
        ("/close/3",json!(52)),("/close/6",json!(0)),("/close/5",Value::Null),
        ("/dates/5",json!("2026-11-26")),("/dates/5",json!("2026-11-31")),
        ("/dates/5",json!("2026-11-30")),("/checks/suspectDays",json!(["2026-11-27"])),
        ("/source/close",json!("unknown")),("/count",json!(3))] {
        let mut v=sample("SPY");*v.pointer_mut(path).unwrap()=val;
        assert!(load("SPY","2026-12-01",&v.to_string()).is_err(),"{path}");
    }
    let mut v=sample("SPY");
    v["dates"].as_array_mut().unwrap().remove(5);
    v["close"].as_array_mut().unwrap().remove(5);
    v["count"]=json!(6);
    assert_eq!(load("SPY","2026-12-01",&v.to_string()),Err("Missing stock session"));
}
#[test]
fn csv_cross_checks(){
    for id in ["VIX","AAPL","MSFT","NVDA"] {
        let v=sample(id);
        let mut body=String::from(if id=="VIX"{"DATE,OPEN,HIGH,LOW,CLOSE\r\n"}else{"date,open,high,low,close,volume\n"});
        for i in 0..7 {
            if id=="VIX" && i==5 {body.push_str("2026-11-26,105,108,99,104\r\n");}
            body.push_str(&format!("{},101,108,99,{}{}\r\n",v["dates"][i].as_str().unwrap(),v["close"][i],if id=="VIX"{""}else{",1000"}));
        }
        let read=|s:&str| load(id,"2026-12-01",s);
        assert_eq!(read(&body).unwrap()["pairs"].as_array().unwrap().len(),if id=="VIX"{3}else{2});
        for bad in [body.replace("99,104","99,103"),body.replace("108,99","98,99"),
                    body.replace("99,107","99,NaN"),body.replace("2026-11-27","2026-11-25")] {
            assert!(read(&bad).is_err(),"{id}");
        }
    }
}
