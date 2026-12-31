const plainLanguage="The same restroom must be listed as public, free and wheelchair accessible. Half the score reflects how near the closest match is. Half reflects how many listings confirm all three. Missing details can hide real options.";
const publicStep="Search by ZIP code or city. Open an individual listing to check its hours, entrance, fees and access details. Keep a second option in case it is closed.";
const nextStep="Check access and opening hours for the specific restroom before you go.";
function read(){
  const site = window.pdRestroomAccess?.();
  const valid = Boolean(site?.total && site.joint && Number.isFinite(site.nearest) && site.nearest >= 0 && site.nearest <= site.maxMiles);
  const sources = window.RestroomResponse?.sources;
  const geo = sources?.geocoder?.status, osm = sources?.osm;
  const off = document.querySelector('#src-filters [data-source="osm"]')?.getAttribute('aria-pressed') === 'false';
  const message = off ? 'Turn OpenStreetMap back on in the source filters to see this reading.' :
    geo === 'loading' ? 'Looking up the place you entered.' :
    geo === 'failed' ? 'The place lookup failed. Try the search again later.' :
    geo === 'invalid' ? 'Enter a five-digit U.S. ZIP code or a city and state.' :
    geo === 'empty' ? 'No place matched this search. Try a different ZIP code or a city and state.' :
    osm?.status === 'loading' ? 'Looking up OpenStreetMap restrooms near this place.' :
    osm?.status === 'failed' ? 'The OpenStreetMap lookup failed. Select Try again in the source list.' :
    osm?.status === 'partial' ? 'OpenStreetMap returned a partial list. Retry the search or try another ZIP code.' :
    osm?.status === 'empty' ? 'OpenStreetMap listed no restrooms here. Try a nearby ZIP code.' :
    site && (!site.priced || !site.known) ? 'Missing '+(!site.priced && !site.known ? 'fee and wheelchair' : !site.priced ? 'fee' : 'wheelchair')+' information. Try another ZIP code.' :
    site&&!site.joint ? 'No single listing confirms public access, no fee and full wheelchair access together. Check individual listings for unknown details.' :
    site || osm?.status === 'ok' ? 'No usable distance in the OpenStreetMap list. Try another ZIP code.' :
    'Search by ZIP code with OpenStreetMap on. Try 60601.';
  return {title:'Documented restroom access',scope:site ? 'OpenStreetMap · '+site.radius+' mi before filters · '+site.date : 'OpenStreetMap listings',
    caption:site ? site.joint+' of '+site.total+' listings confirm all three features together. '+site.priced+' report fees and '+site.known+' report wheelchair access. Filters only change the list.' : '',
    meaning:'Half reflects proximity to a listed public, free and wheelchair-accessible restroom. Half reflects the share of all listings that confirm all three features.',
    limit:'Unknown features receive no confirmation credit. The actual availability may be different. Check hours and access directly.',
    rows:[{label:'Nearest confirmed listing',value:site?.nearest??null,min:0,max:site?.maxMiles||15,unit:'mi',reverse:true,
        note:'Straight-line distance. The scale ends at the maximum 15-mile search radius.'},
      {label:'Confirmed listings',value:site?.joint??null,min:0,max:site?.total||1,unit:site?'of '+site.total:'',
        note:'Public access, no fee and full wheelchair access on the same listing. Customer-only or conditional access does not qualify.'}],
    blocked:!valid,message,
    watch:['#results','#results-summary','#status-osm','#src-filters','#status']};
}
