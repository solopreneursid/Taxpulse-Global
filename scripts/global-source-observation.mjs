import {extractCandidate} from "../public/tax-engine/engine/source-adapters.mjs";
import {createHash} from "node:crypto";
import {mkdir,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
export const sources=Object.freeze([
 ["US-1","US","https://www.ssa.gov/OACT/COLA/cbb.html"],
 ["US-0","US","https://www.irs.gov/irb/2025-45_IRB"],
 ["GB-2","GB","https://www.gov.uk/income-tax-rates"],
 ["GB-HISTORY","GB","https://www.gov.uk/government/publications/rates-and-allowances-income-tax/income-tax-rates-and-allowances-current-and-past"],
 ["GB-SCT-bands","GB","https://www.gov.uk/scottish-income-tax/how-it-works"],
 ["GB-NI-2026","GB","https://www.gov.uk/guidance/rates-and-thresholds-for-employers-2026-to-2027"],
 ["CA-regional-brackets","CA","https://www.canada.ca/en/revenue-agency/services/tax/individuals/tax-rates-brackets/current-year.html"],
 ["CA-6","CA","https://www.canada.ca/en/revenue-agency/services/forms-publications/payroll/t4032-payroll-deductions-tables/t4032pe-july/t4032pe-july-general-information.html"],
 ["CA-QC-rate","CA","https://www.revenuquebec.ca/en/citizens/income-tax-return/completing-your-income-tax-return/income-tax-rates/"],
 ["SG-8","SG","https://www.iras.gov.sg/taxes/individual-income-tax/basics-of-individual-income-tax/tax-residency-and-tax-rates/individual-income-tax-rates"],
 ["IN-PIT","IN","https://www.incometax.gov.in/iec/foportal/help/individual/return-applicable-1"],
 ["IN-GST","IN","https://www.gstcouncil.gov.in/cgst-rate-notification"],
 ["DE-PIT","DE","https://www.gesetze-im-internet.de/estg/__32a.html"],
 ["AU-PIT","AU","https://www.ato.gov.au/tax-rates-and-codes/tax-rates-australian-residents"],
 ["AE-PIT","AE","https://u.ae/en/information-and-services/finance-and-investment/taxation"]
].map(([id,country,url])=>Object.freeze({id,country,url})));
const MAX=2*1024*1024,hash=b=>createHash("sha256").update(b).digest("hex");
export async function observeSource(source,fetcher=fetch){
 if(!sources.some(s=>s.id===source?.id&&s.url===source.url&&s.country===source.country))throw Error("Unapproved source");
 const response=await fetcher(source.url,{redirect:"error",signal:AbortSignal.timeout(15000),headers:{Accept:"text/html,application/xhtml+xml","User-Agent":"TaxPulseRegulatoryObservation/1.0"}});
 if(!response.ok||!response.body||!/^text\/html|^application\/xhtml\+xml/i.test(response.headers.get("content-type")||""))throw Error("Unexpected source response: "+response.status);
 const reader=response.body.getReader(),chunks=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>MAX){await reader.cancel();throw Error("Source size exceeded");}chunks.push(value);}}finally{reader.releaseLock();}
 if(!size)throw Error("Empty source");const bytes=Buffer.concat(chunks),digest=hash(bytes);
 let candidate=null,status="observation-only",reason=null;
 try{candidate=extractCandidate(source,bytes);if(candidate){if(candidate.automaticActivation!==false)throw Error("Unsafe candidate");status="candidate-review-required";}}catch(e){status="quarantined";reason=String(e.message).slice(0,180);}
 return {bytes,row:{...source,digest,size,status,reason,candidate,activation:false}};
}
export async function collect(dir,fetcher=fetch){await mkdir(dir,{recursive:true});const rows=[];for(let i=0;i<sources.length;i+=3){const batch=await Promise.all(sources.slice(i,i+3).map(async s=>{try{const {bytes,row}=await observeSource(s,fetcher);await writeFile(join(dir,row.digest+".bin"),bytes);return row;}catch(e){return {...s,status:"unavailable",reason:String(e.message).slice(0,180),activation:false};}}));rows.push(...batch);}
 const report={schema:1,checkedAt:new Date().toISOString(),activation:false,rows};await writeFile(join(dir,"global-observations.json"),JSON.stringify(report,null,2)+"\n");return report;}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){const report=await collect(process.argv[2]||"global-observations");console.log(JSON.stringify(report.rows.map(({id,country,status,reason})=>({id,country,status,reason})),null,2));if(report.rows.some(r=>["unavailable","quarantined"].includes(r.status)))process.exitCode=1;}
