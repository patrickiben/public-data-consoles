const plainLanguage="This compares how many people lack enough food and how many young children weigh too little for their age. One figure can cover several years. The other may come from a single survey.";
const publicStep="To find food or nutrition support, contact a local health center or food assistance service. Ask who can use it and when it is open.";
const nextStep="Check when children were weighed and how many countries reported both figures.";
function read(){
  const title = "Population and child nutrition";
  const meaning = "Higher readings combine more undernourishment across the population and more underweight children.";
  const limit = "Child surveys can be years apart. The population series can group low estimates at its reporting floor. Check the comparison year.";
  const columns = [["und","und","Undernourishment","%",false],["uw","uw","Underweight children","% under age 5",false]];
  return readAnnual(title,meaning,limit,columns);
}
