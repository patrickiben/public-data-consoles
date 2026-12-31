const plainLanguage="This compares tiny particles in outdoor air and the estimated death rate linked to air pollution. That rate also includes pollution indoors. The two measures can reflect some of the same exposure.";
const publicStep="For a decision about going outside, check today’s air quality notice for your town. The country figures below describe a much longer period.";
const nextStep="Check the report year. For conditions today, use a current local air report.";
function read(){
  const title = "Exposure and attributed deaths";
  const meaning = "Higher readings combine greater exposure to fine particles with more deaths attributed to air pollution.";
  const limit = "Mortality includes household and outdoor pollution. The two ranks overlap. They describe the same period and cannot establish present air quality.";
  const columns = [["pm25","pm25","Fine particles","µg/m³",false],["airmort","airmort","Attributed deaths","per 100,000",false]];
  return readAnnual(title,meaning,limit,columns);
}
