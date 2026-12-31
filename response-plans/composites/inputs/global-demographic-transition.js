function read(){
  const title = "Population ageing";
  const meaning = "Higher readings combine an older population with fewer births per woman.";
  const limit = "Describes age structure and fertility. It does not measure economic strain.";
  const columns = [["p65","p65","Age 65 and older","%",false],["tfr","tfr","Fertility","births per woman",true]];
  return readAnnual(title,meaning,limit,columns);
}
