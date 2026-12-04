import {db} from 'hatchable';
export const store={
 async list(){return (await db.query('SELECT source_id,last_checked,last_success,state,detail,pending_change FROM tax_source_status ORDER BY source_id')).rows;},
 async observe(id,fingerprint){
 const old=(await db.query('SELECT fingerprint,pending_change FROM tax_source_status WHERE source_id=$1',[id])).rows[0];
 const state=!old?.fingerprint?'baseline':old.fingerprint===fingerprint?'unchanged':'changed';
 const pending=!!old?.pending_change||state==='changed';
 const detail=state==='baseline'?'First observation; not statutory approval.':pending?'Content changed; review required.':'No content change detected.';
 const statements=[{sql:'INSERT INTO tax_source_status(source_id,fingerprint,last_checked,last_success,state,detail,pending_change) VALUES ($1,$2,now(),now(),$3,$4,$5) ON CONFLICT(source_id) DO UPDATE SET fingerprint=excluded.fingerprint,last_checked=now(),last_success=now(),state=excluded.state,detail=excluded.detail,pending_change=tax_source_status.pending_change OR excluded.pending_change',params:[id,fingerprint,state,detail,pending]}];
 if(state!=='unchanged')statements.push({sql:'INSERT INTO tax_source_events(source_id,fingerprint,event_type) VALUES ($1,$2,$3)',params:[id,fingerprint,state]});
 await db.transaction(statements);return {source:id,state,pending};
 },
 async fail(id,detail){await db.query("INSERT INTO tax_source_status(source_id,state,detail) VALUES ($1,'error',$2) ON CONFLICT(source_id) DO UPDATE SET last_checked=now(),state='error',detail=excluded.detail",[id,'Source check failed: '+detail]);}
};