import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {mkdtemp,mkdir,writeFile,rm,symlink} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {verifyIndiaReview} from "../scripts/verify-india-review.mjs";
const sha=v=>createHash("sha256").update(v).digest("hex");
const digest=v=>sha(JSON.stringify(v));
const commit="a".repeat(40);
async function fixture(t){
 const root=await mkdtemp(join(tmpdir(),"taxpulse-review-"));
 t.after(()=>rm(root,{recursive:true,force:true}));
 const dir=join(root,"build");await mkdir(join(dir,"india-first"),{recursive:true});
 const names=["_headers","index.html","india-first/index.html","india-first/model.mjs","india-first/ui.mjs","robots.txt"];
 // Match the builder's depth-first localeCompare order rather than sorting full paths.
 const files=[];for(const name of names){await writeFile(join(dir,name),name);files.push([name,sha(name)]);}
 const evidence={auditRun:1,sourceArchiveSha256:"a".repeat(64),incomeTaxActSha256:"b".repeat(64),financeActSha256:"c".repeat(64),reviewedPdfPages:{incomeTaxAct:[1],financeAct:[2]},independentProfessionalReview:false};
 const testDigests=[];for(const p of ["verification/india-first-cases.mjs","test/india-first.test.mjs"]){await mkdir(join(root,p.split("/")[0]),{recursive:true});await writeFile(join(root,p),p);testDigests.push([p,sha(p)]);}
 const manifest={schema:1,scope:"IN resident ordinary salary, new regime, gross <= INR 5000000, TY 2026–27",sourceCommit:commit,buildDigest:digest(files),evidence,evidenceDigest:digest(evidence),testDigests,testsDigest:digest(testDigests),files,productionAuthorized:false,activation:false};
 const save=()=>writeFile(join(dir,"review-manifest.json"),JSON.stringify(manifest));
 await save();
 return {dir,root,manifest,save,options:{sourceRoot:root,expectedCommit:commit,expectedBuildDigest:manifest.buildDigest}};
}
test("review integrity verifies exact bytes and independently pinned identifiers but never authorizes release",async t=>{
 const f=await fixture(t);const r=await verifyIndiaReview(f.dir,f.options);assert.equal(r.productionAuthorized,false);assert.equal(r.activation,false);assert.equal(r.sourceTestsVerified,true);assert.equal(r.externallyPinnedBuild,true);
 await assert.rejects(verifyIndiaReview(f.dir,{...f.options,expectedCommit:"b".repeat(40)}),/commit mismatch/);
 await assert.rejects(verifyIndiaReview(f.dir,{...f.options,expectedBuildDigest:"b".repeat(64)}),/digest mismatch/);
});
test("reject modified, missing, extra and symlinked assets",async t=>{
 const f=await fixture(t);const path=join(f.dir,"index.html");
 await writeFile(path,"changed");await assert.rejects(verifyIndiaReview(f.dir,f.options),/hash mismatch/);
 await rm(path);await assert.rejects(verifyIndiaReview(f.dir,f.options),/asset missing/);
 await writeFile(path,"index.html");await writeFile(join(f.dir,"extra.js"),"extra");await assert.rejects(verifyIndiaReview(f.dir,f.options),/inventory/);
 await rm(join(f.dir,"extra.js"));await symlink(path,join(f.dir,"alias.html"));await assert.rejects(verifyIndiaReview(f.dir,f.options),/Unexpected review entry/);
});
test("reject altered evidence, test bytes and fake authorization",async t=>{
 const f=await fixture(t);f.manifest.evidence.auditRun=2;await f.save();await assert.rejects(verifyIndiaReview(f.dir,f.options),/Evidence digest mismatch/);
 f.manifest.evidence.auditRun=1;await f.save();await writeFile(join(f.root,"test/india-first.test.mjs"),"modified");await assert.rejects(verifyIndiaReview(f.dir,f.options),/Source test hash mismatch/);
 f.manifest.productionAuthorized=true;await f.save();await assert.rejects(verifyIndiaReview(f.dir,f.options),/review-only manifest/);
 f.manifest.productionAuthorized=false;f.manifest.evidence.independentProfessionalReview=true;f.manifest.evidenceDigest=digest(f.manifest.evidence);await f.save();await assert.rejects(verifyIndiaReview(f.dir,f.options),/falsely approved evidence/);
});
