function read(){
  const proc = document.getElementById('proc')?.value;
  const place = document.querySelector('.pdChart .pdRow[aria-pressed="true"] .pdName')?.textContent;
  const prices = typeof PROC === 'object' && Object.hasOwn(PROC,proc) ? PROC[proc].d : {};
  const destinations = Object.keys(prices);
  const ready = typeof DEST === 'object' && destinations.includes(place) && destinations.length >= 3;
  const row = (label,key,unit,note) => {
    const extract = name => key ? DEST[name]?.[key] : prices[name];
    const peers = ready ? destinations.map(extract) : [];
    const valid = ready && peers.every(v => Number.isFinite(v) && v > 0);
    return {label,value:valid ? extract(place) : null,peers:valid ? peers : [],unit,reverse:false,note};
  };
  const rows = [row('Procedure',null,'USD','Illustrative treatment fee before travel.'),
    row('Round trip','flight','USD','One flight from the U.S. and back.'),
    row('Nightly rate','lodge','USD','Estimated lodging cost for one night.'),
    row('Time away','nights','nights','Typical stay used for this estimate.')];
  return {title:'Cost and time abroad',scope:(ready ? place+' · '+proc+' · ' : '')+'June 2026 estimates',
    meaning:'Higher means greater costs or a longer stay compared with all '+destinations.length+' destinations for this procedure.',
    limit:'The U.S. comparison amount affects estimated savings only. This reading cannot judge quality or safety.',
    paired:true,rows,blocked:rows.some(r => r.value === null),message:'Choose a destination with all four estimates.',
    watch:['.pdChart','.pdRead','#dests']};
}
