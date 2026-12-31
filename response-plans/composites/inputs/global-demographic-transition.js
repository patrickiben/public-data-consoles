const plainLanguage="A higher number means more older adults, fewer births per woman, or both, compared with other countries. These changes can happen decades apart. The score describes the population without judging it.";
const publicStep="If you are arranging help for an older relative, check local transport, home support and waiting lists. A national age profile cannot show which services have openings.";
const nextStep="Check the age and birth figures separately before planning services.";
function read(){
  const title = "Age structure and fertility";
  const meaning = "Higher readings combine an older population with fewer births per woman.";
  const limit = "Describes age structure and fertility. It does not measure economic strain.";
  const columns = [["p65","p65","Age 65 and older","%",false],["tfr","tfr","Fertility","births per woman",true]];
  return readAnnual(title,meaning,limit,columns);
}
