import {store} from 'lib/hatchable-store.js';
import {rules,sources} from 'lib/rules.js';
export const access='public';export const methods=['GET'];
export default async function(req,res){return res.json({rules,sources,status:await store.list(),release:'Research preview — not filing-approved'});}