import {createHash} from "node:crypto";
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {queue} from "./global-review-queue.mjs";
import {canonical} from "../public/platform/england-release-contract.mjs";
const sha=b=>createHash("sha256").update(b).digest("hex"),digest=v=>sha(canonical(v));
const hex=/^[a-f0-9]{64}$/,id=/^[A-Za-z0-9._-]{1,100}$/;
const date=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
export function periodStatus(period,today){
 if(!date(today))throw Error("Invalid observation date");
 if(period?.basis==="assessment-year-onwards"&&/^20\d{2}$/.test(period.assessmentYearFrom))return "assessment-year-review-required";
 if(period?.basis!=="effective-dates"||!date(period.effectiveFrom)||!date(period.effectiveUntil)||period.effectiveFrom>=period.effectiveUntil)throw Error("Invalid effective period");
 return today<period.effectiveFrom?"future":today>=period.effectiveUntil?"historical":"current";
}
function validate(snapshot){
 if(snapshot?.schema!==1||snapshot.activation!==false||!Number.isFinite(Date.parse(snapshot.checkedAt))||!Array.isArray(snapshot.sources)||!Array.isArray(snapshot.candidates)||!Array.isArray(snapshot.issues))throw Error("Invalid maintenance snapshot");
 const seen=new Set();for(const r of snapshot.sources){if(!id.test(r.id)||seen.has(r.id)||typeof r.url!=="string"||!r.url.startsWith("https://")||!["observation-only","candidate-review-required","quarantined","unavailable"].includes(r.status)||(r.status==="unavailable"?r.digest!==null:!hex.test(r.digest)))throw Error("Invalid source snapshot");seen.add(r.id);}
 const keys=new Set();for(const c of snapshot.candidates){if(typeof c.key!=="string"||keys.has(c.key)||c.activation!==false||!["independent-review-required","conflicting-evidence"].includes(c.status)||!Array.isArray(c.parameterDigests)||!c.parameterDigests.length||c.parameterDigests.some(d=>!hex.test(d))||new Set(c.parameterDigests).size!==c.parameterDigests.length||c.status!==(c.parameterDigests.length===1?"independent-review-required":"conflicting-evidence")||c.periodStatus!==periodStatus(c.period,snapshot.checkedAt.slice(0,10)))throw Error("Invalid candidate snapshot");keys.add(c.key);}
 return snapshot;
}
export async function snapshotFrom({report,readEvidence,now=new Date()}){
 const q=await queue({report,readEvidence,now});
 const snapshot={schema:1,checkedAt:report.checkedAt,sources:report.rows.map(r=>({id:r.id,url:r.url,status:r.status,digest:r.status==="unavailable"?null:r.digest})).sort((a,b)=>a.id.localeCompare(b.id)),candidates:q.items.map(c=>({key:c.key,jurisdiction:c.jurisdiction,component:c.component,period:c.period,periodStatus:periodStatus(c.period,report.checkedAt.slice(0,10)),status:c.status,parameterDigests:c.variants.map(v=>v.parameterDigest).sort(),evidence:c.variants.map(v=>({parameterDigest:v.parameterDigest,evidence:v.evidence})),activation:false})),issues:q.issues,activation:false};
 validate(snapshot);return {snapshot,digest:digest(snapshot)};
}
export function compareSnapshots(current,previous=null){
 const a=validate(current.snapshot);if(digest(a)!==current.digest)throw Error("Current snapshot digest mismatch");
 const b=previous?validate(previous.snapshot):null;if(b&&(digest(b)!==previous.digest||Date.parse(b.checkedAt)>=Date.parse(a.checkedAt)))throw Error("Previous snapshot integrity or chronology failure");
 const changes=[],old=new Map((b?.sources||[]).map(r=>[r.id,r])),prior=new Map((b?.candidates||[]).map(r=>[r.key,r]));
 for(const r of a.sources){const p=old.get(r.id);old.delete(r.id);let kind=null;if(r.status==="unavailable"||r.status==="quarantined")kind="source-health-failure";else if(!p)kind="source-baseline";else if(p.url!==r.url)kind="source-identity-changed";else if(p.status==="unavailable"||p.status==="quarantined")kind="source-recovered";else if(p.digest!==r.digest)kind="document-changed";else if(p.status!==r.status)kind="extraction-status-changed";if(kind)changes.push({kind,id:r.id,before:p||null,after:r});}
 for(const p of old.values())changes.push({kind:"source-no-longer-observed",id:p.id,before:p,after:null});
 for(const c of a.candidates){const p=prior.get(c.key);prior.delete(c.key);const kind=c.status==="conflicting-evidence"?"candidate-conflict":!p?"candidate-baseline-or-new":digest(c.parameterDigests)!==digest(p.parameterDigests)?"candidate-parameters-changed":c.periodStatus!==p.periodStatus?"candidate-period-transition":null;if(kind)changes.push({kind,id:c.key,before:p||null,after:c});}
 for(const p of prior.values())changes.push({kind:"candidate-no-longer-observed",id:p.key,before:p,after:null});
 return {schema:1,checkedAt:a.checkedAt,baseline:b?{checkedAt:b.checkedAt,digest:previous.digest}:null,snapshotDigest:current.digest,comparison:b?"compared":"no-previous-verified-snapshot",changes,issues:a.issues,activation:false,productionAuthorized:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [dir="global-observations",out="maintenance",priorPath]=process.argv.slice(2);
 await mkdir(out,{recursive:true});try{const report=JSON.parse(await readFile(join(dir,"global-observations.json"),"utf8"));const current=await snapshotFrom({report,readEvidence:d=>readFile(join(dir,d+".bin"))});const prior=priorPath?JSON.parse(await readFile(priorPath,"utf8")):null;const result=compareSnapshots(current,prior);await writeFile(join(out,"snapshot.json"),JSON.stringify(current,null,2)+"\n");await writeFile(join(out,"changes.json"),JSON.stringify(result,null,2)+"\n");console.log(JSON.stringify({comparison:result.comparison,changes:result.changes.map(x=>({id:x.id,kind:x.kind})),issues:result.issues,activation:false}));if(process.env.GITHUB_STEP_SUMMARY) {const {appendFile}=await import("node:fs/promises");await appendFile(process.env.GITHUB_STEP_SUMMARY,"\n## Regulatory maintenance (review only)\nBaseline: "+result.comparison+"\n\nObserved events: "+result.changes.length+"; source issues: "+result.issues.length+". No statutory activation. See maintenance artifact.\n");}if(result.issues.length||result.changes.some(x=>x.kind==="candidate-conflict"))process.exitCode=1;}catch(e){console.error("Maintenance blocked:",e.message);process.exitCode=1;}
}
