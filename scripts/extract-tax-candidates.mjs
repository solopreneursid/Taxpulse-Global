import {capture} from "./archive-statutory-evidence.mjs";
import {extractUkIncomeBands,extractUkNi} from "../public/tax-engine/engine/source-adapters.mjs";
import {baseline,validateEnglandRules} from "../public/platform/england-income-rules.mjs";
import {regularNICandidate} from "../public/platform/england-regular-nic.mjs";
import {mkdir,writeFile} from "node:fs/promises";
import {join} from "node:path";
export function normalizeIncomeCandidate(value){
 if(!value||value.jurisdiction!=="GB-RUK"||value.component!=="regional-income-tax"||value.automaticActivation!==false||value.legalStatus!=="review_required")throw Error("Invalid candidate");
 const p=value.parameters;if(!p.rates.every(v=>Number.isInteger(v/100)))throw Error("Fractional percent requires arithmetic review");
 const version=1,year=value.taxYear;
 const row={id:"gb-england-pit-"+year+"-v"+version,version,start:value.effectiveFrom,end:value.effectiveUntil,status:"draft",source:"https://www.gov.uk/income-tax-rates",allowance:p.allowance.base,taperStart:p.allowance.taperStart,taperDivisor:p.allowance.taperDivisor,bounds:p.bounds,rates:p.rates.map(v=>v/100)};
 validateEnglandRules([row]);return row;
}
export function classifyIncome(row){
 validateEnglandRules([row]);const existing=baseline.find(x=>x.start===row.start);
 if(existing){const fields=["allowance","taperStart","taperDivisor","bounds","rates"];return fields.every(k=>JSON.stringify(row[k])===JSON.stringify(existing[k]))?"unchanged":"same-period-review-required";}
 try{validateEnglandRules([...baseline,row].sort((a,b)=>a.start.localeCompare(b.start)));return "new-period-review-required";}catch{return "period-conflict";}
}
const sources=[{id:"GB-PIT-CURRENT",url:"https://www.gov.uk/income-tax-rates"},{id:"GB-NI-CURRENT",url:"https://www.gov.uk/guidance/rates-and-thresholds-for-employers-2026-to-2027"}];
export async function acquireCandidates(dir,fetcher=fetch){
 await mkdir(dir,{recursive:true});const items=[];
 for(const s of sources){let evidence;try{
 const {bytes,...meta}=await capture(s,fetcher);evidence=meta;await writeFile(join(dir,meta.sha256+".bin"),bytes);
 const html=new TextDecoder("utf-8",{fatal:true}).decode(bytes);
 if(s.id==="GB-PIT-CURRENT"){const candidate=normalizeIncomeCandidate(extractUkIncomeBands(html));items.push({source:s,metadata:evidence,candidate,status:classifyIncome(candidate),activation:false});}
 else{const candidate=extractUkNi(html,2026);const p=candidate.parameters;const unchanged=p.monthlyLower===1048&&p.monthlyUpper===4189&&p.mainRateBasisPoints===800&&p.upperRateBasisPoints===200;items.push({source:s,metadata:evidence,candidate,status:unchanged?"unchanged":"statutory-review-required",activation:false});}
 }catch(e){items.push({source:s,metadata:evidence??null,status:"quarantined",reason:String(e.message).slice(0,200),activation:false});}}
 const report={schema:1,observedAt:new Date().toISOString(),items,activation:false};await writeFile(join(dir,"candidates.json"),JSON.stringify(report,null,2)+"\n");return report;
}
if(process.argv[1]&&new URL(import.meta.url).pathname===process.argv[1]){const report=await acquireCandidates(process.argv[2]||"tax-candidates");console.log(JSON.stringify(report,null,2));if(report.items.some(x=>x.status!=="unchanged"))process.exitCode=1;}
