const hex=/^[a-f0-9]{64}$/;
const keyid=/^[A-Za-z0-9._-]{1,80}$/;
function bytes(v){return new TextEncoder().encode(v)}
function canonical(v){if(v===null||typeof v==="boolean"||typeof v==="string"||Number.isSafeInteger(v))return JSON.stringify(v);if(Array.isArray(v))return "["+v.map(canonical).join(",")+"]";if(v&&typeof v==="object")return "{"+Object.keys(v).sort().map(k=>JSON.stringify(k)+":"+canonical(v[k])).join(",")+"}";throw Error("Noncanonical input")}
function unb64(v){if(typeof v!=="string"||!/^[A-Za-z0-9_-]{86}$/.test(v))throw Error("Invalid signature.");return Uint8Array.from(atob(v.replaceAll("-","+").replaceAll("_","/")+"=="),x=>x.charCodeAt(0))}
export function signedPayload(manifest,role,keyId){if(!["reviewer","publisher"].includes(role)||typeof keyId!=="string"||!keyid.test(keyId))throw Error("Invalid signer");return bytes(canonical({domain:"taxpulse-statutory-review-v1",manifest,role,keyId}))}
export async function evaluateReleaseReview(manifest,attestations,trustedKeys,now=new Date()){
 if(!(now instanceof Date)||!Number.isFinite(now.getTime())||!manifest||typeof manifest.ruleId!=="string"||!keyid.test(manifest.ruleId)||!Number.isSafeInteger(manifest.version)||manifest.version<1||![manifest.codeDigest,manifest.evidenceDigest,manifest.testsDigest].every(v=>typeof v==="string"&&hex.test(v))||!Array.isArray(attestations)||attestations.length!==2||!(trustedKeys instanceof Map))throw Error("Incomplete release manifest.");
 const people=new Set(),roles=new Set(),keys=new Set();
 for(const a of attestations){const k=trustedKeys.get(a?.keyId);if(!k||k.revoked||!["reviewer","publisher"].includes(a.role)||a.role!==k.role||typeof k.personId!=="string"||!k.personId||people.has(k.personId)||k.publicKey?.kty!=="OKP"||k.publicKey?.crv!=="Ed25519"||typeof k.publicKey?.x!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(k.publicKey.x)||keys.has(k.publicKey.x)||roles.has(a.role)||!Number.isFinite(Date.parse(k.expiresAt))||Date.parse(k.expiresAt)<=now.getTime())throw Error("Independent trusted signer required.");
 const key=await crypto.subtle.importKey("jwk",k.publicKey,{name:"Ed25519"},false,["verify"]);
 if(!await crypto.subtle.verify("Ed25519",key,unb64(a.signature),signedPayload(manifest,a.role,a.keyId)))throw Error("Invalid attestation.");
 people.add(k.personId);roles.add(a.role);keys.add(k.publicKey.x);}
 if(roles.size!==2)throw Error("Both roles required.");return {status:"eligible-for-controlled-release-review",activation:false};
}
