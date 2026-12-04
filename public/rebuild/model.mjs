import {scopes,estimate} from "../platform/global-tax.mjs";
import {advancedScopes,advancedEstimate} from "../platform/advanced-tax.mjs";
import {onboardingScopes} from "../platform/country-onboarding.mjs";
const modes=Object.freeze(["income","salary","regional","corporate","indirect","gain","dividend","history","self","compare","partnership","credit"]);
const extraCountries={NZ:"New Zealand",IE:"Ireland",FR:"France",IT:"Italy",ES:"Spain",NL:"Netherlands"};
const extra=advancedScopes.flatMap(s=>{
 const id=s.id;
 const mode=id.startsWith("gain-")?"gain":id.startsWith("dividend-")?"dividend":id.startsWith("history-")?"history":id.startsWith("self-")?"self":id.startsWith("regime-in")?"compare":id.startsWith("partnership-in")?"partnership":id.startsWith("gst-credit-")?"credit":id.startsWith("income-")?"income":id.startsWith("salary-")?"salary":id.startsWith("vat-")||id==="regional-us-ny-sales"?"indirect":id.startsWith("profit-")?"corporate":id==="regional-ca-qc"?"regional":null;
 if(!mode||(!onboardingScopes.some(x=>x.id===id)&&!["history-in-2025","partnership-in-2026","profit-in-2026-25","profit-in-2026-30","profit-in-2026-200","gst-credit-in","regime-in-nonresident","regime-in-senior","regime-in-super-senior","vat-in-gst-exclusive","vat-in-gst-inclusive","partnership-in","gst-credit-au","gst-credit-sg","self-gb","self-us","regime-in","gain-gb","gain-us","gain-in","dividend-gb","dividend-sg","history-gb","profit-gb","profit-ae","profit-au","profit-au-bre","profit-in","profit-de","vat-gb-reduced","vat-gb-zero","vat-de-reduced"].includes(id)))return [];
 const country=s.country||(id.startsWith("gst-credit-")?id.slice(-2):id.split("-")[1]).toUpperCase();
 return [{...s,mode,country,label:s.title,advanced:true}];
});
const examples=Object.freeze({income:{IN:["1500000"],US:["60000"],GB:["50000"],CA:["60000","60000"],AU:["80000"],DE:["60000"],SG:["60000"],AE:["120000"]},salary:{IN:["1500000","15000","0"],US:["60000"],GB:["5000"],CA:["80000"],AU:["120000"],DE:["5000","45000","2.9"],SG:["5000"],AE:["5000","3000"]}});
export function getCountries(){return [...scopes.income.map(({id,label,currency})=>({id,label,currency})),...Object.entries(extraCountries).map(([id,label])=>({id,label,currency:id==="NZ"?"NZD":"EUR"}))].sort((a,b)=>a.label.localeCompare(b.label));}
export function getOptions(mode,country){
 if(!modes.includes(mode)||!getCountries().some(c=>c.id===country))throw Error("Unsupported country or calculator.");
 return [...(scopes[mode]||[]).filter(s=>(s.country||s.id)===country),...extra.filter(s=>s.mode===mode&&s.country===country)].map(({id,label})=>({id,label}));
}
export function getScope(mode,id){
 if(!modes.includes(mode))throw Error("Unsupported calculator.");
 const a=extra.find(s=>s.mode===mode&&s.id===id);
 if(a)return {...a,fields:a.fields.map(f=>f.label),fieldSpecs:a.fields.map(f=>({...f})),example:a.fields.map(f=>f.example),releaseStatus:"development-preview"};
 const s=(scopes[mode]||[]).find(s=>s.id===id);
 if(!s)throw Error("Unsupported country or jurisdiction.");
 const example=examples[mode]?.[id]??[mode==="indirect"?"1000":"60000"];
 return {...s,fields:[...s.fields],example:[...example],releaseStatus:"development-preview"};
}
export function calculate({mode,country,values,confirmed,date,priceMode}){
 const scope=getScope(mode,country);
 if(confirmed!==true)throw Error("Confirm the stated assumptions first.");
 if(!Array.isArray(values)||values.length!==scope.fields.length||values.some(v=>typeof v!=="string"||v.trim()===""))throw Error("Enter every required amount.");
 if(scope.advanced){const r=advancedEstimate(country,values,confirmed);if(r.activation!==false||r.taxRulesVerified!==false||!Number.isFinite(r.amount)||!Array.isArray(r.detail)||r.detail.some(d=>!Number.isFinite(d.amount)))throw Error("Unexpected advanced result.");return {advanced:true,...r,productionAuthorized:false};}
 if(mode==="indirect"&&(!/^2026-\d{2}-\d{2}$/.test(date??"")||!["exclusive","inclusive"].includes(priceMode)))throw Error("Select the transaction date and price basis.");
 const result=estimate(mode,country,values,confirmed,date,priceMode);
 if(result.taxRulesVerified!==false||result.sampleOnly!==true)throw Error("Unexpected release status.");
 const remainder=mode==="indirect"?result.net:mode==="salary"?result.net:result.base-result.tax;
 if(!Number.isFinite(remainder)||remainder<0)throw Error("This input is outside the supported estimate.");
 const remainderLabel=mode==="indirect"?"Total price including modeled tax":mode==="salary"?"Amount remaining after modeled deductions":"Amount remaining after this tax component";
 return {...result,remainder,remainderLabel,productionAuthorized:false};
}
