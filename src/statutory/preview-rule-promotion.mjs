import {createHash} from "node:crypto";
import {evaluateReleaseReview} from "./review-gate.mjs";
import {validateEnglandRules} from "../../public/platform/england-income-rules.mjs";
const digest=b=>createHash("sha256").update(b).digest("hex");
const ruleBytes=row=>Buffer.from(JSON.stringify(Object.fromEntries(Object.entries(row).sort(([a],[b])=>a.localeCompare(b)))));
// Promotes a new full-period rule into a separately signed review artifact only.
// Never writes to the active browser registry or authorizes a production deployment.
export async function stageEnglandRule({registry,candidate,evidenceBytes,codeBytes,testBytes,attestations,trustedKeys,now}){
 validateEnglandRules(registry);validateEnglandRules([candidate]);
 if(registry.some(r=>r.start===candidate.start||r.id===candidate.id))throw Error("Existing historical periods are immutable; same-period changes need separate policy.");
 const next=[...registry,candidate].sort((a,b)=>a.start.localeCompare(b.start));validateEnglandRules(next);
 for(const v of [evidenceBytes,codeBytes,testBytes])if(!Buffer.isBuffer(v)||v.length<1||v.length>4*1024*1024)throw Error("Invalid bounded release evidence");
 const payload=Buffer.concat([ruleBytes(candidate),Buffer.from("\n"),codeBytes]);
 const manifest={ruleId:candidate.id,version:candidate.version,codeDigest:digest(payload),evidenceDigest:digest(evidenceBytes),testsDigest:digest(testBytes)};
 const review=await evaluateReleaseReview(manifest,attestations,trustedKeys,now);
 return {schema:1,status:"reviewed-preview-artifact",activation:false,manifest,review,registry:next};
}
export function previewManifest(candidate,evidenceBytes,codeBytes,testBytes){validateEnglandRules([candidate]);return {ruleId:candidate.id,version:candidate.version,codeDigest:digest(Buffer.concat([ruleBytes(candidate),Buffer.from("\n"),codeBytes])),evidenceDigest:digest(evidenceBytes),testsDigest:digest(testBytes)};}
