import {createHash} from "node:crypto";
import {readFile,readdir,lstat,mkdir,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {evaluateReleaseReview,signedPayload} from "../public/platform/statutory-review-gate.mjs";

export const pin=Object.freeze({
 manifestSha:"3b6487303a911ad06ea86eca5c98f816234e858ee2eb28e4ed9af3c77c40203c",
 sourceCommit:"b6e7c15bc81dd71bc6e567976a4e0275efb68951",
 candidateArchiveSha:"4f8101fe99daa35efd1f6b6a50e8c2877d583e1136a2d1b6e1888f1d3cc5685e",
 buildDigest:"1ccdfb96052f4e4c133ae43aa66a26df79525bb49d12283eb13b468691ea3507",
 evidenceDigest:"d46e534a41db040374107f4c7f4e49d44ef6b837091e9035cd8ac8cc73086ea0",
 testsDigest:"8811ed09c90427af443a5bb4192277e420331bbee459c8d696937021276c602b",
 checkedAt:"2026-12-05T00:14:31.895Z",
 scope:"IN resident under 60, ordinary taxable salary only, new regime, gross <= INR 5000000, TY 2026–27, no other deductions or reliefs"
});
const hash=v=>createHash("sha256").update(v).digest("hex"),digest=v=>hash(JSON.stringify(v));
const hex=/^[a-f0-9]{64}$/;
const validPath=p=>typeof p==="string"&&p.split("/").every(s=>/^[A-Za-z0-9_.-]+$/.test(s)&&s!=="."&&s!=="..");
export async function readTree(dir){
 const root=await lstat(dir);if(!root.isDirectory()||root.isSymbolicLink())throw Error("Invalid build root");
 const files=new Map();let bytes=0;
 async function walk(rel=""){for(const e of (await readdir(join(dir,rel),{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){const p=rel?rel+"/"+e.name:e.name;if(!validPath(p))throw Error("Invalid file path");if(e.isDirectory())await walk(p);else if(e.isFile()){const b=await readFile(join(dir,p));bytes+=b.length;if(bytes>8*1024*1024||files.size>=200)throw Error("Build limit exceeded");files.set(p,b);}else throw Error("Nonregular build entry");}}
 await walk();return files;
}
export function verifyCandidate(files,expected=pin){
 const raw=files.get("review-manifest.json");if(!raw||hash(raw)!==expected.manifestSha)throw Error("Unrecognized review manifest");
 const m=JSON.parse(raw.toString("utf8"));
 if(m.schema!==1||m.sourceCommit!==expected.sourceCommit||m.buildDigest!==expected.buildDigest||m.evidenceDigest!==expected.evidenceDigest||m.testsDigest!==expected.testsDigest||m.productionAuthorized!==false||m.activation!==false||m.evidence?.independentProfessionalReview!==false||digest(m.evidence)!==m.evidenceDigest||digest(m.testDigests)!==m.testsDigest||!Array.isArray(m.files)||digest(m.files)!==m.buildDigest)throw Error("Invalid candidate metadata");
 if(m.files.length!==files.size-1)throw Error("Unexpected file count");
 const seen=new Set();for(const [path,sha] of m.files){if(!validPath(path)||path==="review-manifest.json"||seen.has(path)||!hex.test(sha)||!files.has(path)||hash(files.get(path))!==sha)throw Error("Candidate file mismatch: "+path);seen.add(path);}
 return m;
}
const replace=(text,old,next)=>{if(text.split(old).length!==2)throw Error("Launch copy drift: "+old);return text.replace(old,next);};
export function prepare(files,{origin,expiresAt,now=new Date()},expected=pin){
 const m=verifyCandidate(files,expected),url=new URL(origin);
 if(url.protocol!=="https:"||url.origin!==origin||!/^([a-z0-9-]+\.)*yorphives\.com$/.test(url.hostname))throw Error("Destination must be an exact HTTPS YorpHives origin");
 const time=Date.parse(expected.checkedAt),expiry=Date.parse(expiresAt),current=now.getTime();if(!Number.isFinite(time)||!Number.isFinite(expiry)||!Number.isFinite(current)||time>current||current-time>36*3600000||expiry<=current||expiry>time+36*3600000||new Date(expiry).toISOString()!==expiresAt)throw Error("Fresh evidence and a valid 36-hour approval window required; re-audit if expired");
 const output=new Map([...files].filter(([p])=>p!=="review-manifest.json"));
 let html=output.get("index.html").toString("utf8");if(!output.get("india-first/index.html").equals(output.get("index.html")))throw Error("Unexpected duplicate entry page");
 for(const [a,b] of [
 ['<meta name="robots" content="noindex,nofollow">','<meta name="robots" content="index,follow"><link rel="canonical" href="'+origin+'/">'],
 ['Independent review candidate.','For eligible resident salaried individuals.'],
 ['Release candidate · review only','Free income-tax estimator'],
 ['Independent statutory approval is pending. Use fictional examples only. This is not a tax return, tax advice or actual take-home pay.','Estimate only for the limited salary scenario described below. This is not a tax return, tax advice or actual take-home pay. Verify eligibility before relying on the estimate.'],
 ['My fictional example meets all these conditions.','My salary scenario meets all these conditions.'],
 ['Enter your example salary.','Enter your annual salary.'],
 ['YorpHives · Research preview','YorpHives · Income tax estimator']
 ])html=replace(html,a,b);
 const alias=replace(html,'<meta name="robots" content="index,follow">','<meta name="robots" content="noindex,follow">');
 output.set("index.html",Buffer.from(html));output.set("india-first/index.html",Buffer.from(alias));
 let ui=output.get("india-first/ui.mjs").toString("utf8");
 for(const [a,b] of [['Enter your example salary.','Enter your annual salary.'],['Research estimate','Estimated income tax'],['const b=new Blob([JSON.stringify({classification:"Fictional research estimate; independent approval pending",...current}','const {productionAuthorized,...estimate}=current;const b=new Blob([JSON.stringify({classification:"Limited-scope estimate; not a certified assessment",...estimate}'],['taxpulse-india-review.json','taxpulse-india-estimate.json']])ui=replace(ui,a,b);
 output.set("india-first/ui.mjs",Buffer.from(ui));
 const headers=replace(output.get("_headers").toString("utf8"),"  X-Robots-Tag: noindex, nofollow\n","");output.set("_headers",Buffer.from(headers));
 output.set("robots.txt",Buffer.from("User-agent: *\nAllow: /\nSitemap: "+origin+"/sitemap.xml\n"));
 output.set("sitemap.xml",Buffer.from('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>'+origin+'/</loc></url></urlset>\n'));
 const launchFiles=[...output].sort(([a],[b])=>a.localeCompare(b)).map(([p,b])=>[p,hash(b)]);
 const request={schema:1,ruleId:"india-first.salary.2026",version:1,scope:expected.scope,origin,expiresAt,checkedAt:expected.checkedAt,sourceCommit:m.sourceCommit,reviewManifestSha:expected.manifestSha,previewBuildDigest:m.buildDigest,launchBuildDigest:digest(launchFiles),evidenceDigest:m.evidenceDigest,testsDigest:m.testsDigest,launchFiles,productionAuthorized:false};
 const manifest={ruleId:request.ruleId,version:request.version,codeDigest:digest(request),evidenceDigest:request.evidenceDigest,testsDigest:request.testsDigest};
 return {request,manifest,output};
}
export async function authorize(plan,{attestations,trustedKeys,expectedTrustDigest,sequenceFloor,now=new Date()}){
 if(sequenceFloor!==1||plan.request.version!==1||plan.request.productionAuthorized!==false)throw Error("Unsupported or rolled-back release sequence");
 if(!Number.isFinite(now.getTime())||now.getTime()>=Date.parse(plan.request.expiresAt)||now.getTime()<Date.parse(plan.request.checkedAt))throw Error("Expired release approval");
 if(!Array.isArray(trustedKeys)||trustedKeys.length!==2||!hex.test(expectedTrustDigest||"")||digest(trustedKeys)!==expectedTrustDigest)throw Error("Owner-enrolled, independently pinned trust roster required");
 const keys=new Map();for(const k of trustedKeys){if(typeof k.keyId!=="string"||keys.has(k.keyId))throw Error("Duplicate trust key");keys.set(k.keyId,k);}
 const actual=[...plan.output].sort(([a],[b])=>a.localeCompare(b)).map(([p,b])=>[p,hash(b)]);if(digest(actual)!==plan.request.launchBuildDigest||digest(plan.request)!==plan.manifest.codeDigest)throw Error("Launch artifact changed after review");
 await evaluateReleaseReview(plan.manifest,attestations,keys,now);
 return {status:"eligible-for-controlled-publication",origin:plan.request.origin,launchBuildDigest:plan.request.launchBuildDigest,productionAuthorized:false,activation:false};
}
async function main(){
 const [cmd,dir,origin,expiry,...args]=process.argv.slice(2);
 if(!["prepare","payload","authorize"].includes(cmd)||!dir||!origin||!expiry)throw Error("Usage: prepare DIR ORIGIN EXPIRY | payload DIR ORIGIN EXPIRY ROLE KEY_ID | authorize DIR ORIGIN EXPIRY ATTESTATIONS.json TRUST.json OUT_DIR");
 const plan=prepare(await readTree(dir),{origin,expiresAt:expiry});
 if(cmd==="prepare"){console.log(JSON.stringify({request:plan.request,manifest:plan.manifest,status:"awaiting-independent-signatures",proposedCopy:{html:plan.output.get("index.html").toString(),receiptUi:plan.output.get("india-first/ui.mjs").toString(),robots:plan.output.get("robots.txt").toString(),sitemap:plan.output.get("sitemap.xml").toString()}},null,2));return;}
 if(cmd==="payload"){console.log(Buffer.from(signedPayload(plan.manifest,args[0],args[1])).toString("base64"));return;}
 const [attestationPath,trustPath,outDir]=args;if(!attestationPath||!trustPath||!outDir)throw Error("Required authorization inputs missing");
 const status=await authorize(plan,{attestations:JSON.parse(await readFile(attestationPath,"utf8")),trustedKeys:JSON.parse(await readFile(trustPath,"utf8")),expectedTrustDigest:process.env.TAXPULSE_TRUST_SHA256,sequenceFloor:Number(process.env.TAXPULSE_RELEASE_SEQUENCE)});
 // Output directory must not exist. No Cloudflare API or network call is made.
 await mkdir(outDir,{recursive:false});for(const [p,b] of plan.output){const path=join(outDir,p);await mkdir(join(path,".."),{recursive:true});await writeFile(path,b,{flag:"wx"});}console.log(JSON.stringify(status,null,2));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)main().catch(e=>{console.error("RELEASE BLOCKED:",e.message);process.exitCode=1;});
