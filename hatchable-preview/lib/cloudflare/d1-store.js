export function createStore(db){
 return {
 async list(){const {results}=await db.prepare('SELECT source_id,last_checked,last_success,state,detail,pending_change FROM tax_source_status ORDER BY source_id').all();return results.map(r=>({...r,pending_change:!!r.pending_change}));},
 async observe(id,hash){
 const old=await db.prepare('SELECT fingerprint,pending_change FROM tax_source_status WHERE source_id=?').bind(id).first();
 const state=!old?.fingerprint?'baseline':old.fingerprint===hash?'unchanged':'changed',pending=!!old?.pending_change||state==='changed';
 const detail=state==='baseline'?'First observation; not statutory approval.':pending?'Content changed; review required.':'No content change detected.';
 const statements=[db.prepare('INSERT INTO tax_source_status(source_id,fingerprint,last_checked,last_success,state,detail,pending_change) VALUES (?,?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP,?,?,?) ON CONFLICT(source_id) DO UPDATE SET fingerprint=excluded.fingerprint,last_checked=CURRENT_TIMESTAMP,last_success=CURRENT_TIMESTAMP,state=excluded.state,detail=excluded.detail,pending_change=MAX(tax_source_status.pending_change,excluded.pending_change)').bind(id,hash,state,detail,Number(pending))];
 if(state!=='unchanged')statements.push(db.prepare('INSERT INTO tax_source_events(source_id,fingerprint,event_type) VALUES (?,?,?)').bind(id,hash,state));
 await db.batch(statements);return {source:id,state,pending};
 },
 async fail(id,detail){await db.prepare("INSERT INTO tax_source_status(source_id,state,detail) VALUES (?,'error',?) ON CONFLICT(source_id) DO UPDATE SET last_checked=CURRENT_TIMESTAMP,state='error',detail=excluded.detail").bind(id,'Source check failed: '+detail).run();}
 };
}