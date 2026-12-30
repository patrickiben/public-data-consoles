//! Pack the output of coastal_basemap.py or the matching embedded HTML.
//! Run as a filter. Keep the original source until both outputs validate.
use std::io::{self, Read, Write};

const HEADER: &str = r#"{"source":"U.S. Census Bureau, 2025 TIGER/Line, Florida, Pinellas, Hillsborough and Manatee","url":"https://www2.census.gov/geo/tiger/TIGER2025/","bounds":[-83.05,27.48,-82.36,28.14],"unitsPerWorld":14400000,"paths":{"#;
const HTML: &str = r#"<script type="application/json" id="coastal-basemap-land">"#;

// Reconstruct the producer's canonical command stream. This grammar is solely
// for M x y l dx dy ... [Z] integer paths; arcs and exponents must not pass.
fn expand(path: &str, closed: bool) -> Option<String> {
    let mut text = String::new();
    let mut pos = 0;
    let b = path.as_bytes();
    while pos < b.len() {
        if b[pos] != b'M' { return None; }
        text.push('M');
        pos += 1;
        for moveto in [true, false] {
            if !moveto {
                if b.get(pos) != Some(&b'l') { return None; }
                text.push('l');
                pos += 1;
            }
            let mut n = 0;
            while pos < b.len() && !b[pos].is_ascii_alphabetic() {
                if n > 0 {
                    if b[pos] == b' ' { pos += 1; }
                    else if b[pos] != b'-' { return None; }
                    text.push(' ');
                }
                let start = pos;
                if b.get(pos) == Some(&b'-') { pos += 1; }
                while pos < b.len() && b[pos].is_ascii_digit() { pos += 1; }
                let v = path.get(start..pos)?.parse::<i32>().ok()?.to_string();
                if v != path[start..pos] { return None; }
                text.push_str(&v);
                n += 1;
            }
            if n % 2 != 0 || (moveto && n != 2)
                || (!moveto && n < if closed { 4 } else { 2 }) { return None; }
        }
        if closed {
            if b.get(pos) != Some(&b'Z') { return None; }
            text.push('Z');
            pos += 1;
        }
    }
    (!text.is_empty()).then_some(text)
}

fn pack(input: &str) -> Option<String> {
    let (before, json, after) = if input.starts_with(HEADER) {
        ("", input.strip_suffix('\n')?, "\n")
    } else {
        if input.matches(HTML).count() != 1 { return None; }
        let (before, tail) = input.split_at(input.find(HTML)? + HTML.len());
        let (json, after) = tail.split_at(tail.find("</script>")?);
        (before, json, after)
    };
    let mut tail = json.strip_prefix(HEADER)?;
    let mut output = String::from(before);
    output.push_str(HEADER);
    for name in ["land", "local", "arterial", "highway"] {
        let key = format!("{}\"{name}\":\"", if name=="land" {""} else {","});
        let (path, rest) = tail.strip_prefix(&key)?.split_once('"')?;
        let compact = path.replace(" -", "-");
        let closed = name=="land";
        let expanded = expand(&compact, closed)?;
        if expanded != path && compact != path { return None; }
        if expand(path, closed)? != expanded { return None; }
        eprintln!("{name}: {} bytes to {}, {} paths", path.len(), compact.len(), path.matches('M').count());
        output.push_str(&key);
        output.push_str(&compact);
        output.push('"');
        tail = rest;
    }
    if tail != "}}" { return None; }
    output.push_str(tail);
    output.push_str(after);
    Some(output)
}

fn main() -> io::Result<()> {
    if std::env::args_os().len() != 1 { std::process::exit(64); }
    let mut input = String::new();
    io::stdin().read_to_string(&mut input)?;
    let packed = pack(&input).ok_or(io::ErrorKind::InvalidData)?;
    io::stdout().write_all(packed.as_bytes())
}
