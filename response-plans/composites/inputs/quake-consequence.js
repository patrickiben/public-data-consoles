function read(){
  const {event,pager}=window.QuakeResponse?.read()||{},time=event?.properties?.time;
  const base={title:'Modeled earthquake losses',watch:['#event','#pager','#evsel'],scope:event?.id||'Select an earthquake',
    meaning:'Higher means more probability above the lowest loss ranges. This index is separate from the official USGS alert.',
    limit:'A mean of two USGS PAGER model probabilities. It is neither a joint probability nor an official alert. Actual losses may differ.'};
  const bound=x=>(typeof x==='number'||typeof x==='string'&&x.trim()!=='')&&Number.isFinite(+x)&&+x>=0;
  const complete=bins=>Array.isArray(bins)&&bins.length>1&&bins.every((b,i)=>bound(b?.min)&&bound(b.max)&&+b.max>+b.min&&
      +b.min===(i?+bins[i-1].max:0)&&Number.isFinite(b.probability)&&b.probability>=0&&b.probability<=1)&&
      Math.abs(bins.reduce((s,b)=>s+b.probability,0)-1)<=1e-4;
  const model=Date.parse(pager?.updatedAt);
  if(!event?.id||!Number.isFinite(time)||time>Date.now()||pager?.eventId!==event.id||!(model>=time-3600000&&model<=Date.now())||
    !complete(pager.fatalityBins)||!complete(pager.economicBins)){
    return {...base,blocked:true,rows:[],message:'Select an event with complete PAGER fatality and economic loss estimates.'};
  }
  const fatal=pager.fatalityBins[0],economic=pager.economicBins[0];
  const place=event.properties.place||event.id;
  const caption=place+' · '+new Date(time).toISOString().slice(0,10)+' · The model estimates shaking losses. Actual losses may differ.';
  return {...base,caption,scope:event.id+' · '+(Date.now()-time>7*86400000?'historical event · ':'')+'model '+new Date(model).toISOString().slice(0,16).replace('T',' ')+' UTC',rows:[
    {label:'Lowest fatality range',driver:'Fatality estimate',above:+fatal.max===1?'At least one fatality':fatal.max+' or more fatalities',value:fatal.probability,unit:'probability',min:0,max:1,reverse:true,note:'A lower probability here puts more weight on losses starting at '+fatal.max+(+fatal.max===1?' fatality.':' fatalities.')},
    {label:'Lowest economic range',driver:'Economic loss estimate',above:'At least $'+economic.max+' million in losses',value:economic.probability,unit:'probability',min:0,max:1,reverse:true,note:'A lower probability here puts more weight on losses starting at $'+economic.max+' million.'}
  ]};
}
