function read(){
  const title = "Health financing pressure";
  const meaning = "Higher readings combine lower spending per person and greater reliance on direct household payments.";
  const limit = "Current US dollars reflect exchange rates. The household share does not measure affordability.";
  const columns = [["pc","pc","Health spending","US$ per person",true],["oop","oop","Paid out of pocket","% of spending",false]];
  return readAnnual(title,meaning,limit,columns);
}
