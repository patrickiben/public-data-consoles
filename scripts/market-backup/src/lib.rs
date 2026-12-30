//! Daily history checks for Market Stress Telemetry. No network, browser state or persistent storage.
use chrono::{Datelike, NaiveDate, Weekday};
use serde_json::{json, Value};

type Check<T> = Result<T, &'static str>;
type Row = (NaiveDate, f64);
const LIMIT: usize = 2 * 1024 * 1024;

fn date(s: &str) -> Check<NaiveDate> {
    if s.len()!=10 || !s.as_bytes().iter().enumerate().all(|(i,c)| match i {
        4 | 7 => *c==b'-', _ => c.is_ascii_digit()
    }) {return Err("Bad date");}
    s.parse().map_err(|_|"Invalid date")
}
fn price(n: f64) -> Check<f64> {
    if n.is_finite() && n>0.0 && n<=1_000_000.0 {Ok(n)} else {Err("Invalid close")}
}
fn number(v: &Value) -> Check<f64> {price(v.as_f64().ok_or("Missing close")?)}
fn weekday(d: NaiveDate) -> bool { !matches!(d.weekday(),Weekday::Sat|Weekday::Sun) }

// Regular US stock sessions. Early closings still count. Reject unexpected
// missing weekdays even if a provider skipped only the middle of a window.
// NYSE hours and calendars: https://www.nyse.com/trade/hours-calendars
fn session(d: NaiveDate) -> bool {
    use Weekday::*;
    if !weekday(d){return false}
    let (m,n,w)=(d.month(),d.day(),d.weekday());
    if matches!((m,n,w),(1,1,_)|(1,2,Mon)|(1,15..=21,Mon)|(2,15..=21,Mon)|
        (5,25..=31,Mon)|(6,19,_)|(6,18,Fri)|(6,20,Mon)|
        (7,4,_)|(7,3,Fri)|(7,5,Mon)|(9,1..=7,Mon)|(11,22..=28,Thu)|
        (12,25,_)|(12,24,Fri)|(12,26,Mon)){return false}
    if (m==3||m==4)&&w==Fri {
        // Gregorian Easter minus two days.
        let y=d.year();let a=y%19;let b=y/100;let c=y%100;
        let h=(19*a+b-b/4-(b-(b+8)/25+1)/3+15)%30;
        let l=(32+2*(b%4)+2*(c/4)-h-c%4)%7;
        let ordinal=h+l-7*((a+11*h+22*l)/451)+114;
        let easter=NaiveDate::from_ymd_opt(y,(ordinal/31) as u32,(ordinal%31+1) as u32);
        if d.checked_add_days(chrono::Days::new(2))==easter {return false}
    }
    true
}
// Check each new primary observation against the same calendar as the backup.
// Inputs are whole days since 1970-01-01. VIX may trade on a stock holiday.
pub fn daily_step(previous:i32,next:i32,vix:bool)->bool {
    let Some(delta)=next.checked_sub(previous) else {return false};
    if !(1..=7).contains(&delta) {return false}
    let day=|k:i32|NaiveDate::from_yo_opt(1970,1)?.checked_add_signed(chrono::TimeDelta::days(k.into()));
    let Some(last)=day(next) else {return false};
    if !(2026..=2100).contains(&last.year()) || !weekday(last) || (!vix&&!session(last)) {return false}
    !(previous+1..next).any(|k|day(k).is_none_or(session))
}

fn rows(body:&str,id:&str,from:NaiveDate)->Check<Vec<Row>> {
    let mut out=Vec::new();
    if matches!(id,"AAPL"|"NVDA"|"MSFT"|"VIX"){
        let mut lines=body.lines();
        let (header,len)=if id=="VIX"{("DATE,OPEN,HIGH,LOW,CLOSE",5)}else{("date,open,high,low,close,volume",6)};
        if lines.next()!=Some(header){return Err("Unexpected CSV schema")}
        for (i,line) in lines.enumerate(){
            if i>=20000{return Err("Excess history")}
            let mut fields=line.split(',');
            let d=date(fields.next().ok_or("Missing date")?)?;
            if d<from {continue}
            let v:Vec<_>=fields.collect();
            if v.len()!=len-1 {return Err("Missing price columns")}
            let mut px=[0.0;4];
            for (val,dest) in v.iter().zip(px.iter_mut()) {
                *dest=price(val.parse().map_err(|_|"Malformed price")?)?;
            }
            let [o,h,l,c]=px;
            if l>o.min(c)||h<o.max(c) {return Err("Inconsistent daily prices")}
            out.push((d,c))
        }
    }else{
        let v: Value=serde_json::from_str(body).map_err(|_|"Malformed fund history")?;
        if v["ticker"]!=id || v["schemaVersion"]!=1 || v["cite"]["publisher"]!="ETFIQ"
            || v["closeBasis"]!="split adjusted to today's share basis, in dollars"
            || v["source"]["close"]!="Tiingo" {return Err("Wrong fund, source or price basis")}
        let dates=v["dates"].as_array().ok_or("No dates")?;
        let prices=v["close"].as_array().ok_or("No closing prices")?;
        if dates.len()>20000||dates.len()!=prices.len()||v["count"].as_u64()!=Some(dates.len() as u64)
            ||dates.last()!=Some(&v["last"])||dates.first()!=Some(&v["first"])||v["asOf"]!=v["last"]{
            return Err("Incomplete fund file")
        }
        let suspects=v["checks"]["suspectDays"].as_array().ok_or("Missing quality check")?;
        if !suspects.is_empty(){return Err("Fund prices flagged for review")}
        for (s,c) in dates.iter().zip(prices) {
            let d=date(s.as_str().ok_or("Invalid date field")?)?;
            if d>=from {out.push((d,number(c)?))}
        }
    }
    Ok(out)
}

