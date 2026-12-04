import {readFile,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {createHash} from "node:crypto";
import {assessHealth} from "./regulatory-health.mjs";
import {extractCandidate} from "../public/tax-engine/engine/source-adapters.mjs";
import {canonical} from "../public/platform/england-release-contract.mjs";
const sha=x=>createHash("sha256").update(x).digest("hex");
const date=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
export async function queue({report,readEvidence,now=new Date()}){
 const health=await assessHealth({report,readEvidence,now});const groups=new Map();
 for(const row of report.rows){if(row.status!=="candidate-review-required")continue;
 const bytes=await readEvidence(row.digest);if(sha(bytes)!==row.digest)throw Error("Evidence changed during review preparation");
 const actual=extractCandidate(row,bytes);if(!actual||canonical(actual)!==canonical(row.candidate))throw Error("Candidate not reproducible from evidence: "+row.id);
 const candidates=Array.isArray(actual.candidates)?actual.candidates:[actual];if(candidates.length<1||candidates.length>32)throw Error("Invalid candidate group");
 for(const c of candidates){if(!c||c.automaticActivation!==false||c.legalStatus!=="review_required"||!/^[A-Z]{2}(?:-[A-Z]{2,3})?$/.test(c.jurisdiction)||!c.jurisdiction.startsWith(row.country)||typeof c.component!=="string"||!/^[a-z0-9-]{1,80}$/.test(c.component)||!date(c.effectiveFrom)||!date(c.effectiveUntil)||c.effectiveFrom>=c.effectiveUntil||!c.parameters||typeof c.parameters!=="object")throw Error("Invalid extracted candidate");
 const key=[c.jurisdiction,c.component,c.effectiveFrom,c.effectiveUntil].join(":");const digest=sha(canonical(c.parameters));const item=groups.get(key)||{key,jurisdiction:c.jurisdiction,component:c.component,effectiveFrom:c.effectiveFrom,effectiveUntil:c.effectiveUntil,variants:[],activation:false};
 let variant=item.variants.find(v=>v.parameterDigest===digest);if(!variant){variant={parameterDigest:digest,parameters:c.parameters,evidence:[]};item.variants.push(variant);}variant.evidence.push({sourceId:row.id,url:row.url,sha256:row.digest});groups.set(key,item);}
 }
 const items=[...groups.values()].sort((a,b)=>a.key.localeCompare(b.key)).map(item=>({...item,status:item.variants.length===1?"independent-review-required":"conflicting-evidence",activation:false}));
 return {schema:1,checkedAt:report.checkedAt,items,issues:health.issues,observationOnly:report.rows.filter(r=>r.status==="observation-only").map(r=>r.id),activation:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){const dir=process.argv[2]||"global-observations";const report=JSON.parse(await readFile(join(dir,"global-observations.json"),"utf8"));const result=await queue({report,readEvidence:d=>readFile(join(dir,d+".bin"))});await writeFile(join(dir,"review-queue.json"),JSON.stringify(result,null,2)+"\n");console.log(JSON.stringify({candidateScopes:result.items.length,conflicts:result.items.filter(i=>i.status==="conflicting-evidence").length,issues:result.issues,activation:false}));if(result.issues.length||result.items.some(i=>i.status==="conflicting-evidence"))process.exitCode=1;}
