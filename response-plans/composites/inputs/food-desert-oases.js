function read(){
  const data = window.FoodAccessResponse;
  const tract = data?.tract;
  const ready = data?.sources?.atlas2025?.status === 'ok' && tract?.status === 'ok' && Boolean(tract.geoid);
  const flag = (key,label,note) => {
    const v = tract?.flags?.[key];
    return {label,value:ready && (v === 0 || v === 1) ? v : null,min:0,max:1,unit:'of 1',reverse:false,note};
  };
  const rows = [flag('lowIncome','Low income','USDA poverty or median family income test.'),
    flag('la1and10','Store distance','At least 500 residents or one third beyond 1 mile in urban areas or 10 in rural areas.'),
    flag('lowVehicleAccess','Vehicle barrier','At least 100 households without a vehicle live over half a mile from a store.')];
  const geo = data?.sources?.geocoder?.status;
  const atlas = data?.sources?.atlas2025?.status;
  const message =
    geo === 'loading' ? 'Looking up the place you entered.' :
    geo === 'failed' ? 'The place lookup failed. Try the search again later.' :
    geo === 'invalid' ? 'Enter a five-digit U.S. ZIP code or a city and state.' :
    geo === 'empty' ? 'No place matched this search. Try a different ZIP code or a city and state.' :
    atlas === 'loading' ? 'Checking the USDA indicators for this tract.' :
    ['partial','failed'].includes(atlas) ? 'The USDA lookup did not finish. Retry the search.' :
    ['empty','ok'].includes(atlas) || data?.state === 'settled' ? 'No complete set of USDA indicators here. Try a different ZIP code.' :
    'Search by ZIP code for a tract with all three USDA indicators. Try 44114.';
  return {title:'Food access barriers',scope:(ready ? 'Tract '+tract.geoid+' · ' : '')+'USDA · June 2025',
    caption:rows.every(r => r.value !== null) ? rows.filter(r => r.value === 1).length+' of 3 barriers apply to this tract. Store filters only change the listings.' : '',
    meaning:'Higher means more of the three tract barriers apply. A 1 marks a barrier.',
    limit:'Stores include SNAP convenience stores. The two distance tests can overlap. Individual circumstances vary.',
    rows,blocked:rows.some(r => r.value === null),message,
    watch:['#area-body','#status']};
}
