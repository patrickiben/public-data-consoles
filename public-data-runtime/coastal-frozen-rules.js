/* Coastal official-rules-first layer and rank protection. No network, DOM or dependencies.

   1. Verdicts first. frozenVerdicts() reads only official inputs (the public station register,
      the user-selected water level, published NWS notices, the NOAA forecast peak) and the frozen
      rule table below. Nothing learned is an argument, and the result is deep-frozen, so no later
      step can change a station's class.
   2. Rank protection. Stations are ordered by elevation margin, most exposed first. If each
      station's learned adjustment is held within [-B_i, B_i], two stations whose margins differ by
      more than B_i + B_j keep their order under every adjustment: reports cannot reverse it, false
      or true. Proof: if m_j - m_i > B_i + B_j, then -m_i + a_i >= -m_i - B_i > -m_j + B_j >= -m_j + a_j.
      Inside that margin there is no guarantee; a tie or reversal may be possible.
   B_i is a stress setting by acquisition period, not a hard bound on terrain error. Missing metadata gives
   B_i = 0: that station takes no learned adjustment at all.

   The rule table is pinned by SHA-256 (RULES_SHA256). ready() refuses to start if it differs. */
(function(root){
 'use strict';
 const finite=v=>typeof v==='number'&&Number.isFinite(v);

 // Decimal gauge and survey feeds have at most six fractional digits.
 // Work in integer millionths for those readings. Preserve finer input as supplied.
 function minus(a,b){
  const x=Math.round(a*1e6),y=Math.round(b*1e6);
  return x/1e6===a&&y/1e6===b&&Number.isSafeInteger(x)&&Number.isSafeInteger(y)&&Number.isSafeInteger(x-y)?(x-y)/1e6:a-b;
 }
 function deepFreeze(o){if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.freeze(o);for(const k of Object.keys(o))deepFreeze(o[k]);}return o;}

 const RULES=deepFreeze({
  version:'2026-11-14',
  datum:{gauge:'NOAA 8726520',navd88MinusMllwFt:1.48,source:'https://tidesandcurrents.noaa.gov/datums.html?id=8726520'},
  marginClasses:[
   {id:'screened',maxMarginFt:0},
   {id:'margin',maxMarginFt:1},
   {id:'above',maxMarginFt:null}
  ],
  order:'ascending elevation margin (most exposed first); ties by station id',
  surveys:[
   {id:'FL_Peninsular_2018_D18',acquiredFrom:'2018-12-04',acquiredTo:'2019-04-25',statedVerticalErrorFt:0.2,
    basis:'Tested NVA 0.065 m (0.20 ft) at the 95% confidence level, RMSE(z) x 1.96 (NSSDA), 9 checkpoints in bare earth and urban land cover',
    source:'https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/metadata/FL_Peninsular_2018_D18/FL_Peninsular_Pinellas_2018/reports/vendor_provided_xml/With_Accuracy/Pinellas_DEM_1.3v2_With_Accuracy.xml'},
   {id:'FL_PINELLASCO_2007',acquiredFrom:'2007-07-17',acquiredTo:'2007-08-09',statedVerticalErrorFt:null,
    basis:'The USGS metadata folder for this survey holds only a file named No_metadata_supplied',
    source:'https://prd-tnm.s3.amazonaws.com/index.html?prefix=StagedProducts/Elevation/metadata/legacy/FL_PINELLASCO_2007'}
  ]
 });
 const RULES_SHA256='df684fdaf21d192e5ea6fa7052fdb51d4dd63eea0274389e5fbbac97c8ed4df3';

 function canonicalJson(v){
  if(v===null||typeof v!=='object')return JSON.stringify(v);
  if(Array.isArray(v))return '['+v.map(canonicalJson).join(',')+']';
  return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonicalJson(v[k])).join(',')+'}';
 }
 async function sha256Hex(s){
  const subtle=root.crypto&&root.crypto.subtle;if(!subtle||typeof TextEncoder!=='function')return null;
  const digest=await subtle.digest('SHA-256',new TextEncoder().encode(s));
  return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
 }
 async function verifyRules(rules=RULES){const actual=await sha256Hex(canonicalJson(rules));return {ok:actual==null?null:actual===RULES_SHA256,expected:RULES_SHA256,actual};}
 async function ready(){const v=await verifyRules();if(v.ok!==true)throw new Error(v.ok===null?'SHA-256 is unavailable; frozen rules cannot be verified':'Frozen rule table differs from its pinned hash');return api;}

 function isoDate(s){
  if(typeof s!=='string')return null;let m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if(m)return m[3]+'-'+m[1].padStart(2,'0')+'-'+m[2].padStart(2,'0');
  m=s.match(/^(\d{4})-(\d{2})-(\d{2})/);return m?m[0]:null;
 }
 function surveyFor(station){
  const d=isoDate(station&&station.elevationAcquisitionDate);if(!d)return null;
  return RULES.surveys.find(s=>d>=s.acquiredFrom&&d<=s.acquiredTo)||null;
 }
 const terrainOk=s=>finite(s.groundElevationFt)&&s.groundElevationFt!==-9999&&(s.elevationVerticalDatum||s.verticalDatum||s.datum)==='NAVD88';
 function classify(margin){if(!finite(margin))return 'unknown';for(const c of RULES.marginClasses)if(c.maxMarginFt===null||margin<=c.maxMarginFt)return c.id;return 'unknown';}

 /* Official facts and classes, computed before any ranking. Throws on missing or duplicate ids
    (fail closed). Inputs: stations, levelFtMLLW, optional officialWarnings [{event,id,expiresAt}],
    optional forecastPeakFtMLLW. */
 function frozenVerdicts(input){
  const o=input||{},stations=Array.isArray(o.stations)?o.stations:null;
  if(!stations||!stations.length)throw new Error('A non-empty station list is required');
  if(!finite(o.levelFtMLLW)||o.levelFtMLLW===-9999)throw new Error('A finite water level (ft MLLW) is required');
  const ids=new Set();
  for(const s of stations){const id=s&&s.id;if(typeof id!=='string'||!id.trim())throw new Error('Every station needs an id');if(ids.has(id))throw new Error('Duplicate station id: '+id);ids.add(id);}
  const plane=minus(o.levelFtMLLW,RULES.datum.navd88MinusMllwFt);
  const rows=stations.map(s=>{
   const ok=terrainOk(s),margin=ok?minus(s.groundElevationFt,plane):null,sv=surveyFor(s);
   return {id:s.id,name:typeof s.name==='string'?s.name:null,groundElevationFtNAVD88:ok?s.groundElevationFt:null,marginFt:margin,status:classify(margin),
    survey:sv?sv.id:null,statedErrorFt:sv?sv.statedVerticalErrorFt:null,
    officialZone:typeof s.officialZone==='string'?s.officialZone:null,zoneMatchStatus:typeof s.zoneMatchStatus==='string'?s.zoneMatchStatus:null};
  });
  const warnings=(Array.isArray(o.officialWarnings)?o.officialWarnings:[]).filter(w=>w&&typeof w.event==='string'&&w.event.trim())
   .map(w=>({event:w.event,id:typeof w.id==='string'?w.id:null,expiresAt:finite(w.expiresAt)?w.expiresAt:null}));
  const peak=finite(o.forecastPeakFtMLLW)?o.forecastPeakFtMLLW:null;
  return deepFreeze({rulesVersion:RULES.version,rulesSha256:RULES_SHA256,levelFtMLLW:o.levelFtMLLW,planeFtNAVD88:plane,
   scenario:{levelFtMLLW:o.levelFtMLLW,forecastPeakFtMLLW:peak,forecastReachesLevel:peak===null?null:peak>=o.levelFtMLLW},
   officialWarnings:warnings,stations:rows});
 }

 const boundOf=r=>finite(r.statedErrorFt)&&r.statedErrorFt>=0?r.statedErrorFt:0;
 function ordered(verdicts){
  return verdicts.stations.filter(r=>finite(r.marginFt)).slice().sort((a,b)=>a.marginFt-b.marginFt||(a.id<b.id?-1:a.id>b.id?1:0));
 }
 // true: order fixed under every allowed adjustment; false: some allowed adjustment reverses it.
 function pairLocked(a,b){
  // Arguments need not be sorted. At touching endpoints the same ID wins every tie.
  const [first,last]=a.marginFt<b.marginFt||(a.marginFt===b.marginFt&&a.id<b.id)?[a,b]:[b,a];
  const high=minus(first.marginFt,-boundOf(first)),low=minus(last.marginFt,boundOf(last));
  return high<low||(high===low&&first.id<last.id);
 }

 /* Which orderings the bounds lock. Plane-independent: margins differ exactly as elevations do. */
 function protectionMap(verdicts){
  const rows=ordered(verdicts),n=rows.length;
  const adjacent=[];for(let k=0;k+1<n;k++)adjacent.push({ahead:rows[k].id,behind:rows[k+1].id,gapFt:rows[k+1].marginFt-rows[k].marginFt,boundSumFt:boundOf(rows[k])+boundOf(rows[k+1]),locked:pairLocked(rows[k],rows[k+1])});
  const stations=rows.map((r,k)=>{
   let lockedAhead=0,lockedBehind=0;const canSwapWith=[];
   for(let j=0;j<n;j++){if(j===k)continue;const q=rows[j];if(pairLocked(r,q)){if(j<k)lockedAhead++;else lockedBehind++;}else canSwapWith.push(q.id);}
   return {id:r.id,rank:k+1,marginFt:r.marginFt,boundFt:boundOf(r),boundStated:finite(r.statedErrorFt),survey:r.survey,
    bestRank:lockedAhead+1,worstRank:n-lockedBehind,lockedInPlace:lockedAhead+lockedBehind===n-1,canSwapWith};
  });
  const lockedPairs=adjacent.filter(p=>p.locked).length;
  return deepFreeze({count:n,adjacent,stations,summary:{
   adjacentPairs:adjacent.length,adjacentLocked:lockedPairs,adjacentSwappable:adjacent.length-lockedPairs,
   stationsLockedInPlace:stations.filter(s=>s.lockedInPlace).length,
   stationsWithStatedBound:stations.filter(s=>s.boundStated).length,stationsWithoutStatedBound:stations.filter(s=>!s.boundStated).length,
   unknownMargin:verdicts.stations.length-n}});
 }

 /* Order after learned adjustments, each clipped to its station's bound. Reads the verdicts and
    never writes them (they are frozen). adjustments: {id: ft}; positive moves a station up. */
 function rankWithAdjustments(verdicts,adjustments){
  const adj=adjustments||{};
  const scored=verdicts.stations.filter(r=>finite(r.marginFt)).map(r=>{const b=boundOf(r),raw=finite(adj[r.id])?adj[r.id]:0,a=Math.max(-b,Math.min(b,raw))||0;return {id:r.id,score:minus(a,r.marginFt),applied:a};});
  scored.sort((x,y)=>y.score-x.score||(x.id<y.id?-1:x.id>y.id?1:0));
  return scored.map((s,k)=>({id:s.id,rank:k+1,score:s.score,appliedFt:s.applied}));
 }

 const api={RULES,RULES_SHA256,canonicalJson,sha256Hex,verifyRules,ready,frozenVerdicts,protectionMap,rankWithAdjustments,surveyFor};
 root.CWRFrozenRules=api;
})(typeof window!=='undefined'?window:globalThis);
