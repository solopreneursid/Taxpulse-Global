import {createHash} from "node:crypto";
import {canonical,validateSnapshot,verifyFixtures} from "../../public/platform/england-release-contract.mjs";
import {evaluateReleaseReview} from "./review-gate.mjs";
export {canonical,verifyFixtures};
const digest=v=>createHash("sha256").update(canonical(v)).digest("hex");
const hex=/^[a-f0-9]{64}$/;
const exact=(v,keys)=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).sort().join(",")===keys.slice().sort().join(",");
const timestamp=Date.parse;
export function releaseManifest(payload){validateSnapshot(payload);return {ruleId:"gb-england-income-registry",version:payload.sequence,codeDigest:digest(payload),evidenceDigest:payload.evidenceDigest,testsDigest:payload.fixturesDigest};}
export async function verifyRelease({envelope,trustedKeys,engineDigest,sequenceFloor,previous,now=new Date()}){
 if(!exact(envelope,["payload","attestations","fixtures"])||!Number.isSafeInteger(sequenceFloor)||sequenceFloor<0||typeof engineDigest!=="string"||!hex.test(engineDigest)||!(now instanceof Date)||!Number.isFinite(now.getTime()))throw Error("Invalid trusted release context");
 const p=envelope.payload,m=releaseManifest(p);
 if(p.engineDigest!==engineDigest||p.sequence<sequenceFloor||timestamp(p.issuedAt)>now.getTime()||timestamp(p.expiresAt)<=now.getTime())throw Error("Stale or incompatible release");
 if(digest(envelope.fixtures)!==p.fixturesDigest)throw Error("Fixture digest mismatch");
 await evaluateReleaseReview(m,envelope.attestations,trustedKeys,now);
 verifyFixtures(p.registry,envelope.fixtures);
 if(previous){const old=previous.payload;releaseManifest(old);if(p.sequence<=old.sequence)throw Error("Non-increasing release sequence");for(const row of old.registry){const next=p.registry.find(r=>r.id===row.id);if(!next||canonical(next)!==canonical(row))throw Error("Historical rules cannot be altered or removed");}}
 return {sequence:p.sequence,digest:digest(p),registry:structuredClone(p.registry),expiresAt:p.expiresAt,status:"validated-preview-distribution",productionAuthorized:false};
}
export async function publishPreview({store,envelope,trustedKeys,engineDigest,now=new Date()}){
 // Store must implement one atomic compare-and-swap over head plus independent monotonic floor.
 const state=await store.read();if(!state||!Number.isSafeInteger(state.floor)||state.floor<0||!Number.isSafeInteger(state.sequence)||state.sequence<0||state.sequence!==state.floor||state.sequence>0&&(!state.envelope||state.envelope.payload.sequence!==state.sequence))throw Error("Rollback or inconsistent publication state");
 if(state.sequence>0){const old=state.envelope.payload;if(state.digest!==digest(old))throw Error("Stored head integrity mismatch");}
 const next=await verifyRelease({envelope,trustedKeys,engineDigest,sequenceFloor:state.floor+1,previous:state.envelope,now});
 if(!await store.compareAndSwap({sequence:state.sequence,digest:state.digest??null},{sequence:next.sequence,floor:next.sequence,digest:next.digest,envelope:structuredClone(envelope)}))throw Error("Concurrent publication rejected");
 return next;
}
