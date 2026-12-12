import {test} from 'node:test';
import assert from 'node:assert/strict';
import {empty, demo, KEY, MAX_BACKUP, parseBackup} from '../app/model.mjs';
import {inspectBackup, openWorkspace, sealWorkspace, MAX_ENCRYPTED_BACKUP} from '../app/workspace-backup.mjs';
import {createWorkspaceStore} from '../app/workspace-store.mjs';

const phrase = 'safely stored test passphrase';
const snapshot = {...empty(), entities:[{id:'tp-demo-safe',name:'Fictional review 🧾 株式会社',jurisdiction:'United Kingdom',countryCode:'uk'}]};

test('encrypted workspace backup round trips and does not expose names or credentials', async () => {
  const first = await sealWorkspace(snapshot,phrase);
  const second = await sealWorkspace(snapshot,phrase);
  assert.ok(!first.includes('Fictional') && !first.includes(phrase));
  assert.notEqual(JSON.parse(first).salt,JSON.parse(second).salt);
  assert.notEqual(JSON.parse(first).iv,JSON.parse(second).iv);
  assert.deepEqual(await openWorkspace(inspectBackup(first),phrase),snapshot);
  assert.deepEqual(inspectBackup(JSON.stringify(snapshot)), {encrypted:false,state:snapshot});
});

test('wrong passphrase and changed authenticated ciphertext give the same safe failure', async () => {
  const original = JSON.parse(await sealWorkspace(snapshot,phrase));
  await assert.rejects(openWorkspace(inspectBackup(JSON.stringify(original)),'incorrect fictional password'),/incorrect or the backup was changed/);
  const changed = (original.ciphertext[0]==='A'?'B':'A')+original.ciphertext.slice(1);
  await assert.rejects(openWorkspace(inspectBackup(JSON.stringify({...original,ciphertext:changed})),phrase),/incorrect or the backup was changed/);
});

test('bounds and format are checked before work and legacy size is measured in bytes', async () => {
  const original = JSON.parse(await sealWorkspace(empty(),phrase));
  for (const patch of [{version:2},{iterations:1},{salt:'eA=='},{iv:'NOT-BASE64!!'},{ciphertext:'AA=='}]) {
    assert.throws(()=>inspectBackup(JSON.stringify({...original,...patch})), /not a supported encrypted/);
  }
  assert.throws(()=>inspectBackup(' '.repeat(MAX_ENCRYPTED_BACKUP+1)),/file size limit/);
  assert.throws(()=>parseBackup('箱'.repeat(Math.floor(MAX_BACKUP/2))),/over the 2 MB limit/);
  await assert.rejects(sealWorkspace(empty(),'too short'),/at least 16/);
});

function testStorage(initial=null) {
  const entries = new Map(initial===null?[]:[[KEY,initial]]);
  let tail = Promise.resolve();
  const controls = {failRead:false,failWrite:false};
  const storage = {
    getItem(key) { if(controls.failRead)throw Error('read blocked'); return entries.get(key)??null; },
    setItem(key,v) { if(controls.failWrite)throw Error('quota'); entries.set(key,v); }
  };
  const locks = {request(key,action){assert.equal(key,KEY); const next=tail.then(action); tail=next.catch(()=>{}); return next;}};
  return {storage,locks,controls,newStore:()=>createWorkspaceStore(()=>storage,()=>locks)};
}

test('failed write leaves previous workspace byte-for-byte unchanged and can be retried', async () => {
  const before = JSON.stringify(empty());
  const fixture = testStorage(before);
  const app = fixture.newStore();
  assert.deepEqual(app.load(),{state:empty(),issue:''});
  fixture.controls.failWrite=true;
  await assert.rejects(app.save(snapshot,{replace:true}),/Nothing was replaced/);
  assert.equal(fixture.storage.getItem(KEY),before);
  fixture.controls.failWrite=false;
  assert.deepEqual(await app.save(snapshot,{replace:true}),snapshot);
  assert.deepEqual(fixture.newStore().load().state,snapshot);
});

test('cross-tab changes and parallel saves in one tab cannot silently overwrite', async () => {
  const fixture = testStorage();
  const one = fixture.newStore(), two = fixture.newStore();
  one.load();two.load();
  const first=await Promise.allSettled([one.save(snapshot),two.save(empty(),{replace:true})]);
  assert.equal(first[0].status,'fulfilled');
  assert.match(first[1].reason.message,/changed in another tab/);
  assert.deepEqual(fixture.newStore().load().state,snapshot);
  assert.ok(two.changedExternally(JSON.stringify(snapshot)));
  const second=await Promise.allSettled([one.save(empty()),one.save(demo())]);
  assert.equal(second[0].status,'fulfilled');
  assert.equal(second[1].status,'rejected');
  assert.deepEqual(fixture.newStore().load().state,empty());
});

test('unreadable workspace remains available as a raw download until explicit replacement succeeds', async () => {
  const fixture = testStorage('{fictional-corruption');
  const app = fixture.newStore();
  assert.match(app.load().issue,/unreadable workspace was preserved/);
  assert.equal(app.rawCopy,'{fictional-corruption');
  await assert.rejects(app.save(empty()),/protected/);
  fixture.controls.failWrite=true;
  await assert.rejects(app.save(empty(),{replace:true}),/Nothing was replaced/);
  assert.equal(app.rawCopy,'{fictional-corruption');
  assert.equal(fixture.storage.getItem(KEY),'{fictional-corruption');
  fixture.controls.failWrite=false;
  await app.save(empty(),{replace:true});
  assert.equal(app.rawCopy,null);
  assert.deepEqual(fixture.newStore().load().state,empty());
});

test('workspace changes do not pretend to save when storage or safe locking is unavailable', async () => {
  const fixture = testStorage();
  fixture.controls.failRead=true;
  const app = fixture.newStore();
  assert.match(app.load().issue,/did not let TaxPulse read/);
  fixture.controls.failRead=false;
  await assert.rejects(app.save(empty()),/did not let TaxPulse read/);
  const noLocks=createWorkspaceStore(()=>fixture.storage,()=>null);
  noLocks.load();
  await assert.rejects(noLocks.save(empty()),/To save safely/);
  assert.equal(fixture.storage.getItem(KEY),null);
});

test('new browsers start empty; existing fictional or saved workspaces are not reset', () => {
  assert.deepEqual(testStorage().newStore().load(), {state:empty(),issue:''});
  const sample=demo('2026-12-12');
  for (const workspace of [sample,snapshot]) {
    const before=JSON.stringify(workspace);
    const fixture=testStorage(before), app=fixture.newStore();
    assert.deepEqual(app.load(),{state:workspace,issue:''});
    assert.equal(fixture.storage.getItem(KEY),before);
  }
});
