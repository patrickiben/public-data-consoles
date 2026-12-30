//! Build a deterministic UTF-8 byte index over the shared, unmodified JS.
//! Run from the repository root. No dependencies beyond rustc and a system SHA-256 utility.
//! Select only named top-level sections. This is deliberately not a JavaScript parser.
use std::collections::{BTreeMap, BTreeSet};
use std::fs;
use std::io::Write;
use std::process::{Command, Stdio};

const CTX: &str = "action-context.js";
const HEALTH: &str = "priorities/health.js";
const TOOLS: &str = "priorities/tools.js";
const HAZARDS: &str = "priorities/hazards.js";
type Span = (usize, usize);

fn read(name: &str) -> String {
    fs::read_to_string(format!("response-plans/{name}"))
        .unwrap_or_else(|e| panic!("{name}: {e}")).replace("\r\n", "\n")
}

fn digest(text: &str) -> String {
    let mut proc = if cfg!(target_os = "macos") {
        let mut x = Command::new("/usr/bin/shasum");
        x.args(["-a", "256"]);
        x
    } else {
        Command::new("/usr/bin/sha256sum")
    };
    let mut child = proc.stdin(Stdio::piped()).stdout(Stdio::piped()).spawn().unwrap();
    child.stdin.take().unwrap().write_all(text.as_bytes()).unwrap();
    let out = child.wait_with_output().unwrap();
    assert!(out.status.success());
    let hash = String::from_utf8(out.stdout).unwrap().split_whitespace().next().unwrap().to_owned();
    assert!(hash.len() == 64 && hash.bytes().all(|b| b.is_ascii_hexdigit()));
    hash
}

