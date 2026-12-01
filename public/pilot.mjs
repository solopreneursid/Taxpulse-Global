export const prices={IN:{career:199,reserve:299,mobility:499},US:{career:5,reserve:9,mobility:15},GB:{career:4,reserve:7,mobility:12}};
export const currencies={IN:"INR",US:"USD",GB:"GBP"};
const choice=["yes","maybe","no"],useful=["useful","partial","not-useful"],frequency=["one-time","monthly","quarterly","annual","unsure"];
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function validatePilot(x){
 if(!x||typeof x!=="object"||Array.isArray(x)||Object.keys(x).sort().join(",")!=="experiment,frequency,id,intent,market,price,schema,usefulness")throw Error("Invalid pilot response fields.");
 if(x.schema!==1||typeof x.id!=="string"||!uuid.test(x.id)||!Object.hasOwn(prices,x.market)||!Object.hasOwn(prices[x.market],x.experiment)||x.price!==prices[x.market][x.experiment]||!choice.includes(x.intent)||!useful.includes(x.usefulness)||!frequency.includes(x.frequency))throw Error("Invalid pilot response.");
 return x;
}
export function summarizePilot(responses){
 if(!Array.isArray(responses)||responses.length>10000)throw Error("Expected at most 10,000 pilot records.");
 const unique=new Map();
 for(const raw of responses){const x=validatePilot(raw);const key=x.id.toLowerCase()+":"+x.market+":"+x.experiment;const old=unique.get(key);if(old&&JSON.stringify([old.intent,old.usefulness,old.frequency])!==JSON.stringify([x.intent,x.usefulness,x.frequency]))throw Error("Conflicting duplicate response; resolve before aggregation.");unique.set(key,x);}
 return Object.keys(prices).flatMap(market=>Object.keys(prices[market]).map(experiment=>{const rows=[...unique.values()].filter(x=>x.market===market&&x.experiment===experiment);return {market,experiment,price:prices[market][experiment],currency:currencies[market],responses:rows.length,yes:rows.filter(x=>x.intent==="yes").length,maybe:rows.filter(x=>x.intent==="maybe").length,no:rows.filter(x=>x.intent==="no").length,useful:rows.filter(x=>x.usefulness==="useful").length,repeat:rows.filter(x=>["monthly","quarterly","annual"].includes(x.frequency)).length};}));
}
