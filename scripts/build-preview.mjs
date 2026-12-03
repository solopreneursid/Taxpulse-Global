import {spawn,spawnSync} from "node:child_process";
import {setTimeout as delay} from "node:timers/promises";
const run=(cmd,args,timeout=120000)=>{const r=spawnSync(cmd,args,{stdio:"inherit",timeout});if(r.status!==0)throw Error(cmd+" failed: "+(r.error?.message??r.status))};
run(process.execPath,["scripts/stamp-quick-offline.mjs"]);
run(process.execPath,["--test","test/product.test.mjs","test/profile-vault.test.mjs","test/advanced.test.mjs","test/life-planning.test.mjs","test/reference-data.test.mjs","test/integrated.test.mjs","test/book-sync.test.mjs","test/planning-maturity.test.mjs","test/pilot-local.test.mjs","test/session.test.mjs","test/customer-identity.test.mjs","test/platform-api.test.mjs","test/founder-assets.test.mjs","test/quick.test.mjs","test/discoverability.test.mjs","test/phase2.test.mjs"]);
run(process.execPath,["scripts/capture-reference-data.mjs"]);
run("npm",["install","--no-save","--package-lock=false","--ignore-scripts","playwright@1.58.2"]);
run("npx",["--no-install","playwright","install","--only-shell","chromium"],240000);
const server=spawn(process.execPath,["scripts/preview.mjs"],{stdio:"inherit"});try{let ready=false;for(let i=0;i<30;i++){try{const r=await fetch("http://127.0.0.1:8787/plan.html",{signal:AbortSignal.timeout(1000)});if(r.ok){ready=true;break}}catch{}await delay(500)}if(!ready)throw Error("Preview server did not start");for(const f of ["phase2-browser-check.mjs","seo-browser-check.mjs","quick-browser-check.mjs","browser-check.mjs","product-browser-check.mjs","advanced-browser-check.mjs","life-planning-browser-check.mjs","integrated-browser-check.mjs","pilot-local-browser-check.mjs","account-browser-check.mjs"])run(process.execPath,["scripts/"+f],120000)}finally{server.kill("SIGTERM")}
