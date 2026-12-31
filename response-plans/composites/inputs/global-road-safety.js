const plainLanguage="Each year, the score compares road deaths per 100,000 people in the same group of countries. It averages three years. A rising rate and a falling rate can have the same average.";
const publicStep="For a trip today, check local road closures and travel notices. For a recurring problem, note the street or crossing and ask your local road agency how to report it.";
const nextStep="Look at the first and last rates to see which way the numbers moved.";
function read(){
  const title = "Road deaths over time";
  const meaning = "Higher readings indicate higher road death rates across three annual comparisons.";
  const limit = "One series measured three times. Every year counts equally. The same score can arise from rising or falling death rates.";
  const columns = [["traf","traf","Latest year","per 100,000",false,0],["traf","traf","One year earlier","per 100,000",false,1],["traf","traf","Two years earlier","per 100,000",false,2]];
  return readAnnual(title,meaning,limit,columns);
}
