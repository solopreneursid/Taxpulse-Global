import {forecastIncomeTax} from "./gb-england-2026.mjs";
import {validateScenario,simulate} from "../../public/platform/scenario.mjs";
import {parseMoney,add,decimal,money} from "../../public/platform/money.mjs";
export function previewTaxAwareScenario(scenario,forecast,confirm){
 const p=validateScenario(scenario);
 if(confirm!==true||p.market!=="GB"||p.currency!=="GBP"||p.asOf!==forecast?.date||p.months!==forecast?.monthsRemaining)throw Error("Explicit private estimate confirmation and matching dates, market and remaining horizon required.");
 if(p.months>12)throw Error("Tax reserve cannot span beyond candidate tax year.");
 const start=new Date(p.asOf+"T00:00:00Z");const end=new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+p.months,start.getUTCDate()));if(end.toISOString().slice(0,10)>"2027-04-06")throw Error("Projection crosses supported tax-year boundary.");
 const tax=forecastIncomeTax(forecast);
 const extra=add(parseMoney("GBP",p.monthlyTaxReserve),money("GBP",BigInt(tax.monthlyReserve.minor)));
 return {status:"private-draft-unreviewed",tax,projection:simulate({...p,monthlyTaxReserve:decimal(extra)}),assumptions:["Original scenario income must already reflect withheld cash deductions. Original reserve must exclude additional income tax to avoid double counting.","Calculated reserve covers estimated unpaid income tax only. No NIC aggregation, filing deadlines or statutory installment schedule."]};
}
