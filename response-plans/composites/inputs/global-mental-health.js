function read(){
  const title = "Suicide mortality by sex";
  const meaning = "Higher readings reflect higher reported suicide mortality across the two population groups.";
  const limit = "Both groups count equally. Reporting varies, and suicide deaths alone cannot describe mental health.";
  const columns = [["mal","mal","Male mortality","per 100,000 males",false],["fem","fem","Female mortality","per 100,000 females",false]];
  return readAnnual(title,meaning,limit,columns);
}
