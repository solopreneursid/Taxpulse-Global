import {scopes,estimate} from "../platform/global-tax.mjs";
const modes=Object.freeze(["income","salary","regional","corporate","indirect"]);
const examples=Object.freeze({income:{IN:["1500000"],US:["60000"],GB:["50000"],CA:["60000","60000"],AU:["80000"],DE:["60000"],SG:["60000"],AE:["120000"]},salary:{IN:["1500000","15000","0"],US:["60000"],GB:["5000"],CA:["80000"],AU:["120000"],DE:["5000","45000","2.9"],SG:["5000"],AE:["5000","3000"]}});
export function getCountries(){return scopes.income.map(({id,label,currency})=>({id,label,currency})).sort((a,b)=>a.label.localeCompare(b.label));}
export function getOptions(mode,country){
 if(!modes.includes(mode)||!getCountries().some(c=>c.id===country))throw Error("Unsupported country or calculator.");
 return scopes[mode].filter(s=>(s.country||s.id)===country).map(({id,label})=>({id,label}));
}
export function getScope(mode,id){
 if(!modes.includes(mode))throw Error("Unsupported calculator.");
 const s=scopes[mode].find(s=>s.id===id);
 if(!s)throw Error("Unsupported country or jurisdiction.");
 const example=examples[mode]?.[id]??[mode==="indirect"?"1000":"60000"];
 return {...s,fields:[...s.fields],example:[...example],releaseStatus:"development-preview"};
}
export function calculate({mode,country,values,confirmed,date,priceMode}){
 const scope=getScope(mode,country);
 if(confirmed!==true)throw Error("Confirm the stated assumptions first.");
 if(!Array.isArray(values)||values.length!==scope.fields.length||values.some(v=>typeof v!=="string"||v.trim()===""))throw Error("Enter every required amount.");
 if(mode==="indirect"&&(!/^2026-\d{2}-\d{2}$/.test(date??"")||!["exclusive","inclusive"].includes(priceMode)))throw Error("Select the transaction date and price basis.");
 const result=estimate(mode,country,values,confirmed,date,priceMode);
 if(result.taxRulesVerified!==false||result.sampleOnly!==true)throw Error("Unexpected release status.");
 const remainder=mode==="indirect"?result.net:mode==="salary"?result.net:result.base-result.tax;
 if(!Number.isFinite(remainder)||remainder<0)throw Error("This input is outside the supported estimate.");
 const remainderLabel=mode==="indirect"?"Total price including modeled tax":mode==="salary"?"Amount remaining after modeled deductions":"Amount remaining after this tax component";
 return {...result,remainder,remainderLabel,productionAuthorized:false};
}
