import { calculate } from 'lib/rules.js';
export const access='public';export const methods=['POST'];
export default async function(req,res){try{if(req.body?.confirmed!==true)throw new Error('Confirm the eligibility and limitations first.');return res.json(calculate(req.body.rule,req.body.amount));}catch(e){return res.status(400).json({error:e.message});}}