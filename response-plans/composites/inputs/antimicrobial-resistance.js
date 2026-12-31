function read(){
  const cards = Array.from(document.querySelectorAll('#threats .threat'));
  const pairs = [];
  for (const card of cards) {
    const bits = card.querySelector('.nums')?.textContent.trim().match(/^([\d,]+) infections · ([\d,]+) deaths$/);
    if (!bits) continue;
    const tier = card.querySelector('.tier')?.textContent.trim();
    if (!['urgent','serious','concerning'].includes(tier)) continue;
    pairs.push({tier, infections:Number(bits[1].replaceAll(',','')), deaths:Number(bits[2].replaceAll(',',''))});
  }
  const valid = pairs.length === 11 && pairs.every(p => [p.infections,p.deaths].every(n => Number.isSafeInteger(n) && n > 0));
  const share = (key,label) => {
    const total = valid ? pairs.reduce((n,p) => n + p[key],0) : 0;
    return {label, value:valid ? pairs.filter(p => p.tier === 'urgent').reduce((n,p) => n + p[key],0) : null,
      min:0,max:total || 1,unit:valid ? 'of '+total.toLocaleString('en-US') : '',reverse:false,
      note:'Urgent tier among the 11 U.S. entries with paired infection and death estimates.'};
  };
  return {title:'Urgent threats in the U.S.',scope:'CDC 2019 report · mostly 2017 estimates',
    caption:valid ? 'This U.S. comparison stays fixed when you change the global chart.' : '',
    meaning:'Higher means the urgent tier accounts for a larger share of both burdens on average.',
    limit:'The comparison omits incomplete entries and C. difficile. It cannot estimate personal risk or current national totals.',
    rows:[share('infections','Infections'),share('deaths','Deaths')],blocked:!valid,
    message:'Reload the U.S. threat list to check all 11 paired estimates.',watch:['#threats']};
}
