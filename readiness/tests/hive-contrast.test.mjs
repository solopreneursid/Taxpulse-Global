import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync(new URL('../app/hive.css',import.meta.url),'utf8');
const luminance=x=>[1,3,5].map(i=>parseInt(x.slice(i,i+2),16)/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
const pairs=[
 ['primary text on warm ivory','#1b2b43','#f7f5ef'],
 ['secondary text on warm ivory','#526079','#f7f5ef'],
 ['planning label on gold tint','#775221','#f7efd9'],
 ['review label on blue tint','#254f80','#e9f2fc'],
 ['export label on coral tint','#834c3c','#faebe5'],
 ['navigation on the light end of the navy rail','#dbe8f8','#1b304c'],
 ['active navigation','#ffffff','#2c496e'],
 ['hero helper text on the light end of its gradient','#dbe7fa','#274f78'],
 ['gold primary action','#493115','#ffdb9c']
];
test('key visual hierarchy pairs keep at least 4.5:1 text contrast',()=>{
 for(const [name,ink,paper] of pairs){
  for(const code of [ink,paper])if(code!=='#ffffff')assert.ok(css.includes(code),name+': '+code+' no longer in stylesheet');
  const [light,dark]=[luminance(ink),luminance(paper)].sort((a,b)=>b-a);
  assert.ok((light+.05)/(dark+.05)>=4.5,name);
 }
});
