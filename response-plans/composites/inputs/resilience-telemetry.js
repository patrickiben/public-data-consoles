function read(){
  const watch=['#regimeline','#thermo','#feeds','#scenario-result'];
  if(!ASSET_IDS.every(id=>STORE[id])||!SYS||!TURB){
    return {watch,title:'Market stress',scope:'Historical analysis',rows:[],blocked:true,
      message:'Waiting for the shared market history.'};
  }
  const ids=basisIds(), date=SYS?.scoreDay, sim=SCEN!=='none'||SURR;
  const ready=!sim && SYS?.ok && TURB?.ok && SYS.n===W_IND && TURB.n===W_IND &&
    Number.isFinite(date) && TURB.scoreDay===date && SYS.scoreRevision===DATA_VER &&
    (MODE!=='backtest' || date<=CURSOR);
  const day=ready?msToDateStr(dayToMs(date)):'';
  const values=ready?ids.map(id=>{
    const i=compAt(id,date);
    return i>=B_TREND && COMP[id].idx[i]===date ? COMP[id].F[i] : null;
  }):[];
  const available=ready && values.length>0 && values.every(Number.isFinite);
  const mode=window.ResilienceMarket?.state?.mode;
  const status=MODE==='backtest'?'Replay uses the last shared session through the selected date.':
    mode==='checking'?'Checking for newer sessions. The last complete reading stays visible until the refresh finishes.':
    mode==='unavailable'?'Refresh unavailable. Showing the last complete history.':
    'The date is the latest session shared by this basket. A delayed series can hold it back.';
  const n=available?values.filter(v=>v>=60).length:null;
  const ar=ready?SYS.rollAR252:null;
  return {watch,title:'Market stress',blocked:!available,
    scope:sim?'Simulation active':(MODE==='backtest'?'Replay':'Historical')+(day?' · '+day:'')+' · '+ids.length+' non-crypto markets',
    caption:sim?'Choose the observed series to resume scoring.':status+' The detail asset and network filters leave this basket unchanged.',
    meaning:'Higher means stress is more widespread, shared or unusual.',
    limit:'The non-crypto basket can have a later shared date than the full network. This historical reading cannot predict a crash or time a trade.',
    message:sim?'Turn off the simulation to view the observed market score.':'Requires 252 shared returns, comparable history and complete fragility readings on the same day.',
    rows:[
      {label:'Widespread strain',value:n,unit:'of '+ids.length+' markets',min:0,max:ids.length,note:'Markets at or above 60 on the existing individual fragility scale. Each market counts once.'},
      {label:'Shared movement',value:ready?SYS.ar:null,unit:'variance share',peers:ar,note:'Absorption by the leading components. Compare 252-session windows every 21 sessions and the current window.'},
      {label:'Unusual returns',value:ready?TURB.cur:null,unit:'squared distance',peers:ready?TURB.series:null,note:'Latest multivariate distance relative to the same 252 sessions, using the dashboard covariance estimate.'}
    ]};
}
