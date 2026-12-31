function read(){
  const title = "Chronic disease burden";
  const meaning = "Higher readings combine more premature deaths from four chronic diseases with more smoking.";
  const limit = "This pairing covers one risk factor. It cannot attribute the deaths to smoking.";
  const columns = [["ncd","ncd","Death risk, ages 30–70","%",false],["smk","smk","Adults who smoke","%",false]];
  return readAnnual(title,meaning,limit,columns);
}
