const plainLanguage="A country scores higher when more children die before age five or fewer get a third dose of the vaccine against diphtheria, tetanus and whooping cough. The figures cannot tell us why a child died.";
const publicStep="For a child’s care, contact your local clinic about available checkups or vaccines. Ask what records to bring and where to go if that location has no opening.";
const nextStep="Check both figures for the same country and year before comparing places.";
function read(){
  const title = "Child health gaps";
  const meaning = "Higher readings combine higher child mortality and lower vaccine coverage.";
  const limit = "DTP3 describes one preventive service. This pair gives equal weight to a prevention gap and an outcome. The comparison cannot explain differences in mortality.";
  const columns = [["u5","u5","Deaths before age 5","per 1,000 live births",false],["dtp","dtp","DTP3 coverage","%",true]];
  return readAnnual(title,meaning,limit,columns);
}
