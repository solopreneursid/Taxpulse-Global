import {readFile,writeFile} from "node:fs/promises";import {evaluateProblems} from "../research/intelligence.mjs";
const read=async p=>JSON.parse(await readFile(new URL(p,import.meta.url),"utf8"));
const output=new URL("../public/platform/market-data.json",import.meta.url);
const data=JSON.stringify({status:"Desk evidence only. All opportunities are unvalidated.",problems:evaluateProblems(await read("../research/problems.json"),await read("../research/evidence.json"))},null,2)+"\n";
if(process.argv.includes("--check")){if(await readFile(output,"utf8")!==data)throw Error("Public evidence snapshot is stale; regenerate with node scripts/sync-market-review.mjs");}else await writeFile(output,data);
