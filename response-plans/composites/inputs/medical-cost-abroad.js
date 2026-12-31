const planNote="The plan covers travel and care questions. It leaves out your personal details.";
const plainLanguage="The bill includes the procedure, one round trip and all nights of lodging. Every dollar counts equally. The top of the scale combines the highest price for each part, which may come from different places.";
const publicStep="Ask the provider for an itemized quote. Check who handles follow-up care after you return and what happens if you need to stay longer.";
const nextStep="Compare the dollar totals and check which care and travel costs the estimate leaves out.";
function read(){
  const proc = document.getElementById('proc')?.value;
  const place = document.querySelector('.pdChart .pdRow[aria-pressed="true"] .pdName')?.textContent;
  const prices = typeof PROC === 'object' && Object.hasOwn(PROC,proc) ? PROC[proc].d : {};
  const destinations = Object.keys(prices);
  const ready = typeof DEST === 'object' && destinations.includes(place) && destinations.length >= 3;
  const costs=ready?destinations.map(name=>{
    const d=DEST[name];
    return [prices[name],d?.flight,d?.nights*d?.lodge];
  }):[];
  const valid=ready&&costs.every((r,i)=>r.every(v=>Number.isFinite(v)&&v>0)&&Number.isSafeInteger(DEST[destinations[i]]?.nights)&&DEST[destinations[i]].nights>0&&DEST[destinations[i]].lodge>0);
  const quote=valid?costs[destinations.indexOf(place)]:[];
  const rows=valid?['Procedure','Round trip','Full stay'].map((label,i)=>{
    const high=Math.max(...costs.map(r=>r[i]));
    return {label,value:quote[i],unit:'USD',min:0,max:high,weight:high,
      note:['Illustrative treatment fee.','One round trip from the U.S.',DEST[place].nights+' nights at $'+DEST[place].lodge+' per night.'][i]+' The scale ends at the largest listed amount for this item.'};
  }):[];
  return {title:'Estimated trip cost',scope:(valid?place+' · '+proc+' · ':'')+'June 2026 estimates',
    caption:valid?'Estimated total $'+quote.reduce((a,b)=>a+b,0).toLocaleString('en-US')+' for one traveler. The comparison ceiling is $'+rows.reduce((s,r)=>s+r.max,0).toLocaleString('en-US')+'.':'',
    meaning:'Every dollar counts equally. The score compares this total with the sum of the highest fee, flight and full lodging estimates for this procedure.',
    limit:'The ceiling can combine different destinations. The U.S. estimate affects savings only. Extra care, lost wages and companion costs are outside this estimate. Check quality and safety separately.',
    rows,blocked:!valid,message:document.querySelector('.pdSearch')?.value ?
      'Clear the destination filter and choose a destination from the list.' : 'Choose a destination with a complete cost estimate.',
    watch:['.pdChart','.pdRead','#dests']};
}
