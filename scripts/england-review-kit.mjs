import {createHash} from "node:crypto";
import {readFile,mkdir,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {baseline,validateEnglandRules} from "../public/platform/england-income-rules.mjs";
import {canonical} from "../public/platform/england-release-contract.mjs";
const hash=b=>createHash("sha256").update(b).digest("hex");
const modules=["england-income-core.mjs","england-income-rules.mjs","jurisdictions.mjs","england-release-contract.mjs","england-rule-runtime.mjs","statutory-review-gate.mjs"].map(p=>"public/platform/"+p).sort();
const evidenceDir=process.argv[2],out=process.argv[3];if(!evidenceDir||!out)throw Error("Usage: node scripts/england-review-kit.mjs EVIDENCE_DIR NEW_OUTPUT_DIR");
const report=JSON.parse(await readFile(join(evidenceDir,"candidates.json"),"utf8"));
const item=report.items?.find(x=>x.source?.id==="GB-PIT-CURRENT");if(!item||!["unchanged","new-period-review-required"].includes(item.status)||item.activation!==false||!/^[a-f0-9]{64}$/.test(item.metadata?.sha256||""))throw Error("No eligible England candidate evidence");
const evidence=await readFile(join(evidenceDir,item.metadata.sha256+".bin"));if(hash(evidence)!==item.metadata.sha256)throw Error("Evidence integrity failure");
const current=baseline.filter(r=>r.source==="https://www.gov.uk/income-tax-rates");
// Historical draft periods require separately archived historical evidence, not the current-page digest.
const registry=item.status==="unchanged"?current:[...current,item.candidate].sort((a,b)=>a.start.localeCompare(b.start));validateEnglandRules(registry);
const fingerprints=await Promise.all(modules.map(async path=>({path,sha256:hash(await readFile(resolve(path)))})));
const fixtures=registry.flatMap(r=>[0,r.allowance,r.allowance+r.bounds[0],r.taperStart,r.bounds[1],r.bounds[1]+1].map(n=>({date:r.start,grossMinor:String(BigInt(n)*100n),taxMinor:null})));
await mkdir(out,{recursive:false});await writeFile(join(out,"official-evidence.bin"),evidence,{flag:"wx"});await writeFile(join(out,"review.json"),JSON.stringify({status:"unsigned-independent-review-required",engineDigest:hash(canonical(fingerprints)),fingerprints,evidenceDigest:hash(evidence),registry,fixtures,productionAuthorized:false},null,2)+"\n",{flag:"wx"});console.log("Unsigned review kit created. Expected fixture values must be independently established; no keys or attestations generated.");
