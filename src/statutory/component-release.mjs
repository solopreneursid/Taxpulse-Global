import {canonical} from "../../public/platform/england-release-contract.mjs";
import {evaluateReleaseReview} from "../../public/platform/statutory-review-gate.mjs";
import {validateCountryRecords,countryRecords} from "../../public/platform/country-onboarding.mjs";
import {snapshotDigest,validateHead} from "./cloud-publication.mjs";
const hex=/^[a-f0-9]{64}$/;
const exact=(o,keys)=>o&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).sort().join(",")===keys.slice().sort().join(",");
const date=s=>typeof s==="string"&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const scopeKey=r=>r.id+":"+r.period.start+":"+r.period.end;
export function riskDecision(record,checks){
 const reasons=[];
 if(!["transaction-exclusive","transaction-inclusive","flat"].includes(record.kind)||record.id.startsWith("regional-")||record.kind==="flat")reasons.push("specialist-scope-review");
 if(record.basis==="current-snapshot")reasons.push("effective-period-evidence-required");
 if(checks?.statutoryCoverage!=="complete")reasons.push("incomplete-statutory-coverage");
 if(checks?.independentArithmetic!=="matched")reasons.push("independent-arithmetic-required");
 if(checks?.legalAssessment!=="approved")reasons.push("jurisdiction-legal-assessment-required");
 if(checks?.operationalAcceptance!=="approved")reasons.push("operational-acceptance-required");
 // Risk classifier only. Current dual-signature policy is not replaced by this result.
 return {route:reasons.length?"review-required":"bounded-informational-policy-candidate",reasons,productionAuthorized:false};
}
function validateRegistry(rows){
 if(!Array.isArray(rows)||!rows.length||rows.length>1000)throw Error("Invalid component registry");
 const seen=new Set(),byId=new Map();
 for(const row of rows){validateCountryRecords([row]);const known=countryRecords.find(r=>r.id===row.id);if(!known||row.country!==known.country||row.kind!==known.kind||row.title!==known.title||row.description!==known.description||row.field!==known.field||row.example!==known.example||canonical(row.sources)!==canonical(known.sources))throw Error("Unknown scope or changed eligibility; engine review required");
 const key=scopeKey(row);if(seen.has(key))throw Error("Duplicate period");seen.add(key);const periods=byId.get(row.id)||[];if(periods.some(r=>r.period.start<row.period.end&&row.period.start<r.period.end))throw Error("Overlapping periods");periods.push(row);byId.set(row.id,periods);}
 return rows;
}
export function validateComponentPayload(p){
 if(!exact(p,["schema","sequence","issuedAt","expiresAt","engineDigest","evidenceDigest","fixturesDigest","registry","policy"])||p.schema!==1||p.policy!=="dual-signer-preview-v1"||!Number.isSafeInteger(p.sequence)||p.sequence<1||![p.engineDigest,p.evidenceDigest,p.fixturesDigest].every(x=>typeof x==="string"&&hex.test(x))||!date(p.issuedAt)||!date(p.expiresAt)||Date.parse(p.expiresAt)<=Date.parse(p.issuedAt)||Date.parse(p.expiresAt)-Date.parse(p.issuedAt)>31*86400000)throw Error("Invalid component release payload");validateRegistry(p.registry);return p;
}
export async function componentManifest(p){validateComponentPayload(p);return {ruleId:"taxpulse-country-component-registry",version:p.sequence,codeDigest:await snapshotDigest(p),evidenceDigest:p.evidenceDigest,testsDigest:p.fixturesDigest};}
// Fixed minor-unit oracle outputs are signed with the package. Reference values are supplied
// externally; this function never fills them from the implementation.
function calculate(row,gross){
 const p=row.parameters,x=BigInt(gross),max=(a,b)=>a>b?a:b,min=(a,b)=>a<b?a:b,round=(n,d=10000n)=>(n+d/2n)/d;
 if(row.kind.startsWith("transaction-"))return round(x*BigInt(p.rate),BigInt(row.kind==="transaction-inclusive"?10000+p.rate:10000));
 if(row.kind==="flat")return round(x*BigInt(p.rate));
 let total=0n,lo=0n;for(let i=0;i<p.rates.length;i++){const hi=i<p.bounds.length?BigInt(p.bounds[i])*100n:x;total+=max(0n,min(x,hi)-lo)*BigInt(p.rates[i]);lo=hi;}
 const tax=round(total);if(row.kind==="salary-levy")return x-tax-round(min(x,BigInt(p.levyCap)*100n)*BigInt(p.levyRate));
 return row.kind==="progressive-credit"?max(0n,tax-BigInt(p.credit)*100n):tax;
}
export function verifyComponentFixtures(registry,fixtures){
 if(!Array.isArray(fixtures)||fixtures.length<1||fixtures.length>10000)throw Error("Invalid component fixtures");
 const covered=new Map();for(const f of fixtures){if(!exact(f,["id","start","end","inputMinor","outputMinor"])||![f.inputMinor,f.outputMinor].every(s=>typeof s==="string"&&/^(0|[1-9]\d{0,11})$/.test(s))||BigInt(f.inputMinor)>100000000000n)throw Error("Invalid component fixture");
 const row=registry.find(r=>r.id===f.id&&r.period.start===f.start&&r.period.end===f.end);if(!row||calculate(row,f.inputMinor)!==BigInt(f.outputMinor))throw Error("Component fixture mismatch");const key=scopeKey(row),set=covered.get(key)||new Set();if(set.has(f.inputMinor))throw Error("Repeated component fixture");set.add(f.inputMinor);covered.set(key,set);}
 for(const row of registry){const p=row.parameters,required=new Set(["0","10000","10000000"]);for(const b of [...(p.bounds||[]),...(p.levyCap?[p.levyCap]:[])])for(const delta of [-1n,0n,1n])required.add(String(BigInt(b)*100n+delta));const found=covered.get(scopeKey(row));if(!found||[...required].some(v=>!found.has(v)))throw Error("Missing component boundary fixtures: "+row.id);}
}
export async function verifyComponentEnvelope(envelope,trust,now=new Date()){
 if(!exact(envelope,["payload","fixtures","attestations"])||!exact(trust,["engineDigest","sequenceFloor","trustedKeys"])||typeof trust.engineDigest!=="string"||!hex.test(trust.engineDigest)||!Number.isSafeInteger(trust.sequenceFloor)||trust.sequenceFloor<1||!(trust.trustedKeys instanceof Map)||!(now instanceof Date)||!Number.isFinite(now.getTime()))throw Error("Component release trust not enrolled");
 const p=validateComponentPayload(envelope.payload);if(p.engineDigest!==trust.engineDigest||p.sequence<trust.sequenceFloor||Date.parse(p.issuedAt)>now.getTime()||Date.parse(p.expiresAt)<=now.getTime())throw Error("Stale or incompatible component release");
 if(await snapshotDigest(envelope.fixtures)!==p.fixturesDigest)throw Error("Component fixture digest mismatch");
 await evaluateReleaseReview(await componentManifest(p),envelope.attestations,trust.trustedKeys,now);verifyComponentFixtures(p.registry,envelope.fixtures);return {sequence:p.sequence,registry:structuredClone(p.registry),status:"signed-component-preview",productionAuthorized:false};
}
function preserve(previous,next){for(const r of previous||[]){const found=next.find(x=>scopeKey(x)===scopeKey(r));if(!found||canonical(found)!==canonical(r))throw Error("Historical component cannot change or disappear");}}
async function state(store,anchor){const [db,a]=await Promise.all([store.read(),anchor.getState()]);validateHead({sequence:db.sequence,digest:db.digest});validateHead(a);if(db.sequence>0&&(db.envelope?.payload?.sequence!==db.sequence||await snapshotDigest(db.envelope.payload)!==db.digest))throw Error("Corrupt component storage");if(db.sequence===0&&db.envelope!==null)throw Error("Corrupt empty component storage");return {db,a};}
export async function publishComponentPreview({store,anchor,trust,envelope,now=new Date()}){
 const {db,a}=await state(store,anchor),p=validateComponentPayload(envelope.payload),digest=await snapshotDigest(p);
 if(db.sequence>a.sequence||db.sequence===a.sequence&&db.digest!==a.digest)throw Error("Component storage rollback or mismatch");
 const recovery=db.sequence<a.sequence;if(recovery&&(p.sequence!==a.sequence||digest!==a.digest))throw Error("Exact anchored component recovery required");
 if(!recovery&&p.sequence===a.sequence&&digest===a.digest){await verifyComponentEnvelope(envelope,{...trust,sequenceFloor:Math.max(trust.sequenceFloor,a.sequence)},now);return {status:"already-published",sequence:p.sequence,productionAuthorized:false};}
 await verifyComponentEnvelope(envelope,{...trust,sequenceFloor:Math.max(trust.sequenceFloor,recovery?a.sequence:a.sequence+1)},now);preserve(db.envelope?.payload.registry,p.registry);
 if(!recovery&&!await anchor.reserve(a,{sequence:p.sequence,digest}))throw Error("Concurrent component anchor advance");
 if(!await store.replace({sequence:db.sequence,digest:db.digest},{sequence:p.sequence,digest,envelope}))throw Error("Component write failed; exact recovery required");
 return {status:recovery?"recovered-component-preview":"published-component-preview",sequence:p.sequence,productionAuthorized:false};
}
export async function readComponentPreview({store,anchor,trust,now=new Date()}){
 const {db,a}=await state(store,anchor);if(!db.sequence||db.sequence!==a.sequence||db.digest!==a.digest)throw Error("Component preview unavailable");await verifyComponentEnvelope(db.envelope,{...trust,sequenceFloor:Math.max(trust.sequenceFloor,a.sequence)},now);const latest=await anchor.getState();if(latest.sequence!==a.sequence||latest.digest!==a.digest)throw Error("Component head changed");return db.envelope;
}
