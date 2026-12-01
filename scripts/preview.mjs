import http from "node:http";
import {readFile} from "node:fs/promises";
const files=new Map([["/","index.html"],["/style.css","style.css"],["/app.mjs","app.mjs"],["/core.mjs","core.mjs"],["/research.html","research.html"],["/research.mjs","research.mjs"],["/decision-gate.mjs","decision-gate.mjs"],["/pilot.mjs","pilot.mjs"]]);
for(const m of ["in","us","gb"])for(const e of ["career","reserve","mobility"])files.set("/campaign/"+m+"-"+e+".html","campaign/"+m+"-"+e+".html");
files.set("/campaign/analytics.mjs","campaign/analytics.mjs");
files.set("/campaign/diagnostic.html","campaign/diagnostic.html");
const types={html:"text/html; charset=utf-8",css:"text/css; charset=utf-8",mjs:"text/javascript; charset=utf-8"};
http.createServer(async(req,res)=>{const path=new URL(req.url,"http://localhost").pathname;if(req.method!=="GET"){res.writeHead(405).end();return}if(path==="/api/status"){res.writeHead(200,{"Content-Type":"application/json"}).end('{"enabled":false}');return}const file=files.get(path);if(!file){res.writeHead(404).end();return}try{const content=await readFile(new URL("../public/"+file,import.meta.url));res.writeHead(200,{"Content-Type":types[file.split(".").pop()],"Cache-Control":"no-store"}).end(content)}catch{res.writeHead(500).end()}}).listen(8787,"127.0.0.1",()=>console.log("Preview: http://127.0.0.1:8787 (study tracking disabled)"));
