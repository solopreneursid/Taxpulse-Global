export const markets=["IN","US","GB"];
export const experiments=["career","reserve","mobility"];
export const countFields=["visitors","completions","eligible_7d","returned_7d","yes_intent","maybe_intent","no_intent"];
export function evaluateReport(report){
 if(!report||!Array.isArray(report.rows)||report.rows.length>9)throw Error("Expected an aggregate report with at most nine rows.");
 const map=new Map();
 for(const row of report.rows){
  if(!row||!markets.includes(row.market)||!experiments.includes(row.experiment))throw Error("Unknown market or experiment.");
  if(!countFields.every(k=>Number.isSafeInteger(row[k])&&row[k]>=0))throw Error("All counts must be non-negative integers.");
  const responses=row.yes_intent+row.maybe_intent+row.no_intent;
  if(row.completions>row.visitors||row.eligible_7d>row.visitors||row.returned_7d>row.eligible_7d||responses>row.completions)throw Error("Inconsistent cohort counts.");
  const key=row.market+":"+row.experiment;if(map.has(key))throw Error("Duplicate cohort.");
  map.set(key,{...row,responses,completionRate:row.visitors?row.completions/row.visitors:null,returnRate:row.eligible_7d?row.returned_7d/row.eligible_7d:null,yesRate:responses?row.yes_intent/responses:null,ready:row.visitors>=100&&row.completions>=30&&responses>=20});
 }
 return markets.flatMap(market=>experiments.map(experiment=>map.get(market+":"+experiment)||{market,experiment,visitors:0,completions:0,eligible_7d:0,returned_7d:0,responses:0,completionRate:null,returnRate:null,yesRate:null,ready:false}));
}
