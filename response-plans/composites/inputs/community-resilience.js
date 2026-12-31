function read(){
  const state = window.CRPage?.state;
  const record = state?.results?.nriCounty;
  const rank = state?.ranking;
  const county = rank?.county;
  const fips = state?.place?.county?.fips;
  const current = Boolean(state?.phase === 'place' && record?.status === 'ok' && !state.pending?.nriCounty &&
    rank?.status === 'ok' && fips && county?.fips === fips && String(record.data?.attrs?.STCOFIPS) === fips);
  const classes = ['Very Low','Relatively Low','Relatively Moderate','Relatively High','Very High'];
  const level = (label,rating,reverse) => {
    const known = current && classes.includes(rating);
    return {label,value:known ? classes.indexOf(rating)+1 : null,min:1,max:5,unit:'of 5',reverse,
      note:known ? 'FEMA rates this county '+rating+'. The five tiers are spaced equally.' : 'A published FEMA county tier is required.'};
  };
  const hazards = current && Array.isArray(rank.rows) ? rank.rows : [];
  const known = hazards.filter(h => h.rating === 'Not Applicable' || (Number.isFinite(h.eal) && h.eal >= 0 && !h.insufficient));
  const positive = known.filter(h => h.rating !== 'Not Applicable' && h.eal > 0);
  const complete = hazards.length === 18 && new Set(hazards.map(h => h.code)).size === 18 && known.length > 0;
  const message = state?.phase === 'choosing' ? 'Pick one of the suggested places to look up its county.' :
    state?.phase === 'stopped' ? 'The place search stopped. Try a U.S. ZIP code or a city and state.' :
    ['locating','geocoding'].includes(state?.phase) ? 'Looking up the county for this place.' :
    state?.phase !== 'place' ? 'Choose a place to see county pressures. Try ZIP code 33701.' :
    !fips ? 'This place has no county match. Try a different ZIP code.' :
    state.pending?.nriCounty ? 'Loading county ratings and loss estimates from FEMA.' :
    !current ? 'No matching FEMA county data came back. Check the source status and retry the search.' :
    !complete ? 'The county hazard table is incomplete. Try another county.' :
    'This county lacks a FEMA vulnerability or resilience rating. Try another county.';
  return {title:'County resilience pressures',scope:current ? county.name+', '+county.state+' · FEMA '+(rank.version || 'NRI') : 'FEMA county risk data',
    caption:current ? 'Places in the same county share this long-term reading. Live alerts change separately.' : '',
    meaning:'Higher means more kinds of hazard loss, greater social vulnerability or lower resilience.',
    limit:'Long-term county context. Each hazard counts once regardless of losses in dollars. Use live warnings for current conditions.',
    rows:[{label:'Hazards with loss',value:complete ? positive.length : null,min:0,max:known.length || 1,
      unit:complete ? 'of '+known.length : '',reverse:false,note:'Positive annual loss estimates. Inapplicable hazards stay in the base. Missing estimates drop out.'},
      level('Social vulnerability',county?.soviRating,false),level('Community resilience',county?.reslRating,true)],
    blocked:!current || !complete || !classes.includes(county?.soviRating) || !classes.includes(county?.reslRating),
    message,
    watch:['#rs-summary','#rs-ranking-body','#rs-place']};
}
