import {createHash} from "node:crypto";
import {lstat,readdir,readFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";

const sha=v=>createHash("sha256").update(v).digest("hex");
const digest=v=>sha(JSON.stringify(v));
const hex=/^[a-f0-9]{64}$/;
const commit=/^[a-f0-9]{40}$/;
const scope="IN resident ordinary salary, new regime, gross <= INR 5000000, TY 2026–27";
const tests=["verification/india-first-cases.mjs","test/india-first.test.mjs"];
const must=(ok,message)=>{if(!ok)throw Error(message);};
const exact=(obj,keys)=>obj!==null&&typeof obj==="object"&&!Array.isArray(obj)&&Object.keys(obj).sort().join(",")===keys.slice().sort().join(",");
async function regular(path,limit){
 const stat=await lstat(path);
 must(stat.isFile()&&stat.size<=limit,"Invalid or oversized regular file: "+path);
 const bytes=await readFile(path);
 must(bytes.length===stat.size,"File changed during verification: "+path);
 return bytes;
}
export async function verifyIndiaReview(dir,{expectedCommit,expectedBuildDigest,sourceRoot}={}){
 must((await lstat(dir)).isDirectory(),"Invalid review directory");
 const manifest=JSON.parse(await regular(join(dir,"review-manifest.json"),1024*1024));
 must(exact(manifest,["schema","scope","sourceCommit","buildDigest","evidence","evidenceDigest","testDigests","testsDigest","files","productionAuthorized","activation"])&&manifest.schema===1&&manifest.scope===scope&&manifest.productionAuthorized===false&&manifest.activation===false,"Invalid review-only manifest");
 must(commit.test(manifest.sourceCommit??"")&&(!expectedCommit||(commit.test(expectedCommit)&&manifest.sourceCommit===expectedCommit)),"Source commit mismatch");
 must(hex.test(manifest.buildDigest??"")&&(!expectedBuildDigest||(hex.test(expectedBuildDigest)&&manifest.buildDigest===expectedBuildDigest)),"Pinned build digest mismatch");
 const e=manifest.evidence;
 must(exact(e,["auditRun","sourceArchiveSha256","incomeTaxActSha256","financeActSha256","reviewedPdfPages","independentProfessionalReview"])&&Number.isSafeInteger(e.auditRun)&&e.auditRun>0&&[e.sourceArchiveSha256,e.incomeTaxActSha256,e.financeActSha256].every(x=>typeof x==="string"&&hex.test(x))&&e.independentProfessionalReview===false,"Invalid or falsely approved evidence");
 must(digest(e)===manifest.evidenceDigest,"Evidence digest mismatch");
 must(Array.isArray(manifest.testDigests)&&manifest.testDigests.length===tests.length&&manifest.testDigests.every((x,i)=>Array.isArray(x)&&x.length===2&&x[0]===tests[i]&&typeof x[1]==="string"&&hex.test(x[1]))&&digest(manifest.testDigests)===manifest.testsDigest,"Test digest mismatch");
 if(sourceRoot)for(const [p,h] of manifest.testDigests)must(sha(await regular(join(sourceRoot,p),1024*1024))===h,"Source test hash mismatch: "+p);
 const actual=[];let bytes=0;
 async function walk(relative="",depth=0){
  must(depth<=12,"Review directory exceeds depth limit");
  for(const entry of (await readdir(join(dir,relative),{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
   const path=relative?relative+"/"+entry.name:entry.name;
   if(path==="review-manifest.json")continue;
   must(/^[A-Za-z0-9_.\/-]+$/.test(path),"Unexpected review file name");
   if(entry.isDirectory()){await walk(path,depth+1);continue;}
   must(entry.isFile()&&actual.length<1000,"Unexpected review entry: "+path);
   const contents=await regular(join(dir,path),8*1024*1024);
   bytes+=contents.length;must(bytes<=8*1024*1024,"Review build exceeds size limit");
   actual.push([path,sha(contents)]);
  }
 }
 await walk();
 must(["index.html","india-first/index.html","india-first/model.mjs","india-first/ui.mjs","robots.txt","_headers"].every(p=>actual.some(x=>x[0]===p)),"Required review asset missing");
 must(JSON.stringify(actual)===JSON.stringify(manifest.files)&&digest(actual)===manifest.buildDigest,"Review asset inventory or hash mismatch");
 return {status:"review-package-integrity-verified",sourceCommit:manifest.sourceCommit,buildDigest:manifest.buildDigest,evidenceDigest:manifest.evidenceDigest,testsDigest:manifest.testsDigest,files:actual.length,sourceTestsVerified:!!sourceRoot,externallyPinnedBuild:!!expectedBuildDigest,productionAuthorized:false,activation:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{
  const [dir,expectedCommit,expectedBuildDigest]=process.argv.slice(2);
  must(dir&&expectedCommit,"Usage: node scripts/verify-india-review.mjs DIRECTORY EXPECTED_COMMIT [EXPECTED_BUILD_DIGEST]");
  console.log(JSON.stringify(await verifyIndiaReview(resolve(dir),{expectedCommit,expectedBuildDigest,sourceRoot:process.cwd()}),null,2));
 }catch(e){console.error(e.message);process.exitCode=1;}
}
