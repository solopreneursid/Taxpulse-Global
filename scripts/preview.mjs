import http from "node:http";
import {readFile} from "node:fs/promises";
const files=new Map([["/","index.html"],["/style.css","style.css"],["/app.mjs","app.mjs"],["/core.mjs","core.mjs"],["/research.html","research.html"],["/research.mjs","research.mjs"],["/decision-gate.mjs","decision-gate.mjs"],["/pilot.mjs","pilot.mjs"]]);
for(const m of ["in","us","gb"])for(const e of ["career","reserve","mobility"])files.set("/campaign/"+m+"-"+e+".html","campaign/"+m+"-"+e+".html");
files.set("/campaign/analytics.mjs","campaign/analytics.mjs");
files.set("/campaign/diagnostic.html","campaign/diagnostic.html");
files.set("/participate.html","participate.html");
files.set("/participate","participate.html");
for(const f of ["workspace.html","platform/money.mjs","platform/jurisdictions.mjs","platform/scenario.mjs","platform/workspace.mjs"])files.set("/"+f,f);
files.set("/workspace","workspace.html");
for(const f of ["market-review.html","platform/market-review.mjs","platform/market-data.json"])files.set("/"+f,f);
files.set("/market-review","market-review.html");
for(const f of ["plan.html","product.css","platform/product.mjs","platform/product-ui.mjs","platform/profile-vault.mjs","platform/advanced.mjs","platform/book-vault.mjs","platform/advanced-ui.mjs","platform/life-planning.mjs","platform/reference-data.mjs","platform/reference-ui.mjs","data/reference-rates.json","platform/integrated.mjs","platform/integrated-ui.mjs","platform/sync-envelope.mjs","platform/book-sync-client.mjs","platform/pilot-local.mjs","platform/pilot-local-ui.mjs"])files.set("/"+f,f);
files.set("/plan","plan.html");
for(const f of ["experiments.html","quick.css","platform/quick.mjs","platform/quick-ui.mjs"])files.set("/"+f,f);
for(const f of ["privacy","terms","methodology","tools/job-offer-comparison","tools/savings-calculator","tools/monthly-affordability-calculator","tools/debt-payoff-calculator","tools/tax-reserve-calculator","tools/freelance-hourly-rate-calculator","tools/emergency-fund-calculator","tools/retirement-cash-runway-calculator","tools/relocation-savings-calculator"]){files.set("/"+f,f+".html");files.set("/"+f+".html",f+".html")}
for(const f of ["robots.txt","sitemap.xml","platform/quick-catalog.mjs","platform/quick-research.mjs"])files.set("/"+f,f);
const types={html:"text/html; charset=utf-8",css:"text/css; charset=utf-8",mjs:"text/javascript; charset=utf-8",json:"application/json; charset=utf-8",txt:"text/plain; charset=utf-8",xml:"application/xml; charset=utf-8"};
http.createServer(async(req,res)=>{const path=new URL(req.url,"http://localhost").pathname;if(req.method!=="GET"){res.writeHead(405).end();return}if(path==="/api/status"){res.writeHead(200,{"Content-Type":"application/json"}).end('{"enabled":false}');return}const file=files.get(path);if(!file){res.writeHead(404).end();return}try{const content=await readFile(new URL("../public/"+file,import.meta.url));res.writeHead(200,{"Content-Type":types[file.split(".").pop()],"Cache-Control":"no-store"}).end(content)}catch{res.writeHead(500).end()}}).listen(8787,"127.0.0.1",()=>console.log("Preview: http://127.0.0.1:8787 (study tracking disabled)"));
