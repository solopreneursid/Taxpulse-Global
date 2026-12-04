import {getCountries,getOptions,getScope,calculate} from "./model.mjs";
const $=id=>document.getElementById(id);
const country=$("country"),kind=$("kind"),fields=$("fields"),confirm=$("confirm"),output=$("output");
const node=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
for(const c of getCountries()){const o=node("option",c.label+" · "+c.currency);o.value=c.id;country.append(o);}
const requestedCountry=new URLSearchParams(location.search).get("country");country.value=getCountries().some(c=>c.id===requestedCountry)?requestedCountry:"IN";
let inputs=[];
const jurisdiction=$("jurisdiction"), date=$("transaction-date"), price=$("price-mode");
let scopeId=null,current=null,baseline=null;
const money=(v,currency)=>new Intl.NumberFormat(currency==="INR"?"en-IN":undefined,{style:"currency",currency}).format(v);
function showComparison(){const box=$("comparison");box.replaceChildren();if(!baseline)return;box.append(node("h3","Scenario comparison"));if(!current){box.append(node("p","Scenario A saved. Enter different values and calculate."));return;}if(current.key!==baseline.key){box.append(node("p","Choose the same calculator, period and price basis."));return;}for(const [label,n] of [["Scenario A",baseline.amount],["Current scenario B",current.amount],["Change (B − A)",current.amount-baseline.amount]])box.append(node("p",label+": "+money(n,current.currency)));}
function downloadFile(content,type,name){const blob=new Blob([content],{type}),href=URL.createObjectURL(blob),a=node("a");a.href=href;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),1000);}
function downloadReceipt(){if(!current)return;const {key,...receipt}=current;downloadFile(JSON.stringify({schema:1,classification:"Unverified fictional calculation; not a tax return or professional certification",generatedAt:new Date().toISOString(),...receipt},null,2)+"\n","application/json","taxpulse-calculation-receipt.json");}
function downloadReport(){if(!current)return;const {result:r}=current;const lines=["TaxPulse Global — calculation report","RESEARCH PREVIEW — fictional calculation only; not a tax return or certified assessment.","Generated: "+new Date().toISOString(),"Scope: "+current.scopeId,"Period: "+current.period,"Currency: "+current.currency,"","Inputs:",...current.inputs.map(x=>x.label+": "+x.value),"Assumptions: "+current.assumptions,...(current.transactionDate?["Transaction date: "+current.transactionDate,"Price basis: "+current.priceMode]:[]),"","Modeled result: "+money(current.amount,current.currency),"",...((r.detail||[]).map(x=>x.label+": "+(Number.isFinite(x.rate)?x.rate+"%":money(x.amount,current.currency)))),...(!r.advanced?["Modeled base: "+money(r.base,current.currency),r.remainderLabel+": "+money(r.remainder,current.currency)]:[]),"","Warnings:",...r.warnings,"","Official references:",...r.sources];downloadFile(lines.join("\n")+"\n","text/plain;charset=utf-8","taxpulse-calculation-report.txt");}
$("report").addEventListener("click",downloadReport);
$("receipt").addEventListener("click",downloadReceipt);$("save-baseline").addEventListener("click",()=>{if(current){baseline=structuredClone(current);showComparison();}});
function syncOptions(){
 const options=getOptions(kind.value,country.value);
 jurisdiction.replaceChildren(...options.map(s=>{const o=node("option",s.label);o.value=s.id;return o;}));
 $("jurisdiction-wrap").hidden=options.length<=1;
 $("transaction").hidden=true;
 draw();
}
function resetOutput(text,error=false){
 current=null;$("result-actions").hidden=true;showComparison();
 const p=node("p",text);if(error)p.className="error";output.replaceChildren(p);
 $("references").hidden=true;$("sources").replaceChildren();$("warnings").textContent="";
}
function draw(){
 baseline=null;confirm.checked=false;fields.replaceChildren();inputs=[];scopeId=jurisdiction.value||null;
 $("example").disabled=!scopeId; $("calculate").disabled=!scopeId; confirm.disabled=!scopeId;
 if(!scopeId){$("period").textContent="";$("scope").textContent="This calculator is not available for the selected country.";return resetOutput("Choose a different calculator or country.");}
 const s=getScope(kind.value,scopeId);
 $("transaction").hidden=kind.value!=="indirect"||s.advanced===true;
 $("period").textContent="Tax period: "+s.period;
 $("scope").textContent=s.description;
 for(const [i,label] of s.fields.entries()){
  const l=node("label",label+(label.endsWith("(%)")?"":" ("+s.currency+")"));l.htmlFor="field-"+i;
  const input=node("input");input.id=l.htmlFor;const spec=s.fieldSpecs?.[i];input.type=spec?.type==="date"?"date":"text";if(input.type==="date"){input.min=spec.min;input.max=spec.max;l.textContent=label;}else{input.inputMode="decimal";input.maxLength=18;}input.autocomplete="off";input.addEventListener("input",()=>{syncExampleButton();render();});fields.append(l,input);inputs.push(input);
 }
 syncExampleButton();
 resetOutput("Enter an amount to get started.");
}
function syncExampleButton(){
 $("example").disabled=!scopeId||inputs.some(input=>input.value.trim()!=="");
}
function render(){
 if(!scopeId)return resetOutput("Choose a supported calculator or country.");
 if(inputs.some(i=>i.value.trim()===""))return resetOutput("Enter all required amounts.");
 if(!confirm.checked)return resetOutput("Confirm the assumptions to calculate.");
 try{
 const r=calculate({mode:kind.value,country:scopeId,values:inputs.map(i=>i.value),confirmed:true,date:date.value,priceMode:price.value});
 const format=v=>money(v,r.currency);
 const value=node("p",format(r.advanced?r.amount:r.tax));value.className="amount";
 const dl=node("dl");
 const add=(k,v)=>{const row=node("div");row.append(node("dt",k),node("dd",v));dl.append(row);};
 if(r.advanced){for(const row of r.detail)add(row.label,format(row.amount));}else{
 add(kind.value==="salary"?"Modeled annual gross":kind.value==="indirect"?"Taxable price":"Modeled income or profit",format(r.base));
 if(r.contributions!==null)add("Modeled employee contributions",format(r.contributions));
 add(r.remainderLabel,format(r.remainder));
 if(kind.value==="income")add("Effective income-tax rate",new Intl.NumberFormat(undefined,{maximumFractionDigits:2}).format(r.percent)+"%");
 }
 if(!r.advanced)for(const row of r.detail||[])add(row.label,Number.isFinite(row.rate)?row.rate+"%":format(row.amount));
 add("Tax period",r.period);
 output.replaceChildren(node("p",r.advanced?r.label:kind.value==="indirect"?"Estimated transaction tax":kind.value==="corporate"?"Estimated corporate tax":kind.value==="regional"?"Estimated regional income tax":"Estimated income tax"),value,dl);
 const sources=$("sources");sources.replaceChildren();
 for(const url of r.sources){try{const u=new URL(url);if(u.protocol!=="https:")continue;const a=node("a",u.hostname+u.pathname);a.href=u.href;a.target="_blank";a.rel="noopener noreferrer";const li=node("li");li.append(a);sources.append(li);}catch{}}
 if(!sources.children.length)sources.append(node("li","No source link returned by the current engine."));
 $("warnings").textContent=r.warnings.filter(x=>typeof x==="string").join(" ");
 $("references").hidden=false;
 const s=getScope(kind.value,scopeId);current={key:JSON.stringify([kind.value,scopeId,r.period,r.currency,kind.value==="indirect"&&!s.advanced?date.value:null,kind.value==="indirect"&&!s.advanced?price.value:null]),mode:kind.value,scopeId,period:r.period,currency:r.currency,amount:r.advanced?r.amount:r.tax,inputs:s.fields.map((label,i)=>({label,value:inputs[i].value})),assumptions:s.description,transactionDate:kind.value==="indirect"&&!s.advanced?date.value:null,priceMode:kind.value==="indirect"&&!s.advanced?price.value:null,result:r,productionAuthorized:false};$("result-actions").hidden=false;showComparison();
 }catch(e){resetOutput(e instanceof Error?e.message:"Calculation unavailable.",true);}
}
country.addEventListener("change",syncOptions);kind.addEventListener("change",syncOptions);jurisdiction.addEventListener("change",draw);date.addEventListener("change",render);price.addEventListener("change",render);confirm.addEventListener("change",render);
$("example").addEventListener("click",()=>{if(!scopeId||inputs.some(input=>input.value.trim()!==""))return;const s=getScope(kind.value,scopeId);inputs.forEach((input,i)=>input.value=s.example[i]);confirm.checked=true;syncExampleButton();render();});
$("clear").addEventListener("click",()=>{draw();inputs[0]?.focus();});
$("calculator").addEventListener("submit",e=>{e.preventDefault();render();});
syncOptions();
