//! Embed only the ten reviewed questions that belong to each standalone console.
//! From the repository root, compile with rustc --edition=2021 and run --check or --write.
use std::{collections::BTreeSet, env, fs, path::{Path, PathBuf}};

const START: &str = "<!-- RESIDENT_CHECKS_START -->";
const END: &str = "<!-- RESIDENT_CHECKS_END -->\n";
const SRC: &str = "response-plans/residents";

fn read(path: &Path) -> String {
    assert!(path.is_file() && !path.is_symlink(), "Expected regular file at {}", path.display());
    fs::read_to_string(path).unwrap_or_else(|e| panic!("{}: {e}", path.display()))
}

fn resource_url(s: &str) -> bool {
    let Some(rest) = s.strip_prefix("https://") else { return false };
    let host = rest.split('/').next().unwrap_or_default();
    host.contains('.') && host.split('.').all(|label| {
        !label.is_empty() && !label.starts_with('-') && !label.ends_with('-')
            && label.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-')
    }) && host.rsplit('.').next().unwrap().bytes().all(|b| b.is_ascii_alphabetic())
        && rest.bytes().all(|b| b.is_ascii_alphanumeric() || b".-_/~%?=&+#():,".contains(&b))
        && !s.to_ascii_lowercase().contains("utm_")
}

fn encode(input: &str) -> Result<String, String> {
    let mut questions = BTreeSet::new();
    let mut actions = BTreeSet::new();
    let mut followups = BTreeSet::new();
    let mut rows = Vec::new();
    for (i, line) in input.lines().enumerate() {
        let number = i + 1;
        let cols: Vec<_> = line.split('\t').collect();
        if cols.len() != 7 || cols[0] != number.to_string() || number > 10 {
            return Err(format!("Expected check {number} with two steps and a named resource"));
        }
        let mut fields = Vec::new();
        for (&s, (min, limit)) in cols[1..6].iter().zip([(3,15), (3,32), (3,24), (3,24), (2,10)]) {
            if s.trim() != s || !(min..=limit).contains(&s.split_whitespace().count())
                || s.chars().any(|c| c.is_control() || "<>;\u{2028}\u{2029}".contains(c)) {
                return Err(format!("Check {number} needs brief plain text"));
            }
            let escaped = s.replace('\\', "\\\\").replace('"', "\\\"");
            fields.push(format!("\"{escaped}\""));
        }
        if !resource_url(cols[6]) {
            return Err(format!("Check {number} needs a public HTTPS resource"));
        }
        fields.push(format!("\"{}\"", cols[6]));
        if !cols[1].ends_with('?') || !cols[2].ends_with('.') || !cols[3].ends_with('.')
            || !cols[4].ends_with('.') || cols[3].to_lowercase() == cols[4].to_lowercase()
            || !followups.insert(cols[4].to_lowercase())
            || !questions.insert(cols[1].to_lowercase()) || !actions.insert(cols[3].to_lowercase()) {
            return Err(format!("Check {number} needs a distinct question and two steps with punctuation"));
        }
        rows.push(format!("[{}]", fields.join(",")));
    }
    if rows.len() != 10 { return Err("Expected exactly ten ordered checks".into()); }
    Ok(format!("[{}]", rows.join(",\n")))
}

fn embed(html: &str, block: &str) -> String {
    let mut base = html.to_owned();
    let count = html.matches(START).count();
    assert!(count <= 1 && count == html.matches(END).count(), "Bad resident markers");
    if let Some(start) = html.find(START) {
        let stop = html.find(END).unwrap();
        assert!(stop > start && !html[start..stop].contains("</head>"));
        base.replace_range(start..stop + END.len(), "");
    }
    let anchor = if base.contains("<!-- CONSOLE_RESPONSE_HEAD_START -->") {
        "<!-- CONSOLE_RESPONSE_HEAD_START -->"
    } else {
        "<!-- CONSOLE_METRIC_HELP_START -->"
    };
    assert_eq!(base.matches(anchor).count(), 1);
    let at = base.find(anchor).unwrap();
    assert!(at < base.find("</head>").unwrap());
    base.insert_str(at, block);
    base
}

