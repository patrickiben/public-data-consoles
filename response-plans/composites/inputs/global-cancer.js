const planNote="The plan covers cancer sites on the new case list.";
const plainLanguage="This compares kinds of cancer that appear on both lists. New cases and deaths have equal weight. A zero can still mean many deaths if every other cancer on the list has more.";
const publicStep="Check the cancer type and the year. For personal screening questions, ask your clinic which services are available and how to book a visit.";
const nextStep="Read the case and death counts separately. They cannot tell you one person’s chance of survival.";
function read(){
  const title='Cancer site comparison';
  const site=document.querySelector('.pdRead h3')?.textContent;
  const watch=['.pdRead'];
  const base={title,watch,caption:'Choose a site in the chart. Compare only sites on both shortlists. Zero means lowest among those sites. It can still represent many cases and deaths.',scope:(site||'Worldwide')+' · 2022',meaning:'Higher readings reflect more new cases and more deaths worldwide among sites in both lists.',limit:'These are separate annual totals. They cannot measure survival or the chance of dying after diagnosis.'};
  const stop=()=>({...base,rows:[],blocked:true,message:'Choose a cancer site in both 2022 lists, such as lung or breast. A missing listing does not mean zero.'});
  if(typeof INC==='undefined'||typeof MORT==='undefined'||!Array.isArray(INC)||!Array.isArray(MORT))return stop();
  const deaths=new Map(MORT);
  if(deaths.size!==MORT.length || new Set(INC.map(x=>x[0])).size!==INC.length)return stop();
  const complete=INC.filter(([name,v])=>Number.isSafeInteger(v)&&v>=0&&Number.isSafeInteger(deaths.get(name))&&deaths.get(name)>=0);
  const chosen=complete.find(x=>x[0]===site);
  if(!chosen || complete.length<3)return stop();
  return {...base,paired:true,scope:base.scope+' · '+complete.length+' matched sites',rows:[
    {label:'New cases',value:chosen[1],unit:'cases',peers:complete.map(x=>x[1]),reverse:false,note:'GLOBOCAN 2022 · global incidence'},
    {label:'Deaths',value:deaths.get(site),unit:'deaths',peers:complete.map(x=>deaths.get(x[0])),reverse:false,note:'GLOBOCAN 2022 · global mortality'}
  ]};
}
