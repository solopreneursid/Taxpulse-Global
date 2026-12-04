import assert from "node:assert/strict";
import http from "node:http";
import {once} from "node:events";
import {readFileSync} from "node:fs";
import {randomBytes} from "node:crypto";
import {DatabaseSync} from "node:sqlite";
import {chromium} from "playwright";
import {handlePlatform,digest} from "../src/platform/api.mjs";

const db=new DatabaseSync(":memory:");
for(const name of ["0001_platform.sql","0002_sessions.sql","0003_source_observations.sql","0004_customer_recovery.sql"])db.exec(readFileSync(new URL("../migrations/platform/"+name,import.meta.url),"utf8"));
function adapter(db){
 return {prepare(sql){const s=db.prepare(sql),wrap=args=>({first:async()=>s.get(...args)||null,all:async()=>({results:s.all(...args)}),run:async()=>({meta:s.run(...args)})});return {bind:(...args)=>wrap(args),...wrap([])}},batch:async statements=>{db.exec("BEGIN");try{const out=[];for(const s of statements)out.push(await s.run());db.exec("COMMIT");return out}catch(e){db.exec("ROLLBACK");throw e}}};
}
const ownerKey=randomBytes(32).toString("base64url");
db.prepare("INSERT INTO accounts(id,role) VALUES(?,'owner')").run("synthetic-owner");
db.prepare("INSERT INTO access_tokens(digest,account_id,expires_at) VALUES(?,?,?)").run(await digest(ownerKey),"synthetic-owner",Math.floor(Date.now()/1000)+3600);
const env={PLATFORM_ENABLED:"true",SESSION_ENABLED:"true",CUSTOMER_ENROLLMENT_ENABLED:"true",PLATFORM_DB:adapter(db),PLATFORM_RATE_LIMIT:{limit:async()=>({success:true})}};
let base;
const server=http.createServer(async(req,res)=>{
 try{
 const chunks=[];let size=0;
 for await(const chunk of req){size+=chunk.length;if(size>32768){res.writeHead(413);res.end();return}chunks.push(chunk)}
 const headers=new Headers();for(const [k,v] of Object.entries(req.headers)){if(Array.isArray(v))for(const item of v)headers.append(k,item);else if(v!==undefined)headers.set(k,v)}
 headers.set("CF-Connecting-IP","192.0.2.1");
 const method=req.method||"GET";
 const request=new Request(new URL(req.url,base),{method,headers,...(["GET","HEAD"].includes(method)?{}:{body:Buffer.concat(chunks)})});
 const response=await handlePlatform(request,env);
 res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
 }catch{res.writeHead(500);res.end("Synthetic harness failure")}
});
server.listen(0,"127.0.0.1");await once(server,"listening");base="http://127.0.0.1:"+server.address().port;
let browser;
try{
 browser=await chromium.launch({headless:true});
 const member=await browser.newContext(),page=await member.newPage(),owner=await browser.newContext(),op=await owner.newPage();
 const status=async(p,path,expected)=>assert.equal((await p.goto(base+path)).status(),expected);
 const submit=async(p,selector,button,value)=>{await p.locator(selector).fill(value);await Promise.all([p.waitForNavigation({waitUntil:"domcontentloaded"}),p.getByRole("button",{name:button,exact:true}).click()])};
 const login=async(p,key)=>{await status(p,"/account/login",200);await submit(p,'input[name="token"]',"Sign in",key)};
 await status(page,"/account/founder",403);await status(page,"/account/founder/market-data.json",403);
 await status(page,"/account/register",200);
 await page.locator('input[name="consent"]').check();
 await Promise.all([page.waitForNavigation({waitUntil:"domcontentloaded"}),page.getByRole("button",{name:"Create account",exact:true}).click()]);
 assert.equal(await page.locator("h1").innerText(),"Save your private credentials");assert.equal(await page.locator("code").count(),2);
 const [access,recovery]=await page.locator("code").allTextContents();
 assert.equal(access.length,43);assert.equal(recovery.length,43);assert.notEqual(access,recovery);
 await login(page,access);assert.equal(new URL(page.url()).pathname,"/account");
 const cookies=await member.cookies();const session=cookies.find(c=>c.name==="__Host-tp_session");
 assert.ok(session&&session.httpOnly&&session.secure&&session.sameSite==="Strict");
 assert.ok(!(await page.evaluate(()=>document.cookie)).includes("__Host-tp_session"));
 await status(page,"/api/v2/scenarios",200);
 await status(page,"/account/founder",403);await status(page,"/account/founder/research.mjs",403);
 await login(op,ownerKey);assert.equal(new URL(op.url()).pathname,"/account/founder");
 await status(op,"/account/founder/research",200);
 await op.locator("#pilot-rows tr").first().waitFor();assert.equal(await op.locator("#pilot-rows tr").count(),9);
 await status(op,"/account/founder/market",200);
 await op.locator("#market-status").waitFor();
 await status(op,"/account/founder/market-data.json",200);
 await status(page,"/account/recover",200);
 await submit(page,'input[name="recovery"]',"Rotate credentials",recovery);
 assert.equal(await page.locator("h1").innerText(),"Save your private credentials");assert.equal(await page.locator("code").count(),2);
 const [newAccess,newRecovery]=await page.locator("code").allTextContents();
 assert.equal(newAccess.length,43);assert.notEqual(newAccess,access);assert.notEqual(newRecovery,recovery);
 await status(page,"/api/v2/scenarios",401);
 await status(page,"/account/recover",200);await submit(page,'input[name="recovery"]',"Rotate credentials",recovery);
 assert.equal(await page.locator("h1").innerText(),"Recovery failed");
 await login(page,access);assert.equal(await page.locator("h1").innerText(),"Sign-in failed");
 await login(page,newAccess);assert.equal(new URL(page.url()).pathname,"/account");
 await Promise.all([page.waitForNavigation({waitUntil:"domcontentloaded"}),page.getByRole("button",{name:"Sign out",exact:true}).click()]);
 await status(page,"/api/v2/scenarios",401);
 await status(op,"/account/founder",200);
 await Promise.all([op.waitForNavigation({waitUntil:"domcontentloaded"}),op.getByRole("button",{name:"Sign out",exact:true}).click()]);
 await status(op,"/account/founder/market-data.json",403);
 env.CUSTOMER_ENROLLMENT_ENABLED="false";await status(page,"/account/register",503);
 env.SESSION_ENABLED="false";await status(page,"/account/login",503);
 console.log("PASS: isolated Chromium account creation, secure session, member/owner segregation, private assets, recovery rotation, replay rejection, logout, disabled switches.");
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));db.close()}
