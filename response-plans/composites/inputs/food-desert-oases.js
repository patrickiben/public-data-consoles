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
  return {title:'Food access barriers',scope:(ready ? 'Tract '+tract.geoid+' · ' : '')+'USDA · June 2025',
    meaning:'Higher means more of the three tract barriers apply. A 1 marks a barrier.',
    limit:'Stores include SNAP convenience stores. The two distance tests can overlap. Individual circumstances vary.',
    rows,blocked:rows.some(r => r.value === null),message:'Search for a tract with all three USDA indicators.',
    watch:['#area-body','#status']};
}
