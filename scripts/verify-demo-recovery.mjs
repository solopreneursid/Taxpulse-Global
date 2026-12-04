import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {DatabaseSync} from "node:sqlite";
import {execFileSync} from "node:child_process";
import assert from "node:assert/strict";
const cp=JSON.parse(await readFile(new URL("../research/demo-recovery-checkpoint.json",import.meta.url),"utf8"));
const hash=b=>createHash("sha256").update(b).digest("hex");
assert.equal(cp.schema,1);assert.match(cp.revision,/^[a-f0-9]{40}$/);assert.ok(Array.isArray(cp.rows)&&cp.rows.length===45);
const db=new DatabaseSync(":memory:");try{
 db.exec("CREATE TABLE restored(path TEXT PRIMARY KEY,mime TEXT NOT NULL,body BLOB NOT NULL)");
 const insert=db.prepare("INSERT INTO restored VALUES(?,?,?)");
 for(const row of cp.rows){assert.match(row.path,/^\/(?:[a-zA-Z0-9][a-zA-Z0-9._-]*\/)*[a-zA-Z0-9][a-zA-Z0-9._-]*\.(?:html|css|mjs|json)$/);assert.match(row.sha256,/^[a-f0-9]{64}$/);assert.ok(Number.isSafeInteger(row.bytes)&&row.bytes>0&&row.bytes<1000000);const bytes=execFileSync("git",["show",cp.revision+":public"+row.path],{maxBuffer:1048576});assert.equal(bytes.length,row.bytes,row.path);assert.equal(hash(bytes),row.sha256,row.path);insert.run(row.path,row.mime,bytes);}
 const rows=db.prepare("SELECT path,mime,body FROM restored ORDER BY path").all();assert.equal(rows.length,cp.rows.length);for(let i=0;i<rows.length;i++){assert.equal(rows[i].path,cp.rows[i].path);assert.equal(rows[i].mime,cp.rows[i].mime);assert.equal(hash(rows[i].body),cp.rows[i].sha256);}
 console.log("Off-provider Git recovery: "+rows.length+" actual deployed public assets restored and SHA-256 verified in SQLite. No production or customer database recovery claimed.");
}finally{db.close();}
