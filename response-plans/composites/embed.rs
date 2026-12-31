//! Run from the repository root. Use --check to verify, --write to rebuild.
use std::{env,fs,path::Path,process::exit};
const BEGIN:&str="<!-- PDC_COMPOSITE_START -->";
const END:&str="<!-- PDC_COMPOSITE_END -->\n";
fn once(s:&str,key:&str,new:&str)->String {
    assert_eq!(s.matches(key).count(),1,"unexpected anchor {key}");
    s.replacen(key,new,1)
}
fn bind(mut s:String,slug:&str)->String {
    let bindings:&[(&str,&str)] = match slug {
        "coastal-water-resilience"=>&[
           ("window.CWR={exportPriorities:", "window.CWR={scoreInputs:()=>({water:sharedWaterContext(),analysis:publicPlanAnalysis()}),exportPriorities:")
        ],
        "resilience-telemetry"=>&[
           ("SYS={ok:true,n:cur.n,N,k,rho,","SYS={ok:true,scoreDay:cur.dates.at(-1),scoreRevision:DATA_VER,n:cur.n,N,k,rho,"),
           ("const {mat,n}=alignedReturns(asOf,T,ids);if(n<3*N){TURB=", "const {mat,n,dates}=alignedReturns(asOf,T,ids);if(n<3*N){TURB="),
           ("TURB={ok:true,n,N,series,roll,", "TURB={ok:true,scoreDay:dates.at(-1),n,N,series,roll,")
        ],
        _=>&[]
    };
    for &(previous,next) in bindings {
        if !s.contains(next){s=once(&s,previous,next);}
        assert_eq!(s.matches(next).count(),1);
    }
    s
}
// Higher scores have different meanings. Never infer direction from the name
// or reuse the status color of an upstream advisory.
fn interpretation(slug:&str)->(&'static str,&'static str) {
    match slug {
        "antimicrobial-resistance"=>("burden","Larger urgent threat share"),
        "coastal-water-resilience"=>("burden","Wider station exposure"),
        "community-resilience"=>("burden","Greater community vulnerability"),
        "food-desert-oases"=>("burden","More food access barriers"),
        "free-clinic-finder"=>("access","Better listed clinic access"),
        "global-air-pollution"=>("burden","Greater pollution burden"),
        "global-cancer"=>("burden","More reported cases and deaths"),
        "global-demographic-transition"=>("context","Older population and fewer births"),
        "global-health-atlas"=>("burden","Worse child health indicators"),
        "global-health-systems"=>("burden","Greater financing pressure"),
        "global-hiv-tb-malaria"=>("burden","Higher disease indicator ranks"),
        "global-immunization"=>("burden","Larger vaccine coverage gaps"),
        "global-maternal-child-health"=>("burden","Higher maternal and newborn mortality"),
        "global-mental-health"=>("burden","Higher suicide mortality"),
        "global-ncd-burden"=>("burden","Higher mortality risk or tobacco use"),
        "global-ntds"=>("context","More complete documentation"),
        "global-nutrition"=>("burden","More undernutrition"),
        "global-outbreak-tracker"=>("burden","More reported cases and deaths"),
        "global-road-safety"=>("burden","Higher road death rates"),
        "global-wash"=>("burden","Larger water and sanitation gaps"),
        "human-trafficking"=>("context","More contact options listed"),
        "medical-cost-abroad"=>("burden","Higher estimated trip cost"),
        "medical-debt-assistant"=>("progress","More questions answered"),
        "nhs-scotland-strain"=>("burden","Greater hospital strain"),
        "prescription-savings"=>("access","Greater generic price advantage"),
        "public-bathroom-finder"=>("access","More documented restroom access"),
        "quake-consequence"=>("burden","Higher chance of crossing loss thresholds"),
        "resilience-telemetry"=>("burden","Greater market stress"),
        "river-flood-network"=>("burden","More network flood activity"),
        "river-flood-propagation"=>("burden","More corridor flood activity"),
        "us-grid-strain"=>("burden","Greater grid pressure"),
        "us-local-hazards"=>("burden","More active hazard signals"),
        "us-overdose-surveillance"=>("burden","Higher death count rank or synthetic opioid share"),
        "us-respiratory-surveillance"=>("burden","Higher wastewater activity"),
        "usaid-consequence"=>("burden","Larger funding cuts"),
        "va-strain"=>("burden","Greater simulated strain"),
        _=>panic!("Missing score interpretation for {slug}"),
    }
}
fn main() {
    let args=env::args().collect::<Vec<_>>();
    if args.len()!=2||!matches!(args[1].as_str(),"--check"|"--write"){exit(64)}
    let src=Path::new("response-plans/composites");
    let load=|name:&str|fs::read_to_string(src.join(name)).unwrap();
    let shell=once(&load("display.js"),"__STYLE__",load("layout.css").trim());
    let shell=once(&shell,"__KERNEL__",load("engine.b64").trim());
    let mut updates=vec![];
    let mut count=0;
    for entry in fs::read_dir("consoles").unwrap(){
        let dir=entry.unwrap().path(); let path=dir.join("index.html");
        if !path.is_file(){continue}
        let slug=dir.file_name().unwrap().to_str().unwrap();
        assert!(slug.bytes().all(|c|c.is_ascii_lowercase()||c==b'-'||c.is_ascii_digit()));
        let input=load(&format!("inputs/{slug}.js"));
        let (tone,direction)=interpretation(slug);
        let script=once(&once(&shell,"__TONE__",tone),"__DIRECTION__",direction);
        let shared=if input.contains("return readAnnual("){load("annual.js")}else{String::new()};
        let script=once(&script,"__ANNUAL__",shared.trim());
        let script=once(&once(&script,"__SLUG__",slug),"__INPUT__",input.trim());
        assert!(!script.to_ascii_lowercase().contains("</script")&&!script.contains('—'),"{slug}");
        let old=fs::read_to_string(&path).unwrap();
        let mut out=bind(old.clone(),slug);
        let n=out.matches(BEGIN).count();
        assert!(n<=1 && n==out.matches(END).count());
        if n==1{
            let at=out.find(BEGIN).unwrap();let end=out.find(END).unwrap()+END.len();
            out.replace_range(at..end,"");
        }
        let before="<!-- CONSOLE_RESPONSE_ADAPTER_START -->";
        let anchor=if out.contains(before){before}else{"</body>"};
        let block=format!("{BEGIN}\n<script>\n{script}\n</script>\n{END}{anchor}");
        out=once(&out,anchor,&block);
        count+=1;
        if out!=old{updates.push((path,out))}
    }
    assert_eq!(count,36);
    assert_eq!(fs::read_dir(src.join("inputs")).unwrap().flatten().filter(|s|s.path().extension().is_some_and(|x|x=="js")).count(),count);
    println!("Checked {count} consoles. {} different.",updates.len());
    if args[1]=="--check"&&!updates.is_empty(){exit(1)}
    for (path,text) in updates {fs::write(path,text).unwrap()}
}
