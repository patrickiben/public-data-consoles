const plainLanguage="The score compares the chance of dying between ages 30 and 70 from four major chronic diseases and how common tobacco use is. Tobacco includes products people smoke and products they use without smoking.";
const publicStep="For help with tobacco use or long-term health concerns, ask a local clinic which support services it offers. Compare the country figures only for the same year.";
const nextStep="Read the death risk and tobacco figures separately. One cannot explain the other on its own.";
function read(){
  const title = "Premature mortality and tobacco";
  const meaning = "Higher ranks reflect greater probability of death between ages 30 and 70 from four chronic diseases or greater tobacco use.";
  const limit = "Tobacco includes smoked and smokeless products. The two ranks give equal emphasis to an outcome and a risk factor. They cannot attribute deaths to tobacco.";
  const columns = [["ncd","ncd","Death risk, ages 30–70","%",false],["smk","smk","Tobacco use, ages 15+","%",false]];
  return readAnnual(title,meaning,limit,columns);
}
