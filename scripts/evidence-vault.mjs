import {readFile,stat} from "node:fs/promises";
import {createHash} from "node:crypto";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
const hash=b=>createHash("sha256").update(b).digest("hex");
const hex=/^[a-f0-9]{64}$/;
export function checkBytes(bytes,checkpoint){if(!Buffer.isBuffer(bytes)||!Number.isSafeInteger(checkpoint.bytes)||checkpoint.bytes<1||checkpoint.bytes>8*1024*1024||!hex.test(checkpoint.archiveSha256)||bytes.length!==checkpoint.bytes||hash(bytes)!==checkpoint.archiveSha256)throw Error("Archive bytes do not match the verified checkpoint.");}
export async function verifyOrUpload({checkpoint,bytes,account,token,upload=false,fetcher=fetch}){
 checkBytes(bytes,checkpoint);
 if(checkpoint.bucket!=="taxpulse-statutory-evidence"||!/^archives\/taxpulse-statutory-evidence-\d{4}-\d{2}-\d{2}\.zip$/.test(checkpoint.key)||!/^\w{32}$/.test(account)||typeof token!=="string"||!token)throw Error("Exact evidence vault and scoped credential required.");
 const base="https://api.cloudflare.com/client/v4/accounts/"+account+"/r2/buckets/"+checkpoint.bucket;
 const request=(path,method="GET",body)=>fetcher(base+path,{method,headers:{Authorization:"Bearer "+token,...(body?{"Content-Type":"application/octet-stream"}:{})},...(body?{body}:{}),redirect:"error",signal:AbortSignal.timeout(30000)});
 async function metadata(path){const r=await request(path);if(!r.ok)throw Error("Vault configuration check failed: "+r.status);const j=await r.json();if(!j.success)throw Error("Vault configuration check failed");return j.result}
 const managed=await metadata("/domains/managed"),custom=await metadata("/domains/custom"),locks=await metadata("/lock");
 if(managed.enabled!==false||!Array.isArray(custom.domains)||custom.domains.length||!locks.rules?.some(r=>r.enabled&&r.prefix==="archives/"&&r.condition?.type==="Indefinite"))throw Error("Private retention configuration not verified.");
 const path="/objects/"+encodeURIComponent(checkpoint.key);
 async function verifyRead(response){if(!response.ok||!response.body)throw Error("Archive read-back failed: "+response.status);const reader=response.body.getReader(),parts=[];let size=0;try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>checkpoint.bytes){await reader.cancel();throw Error("Stored archive exceeds checkpoint size");}parts.push(value)}}finally{reader.releaseLock()}checkBytes(Buffer.concat(parts),checkpoint);}
 const before=await request(path);
 if(before.ok){await verifyRead(before);return {status:"already-stored-and-verified",key:checkpoint.key,sha256:checkpoint.archiveSha256};}
 if(before.status!==404)throw Error("Unable to determine object existence: "+before.status);
 if(!upload)throw Error("Verified archive is not present in R2.");
 const written=await request(path,"PUT",bytes);
 if(!written.ok&&written.status!==409)throw Error("Archive upload failed: "+written.status);
 await verifyRead(await request(path));
 return {status:"stored-and-verified",key:checkpoint.key,sha256:checkpoint.archiveSha256};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{const [mode,file]=process.argv.slice(2);if(!["verify","upload"].includes(mode)||!file)throw Error("Use verify|upload <verified-archive.zip>.");
 const cp=JSON.parse(await readFile(new URL("../research/evidence-vault-checkpoint.json",import.meta.url),"utf8"));const info=await stat(file);if(!info.isFile()||info.size!==cp.bytes)throw Error("Unexpected archive size");const bytes=await readFile(file);
 console.log(JSON.stringify(await verifyOrUpload({checkpoint:cp,bytes,account:process.env.CLOUDFLARE_ACCOUNT_ID,token:process.env.TAXPULSE_EVIDENCE_R2_TOKEN,upload:mode==="upload"})));
 }catch(e){console.error(e.message);process.exitCode=1;}
}
