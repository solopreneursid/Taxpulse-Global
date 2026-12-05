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

// Operator-only recovery after out-of-band identity verification. Does not restore revoked
// accounts or entitlements, extend access, create a paid plan, or expose an HTTP route.
export async function rotateResearchCredential(db,accountId,{now=Date.now(),days=7}={}){
 if(typeof accountId!=="string"||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(accountId)||!Number.isSafeInteger(now)||now<0||!Number.isSafeInteger(days)||days<1||days>7||!Number.isSafeInteger(now+days*86400000))throw Error("Invalid recovery request");
 const token=randomToken(),digest=await sha(token),q=(sql,...a)=>db.prepare(sql).bind(...a);
 const results=await db.batch([
  q("INSERT INTO access_tokens(digest,account_id,expires_at,revoked) SELECT ?,a.id,MIN(?,e.valid_until),0 FROM accounts a JOIN tenants n ON n.id=a.tenant_id JOIN entitlements e ON e.tenant_id=n.id WHERE a.id=? AND a.enabled=1 AND n.enabled=1 AND e.plan='research' AND e.revoked=0 AND e.valid_until>?",digest,now+days*86400000,accountId,now),
  q("UPDATE access_tokens SET revoked=1 WHERE account_id=? AND digest<>? AND EXISTS (SELECT 1 FROM access_tokens WHERE digest=? AND account_id=?)",accountId,digest,digest,accountId)
 ]);
 if(results[0]?.meta?.changes!==1)throw Error("Recovery unavailable");
 return {accountId,token,plan:"research",commercialAuthorized:false};
}
