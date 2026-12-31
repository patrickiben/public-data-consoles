function read(){
  const title = "Child health gaps";
  const meaning = "Higher readings combine higher child mortality and lower vaccine coverage.";
  const limit = "DTP3 describes one preventive service. The comparison cannot explain differences in mortality.";
  const columns = [["u5","u5","Deaths before age 5","per 1,000 live births",false],["dtp","dtp","DTP3 coverage","%",true]];
  return readAnnual(title,meaning,limit,columns);
}
