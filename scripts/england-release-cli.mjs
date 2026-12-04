import {readFile,writeFile} from "node:fs/promises";
import {createHash,createPrivateKey,createPublicKey,sign} from "node:crypto";
import {resolve,join} from "node:path";
import {canonical,verifyFixtures} from "../public/platform/england-release-contract.mjs";
import {releaseManifest,verifyRelease} from "../src/statutory/release-distribution.mjs";
import {signedPayload} from "../src/statutory/review-gate.mjs";
const sha=b=>createHash("sha256").update(b).digest("hex");
const read=async p=>JSON.parse(await readFile(p,"utf8"));
const write=async(p,v)=>writeFile(p,JSON.stringify(v,null,2)+"\n",{flag:"wx",mode:0o600});
const [command,...args]=process.argv.slice(2);
const keyIdPattern=/^[A-Za-z0-9._-]{1,80}$/;
if(command==="prepare"){
 const [dir,sequenceRaw,issuedAt,expiresAt,output]=args;
 if(args.length!==5||!/^\d+$/.test(sequenceRaw))throw Error("prepare REVIEW_DIR SEQUENCE ISSUED_ISO EXPIRES_ISO OUTPUT.json");
 const kit=await read(join(dir,"review.json")),evidence=await readFile(join(dir,"official-evidence.bin"));
 if(kit.status!=="unsigned-independent-review-required"||kit.productionAuthorized!==false||sha(evidence)!==kit.evidenceDigest)throw Error("Invalid review kit");
 const paths=["public/platform/england-income-core.mjs","public/platform/england-income-rules.mjs","public/platform/jurisdictions.mjs","public/platform/england-release-contract.mjs","public/platform/england-rule-runtime.mjs","public/platform/statutory-review-gate.mjs"].sort();
 const fingerprints=await Promise.all(paths.map(async path=>({path,sha256:sha(await readFile(resolve(path)))})));
 if(canonical(kit.fingerprints)!==canonical(fingerprints)||sha(canonical(fingerprints))!==kit.engineDigest)throw Error("Engine changed after review kit creation");
 verifyFixtures(kit.registry,kit.fixtures);
 const payload={schema:1,sequence:Number(sequenceRaw),issuedAt,expiresAt,engineDigest:kit.engineDigest,evidenceDigest:kit.evidenceDigest,fixturesDigest:sha(canonical(kit.fixtures)),registry:kit.registry};releaseManifest(payload);
 await write(output,{payload,fixtures:kit.fixtures,attestations:[]});console.log("Unsigned envelope created. Independent signatures still required.");
}else if(command==="sign"){
 const [input,keyFile,role,keyId,output,ack]=args;
 if(args.length!==6||!["reviewer","publisher"].includes(role)||!keyIdPattern.test(keyId)||ack!=="I_HAVE_REVIEWED_AND_AUTHORIZE_THIS_EXACT_ENVELOPE")throw Error("sign INPUT.json PRIVATE.pem reviewer|publisher KEY_ID OUTPUT.json I_HAVE_REVIEWED_AND_AUTHORIZE_THIS_EXACT_ENVELOPE");
 const e=await read(input);const m=releaseManifest(e.payload);verifyFixtures(e.payload.registry,e.fixtures);if(sha(canonical(e.fixtures))!==e.payload.fixturesDigest||!Array.isArray(e.attestations)||e.attestations.length>1||e.attestations.some(a=>a.role===role||a.keyId===keyId))throw Error("Invalid or duplicate signature");
 const key=createPrivateKey(await readFile(keyFile));if(key.asymmetricKeyType!=="ed25519")throw Error("Ed25519 private key required");const signature=sign(null,signedPayload(m,role,keyId),key).toString("base64url");await write(output,{...e,attestations:[...e.attestations,{role,keyId,signature}]});console.log("Attestation written; distribute only the signed envelope and public key.");
}else if(command==="verify"){
 const [input,trustPath]=args;if(args.length!==2)throw Error("verify ENVELOPE.json TRUST.json");
 const envelope=await read(input),config=await read(trustPath);
 if(!Array.isArray(config.keys)||config.keys.length!==2||new Set(config.keys.map(k=>k.keyId)).size!==2)throw Error("Two trusted keys required");
 const trustedKeys=new Map(config.keys.map(({keyId,...k})=>[keyId,k]));
 const result=await verifyRelease({envelope,trustedKeys,engineDigest:config.engineDigest,sequenceFloor:config.sequenceFloor});console.log(JSON.stringify({status:result.status,sequence:result.sequence,productionAuthorized:false}));
}else throw Error("Commands: prepare, sign, verify. Private keys must remain with their custodians.");
