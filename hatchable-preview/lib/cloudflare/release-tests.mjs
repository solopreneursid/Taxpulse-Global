const assert={equal(a,b){if(a!==b)throw new Error('Assertion failed');},async rejects(p){let rejected=false;try{await p;}catch{rejected=true;}if(!rejected)throw new Error('Expected rejection');}};import {verifyRelease,canonical,verifyArtifact} from './release-gate.js';
export async function testRelease(){
 const make=async role=>{const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);return {pair,role,jwk:await crypto.subtle.exportKey('jwk',pair.publicKey)};};
 const a=await make('statutory-reviewer'),b=await make('release-owner');
 const keys={a:{role:a.role,jwk:a.jwk},b:{role:b.role,jwk:b.jwk}};
 const now=new Date('2026-12-04T00:00:00Z');
 const payload={schema:1,application:'TaxPulse Global',sequence:2,action:'activate',bundleSha256:'a'.repeat(64),evidenceSha256:'b'.repeat(64),testReportSha256:'c'.repeat(64),issuedAt:now.toISOString(),expiresAt:'2026-12-05T00:00:00Z'};
 const signatures=await Promise.all([['a',a],['b',b]].map(async ([keyId,k])=>({keyId,signature:Array.from(new Uint8Array(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},k.pair.privateKey,new TextEncoder().encode(canonical(payload)))),n=>n.toString(16).padStart(2,'0')).join('')})));
 const env={payload,signatures};assert.equal((await verifyRelease(env,keys,1,now)).sequence,2);
 await assert.rejects(verifyRelease(env,keys,2,now));await assert.rejects(verifyRelease({...env,payload:{...payload,action:'rollback'}},keys,1,now));await assert.rejects(verifyRelease({...env,signatures:signatures.slice(0,1)},keys,1,now));await assert.rejects(verifyRelease(env,{...keys,a:{...keys.a,revoked:true}},1,now));await assert.rejects(verifyRelease(env,keys,1,new Date('2026-12-06')));
 await assert.rejects(verifyArtifact(new Uint8Array([1]),payload.bundleSha256));
return 'Release gate tests passed';
}