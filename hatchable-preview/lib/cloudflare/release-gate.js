// Cloudflare/Node Web Crypto. No private signing key belongs in the app.
const enc=new TextEncoder();
function canonical(v){if(v===null||typeof v==='string'||typeof v==='boolean'||(typeof v==='number'&&Number.isFinite(v)))return JSON.stringify(v);if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';if(v&&Object.getPrototypeOf(v)===Object.prototype)return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';throw new Error('Invalid signed payload');}
function hex(v){if(typeof v!=='string'||!/^([0-9a-f]{2})+$/.test(v))throw new Error('Invalid signature encoding');return Uint8Array.from(v.match(/../g),n=>parseInt(n,16));}
export async function verifyRelease(envelope, trustedKeys, lastSequence, now=new Date()){
 if(!Number.isSafeInteger(lastSequence)||lastSequence<0||!envelope||typeof trustedKeys!=='object'||!trustedKeys)throw new Error('Invalid release state');
 const {payload,signatures}=envelope;
 if(!payload||payload.schema!==1||payload.application!=='TaxPulse Global'||!Number.isSafeInteger(payload.sequence)||payload.sequence<=lastSequence||!['activate','rollback'].includes(payload.action)||!/^([a-f0-9]{64})$/.test(payload.bundleSha256)||!/^([a-f0-9]{64})$/.test(payload.evidenceSha256)||!/^([a-f0-9]{64})$/.test(payload.testReportSha256))throw new Error('Invalid or replayed release');
 const issued=Date.parse(payload.issuedAt),expires=Date.parse(payload.expiresAt);
 if(!Number.isFinite(issued)||!Number.isFinite(expires)||issued>now.getTime()||expires<=now.getTime()||expires-issued>7*86400000)throw new Error('Invalid authorization period');
 const roles=new Set(),used=new Set(),bytes=enc.encode(canonical(payload));
 for(const s of Array.isArray(signatures)?signatures:[]){
 const key=Object.hasOwn(trustedKeys,s.keyId)?trustedKeys[s.keyId]:null;
 if(!key||key.revoked||used.has(s.keyId)||!['statutory-reviewer','release-owner'].includes(key.role))continue;
 const cryptoKey=await crypto.subtle.importKey('jwk',key.jwk,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
 if(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},cryptoKey,hex(s.signature),bytes)){roles.add(key.role);used.add(s.keyId);}
 }
 if(!roles.has('statutory-reviewer')||!roles.has('release-owner'))throw new Error('Two independent signatures required');
 return payload;
}
export async function verifyArtifact(bytes,expected){const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');if(actual!==expected)throw new Error('Artifact digest mismatch');return true;}
export {canonical};