const plainLanguage="The score rises when a country spends less per person on health or people pay a larger share directly. It compares countries. Currency changes can change the result even when care stays the same.";
const publicStep="For a planned visit, ask the provider for an estimate in writing. Check what your coverage pays and which charges you may have to pay yourself.";
const nextStep="Review what families pay alongside total spending and the report year.";
function read(){
  const title = "Health spending and payment mix";
  const meaning = "Higher readings combine lower spending per person and greater reliance on direct household payments.";
  const limit = "Current US dollars reflect exchange rates. Both indicators depend on total spending. They cannot establish household financial hardship.";
  const columns = [["pc","pc","Health spending","US$ per person",true],["oop","oop","Paid out of pocket","% of spending",false]];
  return readAnnual(title,meaning,limit,columns);
}
