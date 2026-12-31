//! Generate the reflowable guide, plain text and EPUB 3 downloads from reviewed console rows.
//! Run from the repo root with --check or --write after compiling with Rust 2021.
use std::{collections::{BTreeMap,BTreeSet}, env,fs,fmt::Write,path::Path,process::exit};

const SOURCE:&str="response-plans/residents";
const OUT:&str="resident-guide";
const SITE:&str="https://patrickiben.github.io/public-data-consoles/";
const NAME:&str="Resident guide";
fn esc(t:&str)->String{t.replace('&',"&amp;").replace('<',"&lt;").replace('>',"&gt;").replace('"',"&quot;")}
fn read(path:&str)->String{
    let f=Path::new(path);
    assert!(f.is_file()&&!f.is_symlink(),"{path}");
    fs::read_to_string(f).unwrap()
}
// Short files begin at the first action. The full answer includes the question
// and explanation. Neither playback path depends on seeking the long track.
fn recording(slug:&str,key:&str)->String {
    let src=format!("audio/{slug}-{key}.mp3");
    let file=fs::symlink_metadata(format!("{OUT}/{src}")).unwrap();
    assert!(file.is_file() && file.len()>0);
    src
}
fn clip(src:&str,what:&str,context:&str,style:&str)->String {
    format!(r#"<div class="clip" data-what="{what}" data-context="{context}">
<button hidden type="button" class="playClip{style}" aria-label="Play {what}. {context}">Play {what}</button>
<a class="openClip" href="{src}" aria-label="Listen to {what}. {context}">Listen to {what}</a>
<button hidden type="button" class="restart" aria-label="Restart {what}. {context}">Restart</button>
<div role="status" class="clipStatus"></div>
</div>"#)
}
struct Chapter{slug:String, title:String, html:String, text:String, ebook:String}
fn chapter(group:&str,slug:&str,title:&str,page:usize,first:Option<&str>)->Chapter {
    let heading=esc(title);
    let audio=read(&format!("scripts/guide/audio/{slug}.txt"));
    let mut times=audio.trim_end().split(',').map(|s|s.parse::<f64>().unwrap()).collect::<Vec<_>>();
    let duration=times.pop().unwrap();
    assert!(times.len()==11&&times[0]==0.0&&times.windows(2).all(|t|t[0]<t[1]));
    assert!(duration.is_finite()&&duration>times[10]&&duration<3600.0);
    assert!(fs::metadata(format!("{OUT}/audio/{slug}.mp3")).unwrap().len()>0);
    let (minutes,seconds)=(duration.round() as u32/60,duration.round() as u32%60);
    let mut options=String::new();
    for (number,time) in times.iter().enumerate().skip(1) {
        write!(options,r#"<option value="{time:.3}">{number}</option>"#).unwrap();
    }
    let url=format!("{SITE}consoles/{slug}/");
    let mut html=format!(r##"<section class="topic" id="{slug}" aria-labelledby="title-{slug}" tabindex="-1">
<div class="topicNav"><a href="#topics">All 36 topics</a><a href="../consoles/{slug}/index.html">Open console</a></div>
<h1 id="title-{slug}">{heading}</h1>"##);
    let mut text=format!("{title}\n{group} · Public Data Consoles · December 2026\n\n");
    let mut ebook=format!("<h1>{heading}</h1>\n");
    if let Some(s)=first{
        let note=format!("<p class=\"urgent\"><strong>{}</strong></p>\n",esc(s));
        html.push_str(&note);ebook.push_str(&note);text.push_str(&format!("{s}\n\n"));
    }
    if first.is_some(){
        let src=recording(slug,"safety");
        let safety=clip(&src,"safety steps",&heading," primary");
        writeln!(html,r#"<div class="row quick">{safety}
<a download href="{src}" aria-label="Download MP3 for safety steps. {heading}">Download MP3</a></div>"#).unwrap();
    }
    write!(html,r#"
<p class="audioHelp enhance" hidden>Play the steps or the full answer under each question. Audio stops after one clip.</p>
<details class="enhance chooser" hidden><summary>Find a question</summary>"#).unwrap();
    let formats=format!(r#"<div class="formats" tabindex="-1" role="group" aria-label="Full audio and downloads">
<details class="continuous"><summary>Listen to all 10 questions · {minutes} min {seconds:02} sec</summary>
<div class="listen" role="group" aria-label="Audio guide for {heading}">
<div class="row audioTitle"><strong>Continuous audio</strong>
<a href="audio/{slug}.mp3" download>Download full MP3</a></div>
<audio controls preload="none" aria-label="Listen to {heading}" src="audio/{slug}.mp3"></audio>
<div class="enhance audioOptions" hidden>
<label>Start at question<select class="from"><option value="0">Intro</option>{options}</select></label>
<button type="button" class="playFrom">Play from here</button>
</div>
<p role="status" class="audioStatus"></p>
</div>
</details>
<div class="row actions"><a class="primary" href="{slug}.pdf" download>Download PDF · 3 pages</a>
<a href="resident-guide.pdf#page={page}">Full PDF · page {page}</a></div>
<details class="more"><summary>Plain text, ebook and print</summary>
<div class="row"><a href="{slug}.txt" download>Plain text</a><a href="{slug}.epub" download>Ebook (EPUB)</a><button type="button" class="enhance large" hidden>Print in large type</button></div>
<p>Use an ebook reader to change the type or listen to the text. Printing includes all ten questions.</p></details>
</div>"#);
    let mut cards=String::new();
    let raw=read(&format!("{SOURCE}/{slug}.tsv"));
    assert_eq!(raw.lines().count(),10);
    for (i,row) in raw.lines().enumerate(){
        let fields=row.split('\t').collect::<Vec<_>>();
        let [n,q,meaning,step,next,label,href]=fields.as_slice() else{panic!("Invalid row in {slug}")};
        assert_eq!(n.parse::<usize>().unwrap(),i+1);
        assert!(href.starts_with("https://")&&fields.iter().all(|s|!s.is_empty()&&!s.chars().any(char::is_control)));
        let [q1,m,a,b,l,h]=[q,meaning,step,next,label,href].map(|s|esc(s));
        let mut body=format!("<p>{m}</p><ol><li>{a}</li><li>{b}</li></ol>");
        // Keep a phone number together whenever the reading column is wide enough.
        for phone in ["1-800-662-4357","1-866-348-6479","1-877-839-2675","1-877-842-6273","1-888-373-7888","727-464-4333","0300 123 1236"] {
            if body.contains(phone) {
                body=body.replace(phone,&format!(r#"<span class="phone">{phone}</span>"#));
            }
        }
        writeln!(html,r#"<button type="button">{n}. {q1}</button>"#).unwrap();
        let answer_src=recording(slug,&format!("q{:02}",i+1));
        let steps_src=recording(slug,&format!("q{:02}-steps",i+1));
        let player=clip(&answer_src,&format!("answer {n}"),&q1,"");
        let steps=clip(&steps_src,"steps",&format!("Question {n}. {q1}")," primary");
        writeln!(cards,r#"<article aria-labelledby="q-{slug}-{n}"><h2 tabindex="-1" id="q-{slug}-{n}"><span class="count">Question {n} of 10</span> {q1}</h2>
<div class="row pair">{steps}{player}</div>
{body}<a href="{h}" rel="noreferrer">{l}</a>
<details class="offline"><summary>Download audio for question {n}</summary>
<div class="row"><a download href="{steps_src}" aria-label="Steps MP3. Question {n}. {q1}">Steps MP3</a>
<a download href="{answer_src}" aria-label="Answer MP3. Question {n}. {q1}">Answer MP3</a></div>
</details></article>"#).unwrap();
        writeln!(text,"Question {n} of 10. {q}\n{meaning}\n\n1. {step}\n2. {next}\n\n{label}\n{href}\n").unwrap();
        writeln!(ebook,r#"<section><h2>{n}. {q1}</h2>{body}<p><a href="{h}">{l}</a></p></section>"#).unwrap();
    }
    writeln!(html,r##"</details>
<div class="clipTools row">
<div class="enhance pace" hidden><label>Speed<select class="rate"><option value="0.75">0.75×</option><option value="1" selected>1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option></select></label></div>
<button hidden type="button" class="enhance goFormats">Full audio and downloads</button>
</div>
{cards}<div class="pager row" hidden><button type="button" class="previous">Previous question</button>
<button type="button" class="next">Next question</button><button type="button" class="showAll">Show all 10</button></div>
{formats}
<div class="foot"><a href="#topics">All topics</a><button type="button" class="enhance back" hidden>Back to reading options</button></div>
</section>"##).unwrap();
    writeln!(text,"Open the console\n{url}\nAll topics\n{SITE}resident-guide/").unwrap();
    write!(ebook,r#"<p><a href="{url}">Open the console for {heading}</a></p><p><a href="{SITE}resident-guide/">All topics online</a></p>"#).unwrap();
    Chapter{slug:slug.into(),title:title.into(),html,text,ebook}
}

// EPUB requires an uncompressed mimetype at the start of the ZIP container.
// Stored entries keep the archive reproducible without depending on a host zip utility.
fn word(v:&mut Vec<u8>,x:usize){v.extend(u16::try_from(x).unwrap().to_le_bytes());}
fn num(v:&mut Vec<u8>,x:usize){v.extend(u32::try_from(x).unwrap().to_le_bytes());}
fn archive(files:Vec<(String,String)>)->Vec<u8>{
    let mut out=Vec::new();
    let mut directory=Vec::new();
    let count=files.len();
    for (name,body) in files {
        let mut crc=u32::MAX;
        for b in body.bytes(){
            crc^=u32::from(b);
            for _ in 0..8 {crc=(crc>>1)^if crc&1==1{0xedb88320}else{0};}
        }
        let mut header=vec![];
        for x in [20,0,0,0,33]{ word(&mut header,x); }
        header.extend((!crc).to_le_bytes());
        num(&mut header,body.len());num(&mut header,body.len());word(&mut header,name.len());word(&mut header,0);
        num(&mut directory,0x02014b50);word(&mut directory,20);
        directory.extend(&header);directory.extend([0;10]);
        num(&mut directory,out.len());directory.extend(name.bytes());
        num(&mut out,0x04034b50);out.extend(&header);out.extend(name.bytes());out.extend(body.bytes());
    }
    let start=out.len();out.extend(&directory);
    num(&mut out,0x06054b50);num(&mut out,0);
    word(&mut out,count);word(&mut out,count);num(&mut out,directory.len());num(&mut out,start);word(&mut out,0);
    out
}
fn xhtml(title:&str,body:&str)->String{
    format!(r#"<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en" xml:lang="en"><head><title>{title}</title></head><body>{body}</body></html>"#)
}
fn epub(id:&str,title:&str,items:&[Chapter])->Vec<u8>{
    let mut files=vec![("mimetype".into(),"application/epub+zip".into()),("META-INF/container.xml".into(),
    r#"<?xml version="1.0" encoding="UTF-8"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>"#.into())];
    let mut manifest=String::new();let mut spine=String::new();let mut toc=String::new();
    for item in items{
        let s=&item.slug;let t=esc(&item.title);
        files.push((format!("{s}.xhtml"),xhtml(&t,&item.ebook)));
        write!(toc,r#"<li><a href="{s}.xhtml">{t}</a></li>"#).unwrap();
        write!(manifest,r#"<item id="{s}" href="{s}.xhtml" media-type="application/xhtml+xml"/>"#).unwrap();
        write!(spine,r#"<itemref idref="{s}"/>"#).unwrap();
    }
    let t=esc(title);
    files.push(("contents.xhtml".into(),xhtml(&t,&format!(r#"<h1>{t}</h1><p>Public Data Consoles · December 2026</p><p>In immediate danger, contact local emergency services as soon as it is safe. Follow current official instructions. This guide contains no live alerts or service availability.</p><nav epub:type="toc"><h2>Contents</h2><ol>{toc}</ol></nav>"#))));
    files.push(("book.opf".into(),format!(r#"<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="book" xml:lang="en">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="book">{SITE}resident-guide/{id}.epub</dc:identifier><dc:title>{t}</dc:title>
<dc:language>en</dc:language><dc:creator>Patrick Iben</dc:creator>
<meta property="dcterms:modified">2026-12-31T00:00:00Z</meta>
<meta property="schema:accessMode">textual</meta><meta property="schema:accessModeSufficient">textual</meta>
<meta property="schema:accessibilityFeature">structuralNavigation</meta>
<meta property="schema:accessibilityFeature">tableOfContents</meta>
<meta property="schema:accessibilityHazard">none</meta></metadata>
<manifest><item id="toc" href="contents.xhtml" media-type="application/xhtml+xml" properties="nav"/>{manifest}</manifest>
<spine><itemref idref="toc"/>{spine}</spine></package>"#)));
    archive(files)
}
fn main(){
    let write=match env::args().skip(1).collect::<Vec<_>>().as_slice(){
        [a] if a=="--write"=>true,[a] if a=="--check"=>false,
        _=>{eprintln!("Expected --write or --check");exit(64)}
    };
    let order=read("scripts/guide/topics.tsv");
    let notes=read(&format!("{SOURCE}/priority.txt"));
    let mut priority=BTreeMap::new();
    for row in notes.lines(){let (s,n)=row.split_once('\t').unwrap();assert!(priority.insert(s,n).is_none());}
    assert_eq!(priority.len(),10);
    let mut seen=BTreeSet::new();
    let mut chapters=vec![];let mut groups=String::new();let mut last="";
    for (i,row) in order.lines().enumerate(){
        let cols=row.split('\t').collect::<Vec<_>>();
        let [group,slug,title,page]=cols.as_slice() else{panic!("Missing topic")};
        assert!(slug.bytes().all(|b|b.is_ascii_lowercase()||b.is_ascii_digit()||b==b'-')&&!slug.is_empty()&&seen.insert(slug.to_string()));
        let start=page.parse().unwrap();assert_eq!(start,2+3*i);
        let chapter=chapter(group,slug,title,start,priority.remove(slug));
        if *group!=last{
            if !last.is_empty(){groups.push_str("</div>\n");}
            write!(groups,"<div><h2>{}</h2>\n",esc(group)).unwrap();
            last=group;
        }
        writeln!(groups,r##"<a href="#{}">{}</a>"##,slug,esc(title)).unwrap();
        chapters.push(chapter);
    }
    groups.push_str("</div>");
    assert!(priority.is_empty());assert_eq!(seen.len(),36);
    let names:BTreeSet<_>=fs::read_dir(SOURCE).unwrap().map(|f|f.unwrap().file_name().into_string().unwrap())
        .filter_map(|s|s.strip_suffix(".tsv").map(str::to_owned)).collect();
    assert_eq!(seen,names);
    let template=read("scripts/guide/template.html");
    for key in ["@TOPICS@","@DIRECTORY@"]{assert_eq!(template.matches(key).count(),1);}
    let body=chapters.iter().map(|x|x.html.as_str()).collect::<String>();
    let html=template.replace("@DIRECTORY@",&groups).replace("@TOPICS@",&body);
    let mut out=vec![("index.html".to_owned(),html.into_bytes())];
    let mut text=format!("{NAME}\nPublic Data Consoles · December 2026\n\nIn immediate danger, contact local emergency services as soon as it is safe. Follow current official instructions. This guide contains no live alerts or service availability.\n\nContents\n\n");
    for c in &chapters{
        writeln!(text,"{}",c.title).unwrap();
        out.push((format!("{}.txt",c.slug),c.text.as_bytes().to_vec()));
        out.push((format!("{}.epub",c.slug),epub(&c.slug,&c.title,std::slice::from_ref(c))));
    }
    for (i,c) in chapters.iter().enumerate(){if i>0{text.push('\n');}text.push('\n');text.push_str(&c.text);}
    out.push(("resident-guide.txt".into(),text.into_bytes()));
    out.push(("resident-guide.epub".into(),epub("resident-guide",NAME,&chapters)));
    for (file,bytes) in out {
        let p=format!("{OUT}/{file}");
        assert!(!Path::new(&p).is_symlink());
        if write {fs::write(&p,&bytes).unwrap();}
        assert!(fs::read(&p).is_ok_and(|data|data==bytes),"Check {p}");
    }
    println!("Verified 36 sections, 360 questions, 37 text files and 37 ebooks.");
}
