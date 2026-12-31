function read(){
  const services = Array.from(document.querySelectorAll('.hcard:not(.danger), #help .grid.g3 > .card'));
  const complete = services.length === 5;
  const count = (label,present,note) => ({label,value:complete ? services.filter(present).length : null,
    min:0,max:5,unit:'of 5',reverse:false,note});
  return {title:'Help directory coverage',scope:'Five U.S. and Florida help and reporting services · excludes 911',
    caption:complete ? 'This directory is fixed. Choosing a situation only changes the guidance.' : '',
    meaning:'Higher means the directory lists more ways to reach these services.',
    limit:'This measures directory coverage only. It cannot assess danger or confirm a response.',
    rows:[count('Phone',el => el.querySelector('a[href^="tel:"]'),'A direct phone link.'),
      count('Website',el => el.querySelector('a[href^="https:"]'),'A link to information or online reporting.'),
      count('Text or TTY',el => /\b(?:Text|TTY)\s+\d/.test(el.textContent),'A listed text number or relay service.')],
    blocked:!complete,message:'Use the help links directly. The directory count needs all five entries.'};
}
