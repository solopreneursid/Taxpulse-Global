import assert from "node:assert/strict";
import {chromium} from "playwright";
const browser=await chromium.launch();
try{
 for(const width of [320,390,768,1280]){
  const context=await browser.newContext({viewport:{width,height:844}});
  try{
   const page=await context.newPage(),errors=[],external=[];
   page.on("pageerror",e=>errors.push(e.message));
   const base=process.env.TEST_BASE_URL||"http://127.0.0.1:8787";
   page.on("request",r=>{if(new URL(r.url()).origin!==new URL(base).origin)external.push(r.url());});
   await page.goto(base+"/tax-calculator.html");
   await page.locator("html[data-tax-ready=true]").waitFor();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),"Horizontal overflow at "+width);
   assert.equal(await page.locator("#income").inputValue(),"");
   await page.fill("#income","50000");
   assert.match(await page.locator("#output").innerText(),/£7,486.00/);
   await page.locator("#output details summary").click();
   assert.match(await page.locator("#output details").innerText(),/20% band/);
   await page.locator(".period label").nth(1).click();
   assert.equal(await page.locator("input[value=monthly]").isChecked(),true);
   await page.fill("#income","5000");
   assert.match(await page.locator("#output").innerText(),/£11,432.00/);
   assert.match(await page.locator("#output").innerText(),/£3,209.76/);
   assert.match(await page.locator("#output").innerText(),/£45,358.24/);
   await page.fill("#income","-1");
   assert.equal(await page.locator("#income").getAttribute("aria-invalid"),"true");
   assert.ok(!(await page.locator("#output").innerText()).includes("£11,432"));
   await page.click("#clear");
   assert.equal(await page.locator("#income").inputValue(),"");
   await page.reload();await page.locator("html[data-tax-ready=true]").waitFor();
   assert.equal(await page.locator("#income").inputValue(),"");
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  }finally{await context.close();}
 }
}finally{await browser.close();}
console.log("Tax calculator browser checks passed at 320, 390, 768, and 1280 px.");
