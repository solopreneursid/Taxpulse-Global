// Stage 1: arithmetic only; no statutory rules or inferred tax rates.
export const markets = ["IN","US","GB"];
export const experiments = ["career","reserve","mobility"];
export const currencies = {IN:"INR",US:"USD",GB:"GBP"};
export function minor(value) {
  if (typeof value !== "string" || !/^\d{1,10}(\.\d{1,2})?$/.test(value)) throw Error("Enter a non-negative amount with up to two decimals.");
  const [whole, fraction=""] = value.split(".");
  return Number(whole)*100+Number(fraction.padEnd(2,"0"));
}
function amount(n) { if (!Number.isSafeInteger(n) || n<0 || n>999999999999) throw Error("Amount outside supported range."); return n; }
export function career(a,b,c,d) {
  [a,b,c,d].forEach(amount);
  return {current:a-b,proposed:c-d,delta:(c-d)-(a-b)};
}
export function reserve(estimate,paid,saved,months) {
  [estimate,paid,saved].forEach(amount);
  if (!Number.isInteger(months)||months<1||months>12) throw Error("Choose 1–12 months.");
  const remaining=Math.max(0,estimate-paid-saved);
  return {remaining,monthly:Math.ceil(remaining/months),excess:Math.max(0,paid+saved-estimate)};
}
export function mobility(currentNet,currentCost,targetNet,targetCost,moveCost) {
  [currentNet,currentCost,targetNet,targetCost,moveCost].forEach(amount);
  const current=currentNet-currentCost, target=targetNet-targetCost;
  return {current,target,firstYear:(target-current)*12-moveCost};
}
export function format(n,currency){return new Intl.NumberFormat("en",{style:"currency",currency}).format(n/100);}
