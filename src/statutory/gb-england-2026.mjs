// Review candidate only. Never import this module into a public calculator.
import {annualIncomeTaxMinor} from "../../public/platform/england-income-core.mjs";
import {isoDate} from "../../public/platform/jurisdictions.mjs";
export const rule=Object.freeze({id:"gb-england-nonsavings-2026-27",version:5,market:"GB",region:"England",start:"2026-04-06",end:"2027-04-06",status:"draft",currency:"GBP",evidence:Object.freeze(["GB-TAX-2026","GB-NI-2026","GB-NI-EXAMPLE","GB-ANI","GB-CLASS4","GB-NI-ROUND","GB-BR-EXAMPLE","GB-CODES","GB-EXPENSES","GB-JOB-EXPENSE","GB-MIXED-NI","GB-NI-AMENDMENT","GB-NI-CASE1","GB-NI-CASE2","GB-NI-REG100","GB-PAYE-CUMULATIVE","GB-PAYE-SPEC"])});
const pound=n=>BigInt(n)*100n;
const min=(a,b)=>a<b?a:b,max=(a,b)=>a>b?a:b;
function amount(v){if(typeof v!=="string"||!/^\d{1,9}$/.test(v))throw Error("This annual estimate accepts non-negative whole pounds only.");return pound(v)}
function pennies(v){if(typeof v!=="string"||!/^\d{1,9}(\.\d{1,2})?$/.test(v))throw Error("Invalid pay amount.");const [a,b=""]=v.split(".");return pound(a)+BigInt(b.padEnd(2,"0"))}
function exact(o,k){if(!o||typeof o!=="object"||Array.isArray(o)||Object.keys(o).sort().join(",")!==k.slice().sort().join(","))throw Error("Unsupported input or missing scope declaration.")}
function date(v){isoDate(v);if(v<rule.start||v>=rule.end)throw Error("Unsupported tax year.");}
function band(base,lo,hi,rate){const slice=max(0n,min(base,hi)-lo);return {taxableMinor:slice.toString(),ratePercent:rate,numerator:slice*BigInt(rate)}}
function roundHalfDown(n){return (n+49n)/100n}
// HMRC payroll fixtures disregard digits beyond the third decimal pound before penny rounding.
function payrollNI(bs){const tenthsOfPenny=bs.reduce((s,b)=>s+b.numerator,0n)/10n;return (tenthsOfPenny+4n)/10n}
function asMoney(x){return {currency:"GBP",minor:x.toString()}}
function bands(base,thresholds,rates){const result=[];let lo=0n;for(let i=0;i<rates.length;i++){const hi=thresholds[i]??base;result.push(band(base,lo,hi,rates[i]));lo=hi}return result}
function total(bs){return roundHalfDown(bs.reduce((s,b)=>s+b.numerator,0n))}
function explain(bs){return bs.map(({taxableMinor,ratePercent,numerator})=>({taxableMinor,ratePercent,unroundedTaxNumerator:numerator.toString(),denominator:100}))}
export function incomeTaxCandidate(input){
 exact(input,["date","region","salary","tradeProfit","confirmScope"]);date(input.date);if(input.region!=="England"||input.confirmScope!==true)throw Error("Only England resident adults entitled to standard allowance; no other reliefs, income types or special circumstances.");
 const salary=amount(input.salary),profit=amount(input.tradeProfit),gross=salary+profit;
 const {allowance,taxable,incomeTax,bands:incomeBands}=annualIncomeTaxMinor(gross,input.date);
 return {rule:rule.id,version:rule.version,status:"draft-unreviewed",gross:asMoney(gross),allowance:asMoney(allowance),taxable:asMoney(taxable),incomeTax:asMoney(incomeTax),bands:incomeBands,limitations:["Annual estimate, not PAYE withholding or filing computation.","Only salary and positive taxable trading profit. No deductions beyond standard Personal Allowance and taper; no savings, dividends, pension relief, student loans, benefit charges or losses.","Whole-pound inputs, estimated tax rounded to pence; HMRC filing rounding not validated."]};
}
export function employeeNICandidate(input){
 exact(input,["date","period","category","pay","confirmScope"]);date(input.date);if(input.category!=="A"||input.confirmScope!==true||!["weekly","monthly"].includes(input.period))throw Error("Only ordinary category A employee with one regular employment, no director or deferment.");
 const pay=pennies(input.pay),pt=pound(input.period==="weekly"?242:1048),uel=pound(input.period==="weekly"?967:4189);
 const bs=bands(pay,[pt,uel],[0,8,2]);return {rule:rule.id,status:"draft-unreviewed",period:input.period,employeeNI:asMoney(payrollNI(bs)),bands:explain(bs)};
}
export function class4Candidate(input){
 exact(input,["date","profit","confirmScope"]);date(input.date);if(input.confirmScope!==true)throw Error("Only eligible self-employed adult with no Class 1 employment or special cases.");
 const profit=amount(input.profit),bs=bands(profit,[pound(12570),pound(50270)],[0,6,2]);return {rule:rule.id,status:"draft-unreviewed",class4:asMoney(total(bs)),bands:explain(bs)};
}
export function forecastIncomeTax(input){
 exact(input,["date","region","salary","tradeProfit","confirmScope","incomeTaxPaid","monthsRemaining"]);const r=incomeTaxCandidate({date:input.date,region:input.region,salary:input.salary,tradeProfit:input.tradeProfit,confirmScope:input.confirmScope});
 const paid=pennies(input.incomeTaxPaid);if(!Number.isInteger(input.monthsRemaining)||input.monthsRemaining<1||input.monthsRemaining>12)throw Error("Choose 1–12 months.");const left=max(0n,BigInt(r.incomeTax.minor)-paid),months=BigInt(input.monthsRemaining);
 return {...r,remainingIncomeTax:asMoney(left),monthlyReserve:asMoney((left+months-1n)/months),limitations:[...r.limitations,"Income tax only; excludes NICs, payments on account, penalties and statutory deadlines. Mixed Class 1/Class 4 annual maximum is unsupported."]};
}
export function calculatePAYE(input){
 exact(input,["date","code","basis","grossPay","confirmScope"]);date(input.date);
 const rates={BR:20,D0:40,D1:45,NT:0};if(typeof input.code!=="string"||!Object.hasOwn(rates,input.code)||input.basis!=="non-cumulative"||input.confirmScope!==true)throw Error("Only confirmed non-cumulative BR, D0, D1 or NT, whole-pound taxable pay.");
 const pay=amount(input.grossPay);return {rule:rule.id,status:"draft-unreviewed",taxCode:input.code,basis:"non-cumulative",withheld:asMoney(pay*BigInt(rates[input.code])/100n),limitations:["Input must be whole-pound taxable pay after applicable pre-tax deductions, with the supplied code confirmed by HMRC.","No cumulative, emergency allowance, refunds, other codes, adjustments or payroll filing."]};
}
export function activateStatutoryRule(){throw Error("Independent statutory reviewer approval and release authorization are not implemented. Draft calculation cannot be activated.")}

