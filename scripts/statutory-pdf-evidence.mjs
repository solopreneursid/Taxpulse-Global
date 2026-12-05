import {createHash} from "node:crypto";
import {mkdir,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
export const documents=Object.freeze([
 Object.freeze({id:"IN-FINANCE-ACT-2026",url:"https://www.incometaxindia.gov.in/documents/d/guest/finance-act-2026-pdf-1"}),
 Object.freeze({id:"IN-INCOME-TAX-ACT-2025-FA2026",url:"https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf"})
]);
const maxBytes=8*1024*1024;
export async function capturePdf(doc,fetcher=fetch){
 if(!documents.some(d=>d.id===doc?.id&&d.url===doc?.url))throw Error("Unapproved document");
 const r=await fetcher(doc.url,{redirect:"error",signal:AbortSignal.timeout(30000),headers:{Accept:"application/pdf","User-Agent":"TaxPulseRegulatoryObservation/1.0"}});
 if(!r.ok||!r.body||!/^application\/pdf(?:\s*;|$)/i.test(r.headers.get("content-type")||"")){await r.body?.cancel();throw Error("Unexpected PDF response: "+r.status);}
 const reader=r.body.getReader(),chunks=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>maxBytes){await reader.cancel();throw Error("PDF size limit");}chunks.push(value);}}finally{reader.releaseLock();}
 const bytes=Buffer.concat(chunks);if(bytes.subarray(0,5).toString()!=="%PDF-"||!bytes.subarray(-2048).toString("latin1").includes("%%EOF"))throw Error("Invalid PDF envelope");
 const digest=createHash("sha256").update(bytes).digest("hex");
 return {bytes,row:{...doc,status:"captured-review-required",digest,size,semanticVerification:false,productionAuthorized:false}};
}
export async function collectPdfs(dir,fetcher=fetch){await mkdir(dir,{recursive:true});const rows=[];for(const doc of documents){try{const {bytes,row}=await capturePdf(doc,fetcher);await writeFile(join(dir,row.digest+".pdf"),bytes);rows.push(row);}catch(e){rows.push({...doc,status:"unavailable",reason:String(e.message).slice(0,180),semanticVerification:false,productionAuthorized:false});}}const report={schema:1,checkedAt:new Date().toISOString(),rows,productionAuthorized:false};await writeFile(join(dir,"pdf-evidence.json"),JSON.stringify(report,null,2)+"\n");return report;}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){const r=await collectPdfs(process.argv[2]||"pdf-evidence");console.log(JSON.stringify(r));if(r.rows.some(x=>x.status!=="captured-review-required"))process.exitCode=1;}
