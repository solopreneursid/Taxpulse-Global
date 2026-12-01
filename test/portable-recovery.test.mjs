import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
test("restore independently hosted D1 synthetic recovery record into portable SQLite",()=>{const fixture=JSON.parse(readFileSync(new URL("./fixtures/cloud-d1-recovery-probe.json",import.meta.url),"utf8"));assert.equal(fixture.classification,"synthetic recovery test data only");const db=new DatabaseSync(":memory:");try{db.exec("CREATE TABLE recovery_probe(id INTEGER PRIMARY KEY, value TEXT NOT NULL)");const insert=db.prepare("INSERT INTO recovery_probe(id,value) VALUES(?,?)");for(const r of fixture.rows)insert.run(r.id,r.value);assert.deepEqual(db.prepare("SELECT id,value FROM recovery_probe ORDER BY id").all().map(r=>({...r})),fixture.rows);assert.equal(db.prepare("PRAGMA integrity_check").get().integrity_check,"ok");}finally{db.close()}});
