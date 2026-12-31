const plainLanguage="This compares suicide death rates for men and women separately. The usual score gives each group equal weight. It does not account for differences in age between countries.";
const publicStep="For immediate support, contact a crisis service where you live. If someone is in immediate danger, call local emergency services. For ongoing help, ask a local health service how to reach a counselor. A national rate cannot assess personal risk.";
const nextStep="Use the rates for the group and year you need. A country score cannot tell you how a person is doing.";
function read(){
  const title = "Suicide mortality by sex";
  const meaning = "Higher readings reflect higher reported suicide mortality across the two population groups.";
  const limit = "The two sex-specific ranks carry equal weight. This cannot estimate the national death rate or account for population age differences.";
  const columns = [["mal","mal","Male mortality","per 100,000 males",false],["fem","fem","Female mortality","per 100,000 females",false]];
  return readAnnual(title,meaning,limit,columns);
}