// The host passes only the five most recent stored closes. The response must
// identify the same instrument on the same share basis before any join.
fn check(id:&str,anchor:&[Row],data:&[Row],today:NaiveDate) -> Check<Vec<(i64,f64)>> {
    if anchor.len()!=5 || anchor.windows(2).any(|w|w[0].0>=w[1].0) {return Err("Missing overlap")}
    let first=anchor[0].0; let last=anchor[4].0;
    if first.year()<2026 || today.year()>2100 || today<last || (last-first).num_days()>12 {
        return Err("Unsupported date window")
    }
    let mut previous=None;
    let mut checked=0;
    let mut next=last;
    let mut output=Vec::new();
    for &(d,c) in data {
        price(c)?;
        if d<first || d>today || !weekday(d) || (id!="VIX"&&!session(d)) ||
            previous.is_some_and(|p|d<=p) {return Err("Unexpected or duplicate trading date")}
        previous=Some(d);
        if d<=last {
            if let Some(&(_,old))=anchor.get(checked).filter(|r|r.0==d) {
                if (c-price(old)?).abs()>0.005001 {return Err("Closing prices disagree at join")}
                checked+=1;
            } else if id!="VIX" || session(d){return Err("Unexpected overlap date")}
            continue
        }
        if checked!=anchor.len(){return Err("Five matching sessions required")}
        if (d-next).num_days()>7 {return Err("Long gap")}
        let mut cursor=next.succ_opt().ok_or("Date overflow")?;
        while cursor<d {
            if session(cursor){return Err("Missing stock session")}
            cursor=cursor.succ_opt().ok_or("Date overflow")?;
        }
        output.push((d.and_hms_opt(0,0,0).unwrap().and_utc().timestamp_millis(),c));
        next=d;
    }
    if checked!=5 || next<last {return Err("Incomplete overlap")}
    if (today-next).num_days()>7 || next.iter_days().skip(1).take_while(|d|*d<today).filter(|d|session(*d)).count()>1 {
        return Err("Backup data out of date")
    }
    Ok(output)
}

pub fn validate(request:&[u8])->Check<String>{
    if request.len()>LIMIT+4096 {return Err("Oversized history")}
    let text=std::str::from_utf8(request).map_err(|_|"Invalid text")?;
    let (head,body)=text.split_once('\n').ok_or("Invalid request")?;
    let meta:Value=serde_json::from_str(head).map_err(|_|"Invalid metadata")?;
    let id=meta["id"].as_str().ok_or("Missing symbol")?;
    if !(2..=5).contains(&id.len()) || !id.bytes().all(|c|c.is_ascii_uppercase()) {return Err("Invalid symbol")}
    let today=date(meta["today"].as_str().ok_or("Missing date")?)?;
    let mut anchor=Vec::new();
    for item in meta["anchor"].as_array().ok_or("Missing baseline")? {
        anchor.push((date(item[0].as_str().ok_or("Missing session")?)?,number(&item[1])?));
    }
    let from=anchor.first().ok_or("Empty baseline")?.0;
    let data=rows(body,id,from)?;
    let pairs=check(id,&anchor,&data,today)?;
    Ok(json!({"pairs":pairs}).to_string())
}

#[cfg(target_arch="wasm32")]
#[allow(unsafe_code)] // Export names for the browser ABI. No unsafe blocks.
mod browser {
    use super::*;
    use std::cell::RefCell;
    thread_local! {static BYTES:RefCell<Vec<u8>>=const {RefCell::new(Vec::new())};}

    #[no_mangle]
    pub extern "C" fn calendar(previous:i32,next:i32,vix:bool)->bool {daily_step(previous,next,vix)}
    #[no_mangle]
    pub extern "C" fn reserve(size:usize)->*mut u8 {
        if size>LIMIT+4096{return std::ptr::null_mut()}
        BYTES.with_borrow_mut(|v|{v.resize(size,0);v.as_mut_ptr()})
    }
    #[no_mangle]
    pub extern "C" fn evaluate()->usize {
        BYTES.with_borrow_mut(|v|{
            let text=validate(v).unwrap_or_else(|reason|json!({"error":reason}).to_string());
            *v=text.into_bytes();v.len()
        })
    }
    #[no_mangle]
    pub extern "C" fn result()->*const u8 {BYTES.with_borrow(|v|v.as_ptr())}
}
