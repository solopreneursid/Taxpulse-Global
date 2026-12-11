import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
const app=new URL('../app/',import.meta.url);
const read=name=>readFileSync(new URL(name,app),'utf8');
const colors=/#([A-Fa-f0-9]{8}|[A-Fa-f0-9]{6}|[A-Fa-f0-9]{4}|[A-Fa-f0-9]{3})(?![\w-])/g;
function rgb(s){
 let x=s.replace('#','');
 if(x.length===3||x.length===4)x=[...x].map(c=>c+c).join('');
 return [0,2,4].map(i=>parseInt(x.slice(i,i+2),16)/255);
}
function hue(s){
 const [r,g,b]=rgb(s), mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;
 if(d<.028) return null;
 const h=mx===r?(g-b)/d:mx===g?(b-r)/d+2:(r-g)/d+4;
 return (h*60+360)%360;
}
function lum(s){const rgb2=rgb(s).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);return .2126*rgb2[0]+.7152*rgb2[1]+.0722*rgb2[2];}
function ratio(a,b){return (Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);}
test('TaxPulse visual assets do not reintroduce violet-range colors',()=>{
 for(const name of readdirSync(app).filter(n=>/\.(?:css|html|svg)$/.test(n))){
  for(const match of read(name).matchAll(colors)){
   const h=hue(match[0]);
   assert.ok(h===null||h<235||h>315,name+' has a violet-range color '+match[0]);
  }
 }
});
test('Evergreen text, menu and alert pairs maintain readable contrast',()=>{
 const s=read('styles.css');
 const token=name=>[...s.matchAll(new RegExp('--'+name+':(#[a-f0-9]+)','g'))].at(-1)[1];
 for(const [a,b] of [[token('ink'),token('canvas')],[token('muted'),token('canvas')],['#f1fcf5',token('accent')],[token('accent-strong'),'#dfede4'],[token('red'),token('red-bg')],[token('amber'),token('amber-bg')]]){
  assert.ok(ratio(a,b)>=4.5,a+' / '+b+' has contrast '+ratio(a,b));
 }
});
test('dashboard keeps the work queue ahead of review tools and nav toggle has an accessible target',()=>{
 const html=read('index.html'), js=read('app.mjs');
 assert.match(html,/id="rail-toggle"[^>]+aria-controls="rail-navigation"[^>]+aria-expanded="false"/);
 assert.match(html,/id="rail-navigation"/);
 assert.match(js,/dashboard-queue[^]+workshop/);
 for(const label of ['Obligation','Organization','Due date','Evidence','Status','Owner'])
   assert.ok(js.includes('data-label="'+label+'"'));
});
