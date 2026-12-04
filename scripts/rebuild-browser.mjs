import { chromium } from "playwright";
import assert from "node:assert/strict";
const base=process.env.PREVIEW_URL||"http://127.0.0.1:8787/rebuild/";
const live=Boolean(process.env.PREVIEW_URL);
const browser=await chromium.launch({headless:true});
try{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  const page=await browser.newPage({viewport});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(base,{waitUntil:"networkidle",timeout:30000});
  await page.locator("#country option").first().waitFor({state:"attached"});
  await page.selectOption("#country","IN");
  if(await page.locator("#calculate").count()){
   await page.fill("#field-0","1200000");
   assert.equal(await page.locator("#example").isDisabled(),true);
   await page.locator("#calculate").click();
   assert.match(await page.locator("#output").innerText(),/Confirm the assumptions/);
   await page.check("#confirm");
   await page.locator("#calculate").click();
   assert.equal(await page.inputValue("#field-0"),"1200000");
   assert.equal(await page.locator("#output .amount").innerText(),"₹0.00");
   await page.fill("#field-0","1300000");
   await page.locator("#calculate").click();
   assert.equal(await page.inputValue("#field-0"),"1300000");
   assert.equal(await page.locator("#example").isDisabled(),true);
   if(await page.locator("#save-baseline").count()){
    await page.locator("#save-baseline").click();
    await page.fill("#field-0","1500000");
    assert.match(await page.locator("#comparison").innerText(),/Change/);
    const download=page.waitForEvent("download");await page.locator("#receipt").click();assert.equal((await download).suggestedFilename(),"taxpulse-calculation-receipt.json");
   }
   await page.locator("#clear").click();
   assert.equal(await page.inputValue("#field-0"),"");
   assert.equal(await page.locator("#example").isEnabled(),true);
  }else if(!live){throw Error("Missing explicit Calculate tax button");}
  await page.locator("#example").click();await page.locator("#output .amount").waitFor();
  assert.match(await page.locator("#output").innerText(),/Estimated income tax/);
  await page.selectOption("#country","GB");await page.selectOption("#kind","indirect");await page.locator("#example").click();await page.locator("#output .amount").waitFor();
  if(!live){await page.selectOption("#kind","history");await page.locator("#example").click();await page.locator("#output .amount").waitFor();assert.match(await page.locator("#output").innerText(),/2023/);await page.selectOption("#country","NZ");await page.selectOption("#kind","salary");await page.locator("#example").click();await page.locator("#output .amount").waitFor();}
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"Horizontal overflow");
  assert.deepEqual(errors,[]);await page.screenshot({path:"browser-"+viewport.width+".png",fullPage:true});await page.close();
 }
}finally{await browser.close();}
