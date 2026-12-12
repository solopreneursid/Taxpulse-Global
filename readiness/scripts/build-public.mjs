import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {mkdirSync,writeFileSync,readdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {headers,loadStatic} from './static.mjs';

const releasePolicy={...headers,'Content-Security-Policy':headers['Content-Security-Policy']+"; frame-ancestors 'none'"};
const toPublic=(path,input)=>{
 let src=input.toString('utf8');
 if(path==='/workspace-release.mjs'){
   if(src.split('export const isPublicWorkspace = false;').length!==2)throw Error('Unexpected workspace release switch.');
   src=src.replace('export const isPublicWorkspace = false;','export const isPublicWorkspace = true;');
 }
 if(path==='/index.html'){
   src=src.replace('TaxPulse Global is a private preview of a browser-local tax readiness workspace.','TaxPulse Global is a public beta of the full browser-local tax readiness workspace.').replace('Browser-local preview','Browser-local beta');
 }
 return Buffer.from(src,'utf8');
};
export function buildPublicWorkspace(path){
 const dir=resolve(path);mkdirSync(dir,{recursive:true});
 if(readdirSync(dir).length)throw Error('Use a clean public release output.');
 const publicRoot=join(dir,'client');mkdirSync(publicRoot);
 const assets=Object.create(null), digest=createHash('sha256');
 for(const [url,file] of [...loadStatic()].sort(([a],[b])=>a.localeCompare(b))){
   const b=toPublic(url,file.data);
   const h=createHash('sha256').update(b).digest('hex');
   assets[url]={type:file.type,blob:gzipSync(b,{level:9}).toString('base64')};
   writeFileSync(join(publicRoot,url.slice(1)),b);
   digest.update(url+' '+h+'\n');
 }
 const build='workspace-beta-'+digest.digest('hex').slice(0,14);
 const source=`const assets=${JSON.stringify(assets)};
const policy=${JSON.stringify(releasePolicy)};
const release=${JSON.stringify(build)};
const text='text/plain; charset=utf-8';
function assetStream(item) {
 const str=atob(item.blob), bytes=new Uint8Array(str.length);
 for(let i=0;i<str.length;i++)bytes[i]=str.charCodeAt(i);
 return new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
}
export default {fetch(request){
 const url=new URL(request.url);
 const respond=(body,status,type,extra={})=>new Response(request.method==='HEAD'?null:body,{status,headers:{...policy,'Content-Type':type,'Cache-Control':'no-store','X-TaxPulse-Build':release,...extra}});
 if(!['GET','HEAD'].includes(request.method))return respond('Method not allowed',405,text,{Allow:'GET, HEAD'});
 if(url.pathname==='/healthz')return respond(JSON.stringify({ok:true,release,mode:'public-workspace-beta'}),200,'application/json; charset=utf-8');
 const key=url.pathname==='/'?'/index.html':url.pathname;
 if(!Object.hasOwn(assets,key))return respond('Not found',404,text);
 const a=assets[key];
 return respond(request.method==='HEAD'?null:assetStream(a),200,a.type);
}};
`;
 if(Buffer.byteLength(source)>275_000)throw Error('Public Worker grew beyond its expected asset footprint.');
 writeFileSync(join(dir,'worker.mjs'),source);
 return {build,assetCount:Object.keys(assets).length,bytes:Buffer.byteLength(source)};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 if(!process.argv[2])throw Error('Pass a clean output path.');
 console.log(JSON.stringify(buildPublicWorkspace(process.argv[2])));
}
