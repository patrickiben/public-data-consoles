function read(){
  const title = "Air pollution burden";
  const meaning = "Higher readings combine greater exposure to fine particles with more deaths attributed to air pollution.";
  const limit = "Mortality includes household and outdoor pollution. The ranks describe different aspects of the same burden.";
  const columns = [["pm25","pm25","Fine particles","µg/m³",false],["airmort","airmort","Attributed deaths","per 100,000",false]];
  return readAnnual(title,meaning,limit,columns);
}
