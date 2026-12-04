import {createHash} from "node:crypto";
import {mkdir,readFile,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {sources} from "./global-source-observation.mjs";
import {assessHealth} from "./regulatory-health.mjs";
import {queue} from "./global-review-queue.mjs";
import {compareQueue} from "../verification/source-comparison.mjs";
import {sourceAudit} from "../verification/stage2-source-check.mjs";

const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const hex = /^[a-f0-9]{64}$/;
export async function buildRecoveryReport({report,readEvidence,now=new Date()}) {
  const health = await assessHealth({report,readEvidence,now});
  const reviewed = await queue({report,readEvidence,now});
  const core = compareQueue(reviewed);
  const advanced = await sourceAudit({report,readEvidence,now});
  const countries = [...new Set(sources.map(s=>s.country))].sort().map(country=>{
    const ids = new Set(sources.filter(s=>s.country===country).map(s=>s.id));
    const sourceIssues = health.issues.filter(i=>ids.has(i.id));
    const coreIssues = core.rows.filter(x=>x.jurisdiction.split("-")[0]===country && x.status!=="reference-parameters-matched");
    const advancedIssues = advanced.rows.filter(x=>ids.has(x.id)&&x.status!=="reference-parameters-matched");
    const conflicts = reviewed.items.filter(x=>x.jurisdiction.split("-")[0]===country&&x.status==="conflicting-evidence");
    const blocked = sourceIssues.length+coreIssues.length+advancedIssues.length+conflicts.length>0;
    return {country,sourceIssues,coreIssues,advancedIssues,conflicts,status:blocked?"investigation-required":"no-detected-component-failure",productionAuthorized:false};
  });
  return {schema:1,checkedAt:report.checkedAt,countries,unstructuredScopes:advanced.coverage.filter(x=>x.status==="no-structured-check").map(x=>x.id),productionAuthorized:false};
}
export async function archiveEvidence({report,readEvidence,destination,now=new Date()}) {
  await assessHealth({report,readEvidence,now});
  await mkdir(destination,{recursive:true});
  const blobs = [...new Set(report.rows.filter(r=>r.status!=="unavailable").map(r=>r.digest))].sort();
  for(const key of blobs){
    if(!hex.test(key))throw Error("Invalid evidence digest");
    const bytes=await readEvidence(key);
    if(digest(bytes)!==key)throw Error("Evidence altered during archive");
    const path=join(destination,key+".bin");
    try{await writeFile(path,bytes,{flag:"wx"});}catch(e){if(e.code!=="EEXIST")throw e;if(digest(await readFile(path))!==key)throw Error("Existing archive evidence corrupted");}
  }
  const bytes=Buffer.from(JSON.stringify(report));
  const key=digest(bytes);
  try{await writeFile(join(destination,key+".json"),bytes,{flag:"wx"});}catch(e){if(e.code!=="EEXIST")throw e;if(digest(await readFile(join(destination,key+".json")))!==key)throw Error("Archive manifest corrupted");}
  return {manifest:key,blobs,activation:false};
}
export async function restoreEvidence({destination,manifest,now=new Date()}){
  if(typeof manifest!=="string"||!hex.test(manifest))throw Error("Invalid manifest digest");
  const bytes=await readFile(join(destination,manifest+".json"));
  if(digest(bytes)!==manifest)throw Error("Archive manifest integrity failure");
  const report=JSON.parse(bytes.toString("utf8"));
  const readEvidence=key=>{if(!hex.test(key))throw Error("Invalid evidence key");return readFile(join(destination,key+".bin"));};
  await assessHealth({report,readEvidence,now});
  return {report,readEvidence,activation:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const dir=process.argv[2]||"global-observations";
  const report=JSON.parse(await readFile(join(dir,"global-observations.json"),"utf8"));
  const readEvidence=key=>{if(!hex.test(key))throw Error("Invalid evidence key");return readFile(join(dir,key+".bin"));};
  const now=new Date();
  const recovery=await buildRecoveryReport({report,readEvidence,now});
  const destination=join(dir,"recovery-archive");
  const archived=await archiveEvidence({report,readEvidence,destination,now});
  await restoreEvidence({destination,manifest:archived.manifest,now});
  await writeFile(join(dir,"recovery-report.json"),JSON.stringify({...recovery,archive:archived},null,2)+"\n");
  for(const c of recovery.countries.filter(c=>c.status==="investigation-required"))console.log("::warning title=Regulatory evidence incomplete::"+c.country);
  console.log(JSON.stringify({countries:recovery.countries.length,blocked:recovery.countries.filter(c=>c.status==="investigation-required").length,unstructuredScopes:recovery.unstructuredScopes.length,archiveVerified:true,productionAuthorized:false}));
  if(recovery.countries.some(c=>c.status==="investigation-required")||recovery.unstructuredScopes.length)process.exitCode=1;
}
