const hex=/^[a-f0-9]{64}$/;
function canonical(v){if(v===null||typeof v==="boolean"||typeof v==="string"||Number.isSafeInteger(v))return JSON.stringify(v);if(Array.isArray(v))return "["+v.map(canonical).join(",")+"]";if(v&&Object.getPrototypeOf(v)===Object.prototype)return "{"+Object.keys(v).sort().map(k=>JSON.stringify(k)+":"+canonical(v[k])).join(",")+"}";throw Error("Noncanonical snapshot.");}
export async function readSnapshot(text,now=new Date()){
 if(typeof text!=="string"||text.length>512*1024)throw Error("Snapshot exceeds size limit.");
 const p=JSON.parse(text),s=p.snapshot;if(!hex.test(p.digest)||s?.schema!==1||s.activation!==false||!Array.isArray(s.sources)||s.sources.length>300||!Array.isArray(s.candidates)||s.candidates.length>300||!Array.isArray(s.issues)||s.issues.length>300)throw Error("Invalid review snapshot.");
 const checked=Date.parse(s.checkedAt);if(!Number.isFinite(checked)||!Number.isFinite(now.getTime())||checked>now.getTime()||now.getTime()-checked>36*3600000)throw Error("Snapshot is stale or future-dated. Obtain the latest audit.");
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(canonical(s)))),x=>x.toString(16).padStart(2,"0")).join("");if(digest!==p.digest)throw Error("Snapshot checksum mismatch.");
 const sourceIds=new Set();for(const r of s.sources){if(typeof r.id!=="string"||!/^[A-Za-z0-9._-]{1,100}$/.test(r.id)||sourceIds.has(r.id)||typeof r.url!=="string"||!r.url.startsWith("https://")||!["observation-only","candidate-review-required","quarantined","unavailable"].includes(r.status))throw Error("Invalid source record.");sourceIds.add(r.id);}
 const keys=new Set();for(const c of s.candidates){if(typeof c.key!=="string"||keys.has(c.key)||! /^[A-Z]{2}(?:-[A-Z]{2,3})?$/.test(c.jurisdiction)||! /^[a-z0-9-]{1,80}$/.test(c.component)||c.activation!==false||!["independent-review-required","conflicting-evidence"].includes(c.status)||!["current","historical","future","assessment-year-review-required"].includes(c.periodStatus)||!Array.isArray(c.evidence)||c.evidence.some(v=>!Array.isArray(v.evidence)||v.evidence.some(e=>!sourceIds.has(e.sourceId))))throw Error("Invalid candidate.");keys.add(c.key);}
 return s;
}
export function relevantAlerts(w,profileId,s){
 const profile=w.profiles.find(p=>p.id===profileId);if(!profile)throw Error("Select a profile.");const countries=new Set(w.scenarios.filter(x=>x.profileId===profileId).map(x=>x.country));if(!countries.size)throw Error("Save a scenario for this profile first.");
 const candidates=s.candidates.filter(c=>countries.has(c.jurisdiction.split("-")[0])).map(c=>({jurisdiction:c.jurisdiction,component:c.component,period:c.periodStatus,status:c.status}));
 // Source IDs do not consistently encode country. Only flag failures associated with a matched candidate.
 // Separately show the full audit failure count; never infer a missing candidate means unchanged legislation.
 const allIssues=s.issues.length;return {profile:profile.name,countries:[...countries].sort(),checkedAt:s.checkedAt,candidates,allIssues,activation:false};
}
