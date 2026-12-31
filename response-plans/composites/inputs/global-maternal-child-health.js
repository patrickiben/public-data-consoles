const plainLanguage="This compares deaths related to pregnancy and deaths in the first month of life. The two groups get equal weight. One rate is per 100,000 live births and the other is per 1,000, so the score compares their positions separately.";
const publicStep="Ask your local maternity service where to get pregnancy or newborn care and whom to contact outside regular hours. The country figures cannot assess individual symptoms.";
const nextStep="Check both rates and the number of births each rate uses.";
function read(){
  const title = "Maternal and newborn loss";
  const meaning = "Higher readings combine more maternal deaths and more deaths in the first 28 days of life.";
  const limit = "Each group counts half. The underlying ratios use different numbers of live births. These ranks cannot estimate joint risk.";
  const columns = [["mmr","mmr","Maternal deaths","per 100,000 live births",false],["nmr","nmr","Newborn deaths","per 1,000 live births",false]];
  return readAnnual(title,meaning,limit,columns);
}
