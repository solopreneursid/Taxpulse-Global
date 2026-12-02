import {digest} from "./api.mjs";
import {founderConsole} from "./founder.mjs";
import {handleCustomerIdentity} from "./customer-identity.mjs";
const cookieName="__Host-tp_session";
const opaque=/^[A-Za-z0-9_-]{43}$/;
const htmlHeaders={"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; style-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"};
const page=(title,content,status=200)=>new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title><main><h1>'+title+'</h1>'+content+'</main></html>',{status,headers:htmlHeaders});
const redirect=(to,cookie)=>new Response(null,{status:303,headers:{Location:to,"Cache-Control":"no-store","Set-Cookie":cookie}});
const cookie=(value,age)=>cookieName+"="+value+"; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age="+age;
export function readSession(req){const parts=(req.headers.get("cookie")||"").split(";").map(x=>x.trim()).filter(x=>x.startsWith(cookieName+"="));if(parts.length!==1)return null;const value=parts[0].slice(cookieName.length+1);return opaque.test(value)?value:null}
function newToken(){return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"")}
export async function sessionPrincipal(req,db){const value=readSession(req);if(!value)return null;return db.prepare("SELECT a.id,a.role FROM sessions s JOIN accounts a ON a.id=s.account_id JOIN access_tokens t ON t.digest=s.token_digest AND t.account_id=a.id WHERE s.digest=? AND s.expires_at>unixepoch() AND t.expires_at>unixepoch() AND t.revoked_at IS NULL AND a.disabled=0").bind(await digest(value)).first()}
async function boundedForm(req){if(req.headers.get("content-type")?.split(";")[0]!=="application/x-www-form-urlencoded")throw Error();const reader=req.body?.getReader();if(!reader)throw Error();let n=0;const chunks=[];try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>512){await reader.cancel();throw Error()}chunks.push(value)}}finally{reader.releaseLock()}const b=new Uint8Array(n);let offset=0;for(const chunk of chunks){b.set(chunk,offset);offset+=chunk.length}return new URLSearchParams(new TextDecoder().decode(b))}
export async function handleSession(req,env){const url=new URL(req.url),db=env.PLATFORM_DB;
 if(env.PLATFORM_ENABLED!=="true"||env.SESSION_ENABLED!=="true"||!db||!env.PLATFORM_RATE_LIMIT)return page("Private preview unavailable","<p>Account access is disabled.</p>",503);
 const ip=req.headers.get("CF-Connecting-IP");if(!ip)return page("Unavailable","<p>Access unavailable.</p>",503);
 try{if(!(await env.PLATFORM_RATE_LIMIT.limit({key:ip})).success)return page("Too many requests","<p>Try again later.</p>",429);
 if(req.method==="POST"&&req.headers.get("origin")!==url.origin)return page("Forbidden","<p>Invalid request origin.</p>",403);
 if(url.pathname==="/account/register"||url.pathname==="/account/recover")return handleCustomerIdentity(req,env,boundedForm);
 if(url.pathname==="/account/founder"||url.pathname.startsWith("/account/founder/"))return founderConsole(req,db,await sessionPrincipal(req,db));
 if(url.pathname==="/account/login"&&req.method==="GET")return page("Private TaxPulse sign-in",'<p>Synthetic test access. Do not use real financial data.</p><form method="post" action="/account/login"><label>Sign-in key <input type="password" name="token" required maxlength="43" autocomplete="off"></label><button type="submit">Sign in</button></form>');
 if(url.pathname==="/account/login"&&req.method==="POST"){let form;try{form=await boundedForm(req)}catch{return page("Invalid sign-in","<p>Invalid request.</p>",400)}const token=form.get("token");if([...form.keys()].length!==1||!token||!opaque.test(token))return page("Sign-in failed","<p>Invalid or expired invitation.</p>",401);
 const hash=await digest(token),a=await db.prepare("SELECT a.id,t.expires_at FROM access_tokens t JOIN accounts a ON a.id=t.account_id WHERE t.digest=? AND t.revoked_at IS NULL AND t.expires_at>unixepoch() AND a.disabled=0").bind(hash).first();if(!a)return page("Sign-in failed","<p>Invalid or expired invitation.</p>",401);
 const value=newToken(),now=Math.floor(Date.now()/1000),age=Math.min(3600,a.expires_at-now);if(age<=0)return page("Sign-in failed","<p>Invalid or expired invitation.</p>",401);
 await db.prepare("DELETE FROM sessions WHERE account_id=? AND expires_at<=unixepoch()").bind(a.id).run();const old=readSession(req);if(old)await db.prepare("DELETE FROM sessions WHERE digest=?").bind(await digest(old)).run();
 await db.prepare("INSERT INTO sessions(digest,account_id,token_digest,expires_at) VALUES(?,?,?,?)").bind(await digest(value),a.id,hash,now+age).run();return redirect("/account",cookie(value,age))}
 if(url.pathname==="/account/logout"&&req.method==="POST"){const value=readSession(req);if(value)await db.prepare("DELETE FROM sessions WHERE digest=?").bind(await digest(value)).run();return redirect("/account/login",cookie("",0))}
 if(url.pathname==="/account"&&req.method==="GET"){const a=await sessionPrincipal(req,db);if(!a)return redirect("/account/login",cookie("",0));if(a.role==="owner")return new Response(null,{status:303,headers:{Location:"/account/founder","Cache-Control":"no-store"}});return page("TaxPulse private account",'<p>Signed in. This is a synthetic-data acceptance environment, not a commercial account.</p><p><a href="/api/v2/scenarios">View saved scenarios</a> · <a href="/api/v2/account/export">Export account data</a></p><form method="post" action="/account/logout"><button type="submit">Sign out</button></form>')}
 return page("Not found","<p>Unknown account operation.</p>",404);
 }catch{return page("Unavailable","<p>Account service unavailable.</p>",503)}
}
