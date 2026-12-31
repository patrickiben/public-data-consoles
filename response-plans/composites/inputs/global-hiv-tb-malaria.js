const plainLanguage="This compares three different groups. It looks at people ages 15 to 49 living with HIV, new cases of tuberculosis and malaria cases among people at risk. Each disease has an equal say in the usual score.";
const publicStep="Pick the disease you want to learn about. For testing or prevention services, check with a local health clinic or public health office. Ask what is available near you.";
const nextStep="Check each disease separately. Adding the counts could count a person twice.";
function read(){
  const title = "HIV, TB and malaria profile";
  const meaning = "Each disease contributes one third of its rank. A high rate for one disease can be hidden by lower rates for the others.";
  const limit = "HIV measures prevalence. TB and malaria measure incidence in different populations. Only ranks are combined.";
  const columns = [["hiv","hiv","HIV prevalence","% ages 15–49",false],["tb","tb","TB incidence","per 100,000",false],["mal","mal","Malaria incidence","per 1,000 at risk",false]];
  return readAnnual(title,meaning,limit,columns);
}
