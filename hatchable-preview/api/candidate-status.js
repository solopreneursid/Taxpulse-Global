import {db} from 'hatchable';
export const access='admin';export const methods=['GET'];
export default async function(req,res){return res.json((await db.query('SELECT observed_at,rule_id,outcome,evidence FROM tax_candidates ORDER BY id DESC LIMIT 20')).rows);}