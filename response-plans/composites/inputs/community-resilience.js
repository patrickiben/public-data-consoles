const planNote="The plan follows the place you choose. The score covers its county.";
const plainLanguage="A county scores higher when more types of hazards could cause losses, people have fewer resources to cope, or recovery may be harder. A small loss and a large one each count once for that type of hazard.";
const publicStep="Enter your ZIP code or city and check that the county is right. Read current alerts for your area first. Use the local services list to find who can help nearby.";
const nextStep="Check current alerts for your location before using the county’s long-term plan.";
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
  const complete = hazards.length === 18 && new Set(hazards.map(h => h.code)).size === 18 && known.length === 18;
  const gaps = hazards.filter(h => !known.includes(h));
  const gap = gaps.length === 1 && gaps[0].name ? 'FEMA has incomplete data for '+gaps[0].name.toLowerCase()+' in this county.' :
    'FEMA data for this county do not cover all 18 hazards.';
  const localHelp = ' Check local alerts and open the response plan for your area.';
  const message = state?.phase === 'choosing' ? 'Pick one of the suggested places to look up its county.' :
    state?.phase === 'stopped' ? 'The place search stopped. Try a U.S. ZIP code or a city and state.' :
    ['locating','geocoding'].includes(state?.phase) ? 'Looking up the county for this place.' :
    state?.phase !== 'place' ? 'Choose a place for local alerts and a response plan. Try ZIP code 33701. A score needs complete county data.' :
    !fips ? 'No county matched this place. Check the location or search by city and state.' :
    state.pending?.nriCounty ? 'Loading county ratings and loss estimates from FEMA.' :
    !current ? 'No matching FEMA county data came back.'+localHelp :
    !complete ? gap+localHelp :
    'This county lacks a FEMA vulnerability or resilience rating.'+localHelp;
  return {title:'County resilience pressures',scope:current ? county.name+', '+county.state+' · FEMA '+(rank.version || 'NRI') : 'FEMA county risk data',
    caption:current ? 'Places in the same county share this long-term reading. Live alerts change separately.' : '',
    meaning:'Higher means more kinds of hazard loss, greater social vulnerability or lower resilience.',
    limit:'Long-term county context. Each hazard counts once regardless of dollar loss. Breadth, vulnerability and reversed resilience each carry one third. Use live warnings for current conditions.',
    rows:[{label:'Hazards with loss',value:complete ? positive.length : null,min:0,max:known.length || 1,
      unit:complete ? 'of '+known.length : '',reverse:false,note:'Positive annual loss estimates. Inapplicable hazards stay in the base. An unknown loss blocks the reading.'},
      level('Social vulnerability',county?.soviRating,false),level('Community resilience',county?.reslRating,true)],
    blocked:!current || !complete || !classes.includes(county?.soviRating) || !classes.includes(county?.reslRating),
    message,
    watch:['#rs-summary','#rs-ranking-body','#rs-place']};
}
