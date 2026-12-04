import {createHash} from "node:crypto";
import {readFile,readdir,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {getCountries,getOptions,getScope,calculate} from "../public/rebuild/model.mjs";
import {runVerification} from "../verification/run.mjs";
import {cases} from "../verification/stage2-cases.mjs";
import {evidence} from "../verification/evidence.mjs";
import {assessHealth} from "./regulatory-health.mjs";
import {queue} from "./global-review-queue.mjs";
import {compareQueue} from "../verification/source-comparison.mjs";
import {sourceAudit} from "../verification/stage2-source-check.mjs";
import {evaluateReleaseReview} from "../public/platform/statutory-review-gate.mjs";

const hash=value=>createHash("sha256").update(value).digest("hex");
const digest=value=>hash(JSON.stringify(value));
const hex=/^[a-f0-9]{64}$/;
const modes=["income","salary","regional","corporate","indirect","gain","dividend","history","self","compare","partnership","credit"];
export async function buildFingerprint(dir){
 const entries=[];
 async function walk(relative=""){
  for(const d of (await readdir(join(dir,relative),{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
   const path=join(relative,d.name);if(d.isDirectory())await walk(path);
   else if(d.isFile())entries.push([path,hash(await readFile(join(dir,path)))]);
   else throw Error("Unexpected build entry");
  }
 }
 await walk();if(!entries.some(([p])=>p==="index.html"))throw Error("Missing preview build");
 return digest(entries);
}
export function scopeManifest(row,version,expiresAt,now=new Date()){
 if(row?.status!=="ready-for-independent-review"||row.productionAuthorized!==false||typeof row.scopeKey!=="string"||!/^[a-z]+\.[A-Za-z0-9-]+$/.test(row.scopeKey)||typeof row.period!=="string"||![row.buildDigest,row.evidenceDigest,row.testsDigest].every(v=>typeof v==="string"&&hex.test(v))||!Number.isSafeInteger(version)||version<1)throw Error("Scope is not ready for independent review");
 const time=Date.parse(row.checkedAt),expires=Date.parse(expiresAt),current=now.getTime();
 if(!Number.isFinite(time)||!Number.isFinite(expires)||!Number.isFinite(current)||time>current||current-time>36*3600000||expires<=current||expires-time>36*3600000)throw Error("Stale or invalid scope approval window");
 return {ruleId:row.scopeKey,version,codeDigest:digest({buildDigest:row.buildDigest,period:row.period,scope:row.scopeKey,checkedAt:row.checkedAt,expiresAt}),evidenceDigest:row.evidenceDigest,testsDigest:row.testsDigest};
}
export async function qualifyScope({row,version,expiresAt,attestations,trustedKeys,sequenceFloor,now=new Date()}){
 if(!Number.isSafeInteger(sequenceFloor)||sequenceFloor<1||version<sequenceFloor)throw Error("Invalid or rolled-back release sequence");
 const manifest=scopeManifest(row,version,expiresAt,now);
 await evaluateReleaseReview(manifest,attestations,trustedKeys,now);
 return {scopeKey:row.scopeKey,version,expiresAt,status:"eligible-for-controlled-release-review",productionAuthorized:false,activation:false};
}
// Match only relevant structured statutory components; never treat unrelated
// jurisdiction failures as global blockers or absence of a check as proof.
export function scopeUsesCoreComponent({mode,id,country},row){
 const key=row.jurisdiction+":"+row.component;
 if(mode==="regional"){
  if(id==="regional-ca-qc")return key==="CA-QC:regional-income-tax";
  if(id==="GB-SCT")return ["GB-SCT:regional-income-tax","GB-SCT:regional-paye-bands"].includes(key);
  return key===id+":regional-income-tax";
 }
 if(mode==="history"&&country==="GB")return key==="GB-RUK:regional-income-tax";
 if(country==="GB"&&["income","salary","gain","dividend"].includes(mode))return (key==="GB-RUK:regional-income-tax"&&row.period?.effectiveFrom==="2026-04-06")||(mode==="salary"&&key==="GB:ni");
 if(country==="US"&&mode==="salary")return key==="US:oasdi";
 if(country==="CA"&&["income","salary"].includes(mode))return key==="CA:national-assessment"||(mode==="salary"&&["CA-AB:regional-income-tax","CA:cpp-ei"].includes(key));
 if(country==="SG"&&["income","salary"].includes(mode))return key==="SG:national-assessment";
 if(country==="AU"&&["income","salary"].includes(mode))return key==="AU:resident-ordinary-income-bands";
 return false;
}
export async function readiness({report,readEvidence,buildDigest,now=new Date()}){
 if(typeof buildDigest!=="string"||!hex.test(buildDigest))throw Error("Invalid build digest");
 const health=await assessHealth({report,readEvidence,now});
 const q=await queue({report,readEvidence,now});
 const coreAudit=compareQueue(q),advancedAudit=await sourceAudit({report,readEvidence,now}),core=runVerification({now});
 const scopeRows=[];
 for(const {id:country} of getCountries())for(const mode of modes)for(const {id} of getOptions(mode,country)){
  const s=getScope(mode,id),scopeKey=mode+"."+id,urls=[...new Set(s.advanced?s.sources:evidence(mode,id).urls)].sort();
  const checks=s.advanced?cases.filter(c=>c[0]===id).map(([,values,expected])=>{
   try{const actual=calculate({mode,country:id,values,confirmed:true}).amount;return {values,expected,actual,status:Math.round(actual*100)===Math.round(expected*100)?"matched":"discrepancy"};}catch(e){return {values,expected,status:"error",reason:e.message};}
  }):core.rows.find(r=>r.mode===mode&&r.id===id)?.checks??[];
  const external=s.advanced?[]:core.rows.find(r=>r.mode===mode&&r.id===id)?.external??[];
  const tested=checks.length>0&&[...checks,...external].every(c=>c.status==="matched");
  const observed=urls.map(url=>{
   const records=report.rows.filter(r=>r.url===url),valid=records.filter(r=>health.verified.some(v=>v.id===r.id&&v.digest===r.digest)&&!health.issues.some(i=>i.id===r.id));
   return {url,evidence:valid.map(r=>({id:r.id,digest:r.digest})).sort((a,b)=>a.id.localeCompare(b.id)),status:valid.length&&records.every(r=>valid.includes(r))?"captured":"unavailable-or-unqualified"};
  });
  const ids=new Set(observed.flatMap(x=>x.evidence.map(e=>e.id)));
  const failures=advancedAudit.rows.filter(r=>(ids.has(r.id)||(s.advanced&&r.tools.includes(id)))&&r.status!=="reference-parameters-matched").map(r=>({id:r.id,status:r.status}));
  const related=coreAudit.rows.filter(r=>scopeUsesCoreComponent({mode,id,country},r));
  const coreFailures=related.filter(r=>r.status!=="reference-parameters-matched").map(r=>({component:r.component,jurisdiction:r.jurisdiction,status:r.status}));
  const blockers=[...((["partnership","credit"].includes(mode)||id.startsWith("vat-in-gst-")||id.startsWith("profit-in-2026-")||id.startsWith("regime-in-")||id==="history-in-2025")?["independent-structured-statutory-review-required"]:[]),...(!tested?["reference-tests-incomplete"]:[]),...(!urls.length||observed.some(o=>o.status!=="captured")?["source-evidence-incomplete"]:[]),...(failures.length||coreFailures.length?["statutory-component-check-failed"]:[])];
  scopeRows.push({scopeKey,country,period:s.period,checkedAt:report.checkedAt,buildDigest,evidenceDigest:digest(observed),testsDigest:digest([...checks,...external]),testCount:checks.length+external.length,arithmeticStatus:tested?"reference-matched":"incomplete",sourceEvidence:observed,componentFailures:[...failures,...coreFailures],blockers,status:blockers.length?"blocked":"ready-for-independent-review",productionAuthorized:false,activation:false});
 }
 return {schema:1,checkedAt:report.checkedAt,buildDigest,sourceHealthIssues:health.issues,scopes:scopeRows,productionAuthorized:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const dir=process.argv[2]||"global-observations",build=process.argv[3]||"dist-rebuild";
 const report=JSON.parse(await readFile(join(dir,"global-observations.json"),"utf8"));
 const readEvidence=id=>{if(!hex.test(id))throw Error("Invalid evidence key");return readFile(join(dir,id+".bin"));};
 const result=await readiness({report,readEvidence,buildDigest:await buildFingerprint(build)});
 await writeFile(join(dir,"rebuild-scope-readiness.json"),JSON.stringify(result,null,2)+"\n");
 const blocked=result.scopes.filter(s=>s.status==="blocked");
 console.log(JSON.stringify({scopes:result.scopes.length,arithmeticMatched:result.scopes.filter(s=>s.arithmeticStatus==="reference-matched").length,readyForIndependentReview:result.scopes.length-blocked.length,blocked:blocked.map(s=>({scope:s.scopeKey,blockers:s.blockers})),productionAuthorized:false}));
 if(blocked.length||result.sourceHealthIssues.length)process.exitCode=1;
}
