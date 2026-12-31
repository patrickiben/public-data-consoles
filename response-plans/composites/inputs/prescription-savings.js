function read(){
  const data = document.querySelector('#rbody .reveal')?.dataset;
  const release = document.getElementById('rbadge')?.textContent || '';
  const bp = Number(data?.brandCost), gp = Number(data?.genericCost);
  const n = Number(data?.otherCount), lower = Number(data?.lowerCount);
  const paired = release.startsWith('CMS release ') && Number.isFinite(bp) && bp > 0 && Number.isFinite(gp) && gp > 0;
  const others = paired && Number.isSafeInteger(n) && n > 0 && Number.isSafeInteger(lower) && lower >= 0 && lower <= n;
  return {title:'Generic price gaps',scope:paired ? release+' · matched brand records' : 'CMS acquisition benchmarks',
    meaning:'Higher means a larger discount on the highlighted pair or more other pairs with a lower generic benchmark.',
    limit:'Name matches can span products and strengths. These acquisition costs cannot establish patient savings or an equivalent medicine.',
    rows:[{label:'Price difference',value:paired ? Math.max(0,bp-gp) : null,min:0,max:paired ? bp : 1,unit:'USD per unit',reverse:false,
        note:'The gap as a share of the highlighted brand price. A higher generic price gives no discount.'},
      {label:'Other lower prices',value:others ? lower : null,min:0,max:others ? n : 1,unit:others ? 'of '+n : '',reverse:false,
        note:'Other brand matches with a lower paired generic cost. Each description and unit counts once.'}],
    blocked:!others,message:'Search for a name with at least two distinct brand matches that have paired CMS prices.',
    watch:['#rbody','#rbadge']};
}
