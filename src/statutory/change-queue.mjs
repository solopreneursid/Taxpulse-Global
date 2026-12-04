// Pure classification of bounded official-source observations; no publication authority.
const hash=/^[a-f0-9]{64}$/;
export function buildChangeQueue(rows,observedAt){
 if(!Array.isArray(rows)||rows.length>8||typeof observedAt!=="string"||!Number.isFinite(Date.parse(observedAt)))throw Error("Invalid observation batch");
 const seen=new Set(),items=[];
 for(const row of rows){
  if(!row||typeof row.source!=="string"||seen.has(row.source))throw Error("Invalid or duplicate source");
  const url=new URL(row.source);
  if(url.origin!=="https://www.gov.uk"||!url.pathname.startsWith("/api/content/")||url.search||url.hash||url.username||url.password)throw Error("Untrusted source");
  seen.add(row.source);
  if(!["unchanged","review-required","baseline-observation","unavailable"].includes(row.status))throw Error("Invalid observation status");
  if(row.status!=="unavailable"&&(typeof row.digest!=="string"||!hash.test(row.digest)))throw Error("Invalid digest");
  if(row.status==="unchanged")continue;
  items.push({source:row.source,observedAt,status:row.status==="unavailable"?"source-unavailable":row.status==="baseline-observation"?"baseline-review-required":"statutory-review-required",digest:row.status==="unavailable"?null:row.digest,activation:false});
 }
 return {schemaVersion:1,observedAt,items,activation:false};
}
