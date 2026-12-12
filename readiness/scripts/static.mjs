import {readFileSync,readdirSync} from 'node:fs';
import {resolve,extname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

export const appRoot=fileURLToPath(new URL('../app/',import.meta.url));
export const BUILD_VERSION='readiness-2026-12-12.3';
export const contentSecurityPolicy="default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'";
export const headers=Object.freeze({
 'Content-Security-Policy':contentSecurityPolicy,
 'Referrer-Policy':'no-referrer',
 'X-Content-Type-Options':'nosniff',
 'Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=()',
 'X-Robots-Tag':'noindex, nofollow'
});
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8'};
export function loadStatic(dir=appRoot){
 const allowed=/^[a-z][a-z0-9-]*\.(?:html|css|mjs|svg|txt)$/;
 const files=new Map();
 for(const e of readdirSync(resolve(dir),{withFileTypes:true})){
   if(!e.isFile()||!allowed.test(e.name))throw Error('Unexpected app asset: '+e.name);
   const data=readFileSync(join(dir,e.name));
   files.set('/'+e.name,{data,sha256:createHash('sha256').update(data).digest('hex'),type:types[extname(e.name)]});
 }
 if(!files.has('/index.html')||!files.has('/app.mjs'))throw Error('The app entry point is incomplete.');
 return files;
}
