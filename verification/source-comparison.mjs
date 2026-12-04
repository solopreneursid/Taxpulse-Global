import {readFile,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {queue} from "../scripts/global-review-queue.mjs";
import {canonical} from "../public/platform/england-release-contract.mjs";
import {provincial} from "./reference-model.mjs";
const period=(start,end)=>({basis:"effective-dates",effectiveFrom:start,effectiveUntil:end});
const calendar=period("2026-01-01","2027-01-01"),uk=period("2026-04-06","2027-04-06");
const req=(jurisdiction,component,p,parameters)=>({jurisdiction,component,period:p,parameters});
const brackets=(bounds,rates)=>({bounds,rates});
// Separate expectations scoped to components actually supported by structured source adapters.
// No substitution of an assessment year with a calendar year, and no 2027 data as 2026 evidence.
export const targets=[
 ...[2023,2024,2025,2026].map(y=>req("GB-RUK","regional-income-tax",period(y+"-04-06",(y+1)+"-04-06"),{...brackets([37700,125140],[2000,4000,4500]),allowance:{base:12570,taperStart:100000,taperDivisor:2}})),
 req("GB-SCT","regional-paye-bands",uk,{...brackets([3967,16956,31092,62430,125140],[1900,2000,2100,4200,4500,4800]),allowanceBase:12570}),
 req("GB-SCT","regional-income-tax",uk,{...brackets([3967,16956,31092,62430,125140],[1900,2000,2100,4200,4500,4800]),allowanceBase:12570,zeroAllowanceIncome:125140}),
 req("GB","ni",uk,{monthlyLower:1048,monthlyUpper:4189,mainRateBasisPoints:800,upperRateBasisPoints:200}),
 req("US","oasdi",calendar,{annualWageBase:184500,employeeRateBasisPoints:620}),
 req("CA","national-assessment",calendar,brackets([58523,117045,181440,258482],[1400,2050,2600,2900,3300])),
 ...Object.entries(provincial).filter(([id])=>id.startsWith("CA-")).map(([id,[bounds,rates]])=>req(id,"regional-income-tax",calendar,brackets(bounds,rates))),
 req("CA-QC","regional-income-tax",calendar,brackets([54345,108680,132245],[1400,1900,2400,2575])),
 req("CA","cpp-ei",calendar,{cppExemption:3500,cppCeiling:74600,cpp2Ceiling:85000,cppRateBasisPoints:595,cpp2RateBasisPoints:400,cppEnhancedRateBasisPoints:100,eiCeiling:68900,eiRateBasisPoints:163}),
 req("SG","national-assessment",{basis:"assessment-year-onwards",assessmentYearFrom:"2024"},brackets([20000,30000,40000,80000,120000,160000,200000,240000,280000,320000,500000,1000000],[0,200,350,700,1150,1500,1800,1900,1950,2000,2200,2300,2400])),
 req("AU","resident-ordinary-income-bands",period("2026-07-01","2027-07-01"),brackets([18200,45000,135000,190000],[0,1500,3000,3700,4500]))
];
export function compareQueue(q){
 if(q?.schema!==1||q.activation!==false||!Array.isArray(q.items))throw Error("Invalid reproduced queue");
 const rows=targets.map(target=>{
 const matches=q.items.filter(i=>i.jurisdiction===target.jurisdiction&&i.component===target.component&&canonical(i.period)===canonical(target.period));
 if(matches.length===0)return {...target,status:"missing-period-evidence",evidence:[],activation:false};
 if(matches.length!==1||matches[0].status!=="independent-review-required"||matches[0].variants.length!==1)return {...target,status:"conflicting-evidence",evidence:[],activation:false};
 const variant=matches[0].variants[0],differences=Object.entries(target.parameters).filter(([k,v])=>!Object.hasOwn(variant.parameters,k)||canonical(v)!==canonical(variant.parameters[k])).map(([k,v])=>({parameter:k,expected:v,observed:variant.parameters[k]??null}));
 return {...target,status:differences.length?"parameter-discrepancy":"reference-parameters-matched",evidence:variant.evidence,differences,activation:false};
 });
 return {schema:1,checkedAt:q.checkedAt,targets:rows.length,matched:rows.filter(r=>r.status==="reference-parameters-matched").length,issues:q.issues,rows,activation:false,productionAuthorized:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const dir=process.argv[2]||"global-observations",report=JSON.parse(await readFile(join(dir,"global-observations.json"),"utf8"));
 const q=await queue({report,readEvidence:d=>readFile(join(dir,d+".bin"))}),result=compareQueue(q);
 await writeFile(join(dir,"independent-source-comparison.json"),JSON.stringify(result,null,2)+"\n");
 console.log(JSON.stringify({targets:result.targets,matched:result.matched,unresolved:result.rows.filter(r=>r.status!=="reference-parameters-matched").map(r=>({jurisdiction:r.jurisdiction,component:r.component,period:r.period,status:r.status,differences:r.differences})),activation:false}));
 if(result.matched!==result.targets||result.issues.length)process.exitCode=1;
}
