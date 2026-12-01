import {evaluateReport} from "./decision-gate.mjs";
const $=id=>document.getElementById(id);
const pct=n=>n===null?"—":(n*100).toFixed(1)+"%";
function render(report){const rows=evaluateReport(report);$("rows").replaceChildren();for(const r of rows){const tr=document.createElement("tr");for(const v of [r.market,r.experiment,r.visitors,r.completions,pct(r.completionRate),pct(r.returnRate),r.responses,pct(r.yesRate),r.ready?"Sample threshold met":"Insufficient data"]){const td=document.createElement("td");td.textContent=v;tr.append(td)}$("rows").append(tr)}$("status").textContent=rows.some(r=>r.ready)?"Review eligible cohorts; commercial decision still pending.":"Inconclusive: no cohort has met sample thresholds.";}
render({rows:[]});
$("report").addEventListener("change",async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>100000)throw Error("Report exceeds size limit.");render(JSON.parse(await f.text()));}catch(err){render({rows:[]});$("status").textContent="Import rejected: "+err.message;}});
