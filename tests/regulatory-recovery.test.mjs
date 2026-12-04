import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,rm,writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createHash} from "node:crypto";
import {sources} from "../scripts/global-source-observation.mjs";
import {archiveEvidence,restoreEvidence} from "../scripts/regulatory-recovery.mjs";
test("archive round trip preserves evidence and rejects tampering",async()=>{
 const destination=await mkdtemp(join(tmpdir(),"taxpulse-evidence-"));
 try{
 const now=new Date(),bytes=Buffer.from("fixture"),key=createHash("sha256").update(bytes).digest("hex");
 const report={schema:1,checkedAt:now.toISOString(),activation:false,rows:[{...sources[0],status:"observation-only",digest:key,size:bytes.length,activation:false}]};
 const archived=await archiveEvidence({report,readEvidence:async()=>bytes,destination,now});
 const restored=await restoreEvidence({destination,manifest:archived.manifest,now});
 assert.deepEqual(restored.report,report);
 assert.deepEqual(await restored.readEvidence(key),bytes);
 assert.equal(restored.activation,false);
 await writeFile(join(destination,key+".bin"),"corruption");
 await assert.rejects(restoreEvidence({destination,manifest:archived.manifest,now}),/integrity failure/);
 }finally{await rm(destination,{recursive:true,force:true});}
});
