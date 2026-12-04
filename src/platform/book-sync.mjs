import {validateWrite} from "../../public/platform/sync-envelope.mjs";
const res=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store, private","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"}});
export async function handleBookSync(req,env,user,readBody){
 if(env.BOOK_SYNC_ENABLED!=="true")return res({error:"Synchronization disabled"},503);
 const db=env.PLATFORM_DB;
 const get=()=>db.prepare("SELECT revision,envelope FROM encrypted_books WHERE account_id=?").bind(user.id).first();
 if(req.method==="GET"){const r=await get();return res(r?{revision:r.revision,envelope:r.envelope}:{revision:0,envelope:null})}
 if(req.method!=="POST")return res({error:"Method not allowed"},405);
 let write;try{write=validateWrite(await readBody(req,196608))}catch{return res({error:"Invalid encrypted book write"},400)}
 const {expectedRevision,envelope}=write;
 // Insert once or update atomically using an expected revision. Deletion retains a monotonic tombstone.
 const result=expectedRevision===0?await db.prepare("INSERT INTO encrypted_books(account_id,revision,envelope) VALUES(?,1,?) ON CONFLICT(account_id) DO NOTHING").bind(user.id,envelope).run():await db.prepare("UPDATE encrypted_books SET revision=revision+1,envelope=?,updated_at=unixepoch() WHERE account_id=? AND revision=?").bind(envelope,user.id,expectedRevision).run();
 if(result.meta.changes!==1){const current=await get();return res({error:"Revision conflict",revision:current?.revision??0},409)}
 return res({revision:expectedRevision+1});
}
