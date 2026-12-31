function read(){
  const site = window.pdClinicAccess?.();
  const valid = Boolean(site?.total && site.count && Number.isFinite(site.nearest) && site.nearest >= 0 && site.nearest <= site.maxMiles);
  return {title:'Health center access',scope:site ? 'HRSA · '+site.radius+' mi · '+(site.filtered?'regular sites':'all sites')+' · '+site.date : 'HRSA health centers',
    meaning:'Higher means a shorter distance, more regular sites or more ways to call ahead.',
    limit:'The regular site share uses the full search. Call to check hours, eligibility, services and fees.',
    rows:[{label:'Nearest site',value:site?.nearest ?? null,min:0,max:site?.maxMiles || 100,unit:'mi',reverse:true,
      note:'Straight line to the nearest site with directions in this list. The scale ends at 100 miles.'},
      {label:'Regular sites',value:site?.regular ?? null,min:0,max:site?.total || 1,unit:site?'of '+site.total:'',reverse:false,
        note:'Excludes mobile, seasonal and school sites, plus names suggesting restricted access. Confirm details directly.'},
      {label:'Phone listed',value:site?.phones ?? null,min:0,max:site?.count || 1,unit:site?'of '+site.count:'',reverse:false,
        note:'Sites in the filtered list that give a phone number.'}],
    blocked:!valid,message:'Search for a place. A complete HRSA list with at least one site with directions is required.',
    watch:['#results-hrsa','#summary-hrsa','#status-hrsa']};
}
