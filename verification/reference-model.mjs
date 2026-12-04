// Independent arithmetic oracle. No imports from calculator engine or its rule registries.
// 2026 reference inputs transcribed separately; model-only constants require statutory corroboration.
const positive=x=>Math.max(0,x);
const cents=x=>Math.round((x+1e-9)*100)/100;
const downHalf=x=>Math.floor(x*100+0.5-1e-7)/100;
const bands=(x,thresholds,rates)=>{let t=x*rates[0]/10000;for(let i=0;i<thresholds.length;i++)t+=positive(x-thresholds[i])*(rates[i+1]-rates[i])/10000;return t;};
const uk=(x,b=[37700,125140],r=[2000,4000,4500])=>bands(positive(x-Math.ceil(positive(12570-positive(x-100000)/2))),b,r);
const us=x=>bands(positive(x-16100),[12400,50400,105700,201775,256225,640600],[1000,1200,2200,2400,3200,3500,3700]);
const ca=(x,n=x)=>positive(cents(bands(x,[58523,117045,181440,258482],[1400,2050,2600,2900,3300]))-cents((16452-cents(1623*Math.min(1,positive(n-181440)/77042)))*.14));
const au=x=>positive(cents(bands(x,[18200,45000,135000,190000],[0,1500,3000,3700,4500]))-positive(x<=37500?700:x<=45000?700-cents((x-37500)*.05):325-cents((x-45000)*.015)));
const sg=x=>bands(x,[20000,30000,40000,80000,120000,160000,200000,240000,280000,320000,500000,1000000],[0,200,350,700,1150,1500,1800,1900,1950,2000,2200,2300,2400]);
const de=x=>{x=Math.floor(x);if(x<=12348)return 0;if(x<=17799){const y=(x-12348)/10000;return Math.floor((914.51*y+1400)*y);}if(x<=69878){const z=(x-17799)/10000;return Math.floor((173.10*z+2397)*z+1034.87);}return Math.floor(x<=277825?.42*x-11135.63:.45*x-19470.38);};
// Limit independent India samples to ordinary wages below surcharge threshold.
const india=x=>{const t=Math.round(positive(x-75000)/10)*10;if(t>5000000)throw Error("Reference scope excludes surcharge");const raw=bands(t,[400000,800000,1200000,1600000,2000000,2400000],[0,500,1000,1500,2000,2500,3000]);const after=t<=1200000?positive(raw-60000):Math.min(raw,t-1200000);return Math.round(Math.floor(after*1.04+1e-8)/10)*10;};
export const provincial=Object.freeze({
"CA-AB":[[61200,154259,185111,246813,370220],[800,1000,1200,1300,1400,1500]],
"CA-BC":[[50363,100728,115648,140430,190405,265545],[560,770,1050,1229,1470,1680,2050]],
"CA-MB":[[47564,101200],[1080,1275,1740]],
"CA-NB":[[52333,104666,193861],[940,1400,1600,1950]],
"CA-NL":[[44678,89354,159528,223340,285319,570638,1141275],[870,1450,1580,1780,1980,2080,2130,2180]],
"CA-NT":[[53003,106009,172346],[590,860,1220,1405]],
"CA-NS":[[30995,61991,97417,157124],[879,1495,1667,1750,2100]],
"CA-NU":[[55801,111602,181439],[400,700,900,1150]],
"CA-ON":[[53891,107785,150000,220000],[505,915,1116,1216,1316]],
"CA-PE":[[33928,65820,106890,142520,200000],[950,1347,1660,1762,1900,2000]],
"CA-SK":[[54532,155805],[1050,1250,1450]],
"CA-YT":[[58523,117045,181440,500000],[640,900,1090,1280,1500]],
"US-PA":[[],[307]],"US-IL":[[],[495]],"US-TX":[[],[0]]
});
export const indirect=Object.freeze({GB:2000,DE:1900,AU:1000,SG:900,AE:500,"CA-AB":500,"CA-ON":1300,"CA-NS":1400,"CA-NB":1500,"CA-NL":1500,"CA-PE":1500,"US-TX":625});
export const corporate=Object.freeze({US:2100,CA:1500,DE:1500,SG:1700});
export function reference(mode,id,values,priceMode){
 const [x,y,z]=values.map(Number);
 if(!values.every(v=>/^\d+(?:\.\d{1,2})?$/.test(v)))throw Error("Invalid oracle amount");
 if(mode==="indirect"){const rate=indirect[id];if(rate===undefined)throw Error("Unknown indirect scope");const tax=cents(priceMode==="inclusive"?x*rate/(10000+rate):x*rate/10000);return {tax,base:priceMode==="inclusive"?cents(x-tax):x,net:priceMode==="inclusive"?x:cents(x+tax)};}
 if(mode==="corporate")return {tax:cents(x*corporate[id]/10000),base:x};
 if(mode==="regional"){const b=provincial[id];return {tax:cents(b?bands(x,...b):id==="GB-SCT"?uk(x,[3967,16956,31092,62430,125140],[1900,2000,2100,4200,4500,4800]):id==="GB-RUK"?uk(x):NaN),base:x};}
 const income={GB:uk,US:us,CA:ca,AU:au,SG:sg,DE:de,IN:india,AE:()=>0};
 if(mode==="income")return {tax:id==="GB"?downHalf(uk(x)):cents(income[id](x,y)),base:x};
 if(mode!=="salary")throw Error("Unknown oracle mode");
 let base=x,tax=0,contributions=0;
 if(id==="GB"){base=x*12;tax=downHalf(uk(base));contributions=12*(downHalf(positive(Math.min(x,4189)-1048)*.08)+downHalf(positive(x-4189)*.02));}
 else if(id==="US"){tax=cents(us(x));contributions=cents(Math.min(x,184500)*.062)+cents(x*.0145)+cents(positive(x-200000)*.009);}
 else if(id==="CA"){const pensionable=positive(Math.min(x,74600)-3500),cpp=cents(pensionable*.0595),extra=cents(pensionable*.01),cpp2=cents(positive(Math.min(x,85000)-74600)*.04),ei=cents(Math.min(x,68900)*.0163),adjusted=x-extra-cpp2,baseCpp=cpp-extra;contributions=cpp+cpp2+ei;tax=positive(ca(adjusted)-cents((baseCpp+ei+Math.min(x,1501))*.14))+positive(cents(bands(adjusted,...provincial["CA-AB"]))-cents((22769+baseCpp+ei)*.08));}
 else if(id==="AU"){tax=au(x);contributions=cents(x*.02);}
 else if(id==="IN"){tax=india(x);contributions=cents(y*.12)*12+z;}
 else if(id==="SG"){base=x*12;contributions=Math.floor(Math.min(x,8000)*.20)*12;tax=cents(sg(positive(base-contributions-1000)));}
 else if(id==="DE"){base=x*12;const ordinary=de(y),sol=Math.min(ordinary*.055,positive(ordinary-20350)*.119);tax=ordinary+Math.floor(sol*100+1e-8)/100;contributions=12*(cents(x*.093)+cents(x*.013)+cents(Math.min(x,5812.5)*(14.6+z)/200)+cents(Math.min(x,5812.5)*.024));}
 else if(id==="AE"){base=x*12;contributions=(y<=16000?5.25:10.50)*12;}
 else throw Error("Unknown salary scope");
 return {base,tax:cents(tax),contributions:cents(contributions),net:cents(base-tax-contributions)};
}
