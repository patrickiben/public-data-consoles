function read(){
  const section = (label,fields,note) => {
    const questions = fields.map(k => document.querySelector('.q[data-q="'+k+'"]'));
    const usable = questions.every(q => q && q.querySelectorAll('.opt.on').length <= 1);
    return {label,value:usable ? questions.filter(q => q.querySelector('.opt.on')).length : null,
      min:0,max:fields.length,unit:'of '+fields.length,reverse:false,note};
  };
  const rows = [section('Collection history',['who','sold','recent'],'Who contacted you, whether the bill changed hands and when contact began.'),
    section('Bill details',['itemized','surprise'],'Itemized charges and unexpected billing.'),
    section('Hospital and credit',['np','credit'],'Hospital status and credit reporting.')];
  return {title:'Bill review progress',scope:'Current questionnaire · this tab only',
    caption:rows.every(r => r.value !== null) ? rows.reduce((sum,r) => sum + (r.value ?? 0),0)+' of 7 answered. Changing an answer leaves progress unchanged.' : '',
    meaning:'Higher means you have covered more of the three topics. Each topic counts equally.',
    limit:'Any answer counts, including uncertainty. Progress says nothing about liability, eligibility or deadlines.',
    rows,blocked:rows.some(r => r.value === null),message:'Check that all seven questions are available and each has at most one answer.',
    watch:['.pdRead','#plan','.q']};
}
