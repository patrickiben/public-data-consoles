const plainLanguage="Imagine 100 children. If 8 miss the third dose against diphtheria, tetanus and whooping cough and 12 miss their first measles dose, the average gap is 10. We cannot tell how many missed both.";
const publicStep="If you are checking a child’s vaccines, look for their vaccination record. A clinic can review it with you and tell you where to book a visit.";
const nextStep="Check each vaccine’s coverage and the year it was measured.";
function read(){
  const title = "Child vaccination gaps";
  const meaning = "Each vaccine counts half. A score of 10 means the two coverage gaps average 10 percentage points.";
  const limit = "Dose coverage cannot identify how many children missed both vaccines.";
  const columns = [["dtp","dtp","DTP, third dose","%",true],["mcv","mcv","Measles, first dose","%",true]];
  return readAnnual(title,meaning,limit,columns);
}
