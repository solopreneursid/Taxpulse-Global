import {readSnapshot} from "../public/professional/alerts.mjs";
const allowed=new Set(["AU","CA","DE","ES","GB","IN","IT","JP","NZ","SG","US","FR","IE","NL"]);
export function watchCountries(list){if(!Array.isArray(list)||list.length>14||list.some(c=>!allowed.has(c))||new Set(list).size!==list.length)throw Error("Invalid country watches");return list.slice().sort();}
export async function publishReviewFeed(db,raw,now=new Date()){
 // Operator-controlled import only; checksum is integrity, not source authenticity.
 const s=await readSnapshot(raw,now),digest=JSON.parse(raw).digest,checked=Date.parse(s.checkedAt);
 const payload=JSON.stringify({checkedAt:s.checkedAt,issues:s.issues.length,candidates:s.candidates.map(c=>({key:c.key,jurisdiction:c.jurisdiction,component:c.component,period:c.periodStatus,status:c.status})),productionAuthorized:false});
 if(payload.length>65536)throw Error("Feed size limit");
 const r=await db.prepare("INSERT INTO audit_feed(singleton,digest,checked_at,payload) VALUES(1,?,?,?) ON CONFLICT(singleton) DO UPDATE SET digest=excluded.digest,checked_at=excluded.checked_at,payload=excluded.payload WHERE excluded.checked_at>audit_feed.checked_at").bind(digest,checked,payload).run();
 return {stored:r.meta.changes===1,activation:false};
}
export async function alertFeed(db,tenant,now){
 const row=await db.prepare("SELECT digest,checked_at,payload FROM audit_feed WHERE singleton=1").bind().first();
 if(!row||now<row.checked_at||now-row.checked_at>36*3600000)return {status:"fresh-evidence-unavailable",candidates:[],productionAuthorized:false};
 const watches=await db.prepare("SELECT country FROM tenant_watches WHERE tenant_id=? ORDER BY country").bind(tenant).all();
 const countries=watches.results.map(r=>r.country),data=JSON.parse(row.payload);
 return {status:"review-only",checkedAt:data.checkedAt,digest:row.digest,countries,sourceIssues:data.issues,candidates:data.candidates.filter(c=>countries.includes(c.jurisdiction.split("-")[0])),productionAuthorized:false};
}
