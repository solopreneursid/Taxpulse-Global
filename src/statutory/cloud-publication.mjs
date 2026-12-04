import {canonical,validateSnapshot} from "../../public/platform/england-release-contract.mjs";
import {verifyRuntimeEnvelope} from "../../public/platform/england-rule-runtime.mjs";
const hex=/^[a-f0-9]{64}$/;
const exact=(v,k)=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).sort().join(",")===k.slice().sort().join(",");
export const snapshotDigest=async v=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(canonical(v)))),b=>b.toString(16).padStart(2,"0")).join("");
export function validateHead(h){if(!exact(h,["sequence","digest"])||!Number.isSafeInteger(h.sequence)||h.sequence<0||(h.sequence===0?h.digest!==null:typeof h.digest!=="string"||!hex.test(h.digest)))throw Error("Invalid publication head");return h;}
export function trustFromConfig(env){if(env.RULE_RELEASE_ENABLED!=="true"||typeof env.RULE_TRUST_JSON!=="string"||env.RULE_TRUST_JSON.length>16384)throw Error("Release disabled or not enrolled");
 const c=JSON.parse(env.RULE_TRUST_JSON);if(!exact(c,["engineDigest","keys","sequenceFloor"])||!hex.test(c.engineDigest)||!Number.isSafeInteger(c.sequenceFloor)||c.sequenceFloor<1||!Array.isArray(c.keys)||c.keys.length!==2||new Set(c.keys.map(k=>k.keyId)).size!==2)throw Error("Invalid trusted configuration");
 return {engineDigest:c.engineDigest,sequenceFloor:c.sequenceFloor,trustedKeys:new Map(c.keys.map(({keyId,...key})=>[keyId,key]))};}
export function d1ReleaseStore(db){
 if(!db?.prepare)throw Error("Missing release database");
 const conn=typeof db.withSession==="function"?db.withSession("first-primary"):db;
 return {async read(){const row=await conn.prepare("SELECT sequence,digest,envelope FROM england_income_release_head WHERE id=1").first();if(!row)throw Error("Release migration missing");const head=validateHead({sequence:row.sequence,digest:row.digest});if(head.sequence===0){if(row.envelope!==null)throw Error("Corrupt empty head");return {...head,envelope:null};}if(typeof row.envelope!=="string"||row.envelope.length>512000)throw Error("Corrupt stored envelope");return {...head,envelope:JSON.parse(row.envelope)};},
 async replace(expected,next){validateHead(expected);validateHead({sequence:next.sequence,digest:next.digest});const raw=JSON.stringify(next.envelope);if(raw.length>512000||next.sequence<=expected.sequence)throw Error("Invalid release write");
 const result=await conn.prepare("UPDATE england_income_release_head SET sequence=?,digest=?,envelope=? WHERE id=1 AND sequence=? AND digest IS ?").bind(next.sequence,next.digest,raw,expected.sequence,expected.digest).run();return result.success===true&&result.meta?.changes===1;}};
}
async function verifiedState(store,anchor){const [db,a]=await Promise.all([store.read(),anchor.getState()]);validateHead(a);validateHead({sequence:db.sequence,digest:db.digest});if(db.sequence!==a.sequence||db.digest!==a.digest)throw Error("Publication state mismatch; recovery required");if(db.sequence>0&&(db.envelope?.payload?.sequence!==db.sequence||await snapshotDigest(db.envelope.payload)!==db.digest))throw Error("Stored envelope digest mismatch");return db;}
export async function readPublished({store,anchor,trust,now=new Date()}){const state=await verifiedState(store,anchor);if(state.sequence===0)throw Error("No approved snapshot");await verifyRuntimeEnvelope(state.envelope,{...trust,sequenceFloor:Math.max(trust.sequenceFloor,state.sequence)},now);const latest=await anchor.getState();if(latest.sequence!==state.sequence||latest.digest!==state.digest)throw Error("Publication changed during read");return state.envelope;}
export async function publishSigned({store,anchor,trust,envelope,now=new Date()}){
 const state=await verifiedState(store,anchor);const p=validateSnapshot(envelope.payload),digest=await snapshotDigest(p);
 if(state.sequence===p.sequence&&state.digest===digest){await verifyRuntimeEnvelope(envelope,{...trust,sequenceFloor:Math.max(trust.sequenceFloor,state.sequence)},now);return {status:"already-published",sequence:p.sequence};}
 await verifyRuntimeEnvelope(envelope,{...trust,sequenceFloor:Math.max(trust.sequenceFloor,state.sequence+1)},now);
 if(state.envelope){for(const old of state.envelope.payload.registry){const next=p.registry.find(r=>r.id===old.id);if(!next||canonical(next)!==canonical(old))throw Error("Historical rule changed");}}
 const next={sequence:p.sequence,digest,envelope};const expected={sequence:state.sequence,digest:state.digest};
 // Reserve the independently stored digest first; interruption deliberately blocks readers.
 if(!await anchor.reserve(expected,{sequence:next.sequence,digest:next.digest}))throw Error("Concurrent anchor advance");
 if(!await store.replace(expected,next))throw Error("Database write failed; exact anchored recovery required");
 return {status:"published-signed-preview",sequence:next.sequence,productionAuthorized:false};
}
export async function recoverAnchored({store,anchor,trust,envelope,now=new Date()}){
 const db=await store.read(),a=validateHead(await anchor.getState()),p=validateSnapshot(envelope.payload);validateHead({sequence:db.sequence,digest:db.digest});
 if(db.sequence>=a.sequence||p.sequence!==a.sequence||await snapshotDigest(p)!==a.digest)throw Error("Recovery requires the exact higher anchored snapshot");
 if(db.sequence>0&&(db.envelope?.payload?.sequence!==db.sequence||await snapshotDigest(db.envelope.payload)!==db.digest))throw Error("Corrupt restored head");
 await verifyRuntimeEnvelope(envelope,{...trust,sequenceFloor:Math.max(trust.sequenceFloor,a.sequence)},now);
 if(!await store.replace({sequence:db.sequence,digest:db.digest},{...a,envelope}))throw Error("Concurrent recovery");
 const restored=await readPublished({store,anchor,trust,now});return {status:"recovered-exact-snapshot",sequence:restored.payload.sequence,productionAuthorized:false};
}

/** Scheduled operation may recover only the already anchored, exact signed envelope.
 * A conflicting head or old inbox item never advances or resets the anchor. */
export async function publishOrRecover(args){
 const {store,anchor,envelope}=args;
 const [db,a]=await Promise.all([store.read(),anchor.getState()]);
 validateHead({sequence:db.sequence,digest:db.digest});validateHead(a);
 if(db.sequence<a.sequence)return recoverAnchored(args);
 if(db.sequence!==a.sequence||db.digest!==a.digest)throw Error("Publication state mismatch; manual investigation required");
 return publishSigned(args);
}
