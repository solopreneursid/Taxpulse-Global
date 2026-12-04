import {readFile} from "node:fs/promises";import {evaluateProblems} from "../research/intelligence.mjs";
const read=async path=>JSON.parse(await readFile(new URL(path,import.meta.url),"utf8"));
console.log(JSON.stringify({status:"desk evidence only; no automated product selection",problems:evaluateProblems(await read("../research/problems.json"),await read("../research/evidence.json"))},null,2));
