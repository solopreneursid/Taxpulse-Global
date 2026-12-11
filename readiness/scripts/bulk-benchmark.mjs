import {readFile} from 'node:fs/promises';
import {basename} from 'node:path';
import {createHash} from 'node:crypto';
import {inspectCsv,reconcileBulk,makeBenchmark,exportBulk} from '../app/bulk-csv.mjs';
const paths=process.argv.slice(2);
if(paths.length&&paths.length!==2)throw Error('Provide both public CSV paths, or no paths to run the stress test.');
if(paths.length){
 const data=await Promise.all(paths.map(async p=>{const b=await readFile(p);return {file:new File([b],basename(p)),sha256:createHash('sha256').update(b).digest('hex')};}));
 const options={encoding:'windows-1252',separator:'comma',map:{reference:'Transaction Number',amount:'Amount',fixedCurrency:'GBP'}};
 const setup={a:options,b:options};
 for(const d of data)await inspectCsv(d.file,options);
 const report=await reconcileBulk(data[0].file,data[1].file,setup);
 if(report.summary.a.valid===0||report.summary.b.valid===0)throw Error('Public files did not contain any valid records.');
 const audit=await reconcileBulk(data[0].file,data[0].file,setup);
 if(audit.counts.changed||audit.counts.currency||audit.counts['only-a']||audit.counts['only-b'])throw Error('Self-comparison yielded false changes.');
 console.log(JSON.stringify({kind:'public file parsing and reconciliation',sourceSha256:data.map(x=>x.sha256),summary:report.summary,aprilSelfCheck:audit.counts,rejectReasons:[...new Set([...report.left.rejects,...report.right.rejects].map(x=>x.reason))]},null,2));
}else{
 const data=makeBenchmark(250_000,150);
 const report=await reconcileBulk(data.a,data.b,data.setup);
 if(report.counts.matched!==249_750||report.counts.changed!==250||report.summary.partial)throw Error('Unexpected stress result');
 const reportCsv=exportBulk(report,'all');
 const reportSize=reportCsv.size;
 if(!reportSize)throw Error('Stress export is empty.');
 console.log(JSON.stringify({kind:'synthetic stress, known expected differences',summary:report.summary,allResultsCsvBytes:reportSize,rssMiB:Math.round(process.memoryUsage().rss/1048576)},null,2));
}
