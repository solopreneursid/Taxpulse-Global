import {mkdirSync,readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {VERSION} from '../beta/cases.mjs';

const ui=['index.html','beta.css','beta-ui.mjs','cases.mjs'];
const engines=['bulk-csv.mjs','country-packs.mjs','country-review.mjs','country-sample.mjs','favicon.svg','gst-example.mjs','gst-preset.mjs','gst-review.mjs','model.mjs','payouts.mjs','replay.mjs'];
const types={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',mjs:'text/javascript; charset=utf-8',svg:'image/svg+xml'};
const headers={
 'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'",
 'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',
 'Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=()',
 'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'
};
export function buildBeta(root,{manifest=null}={}){
 if(manifest&&(!manifest.project_id||Object.keys(manifest).some(k=>k!=='project_id')))throw Error('Beta Site manifest must only identify its own project and must not bind storage.');
 const out=resolve(root);
 mkdirSync(out,{recursive:true});
 if(readdirSync(out).length)throw Error('Choose an empty output directory.');
 const client=join(out,'client'), server=join(out,'server');
 mkdirSync(client); mkdirSync(server);
 const assets=Object.create(null);
 for(const [dir,names] of [['beta',ui],['app',engines]]){
   for(const name of names){
     const raw=readFileSync(new URL('../'+dir+'/'+name,import.meta.url));
     const source=name==='cases.mjs'?Buffer.from(raw.toString('utf8').replaceAll('../app/','./')):raw;
     const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(source);
     if(!source.equals(Buffer.from(text,'utf8')))throw Error('Asset is not unchanged UTF-8: '+name);
     assets['/'+name]={text,type:types[name.split('.').pop()]};
     writeFileSync(join(client,name),source);
   }
 }
 const identity=VERSION+'-'+createHash('sha256').update(JSON.stringify(assets)).digest('hex').slice(0,12);
 const worker=`const assets=${JSON.stringify(assets)};
const headers=${JSON.stringify(headers)};
const release=${JSON.stringify(identity)};
export default {fetch(request){
  const respond=(body,status,type)=>new Response(request.method==='HEAD'?null:body,{status,headers:{...headers,'Content-Type':type,'X-TaxPulse-Build':release,...(status===405?{Allow:'GET, HEAD'}:{})}});
  if(!['GET','HEAD'].includes(request.method))return respond('Method not allowed',405,'text/plain; charset=utf-8');
  const path=new URL(request.url).pathname;
  if(path==='/healthz')return respond(JSON.stringify({ok:true,release,mode:'example-only'}),200,'application/json; charset=utf-8');
  const key=path==='/'?'/index.html':path;
  if(!Object.hasOwn(assets,key))return respond('Not found',404,'text/plain; charset=utf-8');
  return respond(assets[key].text,200,assets[key].type);
}};
`;
 if(Buffer.byteLength(worker)>500_000)throw Error('Unexpected size increase.');
 writeFileSync(join(server,'index.js'),worker);
 if(manifest){
   mkdirSync(join(out,'.openai'));
   writeFileSync(join(out,'.openai/hosting.json'),JSON.stringify(manifest,null,2)+'\n');
 }
 return {files:[...Object.keys(assets)],release:identity,bytes:Buffer.byteLength(worker)};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const [out,metadata]=process.argv.slice(2);
 if(!out)throw Error('Pass an empty output directory.');
 console.log(JSON.stringify(buildBeta(out,{manifest:metadata?JSON.parse(readFileSync(metadata,'utf8')):null})));
}
