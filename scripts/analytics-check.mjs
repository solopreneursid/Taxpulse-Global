import {chromium} from "playwright";
import assert from "node:assert/strict";
const base="https://taxpulse-decision-lab.pages.dev";
const browser=await chromium.launch({headless:true});
try {
 const page=await browser.newPage();
 const response=await page.goto(base+"/campaign/diagnostic.html");
 assert.equal(response.status(),200);
 const requests=[];page.on("response",r=>{if(r.url().includes("/cdn-cgi/rum"))requests.push({url:r.url(),status:r.status()})});
 assert.equal(await page.locator("script[src*=cloudflareinsights]").count(),0);
 await page.click("#analytics");
 await page.waitForFunction(()=>document.getElementById("analytics-status").textContent.includes("script loaded"),{},{timeout:20000});
 await page.waitForTimeout(2000);
 await page.goto(base+"/");
 await page.waitForTimeout(3000);
 assert.equal(await page.locator("script[src*=cloudflareinsights]").count(),0);
 assert.ok(requests.some(r=>r.status>=200&&r.status<300),"No successful RUM delivery observed; diagnostic inconclusive");
 console.log("Diagnostic beacon accepted; exclude /campaign/diagnostic.html from all market metrics.",JSON.stringify(requests));
}finally{await browser.close()}
