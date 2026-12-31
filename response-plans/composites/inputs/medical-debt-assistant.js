const planNote="The plan gives general steps. Your answers stay out of it.";
const plainLanguage="Each of the seven questions counts once. Answering three means you are three steps through the review. An unsure answer counts too. The score says nothing about what you owe.";
const publicStep="Find the bill, who sent it and any dates on the notice. Ask the billing office for a list of charges and how to apply for financial help. Keep a copy of any reply.";
const nextStep="Use the checklist to review the bill, the dates and any notices you received.";
function read(){
  const section = (label,fields,note) => {
    const questions = fields.map(k => document.querySelector('.q[data-q="'+k+'"]'));
    const usable = questions.every(q => q && q.querySelectorAll('.opt.on').length <= 1);
    return {label,value:usable ? questions.filter(q => q.querySelector('.opt.on')).length : null,
      min:0,max:fields.length,weight:fields.length,unit:'of '+fields.length,reverse:false,note};
  };
  const rows = [section('Collection history',['who','sold','recent'],'Who contacted you, whether the bill changed hands and when contact began.'),
    section('Bill details',['itemized','surprise'],'Itemized charges and unexpected billing.'),
    section('Hospital and credit',['np','credit'],'Hospital status and credit reporting.')];
  return {title:'Bill review progress',scope:'Current questionnaire · this tab only',
    caption:rows.every(r => r.value !== null) ? rows.reduce((sum,r) => sum + (r.value ?? 0),0)+' of 7 answered. Changing an answer leaves progress unchanged.' : '',
    meaning:'Each of the seven answers advances progress equally. An uncertain answer counts as a response.',
    limit:'Any answer counts, including uncertainty. Progress says nothing about liability, eligibility or deadlines.',
    rows,blocked:rows.some(r => r.value === null),message:'Check that all seven questions are available and each has at most one answer.',
    watch:['.pdRead','#plan','.q']};
}