export function employerNICandidate(input){
 exact(input,["date","period","category","pay","confirmScope"]);date(input.date);if(input.category!=="A"||input.confirmScope!==true||!["weekly","monthly"].includes(input.period))throw Error("Only ordinary category A employment; no special employer relief or allowance.");
 const pay=pennies(input.pay),st=pound(input.period==="weekly"?96:417),bs=bands(pay,[st],[0,15]);return {rule:rule.id,version:rule.version,status:"draft-unreviewed",employerNI:asMoney(payrollNI(bs)),bands:explain(bs),limitations:["Gross secondary contribution before Employment Allowance or employer reliefs; excludes Class 1A/1B and directors."]};
}
export function taxWithConfirmedExpenses(input){
 exact(input,["date","region","salary","employmentExpenses","tradeReceipts","tradeExpenses","confirmScope"]);date(input.date);
 if(input.confirmScope!==true)throw Error("Only confirmed allowable expenses; no eligibility decision.");
 const salary=amount(input.salary),ee=amount(input.employmentExpenses),receipts=amount(input.tradeReceipts),te=amount(input.tradeExpenses);if(ee>salary||te>receipts)throw Error("Losses and excess deductions unsupported.");
 const r=incomeTaxCandidate({date:input.date,region:input.region,salary:((salary-ee)/100n).toString(),tradeProfit:((receipts-te)/100n).toString(),confirmScope:true});
 return {...r,employmentExpenseDeduction:asMoney(ee),tradingExpenseDeduction:asMoney(te),limitations:["Only expenses already confirmed allowable. No trading allowance election, capital allowances, relief selection or losses.","Annual estimate, not PAYE withholding or filing computation. Whole-pound inputs; HMRC filing rounding not verified."]};
}
export function mixedClass4ExhaustedCandidate(input){
 exact(input,["date","profit","mainClass1Paid","confirmScope"]);date(input.date);
 if(input.confirmScope!==true)throw Error("Only ordinary combined employment and self-employment, confirmed main-rate Class 1 amount after adjustments.");
 const profit=amount(input.profit),main=pennies(input.mainClass1Paid),cap=pound(37700)*6n/100n;
 if(main<cap)throw Error("Partial annual maximum cases require further verification; unsupported.");
 const chargeable=max(0n,profit-pound(12570)),due=roundHalfDown(chargeable*2n);
 return {rule:rule.id,version:rule.version,status:"draft-unreviewed",class4:asMoney(due),mainClass1Paid:asMoney(main),mainClass4Cap:asMoney(cap),limitations:["Only exhausted main-rate annual maximum (Case 3), no Class 2 element; main-rate Class 1 amount must be independently established, not total NICs. Other cases, refunds and Class 1 maximum adjustments unsupported."]};
}

