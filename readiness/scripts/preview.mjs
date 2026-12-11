import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';
import {loadStatic,headers} from './static.mjs';
export function createReadinessPreview(){
 const assets=loadStatic();
 return createServer((req,res)=>{
   if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{...headers,Allow:'GET, HEAD'});return res.end();}
   const path=(req.url||'').split('?')[0];
   const asset=assets.get(path==='/'?'/index.html':path);
   if(!asset){res.writeHead(404,{...headers,'Content-Type':'text/plain; charset=utf-8'});return res.end(req.method==='HEAD'?'':'Not found');}
   res.writeHead(200,{...headers,'Cache-Control':'no-store','Content-Type':asset.type,'Content-Length':asset.data.length});
   return res.end(req.method==='HEAD'?null:asset.data);
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const raw=process.env.PORT??'8787';
 if(!/^\d{1,5}$/.test(raw)||Number(raw)<1||Number(raw)>65535)throw Error('PORT must be between 1 and 65535.');
 const server=createReadinessPreview();
 server.listen(Number(raw),'127.0.0.1',()=>console.log('TaxPulse readiness preview: http://127.0.0.1:'+server.address().port+'/'));
}
