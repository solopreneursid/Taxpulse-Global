import {parseMoney,add,subtract,multiply,money,encode} from "./money.mjs";
import {jurisdiction,isoDate} from "./jurisdictions.mjs";
export const ENGINE_VERSION="cashflow-1";
const categories=["salary","freelance","investment","other"];
const expenseCategories=["housing","living","professional","debt","other"];
function exact(o,keys){if(!o||typeof o!=="object"||Array.isArray(o)||Object.keys(o).sort().join(",")!==keys.slice().sort().join(","))throw Error("Invalid scenario fields.")}
function items(raw,allowed,currency){if(!Array.isArray(raw)||raw.length>20)throw Error("Maximum 20 entries per category.");return raw.map(x=>{exact(x,["category","amount"]);if(!allowed.includes(x.category))throw Error("Invalid entry category.");parseMoney(currency,x.amount);return {category:x.category,amount:x.amount};})}
export function validateScenario(input){
 exact(input,["schema","market","currency","asOf","months","income","expenses","monthlyTaxReserve","oneTimeCost","openingSavings"]);
 if(input.schema!==1||jurisdiction(input.market).currency!==input.currency)throw Error("Currency must match selected market.");
 isoDate(input.asOf);if(!Number.isInteger(input.months)||input.months<1||input.months>60)throw Error("Choose 1–60 months.");
 const {currency}=input;
 const result={schema:1,market:input.market,currency,asOf:input.asOf,months:input.months,income:items(input.income,categories,currency),expenses:items(input.expenses,expenseCategories,currency),monthlyTaxReserve:input.monthlyTaxReserve,oneTimeCost:input.oneTimeCost,openingSavings:input.openingSavings};
 for(const k of ["monthlyTaxReserve","oneTimeCost","openingSavings"])parseMoney(currency,result[k]);
 return result;
}
export function simulate(input){
 const p=validateScenario(input),c=p.currency,zero=money(c,0n),sum=xs=>xs.reduce((a,x)=>add(a,parseMoney(c,x.amount)),zero);
 const income=sum(p.income),expenses=sum(p.expenses),reserve=parseMoney(c,p.monthlyTaxReserve),cost=parseMoney(c,p.oneTimeCost),opening=parseMoney(c,p.openingSavings);
 const monthly=subtract(subtract(income,expenses),reserve);
 const change=subtract(multiply(monthly,p.months),cost),closing=add(opening,change);
 const series=[];for(let month=1;month<=p.months;month++)series.push({month,balance:encode(add(subtract(opening,cost),multiply(monthly,month)))});
 return {engine:ENGINE_VERSION,scenario:p,metrics:Object.fromEntries(Object.entries({income,expenses,reserve,monthly,change,closing}).map(([k,v])=>[k,encode(v)])),series,assumptions:["Monthly income is cash received after any deductions already withheld.","Tax reserve is supplied by the user for additional liabilities; it is not a statutory tax calculation.","Income and expenses remain constant; one-time costs occur at the start. No inflation, investment return, exchange rate or interest model."]};
}
export function compare(a,b){
 const x=simulate(a),y=simulate(b);if(x.scenario.currency!==y.scenario.currency||x.scenario.months!==y.scenario.months||x.scenario.asOf!==y.scenario.asOf)throw Error("Compare the same currency, horizon and date.");
 const c=x.scenario.currency;return {baseline:x,alternative:y,delta:Object.fromEntries(["monthly","change","closing"].map(k=>[k,encode(subtract(money(c,BigInt(y.metrics[k].minor)),money(c,BigInt(x.metrics[k].minor))))]))};
}
