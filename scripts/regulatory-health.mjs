import {createHash} from "node:crypto";
import {readFile,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {sources} from "./global-source-observation.mjs";
const hash=b=>createHash("sha256").update(b).digest("hex");
const hex=/^[a-f0-9]{64}$/;
export async function assessHealth({report,readEvidence,now=new Date(),maxAgeHours=36}){
 if(!report||report.schema!==1||report.activation!==false||!Array.isArray(report.rows)||!Number.isFinite(Date.parse(report.checkedAt)))throw Error("Invalid source report");
 const age=(now.getTime()-Date.parse(report.checkedAt))/3600000;
 if(age<0||age>maxAgeHours)throw Error("Stale or future-dated source report");
 const seen=new Set(),issues=[],verified=[];
 for(const row of report.rows){
  const s=sources.find(x=>x.id===row.id&&x.country===row.country&&x.url===row.url);
  if(!s||seen.has(row.id)||row.activation!==false)throw Error("Unexpected source record");seen.add(row.id);
  if(!["observation-only","candidate-review-required","quarantined","unavailable"].includes(row.status))throw Error("Unexpected source status");
  if(row.status==="unavailable"){issues.push({id:row.id,category:"source-unavailable"});continue;}
  if(typeof row.digest!=="string"||!hex.test(row.digest)||!Number.isSafeInteger(row.size)||row.size<1||row.size>2097152)throw Error("Invalid evidence reference");
  const bytes=await readEvidence(row.digest);if(bytes.length!==row.size||hash(bytes)!==row.digest)throw Error("Evidence integrity failure: "+row.id);
  if(row.status==="candidate-review-required"&&(!row.candidate||row.candidate.automaticActivation!==false))throw Error("Unsafe candidate");
  verified.push({id:row.id,digest:row.digest,status:row.status});
  if(row.status==="quarantined")issues.push({id:row.id,category:"parser-quarantine"});
 }
 for(const s of sources)if(!seen.has(s.id))issues.push({id:s.id,category:"missing-observation"});
 return {schema:1,checkedAt:report.checkedAt,expected:sources.length,verified,issues,activation:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){const dir=process.argv[2]||"global-observations";try{const report=JSON.parse(await readFile(join(dir,"global-observations.json"),"utf8"));const health=await assessHealth({report,readEvidence:d=>readFile(join(dir,d+".bin"))});await writeFile(join(dir,"health.json"),JSON.stringify(health,null,2)+"\n");console.log(JSON.stringify(health));if(health.issues.length)process.exitCode=1;}catch(e){console.error(e.message);process.exitCode=1;}}
