const planNote="The plan reviews public resources. It does not assess your situation.";
const plainLanguage="The score counts four ways to reach the five services above. It checks phone, website, text and TTY for typed calls. A website may only offer information. This score says nothing about anyone’s safety.";
const publicStep="Use the help contacts above when it is safe to do so. Choose a call or text option you can use privately. You do not need to complete this checklist to get help.";
const nextStep="Use the help options above first. You can reach them without filling in a form.";
function read(){
  const services = Array.from(document.querySelectorAll('.hcard:not(.danger), #help .grid.g3 > .card'));
  const complete = services.length === 5;
  const count = (label,present,note) => ({label,value:complete ? services.filter(present).length : null,
    min:0,max:5,unit:'of 5',reverse:false,note});
  return {title:'Help directory coverage',scope:'Five U.S. and Florida help and reporting services · excludes 911',
    caption:complete ? 'This directory is fixed. Choosing a situation only changes the guidance.' : '',
    meaning:'Each of four listed channels counts equally. An information link may not accept reports. Use the service details above.',
    limit:'This measures directory coverage only. It cannot assess danger or confirm a response.',
    rows:[count('Phone',el => el.querySelector('a[href^="tel:"]'),'A direct phone link.'),
      count('Website',el => el.querySelector('a[href^="https:"]'),'A link to information or online reporting.'),
      count('Text',el => /\bText\s+\d/.test(el.textContent),'A listed number for text messages.'),
      count('TTY',el => /\bTTY\s+\d/.test(el.textContent),'A listed TTY or relay number.')],
    blocked:!complete,message:'Use the help links directly. The directory count needs all five entries.'};
}
