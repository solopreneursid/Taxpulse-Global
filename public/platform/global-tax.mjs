import {countryCalculate,catalog} from "../tax-engine/engine/country.mjs";
import {assessTaxableIncome,compareIndiaRegimes,calculateSalaryRemainder} from "../tax-engine/engine/taxable-income.mjs";
import {calculateIndirectTax} from "../tax-engine/engine/business-tax.mjs";
import data from "../tax-engine/rules/business-tax-2026.json" with {type:"json"};
import {annualIncomeTaxMinor} from "./england-income-core.mjs";
import {calculateIncomeTax,parseIncome} from "./tax-calculator.mjs";
export const engineRevision="6d8917324ecb73f3edf6aa65392491deded0db70";
const countries=catalog().countries;
const scope=(id,period,description,fields)=>({id,label:countries.find(c=>c.code===id).name,currency:countries.find(c=>c.code===id).currency,period,description,fields});
export const scopes={
 income:[
 scope("IN","FY 2026–27","Resident under 60, ordinary wages only, new regime, no other deductions.",["Annual gross salary"]),
 scope("US","Calendar 2026","Federal only; single resident under 65, nonblind, not dependent, standard deduction; no credits or other income.",["Annual gross salary"]),
 scope("GB","2026–27","England resident; ordinary wages and standard Personal Allowance; no other income or deductions.",["Annual gross salary"]),
 scope("CA","Calendar 2026","Federal tax and basic personal credit only; full-year resident. No provincial tax or payroll.",["Annual taxable income","Annual net income for credit calculation"]),
 scope("AU","FY 2026–27","Full-year resident; ordinary taxable income and low-income offset; no Medicare levy or other adjustments.",["Annual taxable income"]),
 scope("DE","Calendar 2026","Individual assessment; no solidarity surcharge, church tax or payroll.",["Annual taxable income"]),
 scope("SG","YA 2026 (2025 income)","Resident chargeable income; before rebates or credits.",["Annual chargeable income"]),
 scope("AE","Calendar 2026","Ordinary employee wages only; excludes business activity, foreign tax and social contributions.",["Annual salary"])],
 salary:[
 scope("GB","2026–27","England resident, ordinary category A employment, 12 monthly payments; no pension, student loan or other income/deductions.",["Monthly gross salary"]),
 scope("US","Calendar 2026","Texas resident, single under 65, nonblind, not dependent; ordinary wages only; standard deduction; federal tax and FICA only; max USD 250,000 annual.",["Annual gross salary"]),
 scope("CA","Calendar 2026","Alberta resident age 18–64, one pensionable and insurable job, no other income/deductions; CAD 60,000–150,000 annual.",["Annual gross salary"]),
 scope("AU","FY 2026–27","Full-year resident, salary equals taxable income, excludes employer super; full 2% Medicare levy, no surcharge/student debt/other adjustments; AUD 100,000–1,000,000 annual.",["Annual gross salary"]),
 scope("IN","FY 2026–27","Resident under 60, new regime, ordinary wages; confirmed EPF wage and professional tax, zero only if not liable; no other deductions.",["Annual gross salary","Monthly EPF contribution wage","Annual professional tax"]),
 scope("SG","2026 income / YA 2027","Full-year resident citizen or third-year-or-later PR below 55; full CPF; equal ordinary monthly wages; no bonus or other adjustments.",["Monthly gross salary"]),
 scope("DE","Calendar 2026","Resident individual, childless age 23–64 outside Saxony, no church tax, fully insured; monthly EUR 2,500–6,450; supply taxable income and actual insurer rate.",["Monthly gross salary","Annual assessed taxable income","Insurer supplemental rate (%)"]),
 scope("AE","Calendar 2026","Non-GCC expatriate private-sector employee, ordinary wages, no pension liability, standard ILOE insurance; supply basic salary.",["Monthly gross salary","Monthly basic salary"])],
 indirect:data.indirectTax.map(r=>({id:r.jurisdiction,label:r.jurisdiction+" · "+r.taxType,currency:r.currency,period:"2026",description:r.scope+" Confirm registered seller and standard-rated supply.",fields:["Supply amount"],country:r.country}))
};
const num=v=>Number(parseIncome(v))/100;
export function estimate(mode,id,values,confirmed,date,priceMode,englandContext){
 if(confirmed!==true)throw Error("Confirm the stated scope.");
 if(!Object.hasOwn(scopes,mode))throw Error("Unsupported calculator.");
 const s=scopes[mode].find(x=>x.id===id);if(!s||!Array.isArray(values)||values.length!==s.fields.length)throw Error("Unsupported scope or inputs.");
 const [a,b,c]=values.map(num);
 let r,tax,base,net=null,contributions=null,sources=[],warnings=[];
 if(mode==="income"){
 if(id==="GB"){const chosen=englandContext?.date??"2026-04-06";const x=annualIncomeTaxMinor(parseIncome(values[0]),chosen,englandContext?.registry);tax=Number(x.incomeTax)/100;base=a;sources=["https://www.gov.uk/income-tax-rates"];r={taxYearLabel:chosen.slice(0,4)+"–"+String(Number(chosen.slice(0,4))+1).slice(2),sourceUrls:sources};}
 else if(id==="IN"){r=compareIndiaRegimes({country:id,taxYear:"2026",grossSalary:a,residentIndividual:true,ageGroup:"under-60",ordinarySalaryOnly:true,oldEligibleDeductions:0,newEligibleDeductions:0}).newRegime;tax=r.incomeTax;base=a;}
 else if(id==="US"){r=countryCalculate({country:id,taxYear:"2026",module:"pit",parameters:{grossSalary:a,preTaxDeductions:0,filingStatus:"single"}});tax=r.result.incomeTax;base=a;}
 else{r=assessTaxableIncome({country:id,taxYear:"2026",...(id==="AE"?{salaryIncome:a,employeeWagesOnly:true}:id==="CA"?{taxableIncome:a,netIncome:b,fullYearResident:true}:id==="DE"?{taxableIncome:a,assessment:"individual"}:{taxableIncome:a,residentEligible:true})});tax=r.incomeTax;base=a;}
 }else if(mode==="salary"){
 if(id==="GB"){const x=calculateIncomeTax({jurisdiction:"GB-ENG",year:"2026-27",period:"monthly",income:parseIncome(values[0])});tax=Number(x.tax)/100;base=Number(x.gross)/100;net=Number(x.net)/100;contributions=Number(x.employeeNI)/100;sources=["https://www.gov.uk/income-tax-rates","https://www.gov.uk/guidance/rates-and-thresholds-for-employers-2026-to-2027"];}
 else{r=calculateSalaryRemainder({country:id,region:id==="US"?"TX":id==="CA"?"AB":id,taxYear:"2026",pay:a,scopeConfirmed:true,...(id==="IN"?{epfMonthlyWage:b,professionalTaxAnnual:c}:id==="DE"?{annualTaxableIncome:b,healthSupplementRate:c}:id==="AE"?{monthlyBasicSalary:b}:{})});tax=r.incomeTax;base=r.annualGross;net=r.annualRemainder;contributions=r.employeeContributions;}
 }else{r=calculateIndirectTax({country:s.country,jurisdiction:id,taxYear:"2026",transactionDate:date,amount:a,mode:priceMode,sellerRegistered:true,standardRatedSupply:true,scopeConfirmed:true});tax=r.taxAmount;base=r.taxableAmount;net=r.grossAmount;}
 if(r){sources=r.sourceUrls??(r.source?[r.source]:sources);warnings=r.warnings??[];}
 if(!sources.length){const row=countries.find(x=>x.code===id);if(row?.source)sources=[row.source];}
 if(![tax,base,...(net===null?[]:[net]),...(contributions===null?[]:[contributions])].every(v=>Number.isFinite(v)&&v>=0))throw Error("Invalid result.");
 return {tax,base,net,contributions,currency:s.currency,period:r?.taxYearLabel??s.period,percent:base===0?0:tax/base*100,sources,warnings,sampleOnly:true,taxRulesVerified:false};
}
