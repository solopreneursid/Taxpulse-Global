import {createHash} from "node:crypto";
import {validateEnglandRules,resolveEnglandRule} from "../../public/platform/england-income-rules.mjs";
import {annualIncomeTaxMinor} from "../../public/platform/england-income-core.mjs";
import {evaluateReleaseReview} from "./review-gate.mjs";
const hash=v=>createHash("sha256").update(v).digest("hex");
const hex=/^[a-f0-9]{64}$/;
const exact=(v,keys)=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).sort().join(",")===keys.slice().sort().join(",");
export function canonical(v){if(v===null||typeof v==="boolean"||typeof v==="string"||Number.isSafeInteger(v))return JSON.stringify(v);if(Array.isArray(v))return "["+v.map(canonical).join(",")+"]";if(v&&typeof v==="object"&&Object.getPrototypeOf(v)===Object.prototype)return "{"+Object.keys(v).sort().map(k=>JSON.stringify(k)+":"+canonical(v[k])).join(",")+"}";throw Error("Noncanonical release data");}
const digest=v=>hash(canonical(v));
function timestamp(v){if(typeof v!=="string"||!Number.isFinite(Date.parse(v))||new Date(v).toISOString()!==v)throw Error("Invalid timestamp");return Date.parse(v);}
export function releaseManifest(payload){
 if(!exact(payload,["schema","sequence","issuedAt","expiresAt","engineDigest","evidenceDigest","fixturesDigest","registry"])||payload.schema!==1||!Number.isSafeInteger(payload.sequence)||payload.sequence<1||![payload.engineDigest,payload.evidenceDigest,payload.fixturesDigest].every(v=>typeof v==="string"&&hex.test(v)))throw Error("Invalid snapshot");
 const issued=timestamp(payload.issuedAt),expires=timestamp(payload.expiresAt);if(expires<=issued||expires-issued>31*86400000)throw Error("Invalid snapshot lifetime");validateEnglandRules(payload.registry);
 return {ruleId:"gb-england-income-registry",version:payload.sequence,codeDigest:digest(payload),evidenceDigest:payload.evidenceDigest,testsDigest:payload.fixturesDigest};
}
export function verifyFixtures(registry,fixtures){
 if(!Array.isArray(fixtures)||fixtures.length<1||fixtures.length>2000)throw Error("Missing or oversized fixtures");
 const coverage=new Map();
 for(const f of fixtures){if(!exact(f,["date","grossMinor","taxMinor"])||![f.grossMinor,f.taxMinor].every(v=>typeof v==="string"&&/^\d{1,12}$/.test(v)))throw Error("Invalid fixture");
 const row=resolveEnglandRule(f.date,registry),g=BigInt(f.grossMinor);if(annualIncomeTaxMinor(g,f.date,registry).incomeTax!==BigInt(f.taxMinor))throw Error("Fixture mismatch");
 const set=coverage.get(row.id)||new Set();set.add(f.grossMinor);coverage.set(row.id,set);}
 for(const row of registry){const amounts=coverage.get(row.id);const required=[0n,BigInt(row.allowance)*100n,BigInt(row.allowance+row.bounds[0])*100n,BigInt(row.taperStart)*100n,BigInt(row.bounds[1])*100n,BigInt(row.bounds[1]+1)*100n];if(!amounts||required.some(n=>!amounts.has(n.toString())))throw Error("Missing boundary fixture coverage for "+row.id);}
}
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
