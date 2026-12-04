import {scopes,estimate} from "../platform/global-tax.mjs";
const modes=Object.freeze(["income","salary"]);
const examples=Object.freeze({income:{IN:["1500000"],US:["60000"],GB:["50000"],CA:["60000","60000"],AU:["80000"],DE:["60000"],SG:["60000"],AE:["120000"]},salary:{IN:["1500000","15000","0"],US:["60000"],GB:["5000"],CA:["80000"],AU:["120000"],DE:["5000","45000","2.9"],SG:["5000"],AE:["5000","3000"]}});
export function getCountries(){return scopes.income.map(({id,label,currency})=>({id,label,currency})).sort((a,b)=>a.label.localeCompare(b.label));}
export function getScope(mode,id){
 if(!modes.includes(mode))throw Error("Unsupported calculator.");
 const s=scopes[mode].find(s=>s.id===id);
 if(!s)throw Error("Unsupported country.");
 return {...s,fields:[...s.fields],example:[...examples[mode][id]],releaseStatus:"development-preview"};
}
export function calculate({mode,country,values,confirmed}){
 const scope=getScope(mode,country);
 if(confirmed!==true)throw Error("Confirm the stated assumptions first.");
 if(!Array.isArray(values)||values.length!==scope.fields.length||values.some(v=>typeof v!=="string"||v.trim()===""))throw Error("Enter every required amount.");
 const result=estimate(mode,country,values,confirmed);
 if(result.taxRulesVerified!==false||result.sampleOnly!==true)throw Error("Unexpected release status.");
 const remainder=mode==="income"?result.base-result.tax:result.net;
 if(!Number.isFinite(remainder)||remainder<0)throw Error("This input is outside the supported estimate.");
 return {...result,remainder,remainderLabel:mode==="income"?"Amount remaining after modeled income tax":"Amount remaining after modeled deductions",productionAuthorized:false};
}