// A changed or duplicate boundary should never silently select another handler.
fn at(text: &str, marker: &str) -> usize {
    let mut positions = text.match_indices(marker);
    let start = positions.next().unwrap_or_else(|| panic!("missing {marker}")).0;
    assert!(positions.next().is_none(), "ambiguous {marker}");
    start
}
fn between(text: &str, start: &str, stop: &str) -> Span {
    let (a,b) = (at(text,start), at(text,stop));
    assert!(a < b, "reversed {start} and {stop}");
    (a,b)
}
fn render(source: &str, spans: &[Span]) -> String {
    let mut end = 0;
    let mut out = String::new();
    for &(a,b) in spans {
        assert!(end <= a && a < b);
        out.push_str(&source[a..b]);
        end = b;
    }
    out
}
fn ranges(spans: &[Span]) -> String {
    format!("[{}]", spans.iter().map(|(a,b)| format!("[{a},{b}]")).collect::<Vec<_>>().join(","))
}
fn token(s: &str) -> &str {
    assert!(!s.is_empty() && s.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-'));
    s
}
fn families(source: &str) -> BTreeMap<&str, &str> {
    let open = "  const families = Object.freeze({\n";
    let end = "  });\n  const subjects";
    let entries = &source[at(source, open)+open.len()..at(source,end)];
    let mut out = BTreeMap::new();
    for pair in entries.split(',') {
        let (slug, group) = pair.trim().strip_prefix('\'').unwrap().strip_suffix('\'').unwrap()
            .split_once("': '").unwrap();
        assert!(out.insert(token(slug), token(group)).is_none(), "duplicate {slug}");
    }
    out
}
fn context(source: &str, slug: &str, family: &str) -> Vec<Span> {
    let header = "  const families = Object.freeze({\n";
    let end = "  });\n  const subjects";
    let key = format!("'{slug}': '{family}'");
    let index = at(source,&key);
    let mut spans = vec![(0,at(source,header)+header.len()),(index,index+key.len())];
    let mut previous = at(source,end)-1;
    for section in ["reasons","sequence"] {
        let marker = format!("  const {section} = {{\n");
        let start = at(source,&marker)+marker.len();
        let stop = start+source[start..].find("\n  };").unwrap();
        let part = &source[start..stop];
        let a = at(part,&format!("    {family}: [\n"));
        let b = a+part[a..].find("\n    ]").unwrap()+"\n    ]".len();
        assert_eq!(part[a..b].lines().count(),12,"{section}: {family} must have ten steps");
        spans.extend([(previous,start),(start+a,start+b)]);
        previous = stop;
    }
    spans.push((previous,source.len()));
    spans
}

// Include the closure prelude shared by all functions, exactly one handler,
// its local helpers, then the IIFE footer. JS registration goes before the footer.
fn priority<'a>(source: &str, slug: &str, family: &'a str) -> (&'static str, &'a str, Vec<Span>) {
    let (file, handler, first, start, stop) = match family {
        "annual" => (HEALTH,"worldbank","const wb = [","const coverageSets = {","function nhs("),
        "nhs" => (HEALTH,"nhs","const wb = [","function nhs(","function cdc("),
        "surveillance" => (HEALTH,"cdc","const wb = [","function cdc(","function reference("),
        "burden" => (HEALTH,"reference","const wb = [","function reference(","function outbreak("),
        "outbreak" => (HEALTH,"outbreak","const wb = [","function outbreak(","wb.forEach("),
        "riverNetwork"|"riverChain" => (HAZARDS,"river","function river(","function river(","function local("),
        "local" => (HAZARDS,"local","function river(","function local(","function earthquake("),
        "quake" => (HAZARDS,"earthquake","function river(","function earthquake(","R.registerPrioritizer("),
        "restroom" => (TOOLS,"restroom","function restroom(","function restroom(","function grid("),
        "grid" => (TOOLS,"grid","function restroom(","function grid(","function market("),
        "market" => (TOOLS,"market","function restroom(","function market(","function agency("),
        "aid" => (TOOLS,"agency","function restroom(","function agency(","const references={"),
        "clinic" => (TOOLS,"clinic","function restroom(","function clinic(","function reference("),
        "reference" if slug=="prescription-savings" =>
            (TOOLS,"prescriptions","function restroom(","function prescriptions(","function va("),
        "reference" => (TOOLS,"reference","function restroom(","function reference(","function prescriptions("),
        "va" => (TOOLS,"va","function restroom(","function va(","function food("),
        "food" => (TOOLS,"food","function restroom(","function food(","R.registerPrioritizer('us-grid-strain'"),
        _ => panic!("unreviewed family {family}")
    };
    let line = |s:&str| format!("\n  {s}");
    let mut spans = vec![(0, at(source,&line(first))+1)];
    if file == TOOLS && handler == "reference" {
        let open = "  const references={\n";
        let a = at(source,open);
        let key = at(source,&format!("    '{slug}':{{url:"));
        let end = key+source[key..].find("\n    ]}").unwrap()+"\n    ]}".len();
        let close = at(source,"\n  };\n  function clinic(");
        spans.extend([(a,a+open.len()),(key,end),(close,close+"\n  };\n".len())]);
        assert!(source.contains("Object.keys(references).forEach(slug=>R.registerPrioritizer(slug,input=>reference(input,references[slug])))"));
    } else if file == HEALTH && matches!(handler,"cdc"|"worldbank"|"reference") {
        let names = if handler=="worldbank" {
            &source[at(source,"  const wb = [")..at(source,"  const coverageSets")]
        } else {
            source.lines().find(|l| l.contains(&format!("R.registerPrioritizer(slug, {handler})"))).unwrap()
        };
        assert!(names.contains(&format!("'{slug}'")));
        assert!(source.contains(&format!("R.registerPrioritizer(slug, {handler})")));
    } else {
        assert!(source.replace(", ",",").contains(&format!("R.registerPrioritizer('{slug}',{handler})")));
    }
    let (a,b)=between(source,&line(start),&line(stop));
    spans.push((a+1,b+1));
    let close = source.rfind("\n})(").unwrap()+1;
    spans.push((close,source.len()));
    (file,handler,spans)
}
fn category(family: &str) -> &'static str {
    match family {
        "annual"|"nhs"|"burden"|"surveillance"|"outbreak" => HEALTH,
        "riverNetwork"|"riverChain"|"local"|"quake" => HAZARDS,
        _ => TOOLS,
    }
}
fn generate() -> String {
    let sources = [CTX,HEALTH,TOOLS,HAZARDS].map(|name|(name,read(name)));
    let hashes = sources.iter().map(|(k,v)| format!("    \"{k}\": \"{}\"", digest(v))).collect::<Vec<_>>();
    let sources = BTreeMap::from(sources);
    let ctx = &sources[CTX];
    let table = families(ctx);
    assert_eq!(table.values().collect::<BTreeSet<_>>().len(),17);
    let mut rows = vec![];
    let mut saved = 0;
    let domain_len = read("domain-helpers.js").len()+1;
    let observed_len = read("observed-series.js").len()+1;
    let mut counts=[0,0];
    for (slug,family) in table {
        let adapter = read(&format!("adapters/{slug}.js"));
        let source = &sources[category(family)];
        let (file,handler,spans)=priority(source,slug,family);
        assert_eq!(file,category(family));
        let action=context(ctx,slug,family);
        let local=render(ctx,&action);
        let handlers=render(source,&spans);
        assert!(handlers.contains(&format!("function {handler}(")));
        assert!(!handlers.contains("R.registerPrioritizer("));
        assert_eq!(local.matches(&format!("    {family}: [")).count(),2);
        let target = if file==TOOLS && handler=="reference" {
            format!("input=>reference(input,references['{slug}'])")
        } else { handler.to_owned() };
        let register=format!("  R.registerPrioritizer('{slug}',{target});\n");
        let domain=adapter.contains(".domain");
        let observed=adapter.contains("observedSeries");
        counts[0]+=usize::from(domain);
        counts[1]+=usize::from(observed);
        let gain=ctx.len()+source.len()-local.len()-handlers.len()-register.len()
            +if domain{0}else{domain_len}+if observed{0}else{observed_len};
        assert!(gain>40000);
        saved+=gain;
        eprintln!("{slug}: {gain} bytes removed");
        rows.push(format!("    \"{slug}\": {{\"source\":\"{file}\",\"context\":{},\"priority\":{},\"handler\":\"{handler}\",\"domain\":{domain},\"observed\":{observed}}}",ranges(&action),ranges(&spans)));
    }
    assert_eq!(rows.len(),34);
    eprintln!("{} pages, {saved} raw JS bytes removed, {} domain consumers, {} observed consumers",rows.len(),counts[0],counts[1]);
    format!("{{\n  \"sha256\": {{\n{}\n  }},\n  \"pages\": {{\n{}\n  }}\n}}\n",hashes.join(",\n"),rows.join(",\n"))
}
fn main() {
    let args:Vec<_> = std::env::args().skip(1).collect();
    let plan=generate();
    match args.as_slice() {
        [] => print!("{plan}"),
        [flag] if flag=="--check" => assert!(read("bundle-index.json")==plan,"stale response bundle index"),
        _ => panic!("expected no arguments or --check"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn slices_are_exact() { assert_eq!(render("abΩ...", &[(0,1),(2,4)]),"aΩ"); }
    #[test] #[should_panic] fn no_overlap() { render("abcd", &[(0,2),(1,4)]); }
    #[test] #[should_panic] fn no_duplicate_anchor() { at("abc abc","abc"); }
    #[test] #[should_panic] fn no_missing_anchor() { at("abc","def"); }
    #[test] #[should_panic] fn no_reversed_order() { between("ab","b","a"); }
    #[test] fn inventory() { let a=generate(); assert_eq!(a,generate()); }
}
