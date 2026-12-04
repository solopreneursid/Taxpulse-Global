import {DatabaseSync} from "node:sqlite";
export function openPreviewStore(path){
 const db=new DatabaseSync(path);db.exec("PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS publication_head (id INTEGER PRIMARY KEY CHECK(id=1), sequence INTEGER NOT NULL CHECK(sequence>=0), digest TEXT, envelope TEXT); INSERT OR IGNORE INTO publication_head VALUES(1,0,NULL,NULL)");
 const readHead=()=>{const row=db.prepare("SELECT sequence,digest,envelope FROM publication_head WHERE id=1").get();return {sequence:row.sequence,digest:row.digest,envelope:row.envelope===null?null:JSON.parse(row.envelope)};};
 // Independent anchor is a trusted caller-supplied floor, not a value restored from the database.
 return {async read(){throw Error("Independent sequence anchor required");},withAnchor(anchor){if(!anchor||typeof anchor.read!=="function"||typeof anchor.advance!=="function")throw Error("Independent anchor required");return {async read(){const head=readHead(),floor=await anchor.read();return {...head,floor};},async compareAndSwap(expected,next){
 // Reserve the external sequence first. A crash after reservation blocks reads until authorized recovery.
 if(!await anchor.advance(expected.sequence,next.sequence))return false;
 db.exec("BEGIN IMMEDIATE");try{const old=readHead();if(old.sequence!==expected.sequence||old.digest!==expected.digest){db.exec("ROLLBACK");return false;}db.prepare("UPDATE publication_head SET sequence=?,digest=?,envelope=? WHERE id=1").run(next.sequence,next.digest,JSON.stringify(next.envelope));db.exec("COMMIT");return true;}catch(e){db.exec("ROLLBACK");throw e;}
 }};},close(){db.close();}};
}
