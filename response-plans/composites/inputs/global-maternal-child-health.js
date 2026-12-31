function read(){
  const title = "Maternal and newborn loss";
  const meaning = "Higher readings combine more maternal deaths and more deaths in the first 28 days of life.";
  const limit = "The denominators differ. The combined reading describes national patterns, never individual risk.";
  const columns = [["mmr","mmr","Maternal deaths","per 100,000 live births",false],["nmr","nmr","Newborn deaths","per 1,000 live births",false]];
  return readAnnual(title,meaning,limit,columns);
}
