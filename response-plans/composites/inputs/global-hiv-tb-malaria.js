function read(){
  const title = "Infectious disease burden";
  const meaning = "Higher readings indicate heavier combined burdens of HIV, TB and malaria.";
  const limit = "HIV measures prevalence. TB and malaria measure incidence in different populations. Only ranks are combined.";
  const columns = [["hiv","hiv","HIV prevalence","% ages 15–49",false],["tb","tb","TB incidence","per 100,000",false],["mal","mal","Malaria incidence","per 1,000 at risk",false]];
  return readAnnual(title,meaning,limit,columns);
}
