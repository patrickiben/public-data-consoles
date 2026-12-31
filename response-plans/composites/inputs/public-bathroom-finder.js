function read(){
  const site = window.pdRestroomAccess?.();
  const valid = Boolean(site?.priced && site.known && Number.isFinite(site.nearest) && site.nearest >= 0 && site.nearest <= site.maxMiles);
  return {title:'Restroom access',scope:site ? 'OpenStreetMap · '+site.radius+' mi before filters · '+site.date : 'OpenStreetMap listings',
    meaning:'Higher means closer restrooms or larger shares tagged free or wheelchair accessible.',
    limit:'Each share excludes unknown tags. Listings may be incomplete and cannot confirm current opening hours.',
    rows:[{label:'Nearest restroom',value:site?.nearest ?? null,min:0,max:site?.maxMiles || 15,unit:'mi',reverse:true,
        note:'Straight line to the nearest listing. The scale ends at 15 miles.'},
      {label:'Free access',value:site?.priced ? site.free : null,min:0,max:site?.priced || 1,unit:site?.priced?'of '+site.priced:'',reverse:false,
        note:'No fee and no customer requirement among listings with a yes or no fee tag.'},
      {label:'Wheelchair access',value:site?.known ? site.accessible : null,min:0,max:site?.known || 1,unit:site?.known?'of '+site.known:'',reverse:false,
        note:'Full access among listings tagged yes, limited or no.'}],
    blocked:!valid,message:'Search with OpenStreetMap on. The full list must include both fee and wheelchair information.',
    watch:['#results','#results-summary','#status-osm','#src-filters']};
}
