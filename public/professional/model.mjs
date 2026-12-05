import {getCountries,getOptions,getScope,calculate} from "../rebuild/model.mjs";
export {getCountries,getOptions,getScope};
export const modes=["income","salary","regional","corporate","indirect","gain","dividend","history","self","compare","partnership","credit"];
export const ENGINE="taxpulse-research-b90aa9f58471a0a7011e87566f6b733703080bbb";
const alias=/^[\p{L}\p{N} _.-]{1,60}$/u,id=/^[a-f0-9-]{36}$/;
const check=(v,msg)=>{if(!v)throw Error(msg);};
const date=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
export function empty(){return {schema:1,engine:ENGINE,profiles:[],scenarios:[]};}
export function addProfile(w,name,type){validate(w);check(typeof name==="string"&&alias.test(name.trim())&&["individual","business","client"].includes(type),"Use a fictional alias (1–60 letters, digits or simple punctuation) and select a profile type.");check(w.profiles.length<50,"Profile limit reached.");const p={id:crypto.randomUUID(),name:name.trim(),type};return {...w,profiles:[...w.profiles,p]};}
function evaluate(s){
 const scope=getScope(s.mode,s.scopeId);
 check(modes.includes(s.mode)&&getCountries().some(c=>c.id===s.country)&&getOptions(s.mode,s.country).some(x=>x.id===s.scopeId),"Unsupported scope.");
 check(Array.isArray(s.values)&&s.values.length===scope.fields.length&&s.values.every(v=>typeof v==="string"&&v.length<=40&&v.trim()!==""),"Enter all amounts.");
 const transaction=s.mode==="indirect"&&!scope.advanced;
 check(transaction?(date(s.date)&&["exclusive","inclusive"].includes(s.priceMode)):(s.date===null&&s.priceMode===null),"Unsupported date or price basis.");
 const r=calculate({mode:s.mode,country:s.scopeId,values:s.values,confirmed:true,date:s.date,priceMode:s.priceMode});
 const amount=r.advanced?r.amount:r.tax;
 check(r.productionAuthorized===false&&Number.isFinite(amount)&&typeof r.currency==="string"&&typeof r.period==="string","Unexpected research result.");
 return {amount,currency:r.currency,period:r.period,scopeLabel:scope.label,fields:scope.fields,assumptions:scope.description||"",result:r,productionAuthorized:false};
}
export function addScenario(w,input){
 validate(w);check(w.scenarios.length<250,"Scenario limit reached.");check(w.profiles.some(p=>p.id===input.profileId),"Select a profile.");check(typeof input.name==="string"&&alias.test(input.name.trim()),"Enter a fictional scenario alias.");check(input.confirmed===true,"Confirm the scope assumptions.");
 const s={id:crypto.randomUUID(),profileId:input.profileId,name:input.name.trim(),mode:input.mode,country:input.country,scopeId:input.scopeId,values:[...input.values],date:input.date??null,priceMode:input.priceMode??null,createdAt:new Date().toISOString()};
 evaluate(s);return {...w,scenarios:[...w.scenarios,s]};
}
export function validate(w){
 check(w?.schema===1&&w.engine===ENGINE&&Array.isArray(w.profiles)&&w.profiles.length<=50&&Array.isArray(w.scenarios)&&w.scenarios.length<=250,"Unsupported workspace version or size. Older engine versions require a reviewed migration.");
 const keys=new Set();for(const p of w.profiles){check(typeof p.id==="string"&&id.test(p.id)&&!keys.has(p.id)&&typeof p.name==="string"&&alias.test(p.name)&&["individual","business","client"].includes(p.type),"Invalid profile.");keys.add(p.id);}
 const ids=new Set();for(const s of w.scenarios){check(typeof s.id==="string"&&id.test(s.id)&&!ids.has(s.id)&&keys.has(s.profileId)&&typeof s.name==="string"&&alias.test(s.name)&&typeof s.createdAt==="string"&&Number.isFinite(Date.parse(s.createdAt)),"Invalid scenario.");ids.add(s.id);evaluate(s);}
 return w;
}
export function report(w,scenarioId){const s=w.scenarios.find(x=>x.id===scenarioId);check(s,"Select a saved scenario.");const p=w.profiles.find(x=>x.id===s.profileId);check(p,"Missing profile.");return {classification:"Fictional research estimate — not a certified assessment",engine:ENGINE,profile:p.name,scenario:s.name,createdAt:s.createdAt,...evaluate(s),inputs:s.values,date:s.date,priceMode:s.priceMode};}
export function compare(w,ids){
 check(Array.isArray(ids)&&ids.length>=2&&ids.length<=10&&new Set(ids).size===ids.length,"Select two to ten distinct scenarios.");
 const rows=ids.map(id=>{const s=w.scenarios.find(x=>x.id===id);check(s,"Scenario missing.");return {s,r:report(w,id)};});
 const key=x=>JSON.stringify([x.s.mode,x.s.scopeId,x.r.period,x.r.currency,x.s.date,x.s.priceMode]);check(rows.every(x=>key(x)===key(rows[0])),"Compare only identical scope, currency, period and price basis.");
 const baseline=rows[0].r.amount;return rows.map(({r})=>({profile:r.profile,scenario:r.scenario,amount:r.amount,currency:r.currency,delta:Math.round((r.amount-baseline)*100)/100}));
}
export function removeScenario(w,id){return {...w,scenarios:w.scenarios.filter(s=>s.id!==id)};}
export function removeProfile(w,id){return {...w,profiles:w.profiles.filter(p=>p.id!==id),scenarios:w.scenarios.filter(s=>s.profileId!==id)};}
const cell=v=>{let s=String(v??"");if(/^[\s]*[=+\-@]/.test(s)&&typeof v!=="number")s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
export function csv(w){validate(w);const rows=[["Classification","Engine","Profile","Scenario","Mode","Scope","Period","Currency","Modeled result","Inputs","Created UTC"]];for(const s of w.scenarios){const r=report(w,s.id);rows.push([r.classification,ENGINE,r.profile,r.scenario,s.mode,s.scopeId,r.period,r.currency,r.amount,JSON.stringify(s.values),s.createdAt]);}return rows.map(r=>r.map(cell).join(",")).join("\r\n")+"\r\n";}

export function editProfile(w,profileId,name,type){validate(w);check(w.profiles.some(p=>p.id===profileId),"Profile not found.");check(typeof name==="string"&&alias.test(name.trim())&&["individual","business","client"].includes(type),"Invalid fictional alias or type.");return validate({...w,profiles:w.profiles.map(p=>p.id===profileId?{...p,name:name.trim(),type}:p)});}
export function corporateCompare(w,ids){
 validate(w);check(Array.isArray(ids)&&ids.length>=2&&ids.length<=3&&new Set(ids).size===ids.length,"Select two or three current India company scenarios.");
 const allowed=["profit-in-2026-25","profit-in-2026-30","profit-in-2026-200"];
 const rows=ids.map(id=>{const s=w.scenarios.find(x=>x.id===id);check(s&&s.mode==="corporate"&&s.country==="IN"&&allowed.includes(s.scopeId),"Only the three bounded India TY 2026–27 domestic company scopes are supported.");return {s,r:report(w,id)};});
 const first=rows[0];check(w.profiles.some(p=>p.id===first.s.profileId&&p.type==="business"),"Select a business profile.");check(rows.every(x=>x.s.profileId===first.s.profileId&&Number(x.s.values[0])===Number(first.s.values[0])&&x.r.currency===first.r.currency&&x.r.period===first.r.period)&&new Set(rows.map(x=>x.s.scopeId)).size===rows.length,"Use one business profile, identical assessed taxable income and distinct company scopes.");
 return {classification:"Conditional research comparison only. Each regime has separate eligibility and taxable-income rules; identical assumed taxable income does not establish a valid election or savings.",rows:rows.map(({r,s})=>({scope:s.scopeId,label:r.scopeLabel,amount:r.amount,currency:r.currency,assumptions:r.assumptions,delta:Math.round((r.amount-first.r.amount)*100)/100})),productionAuthorized:false};
}
