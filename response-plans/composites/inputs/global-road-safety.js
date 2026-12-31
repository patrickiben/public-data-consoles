function read(){
  const title = "Road deaths over time";
  const meaning = "Higher readings indicate higher road death rates across three annual comparisons.";
  const limit = "The reading summarizes the level over three years. It does not show the direction of change.";
  const columns = [["traf","traf","Latest year","per 100,000",false,0],["traf","traf","One year earlier","per 100,000",false,1],["traf","traf","Two years earlier","per 100,000",false,2]];
  return readAnnual(title,meaning,limit,columns);
}
