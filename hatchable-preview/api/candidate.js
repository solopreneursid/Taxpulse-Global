import {candidate} from 'lib/candidate.js';
import {db} from 'hatchable';
export const access='scheduler';export const methods=['POST'];export const schedule='30 4 * * *';
export default async function(req,res){let result,outcome;try{result=await candidate((u,o)=>fetch(u,{...o,timeout:15000}));outcome='corroborated';}catch(e){result={error:String(e.message).slice(0,200),status:'blocked'};outcome='blocked';}await db.query('INSERT INTO tax_candidates(rule_id,outcome,evidence) VALUES ($1,$2,$3)',['uk-vat-2026',outcome,JSON.stringify(result)]);return res.json(result);}