// Generate a Hatchable development mirror from the standalone static build.
// Never edit the generated copy as the source of tax law or production code.
import {readFile,writeFile,mkdir,readdir,rm} from "node:fs/promises";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";

const source=resolve("dist-rebuild"),target=resolve("dist-hatchable");
const rewrite=/\b(from\s*["'][^"']+\.json)(["'])\s+with\s*\{\s*type\s*:\s*["']json["']\s*\}/g;
const files=[];
async function walk(dir=""){
 for(const entry of (await readdir(join(source,dir),{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
  const path=join(dir,entry.name);
  if(entry.isDirectory())await walk(path);
  else if(entry.isFile())files.push(path);
  else throw Error("Unexpected non-file build entry: "+path);
 }
}
await walk();
assert(files.includes("index.html")&&files.includes("rebuild/model.mjs"),"Run node scripts/build-rebuild.mjs first");
await rm(target,{recursive:true,force:true});
await mkdir(target,{recursive:true});
const manifest=[];
for(const path of files){
 const bytes=await readFile(join(source,path));
 const out=path.endsWith(".json")?path+".mjs":path;
 const contents=path.endsWith(".json")?Buffer.from("export default "+JSON.stringify(JSON.parse(bytes.toString("utf8")))+";\n"):path.endsWith(".mjs")?Buffer.from(bytes.toString("utf8").replace(rewrite,"$1.mjs$2")):bytes;
 await mkdir(join(target,out,".."),{recursive:true});
 await writeFile(join(target,out),contents);
 manifest.push({path:out,sha256:createHash("sha256").update(contents).digest("hex")});
}
const original=await import(pathToFileURL(join(source,"rebuild/model.mjs")));
const mirror=await import(pathToFileURL(join(target,"rebuild/model.mjs")));
const modes=["income","salary","regional","corporate","indirect","gain","dividend","history","self","compare","partnership","credit"];
assert.deepEqual(mirror.getCountries(),original.getCountries());
let checked=0;
for(const {id} of original.getCountries())for(const mode of modes){
 assert.deepEqual(mirror.getOptions(mode,id),original.getOptions(mode,id));
 for(const option of original.getOptions(mode,id)){
  const scope=original.getScope(mode,option.id);
  assert.deepEqual(mirror.getScope(mode,option.id),scope);
  const input={mode,country:option.id,values:scope.example,confirmed:true,date:"2026-06-01",priceMode:"exclusive"};
  const expected=original.calculate(input),actual=mirror.calculate(input);
  assert.deepEqual(actual,expected);
  assert.equal(actual.productionAuthorized,false);
  checked++;
 }
}
assert(checked>0);
await writeFile(join(target,"build-info.json"),JSON.stringify({schema:1,repository:"solopreneursid/Taxpulse-Global",environment:"development-preview",productionAuthorized:false,sourceCommit:process.env.GITHUB_SHA??null,examplesMatched:checked,files:manifest},null,2)+"\n");
console.log(JSON.stringify({matchedExamples:checked,files:manifest.length,productionAuthorized:false}));
