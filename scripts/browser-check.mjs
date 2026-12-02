import {chromium} from "playwright";
import assert from "node:assert/strict";
const base=process.env.TEST_BASE_URL||"http://127.0.0.1:8787";
const browser=await chromium.launch({headless:true});
try{for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
 const context=await browser.newContext({viewport,acceptDownloads:true});
 const page=await context.newPage();const errors=[];page.on("pageerror",e=>errors.push(e.message));
 for(const [experiment,inputs,expected] of [["career",["1000","500","1500","600"],"400.00"],["reserve",["1200","100","100","10"],"100.00"],["mobility",["1000","500","1500","600","1200"],"3,600.00"]]){
 await page.goto(base+"/?market=US&experiment="+experiment);await page.locator("#fields input").first().waitFor();
 for(let i=0;i<inputs.length;i++)await page.locator("#fields input").nth(i).fill(inputs[i]);
 await page.locator("#calculator button").click();await page.locator("#pilot-panel").waitFor();
 assert.ok((await page.locator("#output").innerText()).includes(expected));
 await page.selectOption("[name=usefulness]","useful");await page.selectOption("[name=frequency]","monthly");await page.selectOption("#pilot-form [name=intent]","yes");await page.check("[name=agree]");
 const dl=page.waitForEvent("download");await page.locator("#pilot-form button").click();const download=await dl;assert.equal(download.suggestedFilename(),"taxpulse-pilot-response.json");
 assert.ok((await page.locator("#pilot-status").innerText()).includes("not been sent"));
 }
 await page.goto(base+"/campaign/us-reserve.html");await page.locator("#analytics").waitFor();assert.equal(await page.locator("script[src*=cloudflareinsights]").count(),0);assert.equal(await page.locator("a.primary").getAttribute("href"),"/?market=US&experiment=reserve");
 await page.goto(base+"/workspace.html");assert.equal(await page.locator(".site-nav [aria-current=page]").innerText(),"Scenario workspace");await page.goto(base+"/research.html");await page.getByRole("link",{name:"Join the volunteer pilot"}).waitFor();assert.equal(await page.locator("#pilot-rows").count(),0);assert.deepEqual(errors,[]);await context.close();
 }}finally{await browser.close()}
console.log("Desktop and mobile prototype browser checks passed.");
