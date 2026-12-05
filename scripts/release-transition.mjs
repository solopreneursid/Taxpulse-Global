import {createHash} from "node:crypto";
import {evaluateReleaseReview} from "../public/platform/statutory-review-gate.mjs";
import {canonical} from "../public/platform/england-release-contract.mjs";
const hex=/^[a-f0-9]{64}$/,sha=b=>createHash("sha256").update(b).digest("hex"),digest=v=>sha(canonical(v));
const must=(v,msg)=>{if(!v)throw Error(msg);};
const exact=(v,keys)=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).sort().join(",")===keys.slice().sort().join(",");
export function manifestFor(intent){return {ruleId:"india-first.salary.2026",version:intent.sequence,codeDigest:digest(intent),evidenceDigest:intent.evidenceDigest,testsDigest:intent.testsDigest};}
export async function verifyTransition({intent,state,expectedStateDigest,artifacts,attestations,trustedKeys,expectedTrustDigest,now=new Date()}){
 // Inputs are supplied by an independently controlled operator. The returned plan is never a deployment.
 must(exact(state,["schema","sequence","activeDigest","history"])&&state.schema===1&&Number.isSafeInteger(state.sequence)&&state.sequence>=0&&Array.isArray(state.history)&&state.history.length===state.sequence&&hex.test(expectedStateDigest||"")&&digest(state)===expectedStateDigest,"Pinned release state required.");
 const seen=new Set();for(let i=0;i<state.history.length;i++){const h=state.history[i];must(exact(h,["sequence","action","artifactDigest","intentDigest"])&&h.sequence===i+1&&["activate","rollback"].includes(h.action)&&hex.test(h.artifactDigest)&&hex.test(h.intentDigest)&&!seen.has(h.intentDigest),"Invalid release history.");seen.add(h.intentDigest);}
 must(state.activeDigest===(state.history.at(-1)?.artifactDigest??null),"Active checkpoint mismatch.");
 must(exact(intent,["schema","action","sequence","previousStateDigest","artifactDigest","evidenceDigest","testsDigest","origin","checkedAt","expiresAt"])&&intent.schema===1&&["activate","rollback"].includes(intent.action)&&intent.sequence===state.sequence+1&&intent.previousStateDigest===expectedStateDigest&&[intent.artifactDigest,intent.evidenceDigest,intent.testsDigest].every(x=>hex.test(x))&&intent.origin==="https://taxpulse.yorphives.com","Invalid or replayed intent.");
 const current=now.getTime(),checked=Date.parse(intent.checkedAt),expires=Date.parse(intent.expiresAt);must(Number.isFinite(current)&&Number.isFinite(checked)&&Number.isFinite(expires)&&checked<=current&&current<expires&&expires-checked<=36*3600000,"Fresh review window required.");
 must(intent.artifactDigest!==state.activeDigest,"No-op release forbidden.");
 if(intent.action==="rollback")must(state.history.some(h=>h.artifactDigest===intent.artifactDigest),"Rollback target was never authorized in pinned history.");
 must(artifacts instanceof Map&&artifacts.has(intent.artifactDigest),"Exact release archive required.");
 const bytes=artifacts.get(intent.artifactDigest);must(bytes instanceof Uint8Array&&bytes.byteLength>0&&bytes.byteLength<=8*1024*1024&&sha(bytes)===intent.artifactDigest,"Release archive hash mismatch.");
 must(Array.isArray(trustedKeys)&&trustedKeys.length===2&&hex.test(expectedTrustDigest||"")&&digest(trustedKeys)===expectedTrustDigest,"Pinned human signer roster required.");
 const map=new Map(trustedKeys.map(k=>[k.keyId,k]));must(map.size===2,"Duplicate signer keys.");
 await evaluateReleaseReview(manifestFor(intent),attestations,map,now);
 const next={schema:1,sequence:intent.sequence,activeDigest:intent.artifactDigest,history:[...state.history,{sequence:intent.sequence,action:intent.action,artifactDigest:intent.artifactDigest,intentDigest:digest(intent)}]};
 return {status:"verified-offline-transition-plan",nextState:next,nextStateDigest:digest(next),origin:intent.origin,artifactDigest:intent.artifactDigest,activation:false,productionAuthorized:false};
}
export {digest as stateDigest};
