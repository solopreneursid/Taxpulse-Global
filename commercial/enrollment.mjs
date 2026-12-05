import {sha} from "./service.mjs";
const validId=/^[a-f0-9-]{36}$/;
function randomToken(){return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");}
// Privileged operator API, not an HTTP route. Research-only enrollment; no paid plan or public signup.
export async function enrollResearchTenant(db,{days=7,now=Date.now()}={}){
 if(!Number.isSafeInteger(now)||!Number.isSafeInteger(days)||days<1||days>30)throw Error("Invalid enrollment duration");
 const tenantId=crypto.randomUUID(),accountId=crypto.randomUUID(),token=randomToken(),digest=await sha(token),expiresAt=now+days*86400000;
 const q=(sql,...a)=>db.prepare(sql).bind(...a);
 await db.batch([q("INSERT INTO tenants VALUES(?,1)",tenantId),q("INSERT INTO accounts VALUES(?,?,1)",accountId,tenantId),q("INSERT INTO access_tokens VALUES(?,?,?,0)",digest,accountId,expiresAt),q("INSERT INTO entitlements VALUES(?,'research',?,0,'operator-research-enrollment')",tenantId,expiresAt)]);
 return {tenantId,accountId,token,expiresAt,plan:"research",commercialAuthorized:false};
}
export async function revokeResearchAccount(db,accountId){
 if(!validId.test(accountId||""))throw Error("Invalid account ID");
 const q=(sql,...a)=>db.prepare(sql).bind(...a);
 await db.batch([q("UPDATE accounts SET enabled=0 WHERE id=?",accountId),q("UPDATE access_tokens SET revoked=1 WHERE account_id=?",accountId)]);
 return {revoked:true};
}
