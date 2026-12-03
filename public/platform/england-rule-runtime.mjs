import {canonical,validateSnapshot,verifyFixtures} from "./england-release-contract.mjs";
import {evaluateReleaseReview} from "./statutory-review-gate.mjs";
import {baseline} from "./england-income-rules.mjs";
const exact=(v,k)=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).sort().join(",")===k.slice().sort().join(",");
const digest=async v=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(canonical(v)))),b=>b.toString(16).padStart(2,"0")).join("");
const hex=/^[a-f0-9]{64}$/;
export async function verifyRuntimeEnvelope(envelope,trust,now=new Date()){
 if(!exact(trust,["engineDigest","sequenceFloor","trustedKeys"])||typeof trust.engineDigest!=="string"||!hex.test(trust.engineDigest)||!Number.isSafeInteger(trust.sequenceFloor)||trust.sequenceFloor<1||!(trust.trustedKeys instanceof Map)||!(now instanceof Date)||!Number.isFinite(now.getTime()))throw Error("Release trust is not enrolled");
 if(!exact(envelope,["payload","attestations","fixtures"]))throw Error("Invalid release envelope");
 const p=validateSnapshot(envelope.payload);
 if(p.engineDigest!==trust.engineDigest||p.sequence<trust.sequenceFloor||Date.parse(p.issuedAt)>now.getTime()||Date.parse(p.expiresAt)<=now.getTime())throw Error("Stale or incompatible tax rules");
 if(await digest(envelope.fixtures)!==p.fixturesDigest)throw Error("Fixture integrity mismatch");
 const manifest={ruleId:"gb-england-income-registry",version:p.sequence,codeDigest:await digest(p),evidenceDigest:p.evidenceDigest,testsDigest:p.fixturesDigest};
 await evaluateReleaseReview(manifest,envelope.attestations,trust.trustedKeys,now);
 verifyFixtures(p.registry,envelope.fixtures);
 return {registry:structuredClone(p.registry),sequence:p.sequence,expiresAt:p.expiresAt,status:"signed-preview",productionAuthorized:false};
}
export async function loadEnglandRuntime(config,{fetcher=fetch,now=new Date()}={}){
 if(config===null)return {registry:baseline,sequence:0,expiresAt:null,status:"bundled-draft",productionAuthorized:false};
 if(!exact(config,["engineDigest","sequenceFloor","keys"])||!Array.isArray(config.keys)||config.keys.length!==2||new Set(config.keys.map(k=>k?.keyId)).size!==2)throw Error("Incomplete rule distribution configuration");
 const trust={engineDigest:config.engineDigest,sequenceFloor:config.sequenceFloor,trustedKeys:new Map(config.keys.map(({keyId,...k})=>[keyId,k]))};
 const response=await fetcher("/data/england-income-release.json",{cache:"no-store",credentials:"omit",redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!response.ok||!response.body||!/^application\/json\b/i.test(response.headers.get("content-type")||""))throw Error("Tax rules unavailable");
 const reader=response.body.getReader(),chunks=[];let size=0;try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>512000){await reader.cancel();throw Error("Tax rule release exceeds size limit");}chunks.push(value);}}finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
 return verifyRuntimeEnvelope(JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes)),trust,now);
}
