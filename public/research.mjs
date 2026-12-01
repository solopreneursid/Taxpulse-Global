import {evaluateReport} from "./decision-gate.mjs";
const $=id=>document.getElementById(id);
const pct=n=>n===null?"—":(n*100).toFixed(1)+"%";
function render(report){const rows=evaluateReport(report);$("rows").replaceChildren();for(const r of rows){const tr=document.createElement("tr");for(const v of [r.market,r.experiment,r.visitors,r.completions,pct(r.completionRate),pct(r.returnRate),r.responses,pct(r.yesRate),r.ready?"Sample threshold met":"Insufficient data"]){const td=document.createElement("td");td.textContent=v;tr.append(td)}$("rows").append(tr)}$("status").textContent=rows.some(r=>r.ready)?"Review eligible cohorts; commercial decision still pending.":"Inconclusive: no cohort has met sample thresholds.";}
render({rows:[]});
$("report").addEventListener("change",async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>100000)throw Error("Report exceeds size limit.");render(JSON.parse(await f.text()));}catch(err){render({rows:[]});$("status").textContent="Import rejected: "+err.message;}});

import {summarizePilot,prices} from "./pilot.mjs";
function renderPilot(records){const rows=summarizePilot(records);$("pilot-rows").replaceChildren();for(const row of rows){const tr=document.createElement("tr");for(const val of [row.market,row.experiment,row.currency+" "+row.price,row.responses,row.yes,row.maybe,row.no,row.useful,row.repeat]){const td=document.createElement("td");td.textContent=val;tr.append(td)}$("pilot-rows").append(tr)}$("pilot-report-status").textContent=records.length?"Imported volunteer responses. Not representative; no product selection authorized.":"No volunteer responses imported.";}
renderPilot([]);
$("pilot-files").addEventListener("change",async e=>{try{const files=[...e.target.files];if(files.length>10000||files.some(f=>f.size>2048))throw Error("Response file limit exceeded.");renderPilot(await Promise.all(files.map(async f=>JSON.parse(await f.text()))));}catch(err){renderPilot([]);$("pilot-report-status").textContent="Import rejected: "+err.message;}});
for(const market of Object.keys(prices)){const p=document.createElement("p");p.append(market+": ");for(const exp of Object.keys(prices[market])){const a=document.createElement("a");a.href="/campaign/"+market.toLowerCase()+"-"+exp+".html";a.textContent=exp;p.append(a," · ");}$("campaigns").append(p);}
