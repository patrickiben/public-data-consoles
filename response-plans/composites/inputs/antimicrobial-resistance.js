const planNote="The plan covers global estimates for one germ. The score covers the US list.";
const plainLanguage="Of the infections and deaths listed here, what share came from germs marked urgent? The score averages those two shares. It covers 11 germs in an older US report.";
const publicStep="Check the name of the germ on the report. If you have a lab result, ask your care team what it means for you. This older list cannot tell you which treatment will work.";
const nextStep="Check which germs the report includes and when it counted them.";
function read(){
  const cards = Array.from(document.querySelectorAll('#threats .threat'));
  const expected=new Map([
    ['Carbapenem-resistant Acinetobacter','urgent'],
    ['Carbapenem-resistant Enterobacterales (CRE)','urgent'],
    ['Methicillin-resistant S. aureus (MRSA)','serious'],
    ['ESBL-producing Enterobacterales','serious'],
    ['Vancomycin-resistant Enterococcus (VRE)','serious'],
    ['Multidrug-resistant Pseudomonas aeruginosa','serious'],
    ['Drug-resistant Streptococcus pneumoniae','serious'],
    ['Drug-resistant nontyphoidal Salmonella','serious'],
    ['Drug-resistant Campylobacter','serious'],
    ['Erythromycin-resistant Group A Strep','concerning'],
    ['Clindamycin-resistant Group B Strep','concerning']
  ]);
  const pairs = [];
  for (const card of cards) {
    const bits = card.querySelector('.nums')?.textContent.trim().match(/^([\d,]+) infections · ([\d,]+) deaths$/);
    if (!bits) continue;
    const tier = card.querySelector('.tier')?.textContent.trim();
    const name=card.querySelector('.nm')?.textContent.trim();
    if (expected.get(name)!==tier || !expected.delete(name)) continue;
    pairs.push({tier, infections:Number(bits[1].replaceAll(',','')), deaths:Number(bits[2].replaceAll(',',''))});
  }
  const valid = expected.size===0 && pairs.length === 11 && pairs.every(p => [p.infections,p.deaths].every(n => Number.isSafeInteger(n) && n > 0));
  const share = (key,label) => {
    const total = valid ? pairs.reduce((n,p) => n + p[key],0) : 0;
    return {label, value:valid ? pairs.filter(p => p.tier === 'urgent').reduce((n,p) => n + p[key],0) : null,
      min:0,max:total || 1,unit:valid ? 'of '+total.toLocaleString('en-US') : '',reverse:false,
      note:'Urgent tier among the 11 U.S. entries with paired infection and death estimates.'};
  };
  return {title:'Urgent tier in 11 paired estimates',scope:'CDC 2019 report · mostly 2017 estimates',
    caption:valid ? 'Two urgent threats have both infection and death estimates in this fixed set. Each share counts half.' : '',
    meaning:'Higher means the urgent tier accounts for a larger share of both burdens on average.',
    limit:'The comparison omits incomplete entries and C. difficile. It cannot estimate personal risk or current national totals.',
    rows:[share('infections','Infections'),share('deaths','Deaths')],blocked:!valid,
    message:'Reload the U.S. threat list to check all 11 paired estimates.',watch:['#threats']};
}
