import { readFile, mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const ALLOWED=new Set(["www.gov.uk","www.legislation.gov.uk","assets.publishing.service.gov.uk"]);
export function validateSource(source){
 if(!source||typeof source.id!=="string"||!/^[A-Z0-9-]{1,80}$/.test(source.id)||typeof source.url!=="string")throw Error("Invalid evidence source");
 const u=new URL(source.url);
 if(u.protocol!=="https:"||!ALLOWED.has(u.hostname)||u.port||u.username||u.password||u.hash||u.search)throw Error("Evidence source is outside approved origins");
 return u;
}
export async function capture(source, fetcher=fetch){
 const url=validateSource(source);
 const response=await fetcher(url,{redirect:"manual",headers:{Accept:"text/html, application/xhtml+xml, application/json, application/vnd.oasis.opendocument.text, application/zip","User-Agent":"TaxPulseEvidence/0.4 (bounded statutory verification)"},signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error("HTTP "+response.status);
 const media=(response.headers.get("content-type")||"").split(";")[0].trim().toLowerCase();
 if(!["text/html","application/xhtml+xml","application/json","application/xml","text/xml","application/vnd.oasis.opendocument.text","application/zip","application/x-zip-compressed","application/octet-stream"].includes(media))throw Error("Unexpected content type");
 const reader=response.body?.getReader();if(!reader)throw Error("Empty response");
 const chunks=[];let size=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>2097152){await reader.cancel();throw Error("Document exceeds 2 MiB");}chunks.push(value)}}finally{reader.releaseLock()}
 if(!size)throw Error("Empty source document");
 const bytes=Buffer.concat(chunks);return {bytes,sha256:sha(bytes),size,media,retrievedAt:new Date().toISOString(),url:url.href,id:source.id};
}
async function captureWithRetry(source,fetcher){try{return await capture(source,fetcher)}catch(e){if(e.name!=="TimeoutError"&&e.name!=="TypeError"&&!/^HTTP (429|5[0-9]{2})$/.test(String(e.message)))throw e;return capture(source,fetcher)}}
export async function archive(sources,dir,fetcher=fetch){
 if(!Array.isArray(sources)||sources.length<1||sources.length>24||new Set(sources.map(s=>s.id)).size!==sources.length)throw Error("Invalid source registry");
 await mkdir(join(dir,"objects"),{recursive:true});const rows=[];
 for(const source of sources){try{const {bytes,...metadata}=await captureWithRetry(source,fetcher);const filename=metadata.sha256+".bin";try{await writeFile(join(dir,"objects",filename),bytes,{flag:"wx"})}catch(e){if(e.code!=="EEXIST"||sha(await readFile(join(dir,"objects",filename)))!==metadata.sha256)throw e}rows.push({...metadata,status:"captured",object:"objects/"+filename});}catch(e){rows.push({id:source.id,url:source.url,status:"unavailable",error:String(e.message).slice(0,200)});}}
 const manifest={schema:1,classification:"public statutory evidence; unreviewed",rows};const encoded=Buffer.from(JSON.stringify(manifest,null,2)+"\n");await writeFile(join(dir,"manifest.json"),encoded);await writeFile(join(dir,"manifest.sha256"),sha(encoded)+"  manifest.json\n");return manifest;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const registry=JSON.parse(await readFile(new URL("../research/statutory-sources.json",import.meta.url),"utf8"));const manifest=await archive(registry.sources,resolve(process.argv[2]||"evidence-output"));for(const row of manifest.rows)console.log(row.id,row.status,row.sha256||row.error);console.log("Captured",manifest.rows.filter(r=>r.status==="captured").length,"of",manifest.rows.length);if(manifest.rows.some(r=>r.status!=="captured"))process.exitCode=1;
}
