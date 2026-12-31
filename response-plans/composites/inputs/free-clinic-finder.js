function read(){
  const site = window.pdClinicAccess?.();
  const valid = Boolean(site?.total && site.count && Number.isFinite(site.nearest) && site.nearest >= 0 && site.nearest <= site.maxMiles);
  const sources = window.ClinicResponse?.sources;
  const geo = sources?.geocoder?.status, hrsa = sources?.hrsa?.status;
  const message =
    geo === 'loading' ? 'Looking up the place you entered.' :
    geo === 'failed' ? 'The place lookup failed. Try the search again later.' :
    geo === 'invalid' ? 'Enter a five-digit U.S. ZIP code or a city and state.' :
    geo === 'empty' ? 'No place matched this search. Try a different ZIP code or a city and state.' :
    hrsa === 'loading' ? 'Looking up HRSA health centers near this place.' :
    hrsa === 'failed' ? 'The HRSA request failed. Select Try again in the source list.' :
    hrsa === 'partial' ? 'HRSA returned only part of the list. Retry the search or try another ZIP code.' :
    hrsa === 'empty' ? 'HRSA listed no centers in this search area. Try a nearby ZIP code.' :
    site?.filtered ? 'No usable distance in the filtered list. Show all HRSA sites.' :
    site || hrsa === 'ok' ? 'No site in this list has a usable distance. Try another ZIP code.' :
    'Search by ZIP code for a complete HRSA list. Try 60622.';
  return {title:'Health center access',scope:site ? 'HRSA · '+site.radius+' mi · '+(site.filtered?'regular sites':'all sites')+' · '+site.date : 'HRSA health centers',
    caption:valid ? site.phones+' of '+site.count+' sites list a phone. The regular site share uses all '+site.total+' sites.' : '',
    meaning:'Higher means a shorter distance, more regular sites or more ways to call ahead.',
    limit:'The filter affects distance and phone coverage. Call to check hours, eligibility, services and fees.',
    rows:[{label:'Nearest site',value:site?.nearest ?? null,min:0,max:site?.maxMiles || 100,unit:'mi',reverse:true,
      note:'Straight line to the nearest site with directions in this list. The scale ends at 100 miles.'},
      {label:'Regular sites',value:site?.regular ?? null,min:0,max:site?.total || 1,unit:site?'of '+site.total:'',reverse:false,
        note:'Excludes mobile, seasonal and school sites, plus names suggesting restricted access. Confirm details directly.'},
      {label:'Phone listed',value:site?.phones ?? null,min:0,max:site?.count || 1,unit:site?'of '+site.count:'',reverse:false,
        note:'Sites in the filtered list that give a phone number.'}],
    blocked:!valid,message,
    watch:['#results-hrsa','#summary-hrsa','#status-hrsa','#status']};
}
