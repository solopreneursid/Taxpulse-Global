import {scan} from 'lib/monitor.js';
import {store} from 'lib/hatchable-store.js';
export const access='scheduler';export const methods=['POST'];export const schedule='0 4 * * *';
export default async function(req,res){return res.json({results:await scan(store,(url,options)=>fetch(url,{...options,timeout:15000}))});}