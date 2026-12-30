/* Duke Energy Distribution Outages Public, county layer 1. Cite Duke Energy.
   Public, not for resale. This is one utility's customer count. */
(function(root){
 'use strict';
 const url='https://services3.arcgis.com/oX5r75R7mapdoI2F/ArcGIS/rest/services/Duke_Energy_Distribution_Outages_Public/FeatureServer/1/query?where=STATE_NAME%3D%27FLORIDA%27%20AND%20COUNTY_NAME%3D%27PINELLAS%27&outFields=COUNTY_NAME%2CSTATE_NAME%2CCUSTOMER_SERVED%2CCUSTOMER_OUT%2CCUSTOMER_WITH_POWER%2CPERCENT_OUT%2CETR%2Clast_edited_date&returnGeometry=false&f=json';
 function parse(json,nowMs=Date.now()){
  if(!json||json.error||json.exceededTransferLimit||!Array.isArray(json.features)||json.features.length!==1)return null;
  const row=json.features[0]?.attributes;
  if(row?.STATE_NAME!=='FLORIDA'||row.COUNTY_NAME!=='PINELLAS')return null;
  const {CUSTOMER_OUT:out,CUSTOMER_SERVED:served,CUSTOMER_WITH_POWER:on,last_edited_date:updatedMs}=row;
  if(![out,served,on,updatedMs].every(Number.isSafeInteger)||served<=0||out<0||on<0||served-out!==on)return null;
  const age=nowMs-updatedMs;
  if(!Number.isFinite(nowMs)||updatedMs<=0||age>3600000||age< -300000)return null;
  const percent=100*out/served;
  // Percent is in percentage points. A supplied percentage must agree with the counts.
  if(row.PERCENT_OUT!=null&&(!Number.isFinite(row.PERCENT_OUT)||row.PERCENT_OUT<0||row.PERCENT_OUT>100||
     Math.abs(row.PERCENT_OUT-percent)>0.00001))return null;
  return {out,served,updatedMs,percent};
 }
 root.DukePinellas=Object.freeze({url,parse});
})(globalThis);
