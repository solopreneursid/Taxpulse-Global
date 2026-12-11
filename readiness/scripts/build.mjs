import {writeFileSync,mkdirSync,lstatSync,existsSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {loadStatic,headers,BUILD_VERSION} from './static.mjs';

export function buildReadiness(outDir){
 const files=loadStatic();
 const manifest={release:BUILD_VERSION,scope:'readiness-preview-only',files:{}};
 if(existsSync(outDir)&&!lstatSync(outDir).isDirectory())throw Error('Build output must be a real directory.');
 mkdirSync(outDir,{recursive:true});
 const allowed=new Set([...files.keys()].map(p=>p.slice(1)).concat(['_headers','build-manifest.json']));
 for(const e of readdirSync(outDir,{withFileTypes:true})){
    if(!e.isFile()||!allowed.has(e.name))throw Error('Unexpected existing build output: '+e.name+'. Use an empty output directory.');
 }
 for(const [route,asset] of files){
    writeFileSync(join(outDir,route.slice(1)),asset.data);
    manifest.files[route.slice(1)]={sha256:asset.sha256,bytes:asset.data.length};
 }
 const headerFile='/*\n'+Object.entries(headers).map(([name,value])=>'  '+name+': '+value).join('\n')+'\n';
 writeFileSync(join(outDir,'_headers'),headerFile);
 writeFileSync(join(outDir,'build-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
 return manifest;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const out=fileURLToPath(new URL('../../dist-readiness/',import.meta.url));
 const manifest=buildReadiness(out);
 console.log('Verified static inputs: '+Object.keys(manifest.files).length+' files in dist-readiness/; no deployment.');
}
