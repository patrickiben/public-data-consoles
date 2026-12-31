function read(){
  const title = "Water and sanitation gaps";
  const meaning = "Higher readings indicate less access to safely managed water and sanitation.";
  const limit = "A household can lack both services. This comparison cannot count households without either service.";
  const columns = [["smdw","s_smdw","Drinking water","%",true],["smss","s_smss","Sanitation","%",true]];
  return readAnnual(title,meaning,limit,columns);
}
