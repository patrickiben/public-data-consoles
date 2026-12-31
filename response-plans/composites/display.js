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
  host.dataset.tone='missing';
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
          <strong id="score">–</strong><span id="outof">No score</span>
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
        <div class="explanation">
          <strong>In plain language</strong>
          <p id="plain"></p>
          <p id="share"></p>
        </div>
        <button type="button" id="math" aria-expanded="false" aria-controls="technical">Show calculation details</button>
        <div id="technical" hidden>
        <strong id="limit"></strong>
        <label hidden><input type="checkbox" id="compare">Compare alternative weights</label>
        <div class="note" id="reference" role="status"></div>
        <ul id="rows"></ul>
        <p class="note" id="method"></p>
        <div class="source"><a href="https://github.com/patrickiben/public-data-consoles/tree/main/response-plans/composites" rel="noreferrer">Calculation guide</a>
        <a href="https://github.com/patrickiben/crt-design-demo#what-changed-in-the-december-2026-rework" rel="noreferrer">Spatial CRT study</a></div>
        </div>
      </div>
    </details>
    <div id="actions">
      <div><span id="step"></span><small id="basis"></small><small role="status" id="planStatus"></small></div>
      <div class="routes">
        <button type="button" id="openPlan">Open response plan</button>
        <button type="button" id="openChecks">View all 10 checks</button>
      </div>
    </div>
    <nav class="guide-links" aria-label="Resident guide">
      <a id="guideSection" href="../../resident-guide/index.html#${slug}" rel="noreferrer"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24"><path d="M2 4q5-2 10 1 5-3 10-1v16q-5-2-10 1-5-3-10-1zM12 5v16" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="2"/></svg>Read resident guide</a>
      <a id="guideDownload" href="../../resident-guide/${slug}.pdf" download="${slug}.pdf" rel="noreferrer"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24"><path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"/></svg>Download PDF · 3 pages</a>
    </nav>
    <div class="context" hidden>
      <div id="tools"></div>
      <span id="caption"></span>
    </div>
    <span class="announce" role="status" aria-atomic="true"></span>
  </section>`;
  const el=id=>view.getElementById(id);
  // Keep the current selection, audience and local checklist in the original plan.
  const outer=view.querySelector('details'), actions=el('actions');
  el('plain').textContent=plainLanguage;
  el('step').textContent=nextStep;
  el('basis').textContent=typeof planNote==='string'?planNote:'';
  outer.addEventListener('toggle',()=>{
    if(outer.open)view.querySelector('.inside').prepend(actions);
    else outer.after(actions);
  });
  el('math').addEventListener('click',()=>{
    const technical=el('technical');
    technical.hidden=!technical.hidden;
    el('math').setAttribute('aria-expanded',String(!technical.hidden));
    el('math').textContent=technical.hidden?'Show calculation details':'Hide calculation details';
  });
  // The annual plan follows the chosen indicator, whose latest observation
  // may differ from the year shared by the score's two or three inputs.
  if(typeof readAnnual==='function'){
    const plan=document.getElementById('console-response');
    const describe=()=>{
      const context=plan?.querySelector('.cr-context')?.textContent.trim();
      el('basis').textContent=context?'Plan for '+context+'. The score may use a different year.':
        'The plan uses the latest report for the selected chart indicator.';
    };
    if(plan)new MutationObserver(describe).observe(plan,{childList:true,subtree:true,characterData:true});
    describe();
  }
  const coastal=slug==='coastal-water-resilience', community=slug==='community-resilience';
  // Several charts and their planning forms have separate selectors. Match
  // an exact public name only on a deliberate visit. Never use the row index.
  function focusChoice(apply){
    const select=document.getElementById('response-public-focus');
    if(!select||!['global-cancer','global-ntds','antimicrobial-resistance'].includes(slug))return;
    const name=document.querySelector('.pdRead h3')?.textContent.trim();
    const matches=Array.from(select.options).filter(o=>o.text.trim()===name);
    const target=matches.length===1?matches[0]:null;
    const label=target?.text||select.selectedOptions[0]?.text;
    const note=(target?'Plan for ':'Separate plan for ')+(label||'the selected record')+'. '+planNote;
    if(el('basis').textContent!==note)el('basis').textContent=note;
    if(apply&&target&&!target.selected){
      select.value=target.value;
      select.dispatchEvent(new Event('change',{bubbles:true}));
    }
  }
  // Public readers get a first step in the checklist itself. Keep the
  // existing plan's official warnings, ordering, checks and export intact.
  const planner=document.getElementById(coastal?'c-check':community?'rs-plan':'console-response');
  function publicStart(){
    const selector=coastal?'#cwr-public-track':community?'#rs-track-public':'#cr-track-public';
    const start=planner.querySelector('[data-public-start]');
    const anchor=planner.querySelector(coastal?'.ch':community?'#rs-plan-title':'[data-cr-section="actions"] > summary');
    if(!anchor||planner.querySelector(selector)?.getAttribute('aria-pressed')!=='true'||
       planner.querySelector('[data-cr-priority="immediate"]')){
      start?.remove();
      return;
    }
    if(start)return;
    const note=document.createElement('p');
    note.dataset.publicStart='';
    note.style.cssText='border-inline-start:3px solid currentColor;padding-inline-start:12px;max-width:68ch;font-size:16px;line-height:1.5;overflow-wrap:anywhere';
    item(note,'strong','For the public').style.display='block';
    note.append(document.createTextNode(publicStep));
    anchor.after(note);
  }
  if(planner){
    new MutationObserver(publicStart).observe(planner,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-pressed','data-cr-priority']});
    publicStart();
  }
  let pending=0;
  function openPlan(checks){
    const attempt=++pending;
    const status=el('planStatus');
    status.textContent='';
    focusChoice(true);
    if(coastal)document.getElementById('tab-plan')?.click();
    const end=performance.now()+4000;
    function visit(){
      if(attempt!==pending)return;
      const plan=document.getElementById(coastal?'c-check':community?'rs-plan':'console-response');
      const panel=plan?.querySelector(coastal?'#cwr-ten-register':community?'[data-keep="plan-dims"]':'[data-cr-section="diagnostics"]');
      const rows=panel?.querySelectorAll(coastal?'[data-cwr-metric]':community?'[data-rs-dimension]':'[data-cr-metric]');
      const target=checks?panel?.querySelector('summary'):plan?.querySelector(coastal?'h2':community?'#rs-plan-title':'[data-cr-section="actions"] > summary');
      if(!target||rows?.length!==10){
        if(performance.now()<end){
          status.textContent='Opening the plan…';
          setTimeout(visit,100);
        }else status.textContent='The plan could not open. Check the source reports and try again.';
        return;
      }
      for(let p=target.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;
      if(!target.getClientRects().length){
        status.textContent='Open the response plan from the page menu to review these checks.';
        return;
      }
      status.textContent='';
      if(target.tagName!=='SUMMARY')target.tabIndex=-1;
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'center',behavior:'instant'});
    }
    visit();
  }
  el('openPlan').addEventListener('click',()=>openPlan(false));
  el('openChecks').addEventListener('click',()=>openPlan(true));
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
    focusChoice(false);
    const rows=Array.isArray(app.rows)?app.rows:[];
    const base=app.blocked?null:calculate(rows,false);
    const other=base&&app.paired===true?calculate(rows,true):null;
    if(!other)compare.checked=false;
    const result=compare.checked?other:base;
    const fingerprint=JSON.stringify([app.title,app.scope,tools.firstElementChild?.hidden,app.caption,app.message,app.limit,app.meaning,unavailable,!!kernel,compare.checked,base,other,rows.map(r=>[r.label,r.value,r.unit,r.note,r.min,r.max,r.peers?.length,r.reverse])]);
    if(fingerprint===stamp)return;
    stamp=fingerprint;
    host.dataset.tone=result?'__TONE__':'missing';
    const section=view.querySelector('section');
    if(result)section.dataset.band=kernel.band(Number(fixed(result.total)));
    else delete section.dataset.band;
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
    el('reference').textContent=other?'Default '+fixed(base.total)+' · Alternative '+fixed(other.total)+'. '+
      (rows.length===2?'With two measures the correlation factor cancels. Spread and concentration determine the relative weights.':
       'Alternative weights reflect spread, concentration and correlation across these same observations.')+' This sensitivity check cannot establish which weights are best.':'';
    el('driver').textContent='';
    if(result){
      const top=result.items.reduce((a,r,i)=>r[2]>result.items[a][2]?i:a,0);
      const tie=result.items.filter(r=>fixed(r[2])===fixed(result.items[top][2])).length>1;
      el('driver').textContent=result.total===0?'No component adds points':tie?'Joint leaders · '+fixed(result.items[top][2])+' points each':(rows[top].driver||rows[top].label)+' · '+fixed(result.items[top][2])+' points';
    }
    if(result&&rows.every(r=>r.above)){
      el('driver').textContent=rows.map((r,i)=>r.above+' · '+fixed(result.items[i][0])+'%').join(' · ');
    }
    const share=el('share');
    if(!result){
      share.textContent='The plan is still available. Check which information is missing before using it.';
    }else{
      const lead=result.items.reduce((a,r,i)=>r[2]>result.items[a][2]?i:a,0);
      const contribution=result.items[lead][2];
      const tie=result.items.filter(row=>fixed(row[2])===fixed(contribution)).length>1;
      const leadText=Number(fixed(contribution))===0?'The inputs add up to '+fixed(result.total)+' points.':
        tie?'Several measures tie for the largest share at '+fixed(contribution)+' points each.':
        rows[lead].label+' adds the most, contributing '+fixed(contribution)+' of the '+fixed(result.total)+' points.';
      const rankText=rows.some(r=>r.peers)?' A rank of 50 means the value is near the middle of the group. A different group can change the rank.':'';
      share.textContent=(compare.checked?'You are testing different weights. ':'')+leadText+rankText;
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
        track.dataset.band=kernel.band(Number(fixed(points)));
        item(track,'i','').style.width=points+'%';
        item(li,'b',fixed(part)+' points · '+fixed(weight)+'% weight');
        item(li,'small',fixed(points)+' of 100 before weighting');
        item(li,'span','Without this measure · '+fixed(without),'omit');
      }
      if(r.note)item(li,'small',r.note);
    });
    el('method').textContent=(rows.some(r=>r.peers)?'Rank uses the share of other observations below the selected value, counting ties by half. ':'')+
      'Each measure runs from 0 to 100 after scaling. Weights sum to 100% before rounding. The omission check redistributes the remaining weights proportionally. Missing required inputs stop the score. Compare only the same scope and inputs.'+
      (host.dataset.tone==='burden'?' Green, yellow, orange and red mark scores starting at 0, 25, 50 and 75. These are display bands. A low score cannot rule out local danger. Check official guidance.':
       host.dataset.tone==='access'?' Red, orange, yellow and green mark scores starting at 0, 25, 50 and 75. Check the listings directly.':'');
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
