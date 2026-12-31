const plainLanguage="Imagine 100 people. If 6 lack safely managed drinking water and 14 lack safely managed sanitation, the average gap is 10. The groups may overlap.";
const publicStep="For a water concern today, check your local water provider’s notices. Match your service area and read the most recent instructions.";
const nextStep="Check water and sanitation separately. This national figure cannot tell you whether a tap is safe.";
function read(){
  const title = "Water and sanitation gaps";
  const meaning = "The score averages the percentage of people lacking safely managed drinking water and the percentage lacking safely managed sanitation.";
  const limit = "A household can lack both services. This comparison cannot count households without either service.";
  const columns = [["smdw","s_smdw","Drinking water","%",true],["smss","s_smss","Sanitation","%",true]];
  return readAnnual(title,meaning,limit,columns);
}
