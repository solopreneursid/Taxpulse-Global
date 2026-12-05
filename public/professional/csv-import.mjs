import {addProfile,addScenario,validate,ENGINE} from "./model.mjs";
export const columns=["profile","type","scenario","country","mode","scope","values_json","date","price_mode","confirmed"];
const max=256*1024;
export function parseCsv(text){
 if(typeof text!=="string"||text.length>max)throw Error("CSV exceeds 256 KiB character limit.");
 text=text.replace(/^\uFEFF/,"");const rows=[];let row=[],field="",state="start";
 const push=()=>{row.push(field);field="";state="start";if(row.length>columns.length)throw Error("Too many CSV columns.");};
 const end=()=>{push();if(rows.length>250)throw Error("CSV row limit exceeded.");rows.push(row);row=[];};
 for(let i=0;i<text.length;i++){const c=text[i];if(state==="quoted"){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else state="closed";}else field+=c;continue;}if(c==="," ){push();continue;}if(c==="\r"||c==="\n"){if(c==="\r"&&text[i+1]==="\n")i++;end();continue;}if(state==="closed")throw Error("Unexpected characters after quoted field.");if(c==='"'){if(state!=="start")throw Error("Unexpected quote in CSV.");state="quoted";continue;}field+=c;state="plain";}
 if(state==="quoted")throw Error("Unclosed CSV quote.");if(row.length||field||state!=="start")end();return rows;
}
export function importCsv(w,text,confirmed){
 validate(w);if(confirmed!==true)throw Error("Confirm all imported scenarios meet their individual scope assumptions.");
 const rows=parseCsv(text);if(rows.length<2||JSON.stringify(rows[0])!==JSON.stringify(columns))throw Error("Use the exact TaxPulse import template header.");
 let next=w;
 for(let i=1;i<rows.length;i++){try{const r=rows[i];if(r.length!==columns.length)throw Error("Wrong column count.");const [name,type,scenario,country,mode,scopeId,json,date,priceMode,confirmation]=r;if(confirmation!=="yes")throw Error("Row confirmation must be yes.");if(!name||!scenario||!["individual","business","client"].includes(type))throw Error("Invalid profile/type.");let found=next.profiles.filter(p=>p.name===name.trim()&&p.type===type);if(found.length>1)throw Error("Ambiguous profile alias.");if(!found.length){next=addProfile(next,name,type);found=[next.profiles.at(-1)];}const values=JSON.parse(json);if(!Array.isArray(values))throw Error("values_json must be an array of strings.");if(next.scenarios.some(s=>s.profileId===found[0].id&&s.name===scenario.trim()))throw Error("Duplicate scenario alias for profile.");next=addScenario(next,{profileId:found[0].id,name:scenario,country,mode,scopeId,values,date:date||null,priceMode:priceMode||null,confirmed:true});}catch(e){throw Error("CSV row "+(i+1)+": "+e.message);}}
 return validate(next);
}
export const template=columns.join(",")+'\r\nClient A,client,Baseline,IN,income,IN,"[""1200000""]",,,yes\r\nClient A,client,Alternative,IN,income,IN,"[""1500000""]",,,yes\r\n';
