import {readFile,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {createHash} from "node:crypto";
import {documents} from "./statutory-pdf-evidence.mjs";
const baseline={"IN-FINANCE-ACT-2026":"f01136356e61b2534328153941a68f13afd06fe8587d347757c89101d9cc564f","IN-INCOME-TAX-ACT-2025-FA2026":"d54a0ed6a91673d1a4fbcef9b5e472c3efe441139fae38f85a5a0c5b2cfc998b"};
const sha=b=>createHash("sha256").update(b).digest("hex");
export async function freshness(report,readEvidence,now=new Date()){
 if(report?.schema!==1||report.productionAuthorized!==false||!Array.isArray(report.rows)||!Number.isFinite(Date.parse(report.checkedAt))||Date.parse(report.checkedAt)>now.getTime()||now.getTime()-Date.parse(report.checkedAt)>36*3600000)throw Error("Missing or stale official PDF capture.");
 const rows=[];for(const doc of documents){const matches=report.rows.filter(r=>r.id===doc.id&&r.url===doc.url);if(matches.length!==1)throw Error("Missing/duplicate PDF record.");const r=matches[0];if(r.status!=="captured-review-required"){rows.push({id:r.id,status:"source-unavailable"});continue;}if(!/^[a-f0-9]{64}$/.test(r.digest)||r.semanticVerification!==false||r.productionAuthorized!==false)throw Error("Unsafe PDF record.");const b=await readEvidence(r.digest);if(b.length!==r.size||sha(b)!==r.digest)throw Error("PDF evidence hash mismatch.");rows.push({id:r.id,digest:r.digest,reviewedBaseline:baseline[r.id],status:r.digest===baseline[r.id]?"same-reviewed-document-bytes":"changed-document-review-required"});}
 return {schema:1,checkedAt:report.checkedAt,rows,reviewRenewalRequired:true,signatureExpiryExtended:false,productionAuthorized:false,activation:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){const dir=process.argv[2]||"pdf-evidence";try{const r=await freshness(JSON.parse(await readFile(join(dir,"pdf-evidence.json"),"utf8")),d=>readFile(join(dir,d+".pdf")));await writeFile(join(dir,"renewal-status.json"),JSON.stringify(r,null,2)+"\n");console.log(JSON.stringify(r));if(r.rows.some(x=>x.status!=="same-reviewed-document-bytes"))process.exitCode=1;}catch(e){console.error(e.message);process.exitCode=1;}}
