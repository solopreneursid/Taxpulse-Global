import {runTests} from 'lib/tests.js';
export const access='admin';export const methods=['GET'];
export default async function(req,res){const r=runTests();return res.status(r.passed===r.total?200:500).json(r);}