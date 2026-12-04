import test from "node:test";
import assert from "node:assert/strict";
import {scopeManifest,qualifyScope} from "../scripts/rebuild-readiness.mjs";
import {signedPayload} from "../public/platform/statutory-review-gate.mjs";
test("scope release requires distinct independently enrolled signer roles, freshness and sequence",async()=>{
 const now=new Date("2026-12-04T12:00:00.000Z"),expiresAt="2026-12-05T00:00:00.000Z";
 const row={scopeKey:"income.GB",period:"2026–27",checkedAt:now.toISOString(),buildDigest:"a".repeat(64),evidenceDigest:"b".repeat(64),testsDigest:"c".repeat(64),status:"ready-for-independent-review",productionAuthorized:false};
 const manifest=scopeManifest(row,2,expiresAt,now);
 // Ephemeral test keys only; never enrolled in production.
 const trustedKeys=new Map(),attestations=[];
 for(const role of ["reviewer","publisher"]){
  const keyId="fixture-"+role,keys=await crypto.subtle.generateKey("Ed25519",true,["sign","verify"]);
  trustedKeys.set(keyId,{role,personId:keyId,publicKey:await crypto.subtle.exportKey("jwk",keys.publicKey),expiresAt});
  const signature=Buffer.from(await crypto.subtle.sign("Ed25519",keys.privateKey,signedPayload(manifest,role,keyId))).toString("base64url");
  attestations.push({keyId,role,signature});
 }
 const input={row,version:2,expiresAt,attestations,trustedKeys,sequenceFloor:2,now};
 const result=await qualifyScope(input);assert.equal(result.activation,false);assert.equal(result.productionAuthorized,false);
 await assert.rejects(qualifyScope({...input,sequenceFloor:3}));
 await assert.rejects(qualifyScope({...input,trustedKeys:new Map()}));
 await assert.rejects(qualifyScope({...input,row:{...row,scopeKey:"income.US"}}));
 await assert.rejects(qualifyScope({...input,row:{...row,buildDigest:"d".repeat(64)}}));
 await assert.rejects(qualifyScope({...input,row:{...row,status:"blocked"}}));
 await assert.rejects(qualifyScope({...input,now:new Date("2026-12-06T00:00:00.000Z")}));
});
