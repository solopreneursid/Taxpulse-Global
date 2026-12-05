import {verifyTransition,stateDigest} from "./release-transition.mjs";
export function sqliteReleaseStore(db){
 db.exec("CREATE TABLE IF NOT EXISTS release_state(singleton INTEGER PRIMARY KEY CHECK(singleton=1), sequence INTEGER NOT NULL, digest TEXT NOT NULL, state_json TEXT NOT NULL)");
 return {
  initialize(){const state={schema:1,sequence:0,activeDigest:null,history:[]};db.prepare("INSERT INTO release_state VALUES(1,0,?,?) ON CONFLICT(singleton) DO NOTHING").run(stateDigest(state),JSON.stringify(state));},
  read(){const r=db.prepare("SELECT sequence,digest,state_json FROM release_state WHERE singleton=1").get();if(!r)throw Error("Release store not initialized");const state=JSON.parse(r.state_json);if(state.sequence!==r.sequence||stateDigest(state)!==r.digest)throw Error("Release store integrity failure");return {state,digest:r.digest};},
  compareAndSwap(expected,next){const r=db.prepare("UPDATE release_state SET sequence=?,digest=?,state_json=? WHERE singleton=1 AND digest=? AND sequence=?").run(next.sequence,stateDigest(next),JSON.stringify(next),expected,next.sequence-1);return r.changes===1;}
 };
}
export async function commitAuthorizedCheckpoint({store,expectedStateDigest, ...args}){
 // This is an offline checkpoint ledger, not a live deployment or active tax-rule switch.
 const current=await store.read();if(current.digest!==expectedStateDigest)throw Error("Independently pinned checkpoint does not match storage");
 const plan=await verifyTransition({...args,state:current.state,expectedStateDigest});
 if(!await store.compareAndSwap(current.digest,plan.nextState))throw Error("Concurrent release checkpoint changed");
 return {...plan,status:"authorized-checkpoint-recorded-offline",deploymentPerformed:false};
}
