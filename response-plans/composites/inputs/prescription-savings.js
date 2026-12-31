const planNote="The plan offers general price checks. It leaves out your search.";
const plainLanguage="Each brand is compared with its paired generic using the same price unit. A 20% discount and a 40% discount average 30%. A generic that costs more counts as zero savings. These prices can differ from what you pay.";
const publicStep="Ask your pharmacist to check the exact medicine and strength, whether a generic is suitable and what each option would cost you. The listed prices estimate what pharmacies pay on average.";
const nextStep="Confirm the medicine, strength and out-of-pocket price with your pharmacy.";
function read(){
  const data = document.querySelector('#rbody .reveal')?.dataset;
  const release = document.getElementById('rbadge')?.textContent || '';
  const source=window.pdMatchedPrices;
  const linked=source&&release==='CMS release '+source.day&&data;
  const matches=linked?source.pairs:[];
  const valid=linked&&!source.conflicts&&matches.length>=2&&matches.length<=12&&
    matches.every(p=>p.brand>0&&p.generic>0&&Number.isFinite(p.brand)&&Number.isFinite(p.generic));
  const message = release === 'checking CMS references' ? 'Checking brand and generic prices with CMS.' :
    release === 'CMS lookup unavailable' ? 'The CMS lookup failed. Try your search again later.' :
    !release.startsWith('CMS release ') ? 'Search by name. The reading needs two distinct brand matches with paired CMS prices. Try the Lipitor example.' :
    source?.conflicts ? 'Matching source records disagree on prices for the same description and unit. Check individual records.' :
    matches.length>12 ? 'More than 12 paired matches. Narrow the product name to review each pair.' :
    matches.length===1 ? 'Only one usable price pair. Try the Lipitor example to compare multiple pairs.' :
    'These results lack two distinct brand matches with paired prices. Check the search term.';
  return {title:'Generic price gaps',scope:linked?release+' · matched brand records':'CMS acquisition benchmarks',
    caption:valid?matches.length+' paired descriptions and units. Each pair has the same weight.':'',
    meaning:'Mean percentage discount across the matched brand records. A generic price equal to or higher than the brand contributes zero.',
    limit:'The matches can span products and strengths. Acquisition benchmarks cannot establish patient savings or equivalent medicines.',
    rows:valid?matches.map(p=>({label:p.name+' · '+p.unit,value:Math.min(p.brand,p.generic),min:0,max:p.brand,unit:'USD per unit',reverse:true,
      note:'Brand $'+p.brand+' and corresponding generic $'+p.generic+' per '+p.unit+'. The calculation caps the generic at the brand price.'})):[],
    blocked:!valid,message,watch:['#rbody','#rbadge']};
}
