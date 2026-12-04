export const sources=Object.freeze([
["statutory","https://www.gov.uk/api/content/guidance/rates-and-thresholds-for-employers-2026-to-2027"],
["statutory","https://www.gov.uk/api/content/national-insurance-rates-letters"],
["statutory","https://www.gov.uk/api/content/self-employed-national-insurance-rates"],
["statutory","https://www.gov.uk/api/content/guidance/adjusted-net-income"],
["market","https://www.gov.uk/api/content/government/consultations/timely-payments-in-income-tax-self-assessment/outcome/timely-payments-in-income-tax-self-assessment-itsa-summary-of-responses"],
["market","https://www.gov.uk/api/content/government/statistics/making-tax-digital-for-income-tax-business-population-statistics/making-tax-digital-for-income-tax-business-population-statistics-commentary"]
]);
export function observationStatus(old,digest){if(!old?.baseline_digest)return "observed";if(old.status==="review-required"||old.baseline_digest!==digest)return "review-required";return "unchanged"}
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,"0")).join("");
export async function observe(kind,source,db,fetcher=fetch){
 const checked=new Date().toISOString();try{const url=new URL(source);if(url.origin!=="https://www.gov.uk"||!url.pathname.startsWith("/api/content/")||url.search||url.hash||url.username||url.password)throw Error("Outside allowlist.");
 const r=await fetcher(url,{redirect:"manual",headers:{Accept:"application/json","User-Agent":"TaxPulseResearch/0.3"},signal:AbortSignal.timeout(10000)});if(r.status>=300&&r.status<400)throw Error("Redirect rejected");if(!r.ok||!r.body)throw Error("HTTP "+r.status);
 const reader=r.body.getReader(),chunks=[];let n=0;try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>2*1024*1024){await reader.cancel();throw Error("Size limit");}chunks.push(value)}}finally{reader.releaseLock()}
 const bytes=new Uint8Array(n);let off=0;for(const c of chunks){bytes.set(c,off);off+=c.length}const data=JSON.parse(new TextDecoder().decode(bytes));if(!data.details||typeof data.title!=="string")throw Error("Unexpected response");
 const digest=hex(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify({title:data.title,details:data.details}))));
 const old=await db.prepare("SELECT baseline_digest,status FROM source_observations WHERE source=?").bind(source).first();
 const state=observationStatus(old,digest);await db.prepare("INSERT INTO source_observations(source,kind,baseline_digest,observed_digest,checked_at,updated_at,status,error) VALUES(?,?,?,?,?,?,?,NULL) ON CONFLICT(source) DO UPDATE SET baseline_digest=COALESCE(source_observations.baseline_digest,excluded.baseline_digest),observed_digest=excluded.observed_digest,checked_at=excluded.checked_at,updated_at=excluded.updated_at,status=CASE WHEN source_observations.status='review-required' OR (source_observations.baseline_digest IS NOT NULL AND source_observations.baseline_digest<>excluded.observed_digest) THEN 'review-required' ELSE excluded.status END,error=NULL").bind(source,kind,digest,digest,checked,typeof data.public_updated_at==="string"?data.public_updated_at.slice(0,40):null,state).run();return state;
 }catch(e){await db.prepare("INSERT INTO source_observations(source,kind,checked_at,status,error) VALUES(?,?,?,'unavailable',?) ON CONFLICT(source) DO UPDATE SET checked_at=excluded.checked_at,status=CASE WHEN source_observations.status='review-required' THEN 'review-required' ELSE 'unavailable' END,error=excluded.error").bind(source,kind,checked,String(e.message).slice(0,160)).run();return "unavailable"}}
export default {fetch(){return new Response("No public endpoint",{status:404})},async scheduled(_event,env){if(env.MONITOR_ENABLED!=="true"||!env.PLATFORM_DB)return;await Promise.all(sources.map(([kind,url])=>observe(kind,url,env.PLATFORM_DB)))}};
