import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFile} from "node:fs/promises";
import {enrollResearchTenant,rotateResearchCredential,revokeResearchAccount} from "../commercial/enrollment.mjs";
import {sha,d1Store} from "../commercial/service.mjs";
test("operator recovery rotates only the selected account, never extends its grant or resurrects revoked access",async()=>{
 const db=new DatabaseSync(":memory:");
 try{
 db.exec(await readFile("commercial/schema.sql","utf8"));
 const adapter={prepare(sql){return {bind(...args){const s=db.prepare(sql);return {first:async()=>s.get(...args)??null,run:async()=>({meta:{changes:Number(s.run(...args).changes)}})};}};},async batch(ops){db.exec("BEGIN");try{const results=[];for(const op of ops)results.push(await op.run());db.exec("COMMIT");return results;}catch(e){db.exec("ROLLBACK");throw e;}}};
 const now=1796420000000,a=await enrollResearchTenant(adapter,{days:1,now}),b=await enrollResearchTenant(adapter,{days:7,now}),store=d1Store(adapter);
 const fresh=await rotateResearchCredential(adapter,a.accountId,{now:now+1000,days:7});
 const digest=await sha(fresh.token);
 assert.notEqual(fresh.token,a.token);assert.equal(fresh.commercialAuthorized,false);
 assert.equal(await store.identity(await sha(a.token),now+1000),null);
 assert.equal((await store.identity(digest,now+1000)).tenant_id,a.tenantId);
 assert.equal(db.prepare("SELECT expires_at FROM access_tokens WHERE digest=?").get(digest).expires_at,a.expiresAt);
 assert.equal(await store.identity(digest,a.expiresAt),null);
 assert.equal((await store.identity(await sha(b.token),now+1000)).tenant_id,b.tenantId);
 await assert.rejects(()=>rotateResearchCredential(adapter,a.accountId,{now:a.expiresAt}),/unavailable/);
 await assert.rejects(()=>rotateResearchCredential(adapter,b.accountId,{now,days:8}),/Invalid/);
 await assert.rejects(()=>rotateResearchCredential(adapter,"not-an-account",{now}),/Invalid/);
 await revokeResearchAccount(adapter,b.accountId);
 await assert.rejects(()=>rotateResearchCredential(adapter,b.accountId,{now}),/unavailable/);
 const c=await enrollResearchTenant(adapter,{days:7,now});
 db.prepare("UPDATE entitlements SET plan='professional' WHERE tenant_id=?").run(c.tenantId);
 await assert.rejects(()=>rotateResearchCredential(adapter,c.accountId,{now}),/unavailable/);
 assert.equal(db.prepare("SELECT count(*) n FROM access_tokens WHERE account_id=?").get(c.accountId).n,1);
 }finally{db.close();}
});
