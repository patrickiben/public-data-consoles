// Read only the host's existing state. No network, storage or form submission.
// Health pages build their primary workspace during DOMContentLoaded.
document.addEventListener('DOMContentLoaded',function(){
  'use strict';
  const slug='__SLUG__';
  const bytes='__KERNEL__';
__ANNUAL__
  __INPUT__
  const host=document.createElement('div');
  host.id='console-composite';
  const title=document.querySelector('h1');
  const anchor=slug==='human-trafficking'?document.getElementById('help'):
    slug==='resilience-telemetry'?document.querySelector('#pagetabs'):
    slug==='coastal-water-resilience'?document.querySelector('.feedbar'):
    document.querySelector('.pdFrame > .pdStatus')||title?.closest('header')||document.querySelector('header');
  if(!anchor)return;
  anchor.after(host);
  const view=host.attachShadow({mode:'open'});
  view.innerHTML=`<style>__STYLE__</style>
  <section aria-labelledby="name">
    <details>
      <summary>
        <span class="dial">
          <svg aria-hidden="true" viewBox="0 0 80 80" fill="none" stroke-width="5">
            <circle cx="40" cy="40" r="36" stroke="var(--track)"/>
            <circle id="arc" cx="40" cy="40" r="36" stroke="var(--fill)" pathLength="100" stroke-dasharray="0 100"/>
          </svg>
          <strong id="score">–</strong><span id="outof">of 100</span>
        </span>
        <span class="intro">
          <span class="tag" id="tag">Experimental composite</span>
          <strong id="name" class="name">Overall reading</strong>
          <span class="scope" id="scope"></span>
          <span id="direction" hidden>Higher score · __DIRECTION__</span>
        </span>
        <span class="detail"><span class="hint" id="hint"></span><span class="driver" id="driver"></span></span>
        <span class="more">Breakdown</span>
      </summary>
      <div class="inside">
        <strong id="limit"></strong>
        <label hidden><input type="checkbox" id="compare">Try weights based on variation and correlation</label>
        <div class="note" id="reference" role="status"></div>
        <ul id="rows"></ul>
        <p class="note" id="method"></p>
        <div class="source"><a href="https://github.com/patrickiben/public-data-consoles/tree/main/response-plans/composites" rel="noreferrer">Calculation guide</a>
        <a href="https://github.com/patrickiben/crt-design-demo#what-changed-in-the-december-2026-rework" rel="noreferrer">Spatial CRT study</a></div>
      </div>
    </details>
    <div class="context" hidden>
      <div id="tools"></div>
      <span id="caption"></span>
    </div>
    <span class="announce" role="status" aria-atomic="true"></span>
  </section>`;
  const el=id=>view.getElementById(id);
  function theme(){
    host.toggleAttribute('data-night',document.documentElement.matches('.dark,.annual-dark,[data-pd=dark],[data-pdc=dark],[data-theme=dark]')||
      document.body.matches('.dark,[data-theme=dark]'));
  }
  const mode=new MutationObserver(theme);
  for(const node of [document.documentElement,document.body])mode.observe(node,{attributes:true,attributeFilter:['class','data-pd','data-pdc','data-theme']});
  theme();
  const fmt=new Intl.NumberFormat('en-US',{maximumFractionDigits:4});
  const fixed=x=>x.toFixed(1);
  function calculate(rows,alt){
    if(!kernel||rows.length<2||rows.length>12||new Set(rows.map(r=>r.label)).size!==rows.length)return null;
    const data=new Float64Array(kernel.memory.buffer,kernel.buffer(),1034*rows.length);
    for(let i=0;i<rows.length;i++){
      const r=rows[i],p=r.peers,base=i*1034;
      if(!r.label||!Number.isFinite(r.value)||!Number.isFinite(r.weight??1))return null;
      if(p!=null){
        if(!Array.isArray(p)||p.length<3||p.length>1024||!p.every(Number.isFinite))return null;
      }else if(!Number.isFinite(r.min)||!Number.isFinite(r.max))return null;
      data.set([r.value,r.min,r.max,r.reverse?1:0,r.weight??1,p?.length??0],base);
      if(p)data.set(p,base+10);
    }
    const total=kernel.score(rows.length,alt?1:0);
    if(!Number.isFinite(total))return null;
    return {total,items:rows.map((r,i)=>Array.from(data.subarray(i*1034+6,i*1034+10)))};
  }
  function item(parent,tag,copy,cls){
    const e=document.createElement(tag);
    if(cls)e.className=cls;
    e.textContent=copy;parent.append(e);return e;
  }
  let kernel=null,unavailable=false,queued=false,stamp='',seen='',watched=[];
  const changes=new MutationObserver(queue);
  const compare=el('compare');
  const tools=el('tools');
  const caption=el('caption');
  // The original controls remain authoritative. Only dispatch an explicit
  // visitor selection. Never auto-select an alternative when data arrive.
  const mirrors={
    'va-strain':['Training scenario','#scen'],
    'nhs-scotland-strain':['Pressure scenario','#scen'],
    'us-overdose-surveillance':['Jurisdiction','.pdChart .pdRow'],
    'us-respiratory-surveillance':['Reporting area','.pdChart .pdRow'],
    'global-cancer':['Cancer site','.pdChart .pdRow'],
    'global-outbreak-tracker':['Country','.pdChart .pdRow'],
    'us-grid-strain':['Balancing authority','#lead .row2[data-c]'],
    'river-flood-network':['Network gauge','#gauge-pick'],
    'river-flood-propagation':['Corridor gauge','#gauge-pick'],
    'quake-consequence':['Earthquake','#evsel']
  }[slug];
  const jump={
    'community-resilience':['Find a community','#rs-q'],
    'food-desert-oases':['Find a tract','#q'],
    'free-clinic-finder':['Find clinics','#q'],
    'public-bathroom-finder':['Find restrooms','#q'],
    'prescription-savings':['Search medications','#q'],
    'medical-cost-abroad':['Choose a procedure','#proc'],
    'medical-debt-assistant':['Review questions','.q[data-q="who"] .opt'],
    'antimicrobial-resistance':['Review US threats','#threats-us > summary'],
    'global-ntds':['Filter conditions','.pdSearch'],
    'us-local-hazards':['Find a location','#q'],
    'resilience-telemetry':['Open backtest','#modeseg [data-mode="backtest"]'],
    'usaid-consequence':['Review recipients','#ctrybars']
  }[slug];
  let align=()=>{};
  if(typeof setupControls==='function'){
    setupControls(tools,queue);
    align=syncControls;
  }else if(mirrors){
    const [name,selector]=mirrors;
    const wrap=item(tools,'label',name);
    const menu=item(wrap,'select','');
    menu.id='score-select';
    const options=()=>{
      const first=document.querySelector(selector);
      if(first?.options)return Array.from(first.options,o=>({
        value:o.value,label:slug==='quake-consequence'?
          (o.text.includes(' · ')?o.text.split(' · ')[0]+' · '+o.text.split(' · ')[2]+' · '+o.value.slice(-4):'Checking events'):
          selector==='#gauge-pick'?o.value||'No gauges available':o.value==='none'?'Baseline':o.text.split(' (')[0],
        selected:o.selected,disabled:o.disabled||first.disabled,apply(){
          first.value=o.value;
          first.dispatchEvent(new Event('change',{bubbles:true}));
        }
      }));
      return Array.from(document.querySelectorAll(selector)).filter(b=>!b.hidden).map(b=>{
        const label=b.dataset.c||b.querySelector('.pdName')?.firstChild?.textContent?.trim();
        return {value:label,label,disabled:b.disabled,selected:b.getAttribute('aria-pressed')==='true',apply:()=>b.click()};
      }).filter(o=>o.label);
    };
    menu.addEventListener('change',()=>{
      const choice=options().find(o=>o.value===menu.value);
      if(choice&&!choice.disabled&&!choice.selected){
        choice.apply();
        if(slug==='us-grid-strain')host.scrollIntoView({block:'center',behavior:'instant'});
        if(view.activeElement!==menu)menu.focus({preventScroll:true});
      }
      queue();
    });
    align=()=>{
      const entries=options();
      const selected=entries.find(o=>o.selected)?.value;
      if(selected==null)entries.unshift({value:'',label:entries.length?'Choose a record':'No records available',disabled:true});
      wrap.hidden=!entries.some(o=>!o.disabled&&o.value);
      if(menu.options.length!==entries.length||entries.some((o,i)=>menu.options[i].value!==o.value||menu.options[i].text!==o.label||menu.options[i].disabled!==!!o.disabled)){
        menu.replaceChildren(...entries.map(o=>{
          const opt=new Option(o.label,o.value);opt.disabled=!!o.disabled;return opt;
        }));
      }
      menu.disabled=!entries.some(o=>!o.disabled);
      if(menu.value!==(selected||''))menu.value=selected||'';
    };
  }else if(jump){
    const button=item(tools,'button',jump[0]);button.type='button';
    button.addEventListener('click',()=>{
      let target=document.querySelector(jump[1]);
      if(slug==='resilience-telemetry'&&target){
        target.click();
        target=document.getElementById('scrub');
      }
      if(!target)return;
      for(let p=target.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;
      if(target.tabIndex<0&&!target.hasAttribute('tabindex'))target.tabIndex=-1;
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'center'});
    });
    align=()=>{button.hidden=!document.querySelector(jump[1]);};
  }
  function show(app){
    align(app);
    const rows=Array.isArray(app.rows)?app.rows:[];
    const base=app.blocked?null:calculate(rows,false);
    const other=base&&app.paired===true?calculate(rows,true):null;
    if(!other)compare.checked=false;
    const result=compare.checked?other:base;
    const fingerprint=JSON.stringify([app.title,app.scope,tools.firstElementChild?.hidden,app.caption,app.message,app.limit,app.meaning,unavailable,!!kernel,compare.checked,base,other,rows.map(r=>[r.label,r.value,r.unit,r.note,r.min,r.max,r.peers?.length,r.reverse])]);
    if(fingerprint===stamp)return;
    stamp=fingerprint;
    host.dataset.tone=result?'__TONE__':'missing';
    host.style.setProperty('--amount',result?result.total+'%':'0%');
    el('direction').hidden=!result;
    caption.textContent=app.caption||'';
    caption.parentElement.hidden=!caption.textContent&&!tools.querySelector(':scope > :not([hidden])');
    el('name').textContent=app.title;
    el('tag').textContent=compare.checked?'Experimental · alternative weights':'Experimental composite';
    el('scope').textContent=app.scope||'';
    el('score').textContent=result?fixed(result.total):'–';
    el('outof').textContent=result?'of 100':'No score';
    el('arc').setAttribute('stroke-dasharray',(result?result.total:0)+' 100');
    el('hint').textContent=result?app.meaning:unavailable?'The calculation needs WebAssembly. The source panels remain available.':
      !kernel?'Preparing the local calculation.':!app.blocked&&rows.length>=2?'The selected values or comparison group cannot support a score.':app.message||'The full set of comparable inputs is unavailable.';
    el('limit').textContent=app.limit||'';
    compare.parentElement.hidden=!other;
    el('reference').textContent=other?'Default '+fixed(base.total)+' · Alternative '+fixed(other.total)+'. The alternative gives more weight to measures with distinct patterns and greater variation across the same peers.':'';
    el('driver').textContent='';
    if(result){
      const top=result.items.reduce((a,r,i)=>r[2]>result.items[a][2]?i:a,0);
      const tie=result.items.filter(r=>fixed(r[2])===fixed(result.items[top][2])).length>1;
      el('driver').textContent=result.total===0?'No component adds points':tie?'Joint leaders · '+fixed(result.items[top][2])+' points each':(rows[top].driver||rows[top].label)+' · '+fixed(result.items[top][2])+' points';
    }
    if(result&&rows.every(r=>r.above)){
      el('driver').textContent=rows.map((r,i)=>r.above+' · '+fixed(result.items[i][0])+'%').join(' · ');
    }
    const spoken=app.title+'. '+(app.scope||'')+'. '+(result?
      fixed(result.total)+' of 100. '+el('direction').textContent:'No score. '+el('hint').textContent);
    const live=view.querySelector('.announce');
    if(live.textContent!==spoken)live.textContent=spoken;
    const list=el('rows'); list.replaceChildren();list.hidden=!rows.length;
    rows.forEach((r,i)=>{
      const li=item(list,'li','');
      item(li,'strong',r.label);
      const raw=Number.isFinite(r.value)?fmt.format(r.value)+' '+(r.unit||''):'Missing';
      const basis=r.peers?'Rank among '+r.peers.length:r.min!=null&&r.max!=null?'Scale '+fmt.format(r.min)+' to '+fmt.format(r.max):'';
      item(li,'small',raw+(basis?' · '+basis:'')+(r.reverse?' · Lower values add more points':''));
      if(result){
        const [points,weight,part,without]=result.items[i];
        const track=item(li,'span','','track');track.setAttribute('aria-hidden','true');
        track.style.setProperty('--amount',points+'%');
        item(track,'i','').style.width=points+'%';
        item(li,'b',fixed(part)+' points · '+fixed(weight)+'% weight');
        item(li,'small',fixed(points)+' of 100 before weighting');
        item(li,'span','Without this measure · '+fixed(without),'omit');
      }
      if(r.note)item(li,'small',r.note);
    });
    el('method').textContent=(rows.some(r=>r.peers)?'Rank uses the share of other observations below the selected value, counting ties by half. ':'')+
      'Each measure runs from 0 to 100 after scaling. Weights sum to 100% before rounding. The omission check redistributes the remaining weights proportionally. Missing required inputs stop the score. Compare only the same scope and inputs.';
  }
  function update(){
    queued=false;
    if(document.hidden)return;
    try {
      const app=read();
      const selectors=[...(app.watch||[]),...(mirrors?[mirrors[1].split(' ')[0]]:[])];
      const nodes=selectors.flatMap(q=>Array.from(document.querySelectorAll(q))).filter(n=>!n.contains(host));
      const key=JSON.stringify(selectors);
      if(key!==seen||nodes.length!==watched.length||nodes.some((n,i)=>n!==watched[i])){
        changes.disconnect();seen=key;watched=nodes;
        nodes.forEach(n=>changes.observe(n,{childList:true,characterData:true,subtree:true}));
      }
      show(app);
    }catch{
      show({title:'Overall reading',message:'Waiting for the selected records. See the source panels for details.',rows:[]});
    }
  }
  function queue(){
    if(!queued){queued=true;requestAnimationFrame(update)}
  }
  view.querySelector('details').addEventListener('toggle',queue);
  compare.addEventListener('change',update);
  for(const type of ['input','change','click','reset','visibilitychange'])document.addEventListener(type,queue,true);
  window.addEventListener('pageshow',queue);
  setInterval(queue,60000);
  queue();
  async function prepare(){
    try{
      const source=Uint8Array.from(atob(bytes),c=>c.charCodeAt(0));
      const {instance}=await WebAssembly.instantiate(source,{env:{log:Math.log,sqrt:Math.sqrt,cbrt:Math.cbrt}});
      kernel=instance.exports;
    }catch{unavailable=true}
    queue();
  }
  requestAnimationFrame(()=>setTimeout(prepare,0));
},{once:true});