export function cumulativeFlatPAYECandidate(input){
 exact(input,["date","code","taxablePayToDate","currentPay","previousNetTax","confirmScope"]);date(input.date);
 const rates={BR:20,D0:40,D1:45,NT:0};
 if(input.confirmScope!==true||typeof input.code!=="string"||!Object.hasOwn(rates,input.code))throw Error("Only confirmed cumulative flat-rate codes.");
 const ytd=amount(input.taxablePayToDate),current=amount(input.currentPay),previous=pennies(input.previousNetTax);
 if(current>ytd)throw Error("Current taxable pay exceeds cumulative pay.");
 const due=ytd*BigInt(rates[input.code])/100n,delta=due-previous;
 // Reject rather than approximate overriding deduction limits.
 if(delta>current/2n)throw Error("Overriding limit or unpaid tax adjustment requires separate payroll processing.");
 return {rule:rule.id,version:rule.version,status:"draft-unreviewed",taxToDate:asMoney(due),withheld:asMoney(max(0n,delta)),refund:asMoney(max(0n,-delta)),limitations:["Whole-pound taxable pay; current pay equals relevant pay for limit test; no prior unpaid tax, special deductions, earlier employer adjustments or tax-code free pay. Confirmed cumulative flat codes only."]};
}
export function mixedClass4Candidate(input){
 exact(input,["date","profit","mainClass1Paid","confirmScope"]);date(input.date);
 if(input.confirmScope!==true)throw Error("Requires independently established main-rate Class 1 liability; no special adjustments or refunds.");
 const profit=amount(input.profit),main=pennies(input.mainClass1Paid),lpl=pound(12570),upl=pound(50270);
 const chargeable=max(0n,profit-lpl),mainBand=max(0n,min(profit,upl)-lpl),cap=(upl-lpl)*6n/100n;
 const remaining=max(0n,cap-main);
 // Retain rational arithmetic until final rounding: main-rate pence capped by remaining; residual profits at 2%.
 const mainNumerator=min(mainBand*6n,remaining*100n);
 const numerator=mainNumerator*2n+chargeable*6n;
 const due=(numerator+149n)/300n;
 const initial=roundHalfDown(mainBand*6n+max(0n,profit-upl)*2n);
 const reduction=max(0n,initial-due);
 return {rule:rule.id,version:rule.version,status:"draft-unreviewed",class4:asMoney(due),estimatedAdjustedClass4:asMoney(due),initialClass4Liability:asMoney(initial),potentialAnnualMaximumReduction:asMoney(reduction),mainClass1Paid:asMoney(main),remainingMainRateCapacity:asMoney(remaining),limitations:["Regulation 100(6) distinguishes initial full liability from any subsequent annual maximum adjustment. The class4 field is the estimated adjusted liability, not the initial amount payable; no automatic refund or reduced payment instruction.","Draft annual maximum model; no Class 2 element from April 2024. No Class 1 annual-maximum refunds, deferment, reduced-rate elections, special cases or filing rounding certification. Main-rate Class 1 must be independently supplied."]};
}
