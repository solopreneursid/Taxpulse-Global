// Shared draft statutory arithmetic. No public release authorization.
import {resolveEnglandRule} from './england-income-rules.mjs';
const pound=n=>BigInt(n)*100n;
const min=(a,b)=>a<b?a:b,max=(a,b)=>a>b?a:b;
function band(base,lo,hi,rate){const slice=max(0n,min(base,hi)-lo);return {taxableMinor:slice.toString(),ratePercent:rate,numerator:slice*BigInt(rate)}}
function roundHalfDown(n){return (n+49n)/100n}
function bands(base,thresholds,rates){const result=[];let lo=0n;for(let i=0;i<rates.length;i++){const hi=thresholds[i]??base;result.push(band(base,lo,hi,rates[i]));lo=hi}return result}
function total(bs){return roundHalfDown(bs.reduce((s,b)=>s+b.numerator,0n))}
function explain(bs){return bs.map(({taxableMinor,ratePercent,numerator})=>({taxableMinor,ratePercent,unroundedTaxNumerator:numerator.toString(),denominator:100}))}

export function annualIncomeTaxMinor(gross,date='2026-04-06',registry){if(typeof gross!=="bigint"||gross<0n)throw Error("Invalid gross income");const r=resolveEnglandRule(date,registry);// Income Tax Act 2007 s35(3): round remaining allowance UP to a whole pound.
const unrounded=max(0n,pound(r.allowance)-max(0n,gross-pound(r.taperStart))/BigInt(r.taperDivisor)),allowance=((unrounded+99n)/100n)*100n,taxable=max(0n,gross-allowance);const bs=bands(taxable,r.bounds.map(pound),r.rates);return {allowance,taxable,incomeTax:total(bs),bands:explain(bs)};}
