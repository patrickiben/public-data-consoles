function read(){
  const site = window.pdRestroomAccess?.();
  const valid = Boolean(site?.priced && site.known && Number.isFinite(site.nearest) && site.nearest >= 0 && site.nearest <= site.maxMiles);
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
    site || osm?.status === 'ok' ? 'No usable distance in the OpenStreetMap list. Try another ZIP code.' :
    'Search by ZIP code with OpenStreetMap on. Try 60601.';
  return {title:'Restroom access',scope:site ? 'OpenStreetMap · '+site.radius+' mi before filters · '+site.date : 'OpenStreetMap listings',
    caption:valid ? (Number.isSafeInteger(osm?.count) ? 'Of '+osm.count+' listings, ' : '')+site.priced+' report fees and '+site.known+' report wheelchair access. Feature filters only change the list.' : '',
    meaning:'Higher means closer restrooms or larger shares tagged free or wheelchair accessible.',
    limit:'Each share excludes unknown tags. Listings may be incomplete and cannot confirm current opening hours.',
    rows:[{label:'Nearest restroom',value:site?.nearest ?? null,min:0,max:site?.maxMiles || 15,unit:'mi',reverse:true,
        note:'Straight line to the nearest listing. The scale ends at 15 miles.'},
      {label:'Free access',value:site?.priced ? site.free : null,min:0,max:site?.priced || 1,unit:site?.priced?'of '+site.priced:'',reverse:false,
        note:'No fee and no customer requirement among listings with a yes or no fee tag.'},
      {label:'Wheelchair access',value:site?.known ? site.accessible : null,min:0,max:site?.known || 1,unit:site?.known?'of '+site.known:'',reverse:false,
        note:'Full access among listings tagged yes, limited or no.'}],
    blocked:!valid,message,
    watch:['#results','#results-summary','#status-osm','#src-filters','#status']};
}
