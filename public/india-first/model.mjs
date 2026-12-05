import {compareIndiaRegimes} from "../tax-engine/engine/taxable-income.mjs";
export const MAX_GROSS=5000000;
export const PERIOD="Tax Year 2026–27 (1 April 2026 – 31 March 2027)";
export function calculateSalary({salary,confirmed}){
 if(confirmed!==true)throw Error("Confirm all eligibility conditions.");
 if(typeof salary!=="string"||!/^\d{1,7}$/.test(salary.trim()))throw Error("Enter annual gross taxable salary in whole rupees.");
 const gross=Number(salary.trim());
 if(!Number.isSafeInteger(gross)||gross<0||gross>MAX_GROSS)throw Error("Supported salary: ₹0 to ₹50,00,000.");
 const q=compareIndiaRegimes({country:"IN",taxYear:"2026",grossSalary:gross,residentIndividual:true,ageGroup:"under-60",ordinarySalaryOnly:true,oldEligibleDeductions:0,newEligibleDeductions:0});
 const r=q.newRegime;if(q.taxRulesVerified!==false||q.sampleOnly!==true||r.surchargeApplied!==0)throw Error("Unsupported release or surcharge state.");
 return {gross,period:PERIOD,currency:"INR",ruleId:q.ruleId,standardDeduction:r.standardDeduction,taxableIncome:r.taxableIncome,brackets:r.brackets.map(b=>({...b,ratePercent:b.rate*100})),baseTax:r.taxBeforeRebate,rebate:r.rebateApplied,marginalRelief:r.rebateMarginalRelief,cess:r.cessAmount,rounding:r.incomeTax-r.taxBeforeFinalRounding,tax:r.incomeTax,remaining:gross-r.incomeTax,sourceUrls:q.sourceUrls,productionAuthorized:false};
}
