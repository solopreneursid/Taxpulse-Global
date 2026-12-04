import {readFile,lstat} from "node:fs/promises";
import {createHash} from "node:crypto";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {validateSource} from "./archive-statutory-evidence.mjs";
const sha=b=>createHash("sha256").update(b).digest("hex");
async function boundedFile(path,max){const s=await lstat(path);if(!s.isFile()||s.size<1||s.size>max)throw Error("Invalid archive file: "+path);return readFile(path)}
export async function verifyArchive(dir,sources){
 if(!Array.isArray(sources)||sources.length<1||sources.length>24||new Set(sources.map(s=>s.id)).size!==sources.length)throw Error("Invalid registry");
 const expected=new Map(sources.map(s=>[s.id,validateSource(s).href]));
 const bytes=await boundedFile(join(dir,"manifest.json"),131072),digest=sha(bytes);
 const side=(await boundedFile(join(dir,"manifest.sha256"),128)).toString("utf8");
 if(side!==digest+"  manifest.json\n")throw Error("Manifest digest mismatch");
 const manifest=JSON.parse(bytes);if(manifest.schema!==1||manifest.classification!=="public statutory evidence; unreviewed"||!Array.isArray(manifest.rows)||manifest.rows.length!==expected.size)throw Error("Incomplete manifest");
 const objects=await lstat(join(dir,"objects"));if(!objects.isDirectory())throw Error("Invalid objects directory");
 const seen=new Set();for(const r of manifest.rows){if(r.status!=="captured"||seen.has(r.id)||expected.get(r.id)!==r.url||!(/^[a-f0-9]{64}$/).test(r.sha256)||r.object!=="objects/"+r.sha256+".bin"||!Number.isFinite(Date.parse(r.retrievedAt)))throw Error("Invalid or missing evidence: "+r.id);seen.add(r.id);const object=await boundedFile(join(dir,r.object),2097152);if(object.length!==r.size||sha(object)!==r.sha256)throw Error("Object digest mismatch: "+r.id)}
 return {status:"archive-integrity-verified-not-approved",documents:seen.size,evidenceDigest:digest};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){const dir=resolve(process.argv[2]||"evidence-output");const registry=JSON.parse(await readFile(new URL("../research/statutory-sources.json",import.meta.url),"utf8"));console.log(JSON.stringify(await verifyArchive(dir,registry.sources),null,2));}
