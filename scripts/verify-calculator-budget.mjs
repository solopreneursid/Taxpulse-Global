import {readFile} from "node:fs/promises";
import {stat} from "node:fs/promises";
import {resolve,dirname,relative} from "node:path";
import assert from "node:assert/strict";
const root=resolve("public"),seen=new Set();
async function visit(file){const path=resolve(file);if(!path.startsWith(root+"/"))throw Error("Unexpected module path");if(seen.has(path))return;seen.add(path);const body=await readFile(path,"utf8");if(path.endsWith(".mjs"))for(const m of body.matchAll(/(?:from\s*|import\s*)['"](\.[^'"]+)['"]/g))await visit(resolve(dirname(path),m[1]));}
for(const p of ["global-tax.html","tax-calculator.css","platform/global-tax-ui.mjs","advanced-tax.html","platform/advanced-tax-ui.mjs"])await visit(resolve(root,p));
let total=0;for(const p of seen)total+=(await stat(p)).size;assert.ok(total<=400*1024,"Calculator payload exceeds 400 KiB uncompressed");assert.ok(seen.size<=50,"Too many initial assets");console.log(JSON.stringify({assetCount:seen.size,uncompressedBytes:total,limitBytes:400*1024,assets:[...seen].map(p=>relative(root,p)).sort()}));
