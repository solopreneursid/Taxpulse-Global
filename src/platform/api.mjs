import {handleBookSync} from "./book-sync.mjs";
import {handleSession,sessionPrincipal,readSession} from "./session.mjs";
import {simulate,compare,validateScenario} from "../../public/platform/scenario.mjs";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const token=/^[A-Za-z0-9_-]{43}$/;
const response=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"}});
export async function digest(value){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,"0")).join("")}
async function principal(req,db){const h=req.headers.get("authorization");if(h===null)return sessionPrincipal(req,db);if(!h.startsWith("Bearer ")||!token.test(h.slice(7)))return null;return db.prepare("SELECT a.id,a.role FROM access_tokens t JOIN accounts a ON a.id=t.account_id WHERE t.digest=? AND t.revoked_at IS NULL AND t.expires_at>unixepoch() AND a.disabled=0").bind(await digest(h.slice(7))).first()}
async function readBody(req,maxBytes=32768){if(req.headers.get("content-type")?.split(";")[0]!=="application/json")throw Error("JSON required.");const reader=req.body?.getReader();if(!reader)throw Error("Body required.");const chunks=[];let length=0;try{for(;;){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>maxBytes){await reader.cancel();throw Error("Request too large.");}chunks.push(value)}}finally{reader.releaseLock()}const bytes=new Uint8Array(length);let off=0;for(const c of chunks){bytes.set(c,off);off+=c.length}return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes))}
export async function handlePlatform(req,env){
 const url=new URL(req.url),path=url.pathname,db=env.PLATFORM_DB;
 if(path==="/account"||path.startsWith("/account/"))return handleSession(req,env);
 if(!path.startsWith("/api/v2/"))return response({error:"Not found"},404);
 if(env.PLATFORM_ENABLED!=="true"||!db||!env.PLATFORM_RATE_LIMIT)return response({error:"Platform disabled"},503);
 const ip=req.headers.get("CF-Connecting-IP");if(!ip)return response({error:"Platform disabled"},503);
 try{
 if(!(await env.PLATFORM_RATE_LIMIT.limit({key:ip})).success)return response({error:"Rate limited"},429);
 if(!req.headers.has("authorization")&&(!readSession(req)||env.SESSION_ENABLED!=="true"))return response({error:"Unauthorized"},401);
 if(!req.headers.has("authorization")&&req.method!=="GET"&&req.headers.get("origin")!==url.origin)return response({error:"Forbidden"},403);
 const user=await principal(req,db);if(!user)return response({error:"Unauthorized"},401);
 if(!["GET","POST","DELETE"].includes(req.method))return response({error:"Method not allowed"},405);
 if(req.method!=="GET"&&req.headers.has("origin")&&req.headers.get("origin")!==url.origin)return response({error:"Forbidden"},403);
 if(path==="/api/v2/book-sync")return await handleBookSync(req,env,user,readBody);
 if(path==="/api/v2/simulate"&&req.method==="POST"){let input;try{input=await readBody(req);return response(simulate(input))}catch{return response({error:"Invalid scenario"},400)}}
 if(path==="/api/v2/compare"&&req.method==="POST"){try{const input=await readBody(req);return response(compare(input.baseline,input.alternative))}catch{return response({error:"Invalid comparison"},400)}}
 if(path==="/api/v2/scenarios"&&req.method==="GET"){const r=await db.prepare("SELECT id,created_at,scenario_json FROM scenarios WHERE account_id=? ORDER BY created_at DESC,id LIMIT 100").bind(user.id).all();return response({rows:r.results.map(x=>({id:x.id,createdAt:x.created_at,scenario:JSON.parse(x.scenario_json)}))})}
 if(path==="/api/v2/scenarios"&&req.method==="POST"){let p;try{p=validateScenario(await readBody(req));simulate(p)}catch{return response({error:"Invalid scenario"},400)}const id=crypto.randomUUID();await db.prepare("INSERT INTO scenarios(id,account_id,scenario_json) VALUES(?,?,?)").bind(id,user.id,JSON.stringify(p)).run();return response({id},201)}
 if(path.startsWith("/api/v2/scenarios/")&&req.method==="DELETE"){const id=path.slice("/api/v2/scenarios/".length);if(!uuid.test(id))return response({error:"Invalid ID"},400);const r=await db.prepare("DELETE FROM scenarios WHERE id=? AND account_id=?").bind(id,user.id).run();return r.meta.changes===1?response({deleted:true}):response({error:"Not found"},404)}
 if(path==="/api/v2/account/export"&&req.method==="GET"){const r=await db.prepare("SELECT id,created_at,scenario_json FROM scenarios WHERE account_id=? ORDER BY created_at,id LIMIT 100").bind(user.id).all();return response({account:user.id,scenarios:r.results.map(x=>({id:x.id,createdAt:x.created_at,scenario:JSON.parse(x.scenario_json)}))})}
 if(path==="/api/v2/account"&&req.method==="DELETE"){await db.batch([db.prepare("DELETE FROM scenarios WHERE account_id=?").bind(user.id),db.prepare("DELETE FROM access_tokens WHERE account_id=?").bind(user.id),db.prepare("DELETE FROM accounts WHERE id=?").bind(user.id)]);return response({deleted:true})}
 return response({error:"Not found"},404);
 }catch{return response({error:"Platform unavailable or quota reached"},503)}
}
export default {fetch:handlePlatform};
