import {validateEnglandRules,resolveEnglandRule} from "./england-income-rules.mjs";
import {annualIncomeTaxMinor} from "./england-income-core.mjs";
const hex=/^[a-f0-9]{64}$/;
const exact=(v,keys)=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).sort().join(",")===keys.slice().sort().join(",");
export function canonical(v){if(v===null||typeof v==="boolean"||typeof v==="string"||Number.isSafeInteger(v))return JSON.stringify(v);if(Array.isArray(v))return "["+v.map(canonical).join(",")+"]";if(v&&typeof v==="object"&&Object.getPrototypeOf(v)===Object.prototype)return "{"+Object.keys(v).sort().map(k=>JSON.stringify(k)+":"+canonical(v[k])).join(",")+"}";throw Error("Noncanonical release data");}
function timestamp(v){if(typeof v!=="string"||!Number.isFinite(Date.parse(v))||new Date(v).toISOString()!==v)throw Error("Invalid timestamp");return Date.parse(v);}
export function validateSnapshot(payload){
 if(!exact(payload,["schema","sequence","issuedAt","expiresAt","engineDigest","evidenceDigest","fixturesDigest","registry"])||payload.schema!==1||!Number.isSafeInteger(payload.sequence)||payload.sequence<1||![payload.engineDigest,payload.evidenceDigest,payload.fixturesDigest].every(v=>typeof v==="string"&&hex.test(v)))throw Error("Invalid snapshot");
 const issued=timestamp(payload.issuedAt),expires=timestamp(payload.expiresAt);if(expires<=issued||expires-issued>31*86400000)throw Error("Invalid snapshot lifetime");validateEnglandRules(payload.registry);
 return payload;
}
export function verifyFixtures(registry,fixtures){
 if(!Array.isArray(fixtures)||fixtures.length<1||fixtures.length>2000)throw Error("Missing or oversized fixtures");
 const coverage=new Map();
 for(const f of fixtures){if(!exact(f,["date","grossMinor","taxMinor"])||![f.grossMinor,f.taxMinor].every(v=>typeof v==="string"&&/^\d{1,12}$/.test(v)))throw Error("Invalid fixture");
 const row=resolveEnglandRule(f.date,registry),g=BigInt(f.grossMinor);if(annualIncomeTaxMinor(g,f.date,registry).incomeTax!==BigInt(f.taxMinor))throw Error("Fixture mismatch");
 const set=coverage.get(row.id)||new Set();set.add(f.grossMinor);coverage.set(row.id,set);}
 for(const row of registry){const amounts=coverage.get(row.id);const required=[0n,BigInt(row.allowance)*100n,BigInt(row.allowance+row.bounds[0])*100n,BigInt(row.taperStart)*100n,BigInt(row.bounds[1])*100n,BigInt(row.bounds[1]+1)*100n];if(!amounts||required.some(n=>!amounts.has(n.toString())))throw Error("Missing boundary fixture coverage for "+row.id);}
}

