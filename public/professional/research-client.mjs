// In-memory bearer token only. Disabled until a same-origin research backend is explicitly configured.
export function connectResearchService({token,fetcher=fetch,base=globalThis.location?.origin}){
 if(!/^[A-Za-z0-9_-]{43}$/.test(token||""))throw Error("Invalid access token");
 const origin=new URL(base);if(origin.protocol!=="https:"||origin.origin!==base||globalThis.location&&origin.origin!==globalThis.location.origin)throw Error("Same-origin HTTPS required");
 let active=true;
 async function request(path,method="GET",body){if(!active)throw Error("Session closed");const r=await fetcher(origin.origin+path,{method,headers:{authorization:"Bearer "+token,...(body===undefined?{}:{"content-type":"application/json"})},...(body===undefined?{}:{body:JSON.stringify(body)}),cache:"no-store",credentials:"omit",redirect:"error",signal:AbortSignal.timeout(15000)});if(!r.ok)throw Object.assign(Error("Research service returned "+r.status),{status:r.status});return r.json();}
 return {account:()=>request("/v1/account"),getWorkspace:()=>request("/v1/workspace"),saveWorkspace:(expectedRevision,envelope)=>request("/v1/workspace","PUT",{expectedRevision,envelope}),alerts:()=>request("/v1/alerts"),close(){active=false;token="";}};
}
