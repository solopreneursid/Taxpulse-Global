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
  await page.locator("#example").click();await page.locator("#output .amount").waitFor();
  assert.match(await page.locator("#output").innerText(),/Estimated income tax/);
  await page.selectOption("#country","GB");await page.selectOption("#kind","indirect");await page.locator("#example").click();await page.locator("#output .amount").waitFor();
  if(!live){await page.selectOption("#kind","history");await page.locator("#example").click();await page.locator("#output .amount").waitFor();assert.match(await page.locator("#output").innerText(),/2023/);await page.selectOption("#country","NZ");await page.selectOption("#kind","salary");await page.locator("#example").click();await page.locator("#output .amount").waitFor();}
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"Horizontal overflow");
  assert.deepEqual(errors,[]);await page.screenshot({path:"browser-"+viewport.width+".png",fullPage:true});await page.close();
 }
}finally{await browser.close();}