fn names(folder: &str, pages: bool) -> BTreeSet<String> {
    let mut names = BTreeSet::new();
    for item in fs::read_dir(folder).unwrap() {
        let entry = item.unwrap();
        let path = entry.path();
        let kind = entry.file_type().unwrap();
        if pages && !kind.is_dir() { continue; }
        if !pages && path.extension().and_then(|x| x.to_str()) != Some("tsv") { continue; }
        assert!(!kind.is_symlink());
        let slug = path.file_stem().unwrap().to_str().unwrap();
        assert!(!slug.is_empty() && slug.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-'));
        assert!(names.insert(slug.to_owned()));
    }
    names
}

fn main() {
    let write = match env::args().skip(1).collect::<Vec<_>>().as_slice() {
        [arg] if arg == "--write" => true,
        [arg] if arg == "--check" => false,
        _ => panic!("Expected --check or --write"),
    };
    let slugs = names("consoles", true);
    assert_eq!(slugs.len(), 36);
    assert_eq!(slugs, names(SRC, false), "Match the active console directories exactly");
    let dir = Path::new(SRC);
    let css = read(&dir.join("reader.css"));
    let js = read(&dir.join("reader.js"));
    assert!(!css.to_lowercase().contains("</style") && !js.to_lowercase().contains("</script"));
    let priority = read(&dir.join("priority.txt"));
    let mut notices = std::collections::BTreeMap::new();
    for line in priority.lines() {
        let (slug, notice) = line.split_once('\t').expect("A console and a priority message");
        assert!(slugs.contains(slug) && !notice.trim().is_empty() && notice.ends_with('.'));
        assert!(!notice.contains(['"', '\\', '<', '>', '\u{2028}', '\u{2029}']));
        assert!(!notice.chars().any(char::is_control) && notice.split_whitespace().count() <= 36);
        assert!(notices.insert(slug, notice).is_none());
    }
    for slot in ["__SLUG__", "__ROWS__", "__PRIORITY__"] { assert_eq!(js.matches(slot).count(), 1); }
    let mut edits = Vec::new();
    let mut sets = BTreeSet::new();
    for slug in &slugs {
        let file = PathBuf::from("consoles").join(slug).join("index.html");
        let rows = encode(&read(&dir.join(format!("{slug}.tsv")))).unwrap_or_else(|e| panic!("{slug}: {e}"));
        assert!(sets.insert(rows.clone()), "Duplicate resident plan at {slug}");
        let notice = notices.get(slug.as_str()).copied().unwrap_or_default();
        let reader = js.replace("__SLUG__", slug).replace("__PRIORITY__", notice).replace("__ROWS__", &rows);
        let block = format!("{START}\n<style>\n{css}</style>\n<script>\n{reader}</script>\n{END}");
        let original = read(&file);
        let updated = embed(&original, &block);
        assert_eq!(updated, embed(&updated, &block));
        if updated != original { edits.push((file, updated)); }
    }
    if !write {
        assert!(edits.is_empty(), "Stale resident plans: {:?}", edits.iter().map(|x| &x.0).collect::<Vec<_>>());
    } else {
        for (file, text) in &edits {
            fs::write(file, text).unwrap();
            assert_eq!(&read(file), text);
        }
    }
    println!("Verified 36 resident plans, 360 questions and next steps. Updated {} pages.", edits.len());
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn reject_incomplete_unsafe_duplicate_and_misaligned_copy() {
        let valid = (1..=10).map(|n| format!("{n}\tIs group {n} included?\tThis covers one group.\tCheck group {n} today.\tCall office {n} tomorrow.\tOfficial clinic directory\thttps://example.org/clinic/{n}\n")).collect::<String>();
        assert!(encode(&valid).is_ok());
        for bad in [valid.lines().take(9).collect::<Vec<_>>().join("\n"), valid.replace("5\t", "4\t"),
                    valid.replace("Is group 1 included?", "Is group 2 included?"),
                    valid.replace("group 9 today", "group 2 today"),
                    valid.replace("Call office 2 tomorrow.", ""), valid.replace("Call office 4 tomorrow.", "Check group 4 today."),
                    valid.replace("Call office 4 tomorrow.", "Call office 5 tomorrow."),
                    valid.replace("Official clinic directory", ""), valid.replace("https:", "javascript:"),
                    valid.replace("example.org", "example.org@elsewhere.org"), valid.replace("/clinic/", "/clinic\"/"),
                    valid.replace("This", "</script>"), valid.replace("today.", ""), valid.replace("?", ".")] {
            assert!(encode(&bad).is_err());
        }
    }

    #[test]
    #[should_panic]
    fn reject_damaged_page() {
        embed(&format!("{START}<!-- CONSOLE_METRIC_HELP_START --></head>"), "new");
    }
}
