// Extract only a narrowly defined official publication format; all observations are candidates.
const normalize=s=>s.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;|&#160;|&#xA0;/gi,' ').replace(/&amp;/gi,'&').replace(/[\u200B\uFEFF\u00AD]/g,'').replace(/\s+/g,' ').trim();
export function extractSsaWageBase(html){
 if(typeof html!=='string'||html.length>2*1024*1024)throw Error('Invalid source body');
 const text=normalize(html);
 const base=[...text.matchAll(/For earnings in (\d{4}), this base is\s*\$([\d,]+)\b/g)];
 const rate=[...text.matchAll(/tax rate\s+for wages paid in (\d{4}) is set by statute at ([\d.]+) percent for employees and employers/g)];
 if(base.length!==1||rate.length!==1||base[0][1]!==rate[0][1])throw Error('SSA narrative format changed or conflicting');
 const year=Number(base[0][1]),cap=Number(base[0][2].replaceAll(',','')),basisPoints=Number(rate[0][2])*100;
 if(year<2000||year>2100||!Number.isSafeInteger(cap)||cap<=0||cap>1e7||!Number.isSafeInteger(basisPoints)||basisPoints<0||basisPoints>10000)throw Error('Invalid SSA values');
 const matches=[];
 for(const row of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)){
  const cells=[...row[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(m=>normalize(m[1]));
  if(cells[0]===String(year)&&cells.length===2&&/^\$?[\d,]+$/.test(cells[1]))matches.push(Number(cells[1].replace(/[$,]/g,'')));
 }
 if(matches.length!==1||matches[0]!==cap)throw Error('SSA table and narrative disagree');
 return {jurisdiction:'US',component:'oasdi',taxYear:String(year),effectiveFrom:year+'-01-01',effectiveUntil:(year+1)+'-01-01',parameters:{annualWageBase:cap,employeeRateBasisPoints:basisPoints},status:'candidate',legalStatus:'review_required',automaticActivation:false};
}
function tables(html){const visible=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ').replace(/<!--[\s\S]*?-->/g,' ');return [...visible.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)].map(table=>[...table[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(row=>[...row[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(cell=>normalize(cell[1]).replace(/&pound;|&#163;/g,'£'))));}
export function extractUkNi(html,year){
 if(typeof html!=='string'||html.length>2*1024*1024||!Number.isInteger(year)||year<2020||year>2100)throw Error('Invalid HMRC source');
 if(!normalize(html).includes('Rates and thresholds for employers '+year+' to '+(year+1)))throw Error('HMRC period mismatch');
 const all=tables(html);
 const threshold=all.filter(t=>t.some(r=>r[0]==='Primary threshold')&&t.some(r=>r[0]==='Upper earnings limit'));
 const employee=all.filter(t=>t.some(r=>r[0]==='National Insurance category letter'&&r.some(x=>x.includes('Earnings above primary threshold'))));
 if(threshold.length!==1||employee.length!==1)throw Error('Ambiguous HMRC tables');
 const monthly=label=>{const rows=threshold[0].filter(r=>r[0]===label);if(rows.length!==1)throw Error('Ambiguous threshold');const m=[...rows[0].slice(1).join(' ').matchAll(/£([\d,]+) per month/g)];if(m.length!==1)throw Error('Missing monthly threshold');return Number(m[0][1].replaceAll(',',''));};
 const row=employee[0].filter(r=>r[0]==='A');if(row.length!==1||row[0].length!==4||row[0][1]!=='0%')throw Error('Unsupported NI category A');
 const rate=v=>{if(!/^\d+(?:\.\d{1,2})?%$/.test(v))throw Error('Invalid percentage');const b=Math.round(parseFloat(v)*100);if(b<0||b>10000)throw Error('Invalid rate');return b;};
 const monthlyLower=monthly('Primary threshold'),monthlyUpper=monthly('Upper earnings limit');if(monthlyLower<=0||monthlyUpper<=monthlyLower||monthlyUpper>1e6)throw Error('Invalid thresholds');
 return {jurisdiction:'GB',component:'ni',taxYear:String(year),effectiveFrom:year+'-04-06',effectiveUntil:(year+1)+'-04-06',parameters:{monthlyLower,monthlyUpper,mainRateBasisPoints:rate(row[0][2]),upperRateBasisPoints:rate(row[0][3])},status:'candidate',legalStatus:'review_required',automaticActivation:false};
}
// CRA publishes contiguous cent-denominated income bands, including the final unlimited band.
const craRegions={'Federal':'CA','Alberta':'CA-AB','British Columbia':'CA-BC','Manitoba':'CA-MB','New Brunswick':'CA-NB','Newfoundland and Labrador':'CA-NL','Northwest Territories':'CA-NT','Nova Scotia':'CA-NS','Nunavut':'CA-NU','Ontario':'CA-ON','Prince Edward Island':'CA-PE','Saskatchewan':'CA-SK','Yukon':'CA-YT'};
export function extractCraBrackets(html){
 if(typeof html!=='string'||html.length>2*1024*1024)throw Error('Invalid CRA source');
 const years=[...normalize(html).matchAll(/Current year tax rates and income brackets \((\d{4})\)/g)].map(m=>Number(m[1]));
 const distinct=[...new Set(years)];if(distinct.length!==1||distinct[0]<2020||distinct[0]>2100)throw Error('Ambiguous CRA tax year');
 const year=distinct[0],candidates=[],seen=new Set();
 for(const match of html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)){
  const caption=match[1].match(/<caption\b[^>]*>([\s\S]*?)<\/caption>/i);
  if(!caption)continue;
  const label=normalize(caption[1]).match(/^(.+?) rate:\s*(\d{4})$/);
  if(!label||!Object.hasOwn(craRegions,label[1]))continue;
  if(Number(label[2])!==year||seen.has(label[1]))throw Error('Duplicate or conflicting CRA period');
  const rows=tables(match[0])[0].filter(r=>r.length===3&&r[0].startsWith('$'));
  const minor=v=>{if(!/^\$\d{1,3}(?:,\d{3})*(?:\.\d{2})?$|^\$\d+(?:\.\d{2})?$/.test(v))throw Error('Invalid CRA amount');const n=Number(v.replace(/[$,]/g,''));if(!Number.isFinite(n)||n<0||n>1e9)throw Error('CRA amount out of range');return Math.round(n*100);};
  let lower=0;const bounds=[],rates=[];
  for(let i=0;i<rows.length;i++){const [from,to,rate]=rows[i];if(minor(from)!==lower||!/^\d{1,2}(?:\.\d{1,2})?%$/.test(rate))throw Error('CRA bracket gap or invalid rate');const bp=Math.round(parseFloat(rate)*100);if(bp>10000)throw Error('Invalid CRA rate');rates.push(bp);if(i===rows.length-1){if(to.toLowerCase()!=='unlimited')throw Error('Missing open final CRA band');}else{const upper=minor(to);if(upper<lower||upper%100!==0)throw Error('Invalid CRA threshold');bounds.push(upper/100);lower=upper+1;}}
  if(rows.length<2||rows.length>20||rates.length!==bounds.length+1)throw Error('Incomplete CRA bands');
  seen.add(label[1]);candidates.push({jurisdiction:craRegions[label[1]],component:label[1]==='Federal'?'national-assessment':'regional-income-tax',taxYear:String(year),effectiveFrom:year+'-01-01',effectiveUntil:(year+1)+'-01-01',parameters:{bounds,rates},status:'candidate',legalStatus:'review_required',automaticActivation:false});
 }
 if(seen.size!==Object.keys(craRegions).length)throw Error('Incomplete CRA coverage; Quebec requires separate authority');
 return {jurisdiction:'CA',component:'income-tax-bands',taxYear:String(year),candidates,status:'candidate',legalStatus:'review_required',automaticActivation:false};
}
// Revenu Québec publishes each taxation year under a separate heading.
export function extractQuebecBrackets(html){
 if(typeof html!=='string'||html.length>2*1024*1024)throw Error('Invalid Quebec source');
 const headings=[...html.matchAll(/<h[2-4]\b[^>]*>([\s\S]*?)<\/h[2-4]>/gi)];
 const results=[],seen=new Set();
 const amount=s=>{if(!/^\$\d{1,3}(?:,\d{3})*$|^\$\d+$/.test(s))throw Error('Invalid Quebec amount');const n=Number(s.replace(/[$,]/g,''));if(!Number.isSafeInteger(n)||n<=0||n>1e9)throw Error('Invalid threshold');return n;};
 for(let i=0;i<headings.length;i++){
  const h=headings[i],m=normalize(h[1]).match(/^Income tax rates for (\d{4})$/i);if(!m)continue;
  const year=Number(m[1]);if(year<2020||year>2100||seen.has(year))throw Error('Invalid or repeated Quebec period');
  const section=html.slice(h.index+h[0].length,headings[i+1]?.index??html.length),ts=tables(section).filter(t=>t.some(r=>r.length===2&&r[0]==='Taxable income'&&r[1]==='Rate'));
  if(ts.length!==1)throw Error('Missing or ambiguous Quebec table');
  const rows=ts[0].filter(r=>!(r[0]==='Taxable income'&&r[1]==='Rate'));
  if(rows.length<2||rows.length>20||rows.some(r=>r.length!==2))throw Error('Unsupported Quebec table');
  const bounds=[],rates=[];
  for(let j=0;j<rows.length;j++){
   const [label,rate]=rows[j];if(!/^\d{1,2}(?:\.\d{1,2})?%$/.test(rate))throw Error('Invalid Quebec rate');
   rates.push(Math.round(parseFloat(rate)*100));
   if(j===0){const a=label.match(/^(\$[\d,]+) or less$/);if(!a)throw Error('Invalid first band');bounds.push(amount(a[1]));}
   else if(j===rows.length-1){const a=label.match(/^More than (\$[\d,]+)$/);if(!a||amount(a[1])!==bounds.at(-1))throw Error('Invalid final band');}
   else{const a=label.match(/^More than (\$[\d,]+) but not more than (\$[\d,]+)$/);if(!a||amount(a[1])!==bounds.at(-1)||amount(a[2])<=bounds.at(-1))throw Error('Quebec bracket gap or overlap');bounds.push(amount(a[2]));}
  }
  seen.add(year);results.push({jurisdiction:'CA-QC',component:'regional-income-tax',taxYear:String(year),effectiveFrom:year+'-01-01',effectiveUntil:(year+1)+'-01-01',parameters:{bounds,rates},status:'candidate',legalStatus:'review_required',automaticActivation:false});
 }
 if(!results.length)throw Error('No recognized Quebec periods');
 return {jurisdiction:'CA-QC',component:'income-tax-bands',candidates:results.sort((a,b)=>b.taxYear.localeCompare(a.taxYear)),status:'candidate',legalStatus:'review_required',automaticActivation:false};
}
// IRAS expresses each resident bracket as a cumulative amount followed by the next band.
// The assessment year is distinct from the year income is earned; never infer an end date.
export function extractIrasResidentBrackets(html){
 if(typeof html!=='string'||html.length>2*1024*1024)throw Error('Invalid IRAS source');
 const headings=[...html.matchAll(/<h[2-6]\b[^>]*>([\s\S]*?)<\/h[2-6]>/gi)];
 const hits=headings.filter(h=>/^From YA \d{4} onwards$/.test(normalize(h[1])));
 if(hits.length!==1)throw Error('Ambiguous IRAS assessment period');
 const h=hits[0],year=Number(normalize(h[1]).match(/\d{4}/)[0]);
 if(year<2000||year>2100)throw Error('Invalid assessment year');
 const end=headings.find(x=>x.index>h.index)?.index??html.length;
 const ts=tables(html.slice(h.index+h[0].length,end)).filter(t=>t.some(row=>row.length===3&&row[0]==='Chargeable Income'&&row[1]==='Income Tax Rate (%)'&&row[2]==='Gross Tax Payable ($)'));
 if(ts.length!==1)throw Error('Ambiguous IRAS resident table');
 const rows=ts[0].filter(row=>row[0]!=='Chargeable Income');
 if(rows.length<2||rows.length>30||rows.some(row=>row.length!==3))throw Error('Incomplete IRAS bands');
 const amt=s=>{if(!/^\d{1,3}(?:,\d{3})*$|^\d+$/.test(s))throw Error('Invalid amount');const n=Number(s.replaceAll(',',''));if(!Number.isSafeInteger(n)||n<0||n>1e9)throw Error('Amount out of range');return n;};
 const rate=s=>{if(!/^\d{1,3}(?:\.\d{1,2})?$/.test(s))throw Error('Invalid IRAS rate');const v=Math.round(Number(s)*100);if(v>10000)throw Error('Rate out of range');return v;};
 const bounds=[],rates=[];let cap=0,tax=0n;
 for(let i=0;i<rows.length;i++){
  const [income,rateCell,taxCell]=rows[i],last=i===rows.length-1;
  const m=income.match(last?/^First \$([\d,]+) In excess of \$([\d,]+)$/:/^First \$([\d,]+) Next \$([\d,]+)$/);
  if(!m)throw Error('Unrecognized IRAS band');
  const first=amt(m[1]),next=amt(m[2]),rs=rateCell.split(/\s+/),xs=taxCell.split(/\s+/);
  if(rs.length!==2||xs.length!==(last?1:2))throw Error('Unrecognized IRAS rate or tax cell');
  if(i===0){if(last||!first)throw Error('Invalid first band');const bp=rate(rs[0]);cap=first;tax=BigInt(cap)*BigInt(bp);bounds.push(cap);rates.push(bp);}
  else if(rs[0]!=='-'||first!==cap)throw Error('IRAS bracket gap or overlap');
  if(BigInt(amt(xs[0]))*10000n!==tax)throw Error('IRAS cumulative tax mismatch');
  const bp=rate(rs[1]);rates.push(bp);
  if(last){if(next!==cap)throw Error('Invalid open band');}
  else{if(!next||cap+next>1e9)throw Error('Invalid band width');const increment=BigInt(next)*BigInt(bp);if(BigInt(amt(xs[1]))*10000n!==increment)throw Error('IRAS band tax mismatch');tax+=increment;cap+=next;bounds.push(cap);}
 }
 return {jurisdiction:'SG',component:'national-assessment',assessmentYearFrom:String(year),parameters:{bounds,rates},scope:'resident-gross-tax-before-rebates',status:'candidate',legalStatus:'review_required',automaticActivation:false};
}
// GOV.UK's headline table uses income before the standard allowance, with the top
// threshold shown at the zero-allowance point. Keep the candidate scoped to RUK.
export function extractUkIncomeBands(html){
 if(typeof html!=='string'||html.length>2*1024*1024)throw Error('Invalid UK source');
 const text=normalize(html).replace(/&pound;|&#163;/g,'£');
 const unique=re=>{const rows=[...text.matchAll(re)];if(rows.length!==1)throw Error('Ambiguous UK narrative');return rows[0];};
 const period=unique(/The current tax year is from 6 April (\d{4}) to 5 April (\d{4})\./g);
 const year=Number(period[1]);if(year<2020||year>2100||Number(period[2])!==year+1)throw Error('Invalid UK period');
 const pounds=v=>{if(!/^(?:\d{1,3}(?:,\d{3})*|\d+)$/.test(v))throw Error('Invalid UK amount');const n=Number(v.replaceAll(',',''));if(!Number.isSafeInteger(n)||n<0||n>1e9)throw Error('Invalid UK amount');return n;};
 const a=pounds(unique(/The standard Personal Allowance is £([\d,]+),/g)[1]);
 const taper=unique(/Your personal allowance goes down by £([\d,]+) for every £([\d,]+) that your adjusted net income is above £([\d,]+)\. This means your allowance is zero if your income is £([\d,]+) or above\./g);
 const [reduction,step,start,zero]=taper.slice(1).map(pounds);
 if(!a||reduction!==1||step<1||step>100||start<a||start+a*step!==zero)throw Error('Unsupported UK taper');
 // GOV.UK may render repeated responsive tables. Accept only identical normalized tables;
 // do not select one of two conflicting versions or guess missing cells.
 const all=tables(html).map(t=>t.map(row=>row.map(c=>c.replace(/[\u200B\uFEFF]/g,'').replace(/\s+/g,' ').trim())));
 const matches=all.filter(t=>t.some(row=>row.join('|').toLowerCase()==='band|taxable income|tax rate'));
 const ts=[...new Map(matches.map(t=>[JSON.stringify(t),t])).values()];
 if(ts.length!==1)throw Error('Ambiguous UK income table; matches='+matches.length+', distinct='+ts.length+', headers='+all.map(t=>(t[0]||[]).join('|')).join(';').slice(0,100));
 const row=label=>{const matches=ts[0].filter(r=>r[0]===label);if(matches.length!==1||matches[0].length!==3)throw Error('Missing UK band');return matches[0];};
 const match=(s,re)=>{const m=s.match(re);if(!m)throw Error('Invalid UK income band');return m.slice(1).map(pounds);};
 const allowance=row('Personal Allowance'),basic=row('Basic rate'),higher=row('Higher rate'),additional=row('Additional rate');
 if(ts[0].length!==5||allowance[2]!=='0%'||match(allowance[1],/^Up to £([\d,]+)$/i)[0]!==a)throw Error('Unsupported UK band structure');
 const [low,top]=match(basic[1],/^£([\d,]+) to £([\d,]+)$/);
 const [next,last]=match(higher[1],/^£([\d,]+) to £([\d,]+)$/);
 if(low!==a+1||top<low||next!==top+1||last<next||last!==zero||match(additional[1],/^over £([\d,]+)$/i)[0]!==last)throw Error('Inconsistent UK thresholds');
 const rates=[basic,higher,additional].map(r=>{if(!/^\d{1,2}(?:\.\d{1,2})?%$/.test(r[2]))throw Error('Invalid UK rate');return Math.round(parseFloat(r[2])*100);});
 return {jurisdiction:'GB-RUK',component:'regional-income-tax',taxYear:String(year),effectiveFrom:year+'-04-06',effectiveUntil:(year+1)+'-04-06',parameters:{bounds:[top-a,last],rates,allowance:{base:a,taperStart:start,taperDivisor:step}},scope:'ordinary-income-england-wales-northern-ireland',status:'candidate',legalStatus:'review_required',automaticActivation:false};
}
// Scotland's current-rates publication is separate from the proposed budget tables.
// The displayed thresholds include the standard allowance except at the top band.
export function extractScottishIncomeBands(html){
 if(typeof html!=='string'||html.length>2*1024*1024)throw Error('Invalid Scottish source');
 const text=normalize(html).replace(/&pound;|&#163;/g,'£');
 const m=[...text.matchAll(/The table shows the (\d{4}) to (\d{4}) Scottish Income Tax rates you pay in each band if you have a standard Personal Allowance of £([\d,]+)\./g)];
 if(m.length!==1||Number(m[0][2])!==Number(m[0][1])+1)throw Error('Ambiguous Scottish period');
 const year=Number(m[0][1]);if(year<2020||year>2100)throw Error('Invalid Scottish year');
 const amount=v=>{if(!/^(?:\d{1,3}(?:,\d{3})*|\d+)$/.test(v))throw Error('Invalid Scottish amount');const n=Number(v.replaceAll(',',''));if(!Number.isSafeInteger(n)||n<0||n>1e9)throw Error('Invalid Scottish amount');return n;};
 const allowance=amount(m[0][3]);
 const tops=[...text.matchAll(/if you earn over £([\d,]+)\./g)];if(tops.length!==1)throw Error('Missing Scottish allowance exhaustion point');
 const top=amount(tops[0][1]);
 const clean=s=>s.replace(/[\u200B\uFEFF]/g,'').replace(/&nbsp;|&#160;/gi,' ').replace(/\s+/g,' ').trim();
 const expected=['Personal Allowance','Starter rate','Basic rate','Intermediate rate','Higher rate','Advanced rate','Top rate'];
 const matches=tables(html).map(t=>t.map(r=>r.map(clean))).flatMap(t=>{
 const header=t[0]||[],validHeader=header.length===2||header.length===3;
 if(!validHeader||header.at(-2).toLowerCase()!=="taxable income"||header.at(-1).toLowerCase()!=="scottish tax rate")return [];
 const rows=t.slice(1);
 if(rows.length!==expected.length||!rows.every((r,i)=>r.length===3&&r[0].toLowerCase()===expected[i].toLowerCase()))return [];
 return [rows];
 });
 const ts=[...new Map(matches.map(t=>[JSON.stringify(t),t])).values()];
 if(ts.length!==1)throw Error("Ambiguous Scottish table");
 const rows=ts[0],names=expected;
 if(rows.some((r,i)=>r.length!==3||r[0]!==names[i]))throw Error('Unsupported Scottish band structure');
 const first=rows[0][1].match(/^Up to £([\d,]+)$/i);
 if(!first||amount(first[1])!==allowance||rows[0][2]!=='0%'||allowance<=0)throw Error('Invalid Scottish allowance');
 let previous=allowance;const bounds=[],rates=[];
 for(let i=1;i<rows.length;i++){
  const [,label,rate]=rows[i];if(!/^\d{1,2}(?:\.\d{1,2})?%$/.test(rate))throw Error('Invalid Scottish rate');rates.push(Math.round(parseFloat(rate)*100));
  if(i===rows.length-1){const final=label.match(/^over £([\d,]+)$/i);if(!final||amount(final[1])!==previous||previous!==top)throw Error('Invalid Scottish top band');}
  else{const band=label.match(/^£([\d,]+) to £([\d,]+)$/);if(!band)throw Error('Invalid Scottish band');const from=amount(band[1]),to=amount(band[2]);if(from!==previous+1||to<from)throw Error('Scottish band gap');bounds.push(i===rows.length-2?to:to-allowance);previous=to;}
 }
 return {jurisdiction:'GB-SCT',component:'regional-income-tax',taxYear:String(year),effectiveFrom:year+'-04-06',effectiveUntil:(year+1)+'-04-06',parameters:{bounds,rates,allowanceBase:allowance,zeroAllowanceIncome:top},scope:'Scottish ordinary-income bands; taper requires separate evidence',status:'candidate',legalStatus:'review_required',automaticActivation:false};
}
// Annual CPP/EI maxima are separately published from pay-period withholding.
// Exact CRA table labels, contribution arithmetic and calendar year must agree.
export function extractCraPayroll(html){
 if(typeof html!=='string'||html.length>2*1024*1024)throw Error('Invalid CRA payroll source');
 const text=normalize(html),years=[...text.matchAll(/CPP contributions for (\d{4})\b/g)].map(x=>Number(x[1])),eiYears=[...text.matchAll(/EI premiums for (\d{4})\b/g)].map(x=>Number(x[1]));
 const uniqueYear=[...new Set(years)];if(uniqueYear.length!==1||uniqueYear[0]<2020||uniqueYear[0]>2100||eiYears.length===0||eiYears.some(y=>y!==uniqueYear[0]))throw Error('Missing or inconsistent CRA calendar year');
 const year=uniqueYear[0],ts=tables(html.replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/gi,''));
 const exact=label=>{const rows=ts.flatMap(t=>t.filter(r=>r[0]===label));if(rows.length!==1)throw Error('Missing or ambiguous CRA row '+label);return rows[0];};
 const cents=v=>{if(!/^(?:\d{1,3}(?:,\d{3})*|\d+)\.\d{2}$/.test(v))throw Error('Invalid CRA amount');const n=Number(v.replaceAll(',',''));if(!Number.isFinite(n)||n<0||n>1e9)throw Error('CRA amount exceeds limit');return Math.round(n*100);};
 const bp=v=>{if(!/^0\.\d{4}$/.test(v))throw Error('Invalid CRA rate');return Number(v.slice(2));};
 const base=exact('CPP base contribution'),enhanced=exact('First additional CPP contribution'),combined=exact('CPP contribution'),second=exact('Second additional CPP contribution'),ei=exact('Canada except QC');
 if([base,enhanced,combined].some(r=>r.length!==6)||second.length!==6||ei.length!==6)throw Error('Unexpected CRA table shape');
 const [ceiling,exemption,pensionable]=base.slice(1,4).map(cents);
 if(ceiling-exemption!==pensionable||ceiling<=exemption||[ceiling,exemption].some(x=>x%100))throw Error('Invalid CPP wage base');
 for(const r of [base,enhanced,combined]){if(r.slice(1,4).map(cents).some((x,i)=>x!==[ceiling,exemption,pensionable][i])||Math.round(pensionable*bp(r[4])/10000)!==cents(r[5]))throw Error('CPP maxima disagree with published rates');}
 const [lower,upper,span]=second.slice(1,4).map(cents);
 if(lower!==ceiling||upper<=lower||upper%100||upper-lower!==span||Math.round(span*bp(second[4])/10000)!==cents(second[5])||bp(base[4])+bp(enhanced[4])!==bp(combined[4]))throw Error('CPP2 maxima mismatch');
 const eiCeiling=cents(ei[1]),eiRate=bp(ei[2]);if(!eiCeiling||eiCeiling%100||Math.round(eiCeiling*eiRate/10000)!==cents(ei[4]))throw Error('EI maximum mismatch');
 return {jurisdiction:'CA',component:'cpp-ei',taxYear:String(year),effectiveFrom:year+'-01-01',effectiveUntil:(year+1)+'-01-01',parameters:{cppExemption:exemption/100,cppCeiling:ceiling/100,cpp2Ceiling:upper/100,cppRateBasisPoints:bp(combined[4]),cpp2RateBasisPoints:bp(second[4]),cppEnhancedRateBasisPoints:bp(enhanced[4]),eiCeiling:eiCeiling/100,eiRateBasisPoints:eiRate},scope:'Annual employee contributions outside Quebec; excludes pay-period rounding and exemptions',status:'candidate',legalStatus:'review_required',automaticActivation:false};
}
// Australian resident ordinary income schedule only. Never infer offsets or Medicare.
export function extractAtoResidentBands(html,year=2026){
 if(typeof html!=="string"||html.length>2*1024*1024||!Number.isInteger(year)||year<2024||year>2099)throw Error("Invalid ATO source");
 const clean=s=>normalize(s).replace(/&ndash;|&#8211;|&#x2013;/gi,"–").replace(/&dollar;|&#36;/gi,"$").replace(/[–—]/g,"-");
 const label="Resident tax rates "+year+"-"+String(year+1).slice(2);
 const candidates=[];
 for(const m of html.matchAll(/<table\b[^>]*>[\s\S]*?<\/table>/gi)){
  const caption=m[0].match(/<caption\b[^>]*>([\s\S]*?)<\/caption>/i);
  const headings=[...html.slice(0,m.index).matchAll(/<h[2-6]\b[^>]*>([\s\S]*?)<\/h[2-6]>/gi)];
  if(clean(caption?.[1]??headings.at(-1)?.[1]??"")!==label)continue;
  const t=tables(m[0])[0].map(row=>row.map(clean));
  if(t[0]?.join("|")!=="Taxable income|Tax on this income")throw Error("Unexpected ATO table header");
  candidates.push(t.slice(1));
 }
 const distinct=[...new Map(candidates.map(t=>[JSON.stringify(t),t])).values()];
 if(distinct.length!==1||distinct[0].length!==5)throw Error("Missing or ambiguous ATO resident table");
 const amount=v=>{if(!/^(?:0|[1-9]\d*|[1-9]\d{0,2}(?:,\d{3})+)$/.test(v))throw Error("Invalid ATO amount");const n=Number(v.replaceAll(",",""));if(!Number.isSafeInteger(n)||n>1e9)throw Error("ATO threshold out of bounds");return n;};
 const bounds=[],rates=[];let previous=0,accumulatedCents=0;
 for(const [i,row] of distinct[0].entries()){
  if(row.length!==2)throw Error("Invalid ATO row");const [range,formula]=row;
  if(i===0){const match=range.match(/^\$?0 - \$([\d,]+)$/);if(!match||formula!=="Nil")throw Error("Invalid ATO tax-free band");previous=amount(match[1]);if(previous<=0)throw Error("Invalid ATO threshold");bounds.push(previous);rates.push(0);continue;}
  const last=i===4,match=last?range.match(/^\$([\d,]+) and over$/):range.match(/^\$([\d,]+) - \$([\d,]+)$/);
  if(!match||amount(match[1])!==previous+1)throw Error("ATO band gap");
  const m=formula.match(/^(?:\$([\d,]+)(?:\.(\d{2}))? plus )?(\d{1,2}(?:\.\d{1,2})?)c for each \$1 over \$([\d,]+)$/);
  if(!m||amount(m[4])!==previous)throw Error("Invalid ATO rate formula");
  const base=m[1]===undefined?0:amount(m[1])*100+Number(m[2]??0),bp=Math.round(Number(m[3])*100);
  if(base!==accumulatedCents||bp<rates.at(-1)||bp>10000)throw Error("ATO cumulative tax mismatch");
  rates.push(bp);
  if(!last){const upper=amount(match[2]);if(upper<=previous)throw Error("Invalid ATO band width");const increment=(upper-previous)*bp;if(increment%100!==0)throw Error("ATO base requires rounding review");accumulatedCents+=increment/100;bounds.push(upper);previous=upper;}
 }
 return {jurisdiction:"AU",component:"resident-ordinary-income-bands",taxYear:String(year),effectiveFrom:year+"-07-01",effectiveUntil:(year+1)+"-07-01",parameters:{bounds,rates},scope:"Full-year residents with full tax-free threshold; excludes offsets, Medicare levy and surcharge",status:"candidate",legalStatus:"review_required",automaticActivation:false};
}
// HMRC historical tables: use explicit year columns, never copy the latest year backwards.
export function extractHmrcHistoricalOrdinaryIncome(html){
 if(typeof html!=="string"||html.length>2*1024*1024)throw Error("Invalid historical HMRC source");
 const clean=s=>s.replace(/[\u200B\uFEFF]/g,"").replace(/\s+/g," ").trim();
 const all=tables(html).map(t=>t.map(row=>row.map(clean)));
 const unique=ts=>[...new Map(ts.map(t=>[JSON.stringify(t),t])).values()];
 const allowances=unique(all.filter(t=>t[0]?.[0]==="Allowances"&&t.some(r=>r[0]==="Personal Allowance")&&t.some(r=>r[0]==="Income limit for Personal Allowance")&&t[0].slice(1).every(s=>/^\d{4} to \d{4}$/.test(s))));
 if(allowances.length!==1)throw Error("Ambiguous HMRC historical allowance table");
 const a=allowances[0],years=a[0].slice(1).map(s=>{const m=s.match(/^(\d{4}) to (\d{4})$/);if(+m[2]!==+m[1]+1||+m[1]<2023||+m[1]>2099)throw Error("Unsupported HMRC historical year");return +m[1];});
 if(years.length<2||years.length>10||new Set(years).size!==years.length)throw Error("Invalid historical year columns");
 if(!normalize(html).includes("The Personal Allowance goes down by £1 for every £2 of income above the £100,000 limit.".replaceAll("£","£"))&&!normalize(html).replace(/&pound;|&#163;/g,"£").includes("The Personal Allowance goes down by £1 for every £2 of income above the £100,000 limit."))throw Error("Missing explicit HMRC taper");
 const num=s=>{if(!/^£(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(s))throw Error("Invalid HMRC historical amount");const n=Number(s.slice(1).replaceAll(",",""));if(!Number.isSafeInteger(n)||n<0||n>1e9)throw Error("Historical amount out of range");return n;};
 const row=(t,label)=>{const hits=t.filter(r=>r[0]===label);if(hits.length!==1||hits[0].length!==t[0].length)throw Error("Missing or ambiguous historical row "+label);return hits[0];};
 const england=unique(all.filter(t=>t[0]?.[0]==="Band"&&t[0]?.[1]==="Rate"&&t.some(r=>r[0]==="Basic rate")&&t.some(r=>r[0]==="Higher rate")&&t.some(r=>r[0]==="Additional rate")&&t[0].slice(2).every(s=>/^Income after allowances \d{4} to \d{4}$/.test(s))));
 if(england.length!==1)throw Error("Ambiguous historical England table");
 const e=england[0],cols=e[0].slice(2).map(s=>Number(s.match(/\d{4}/)[0]));
 if(cols.length!==years.length||years.some(y=>!cols.includes(y))||new Set(cols).size!==cols.length)throw Error("HMRC historical year columns disagree");
 const pa=row(a,"Personal Allowance"),limit=row(a,"Income limit for Personal Allowance"),basic=row(e,"Basic rate"),higher=row(e,"Higher rate"),top=row(e,"Additional rate");
 const rate=s=>{if(!/^\d{1,2}%$/.test(s))throw Error("Invalid historical rate");return Number(s.slice(0,-1))*100;};
 const rates=[basic[1],higher[1],top[1]].map(rate);if(rates.some((v,i)=>i&&v<rates[i-1]))throw Error("Nonmonotonic historical rates");
 const candidates=years.map((year,i)=>{const j=cols.indexOf(year)+2,allowance=num(pa[i+1]),taperStart=num(limit[i+1]);const b=basic[j].match(/^Up to (£[\d,]+)$/),h=higher[j].match(/^(£[\d,]+) to (£[\d,]+)$/),z=top[j].match(/^Over (£[\d,]+)$/i);if(!b||!h||!z)throw Error("Unsupported HMRC historical bracket format");const lower=num(b[1]),upper=num(h[2]);if(num(h[1])!==lower+1||num(z[1])!==upper+1||upper!==taperStart+2*allowance||lower<=0||upper<=lower||taperStart!==100000)throw Error("Historical HMRC brackets or taper disagree");return {jurisdiction:"GB-RUK",component:"regional-income-tax",taxYear:String(year),effectiveFrom:year+"-04-06",effectiveUntil:(year+1)+"-04-06",parameters:{bounds:[lower,upper],rates,allowance:{base:allowance,taperStart,taperDivisor:2}},status:"candidate",legalStatus:"review_required",automaticActivation:false};});
 return {jurisdiction:"GB",component:"historical-ordinary-income",candidates,status:"candidate",legalStatus:"review_required",automaticActivation:false};
}
// CRA T4127 tables carry explicit years and separate base, enhanced, CPP2 and EI components.
export function extractCraFormulaPayroll(html,year=2026){
 if(typeof html!=="string"||html.length>2*1024*1024||!Number.isInteger(year)||year<2024||year>2099)throw Error("Invalid CRA formula source");
 const blocks=[...html.matchAll(/<table\b[^>]*>[\s\S]*?<\/table>/gi)];
 const get=(title,label,width)=>{const hits=blocks.filter(b=>{const caption=b[0].match(/<caption\b[^>]*>([\s\S]*?)<\/caption>/i);return caption&&normalize(caption[1]).replace(/^Table \d+\.\d+\s*/,"")===title;});if(hits.length!==1)throw Error("Missing or ambiguous CRA formula table "+title);const rows=tables(hits[0][0])[0].filter(r=>r[0]===label);if(rows.length!==1||rows[0].length!==width)throw Error("Unexpected CRA formula row "+title);return rows[0].slice(1);};
 const cpp="CPP (Canada except QC)",name="Canada Pension Plan / Quebec Pension Plan "+year;
 const total=get(name+" contribution rates and amounts",cpp,7),base=get("Base "+name+" rates and amounts",cpp,4),extra=get("First additional "+name+" rates and amounts",cpp,4),second=get("Second additional "+name+" rates and amounts",cpp,6),ei=get("Employment Insurance "+year+" rates and amounts","Canada except QC",6);
 const cents=v=>{if(!/^(?:\d{1,3}(?:,\d{3})*|\d+)\.\d{2}$/.test(v))throw Error("Invalid CRA amount");const n=Number(v.replaceAll(",",""));if(!Number.isFinite(n)||n<0||n>1e9)throw Error("CRA amount out of bounds");return Math.round(n*100);};
 const rate=v=>{if(!/^0\.\d{4}$/.test(v))throw Error("Invalid CRA rate");return Number(v.slice(2));};
 const [cap,exemption,span]=total.slice(0,3).map(cents),p=rate(total[3]),baseRate=rate(base[1]),extraRate=rate(extra[1]),secondCap=cents(second[1]),secondRate=rate(second[3]),eiCap=cents(ei[0]),eiRate=rate(ei[1]);
 const matches=(width,bp,value)=>Math.round(width*bp/10000)===cents(value);
 if(cap-exemption!==span||exemption>=cap||[cap,exemption,secondCap,eiCap].some(x=>x%100)||cents(base[0])!==cap||cents(extra[0])!==cap||cents(second[0])!==cap||secondCap<=cap||cents(second[2])!==secondCap-cap||baseRate+extraRate!==p||!matches(span,p,total[4])||!matches(span,baseRate,base[2])||!matches(span,extraRate,extra[2])||!matches(secondCap-cap,secondRate,second[4])||!matches(eiCap,eiRate,ei[3]))throw Error("CRA formula contribution maxima disagree");
 return {jurisdiction:"CA",component:"cpp-ei",taxYear:String(year),effectiveFrom:year+"-01-01",effectiveUntil:(year+1)+"-01-01",parameters:{cppExemption:exemption/100,cppCeiling:cap/100,cpp2Ceiling:secondCap/100,cppRateBasisPoints:p,cpp2RateBasisPoints:secondRate,cppEnhancedRateBasisPoints:extraRate,eiCeiling:eiCap/100,eiRateBasisPoints:eiRate},scope:"Annual employee contributions outside Quebec; excludes pay-period rounding and exemptions",status:"candidate",legalStatus:"review_required",automaticActivation:false};
}

export function extractSsa2026FactSheet(html){
 const text=normalize(html);if(!text.includes("2026 SOCIAL SECURITY CHANGES"))throw Error("Missing SSA 2026 heading");
 const candidates=tables(html).filter(t=>t.some(r=>r[0]==="Social Security (OASDI only)"));
 const rows=candidates.flatMap(t=>{const header=t.find(r=>r.length===3&&r[1]==="2025"&&r[2]==="2026");return header?t.filter(r=>r[0]==="Social Security (OASDI only)"&&r.length===3):[];});
 const rate=[...text.matchAll(/Social Security portion \(OASDI\) is ([\d.]+) percent on earnings up to the applicable taxable maximum amount/g)];
 if(rows.length!==1||rate.length!==1||!/^\$[\d,]+$/.test(rows[0][2]))throw Error("Missing or ambiguous SSA dated table");
 const annualWageBase=Number(rows[0][2].replace(/[$,]/g,"")),employeeRateBasisPoints=Number(rate[0][1])*100;
 if(!Number.isSafeInteger(annualWageBase)||annualWageBase<=0||annualWageBase>1e7||!Number.isSafeInteger(employeeRateBasisPoints)||employeeRateBasisPoints<0||employeeRateBasisPoints>10000)throw Error("Invalid SSA dated parameters");
 return {jurisdiction:"US",component:"oasdi",taxYear:"2026",effectiveFrom:"2026-01-01",effectiveUntil:"2027-01-01",parameters:{annualWageBase,employeeRateBasisPoints},status:"candidate",legalStatus:"review_required",automaticActivation:false};
}
export function extractScottishEmployerBands(html){
 const text=normalize(html).replace(/&pound;|&#163;/g,"£");if(!text.includes("Rates and thresholds for employers 2026 to 2027")||!text.includes("6 April 2026 to 5 April 2027"))throw Error("Scottish employer period mismatch");
 const names=["Starter tax rate","Basic tax rate","Intermediate tax rate","Higher tax rate","Advanced tax rate","Top tax rate"];
 const ts=[...new Map(tables(html).filter(t=>t.length===7&&["PAYE (Pay As You Earn) tax rate","PAYE tax rate"].includes(t[0]?.[0]?.replace(/\s+/g," ").trim())&&t.slice(1).every((r,i)=>r.length===3&&r[0].replace(/\s+/g," ").toLowerCase()===names[i].toLowerCase())).map(t=>[JSON.stringify(t.slice(1)),t])).values()];
 if(ts.length!==1)throw Error("Ambiguous Scottish employer table");
 const num=v=>{if(!/^\d[\d,]*$/.test(v))throw Error("Invalid Scottish employer bound");const n=Number(v.replaceAll(",",""));if(!Number.isSafeInteger(n)||n<=0||n>1e9)throw Error("Invalid Scottish employer bound");return n;};
 const bounds=[],rates=[];let last=0;for(const [i,r] of ts[0].slice(1).entries()){const rate=r[1].match(/^(\d{1,2}(?:\.\d{1,2})?)%$/);if(!rate)throw Error("Invalid Scottish employer rate");rates.push(Math.round(Number(rate[1])*100));if(i===0){const m=r[2].match(/^Up to £([\d,]+)$/);if(!m)throw Error("Invalid first band");last=num(m[1]);bounds.push(last);}else if(i===5){const m=r[2].match(/^Above £([\d,]+)$/);if(!m||num(m[1])!==last)throw Error("Invalid top band");}else{const m=r[2].match(/^From £([\d,]+) to £([\d,]+)$/);if(!m||num(m[1])!==last+1||num(m[2])<=last)throw Error("Noncontiguous Scottish employer bands");last=num(m[2]);bounds.push(last);}}
 const allowance=[...new Set([...text.matchAll(/standard employee personal allowance for the 2026 to 2027 tax year is: £[\d,]+ per week £[\d,]+ per month £([\d,]+) per year/g)].map(m=>num(m[1])))];if(allowance.length!==1)throw Error("Ambiguous annual allowance");
 return {jurisdiction:"GB-SCT",component:"regional-paye-bands",taxYear:"2026",effectiveFrom:"2026-04-06",effectiveUntil:"2027-04-06",parameters:{bounds,rates,allowanceBase:allowance[0]},status:"candidate",legalStatus:"review_required",automaticActivation:false,scope:"PAYE ordinary-income thresholds above allowance; allowance exhaustion and taper require separate evidence"};
}

// Historical HMRC tables give the income-after-allowances bands and taper in the same publication.
export function extractScottishHistorical2026(html){
 const ordinary=extractHmrcHistoricalOrdinaryIncome(html),base=ordinary.candidates.find(c=>c.effectiveFrom==="2026-04-06"&&c.effectiveUntil==="2027-04-06");if(!base)throw Error("Scottish historical allowance period missing");
 const tablesWithStarter=tables(html).filter(t=>t[0]?.[0]==="Band"&&t[0]?.[1]==="Rate"&&t[0].includes("Income after allowances 2026 to 2027")&&t.some(r=>r[0]==="Starter rate"));
 if(tablesWithStarter.length!==1)throw Error("Ambiguous Scottish historical table");
 const t=tablesWithStarter[0],col=t[0].indexOf("Income after allowances 2026 to 2027");
 const labels=[/^Starter rate$/,/^Basic rate$/,/^Intermediate rate$/,/^Higher rate for tax year 2026 to 2027$/,/^Advanced rate for tax years up to and including 2026 to 2027$/,/^Top rate for tax years up to and including 2026 to 2027$/];
 const num=s=>{if(!/^\d[\d,]*$/.test(s))throw Error("Invalid Scottish historical bound");const n=Number(s.replaceAll(",",""));if(!Number.isSafeInteger(n)||n<=0||n>1e9)throw Error("Invalid Scottish historical bound");return n;};
 const bounds=[],rates=[];let last=0;
 for(const [i,label] of labels.entries()){const matches=t.filter(r=>label.test(r[0]));if(matches.length!==1||matches[0].length!==t[0].length)throw Error("Missing or ambiguous Scottish historical row");const r=matches[0],rate=r[1].match(/^(\d{1,2}(?:\.\d{1,2})?)%$/);if(!rate)throw Error("Invalid Scottish historical rate");rates.push(Math.round(Number(rate[1])*100));const value=r[col];if(i===0){const m=value.match(/^Up to £([\d,]+)$/);if(!m)throw Error("Invalid Scottish historical first band");last=num(m[1]);bounds.push(last);}else if(i===5){const m=value.match(/^Over £([\d,]+)$/);if(!m||num(m[1])!==last+1)throw Error("Invalid Scottish historical top band");}else{const m=value.match(/^£([\d,]+) to £([\d,]+)$/);if(!m||num(m[1])!==last+1||num(m[2])<=last)throw Error("Discontinuous Scottish historical bands");last=num(m[2]);bounds.push(last);}}
 const a=base.parameters.allowance,zeroAllowanceIncome=a.taperStart+a.base*a.taperDivisor;if(last!==zeroAllowanceIncome)throw Error("Scottish top band and taper disagree");
 return {jurisdiction:"GB-SCT",component:"regional-income-tax",taxYear:"2026",effectiveFrom:"2026-04-06",effectiveUntil:"2027-04-06",parameters:{bounds,rates,allowanceBase:a.base,zeroAllowanceIncome},status:"candidate",legalStatus:"review_required",automaticActivation:false};
}
export function extractQuebecEmployer2026(html){
 const text=normalize(html);if(!text.includes("The taxable income thresholds have been indexed; however, the income tax rates remain unchanged for 2026."))throw Error("Quebec 2026 context missing");
 const hits=[...text.matchAll(/(\d+(?:\.\d+)?)% for taxable income (up to \$([\d,]+)|over \$([\d,]+) but not more than \$([\d,]+)|over \$([\d,]+))/g)];
 if(hits.length!==4)throw Error("Ambiguous Quebec employer bands");
 const n=s=>{if(!/^\d[\d,]*$/.test(s))throw Error("Invalid Quebec amount");const v=Number(s.replaceAll(",",""));if(!Number.isSafeInteger(v)||v<=0||v>1e9)throw Error("Invalid Quebec amount");return v;};
 const bounds=[n(hits[0][3])],rates=[Math.round(Number(hits[0][1])*100)];for(let i=1;i<4;i++){const m=hits[i],last=i===3;if(n(last?m[6]:m[4])!==bounds.at(-1))throw Error("Quebec threshold discontinuity");if(!last){const b=n(m[5]);if(b<=bounds.at(-1))throw Error("Quebec threshold order");bounds.push(b);}const rate=Math.round(Number(m[1])*100);if(rate<rates.at(-1)||rate>10000)throw Error("Invalid Quebec rate");rates.push(rate);}
 return {jurisdiction:"CA-QC",component:"regional-income-tax",taxYear:"2026",effectiveFrom:"2026-01-01",effectiveUntil:"2027-01-01",parameters:{bounds,rates},status:"candidate",legalStatus:"review_required",automaticActivation:false};
}
export function extractCandidate(source,bytes){
 if(source.id==="CA-QC-EMPLOYER-2026"&&source.url==="https://www.revenuquebec.ca/en/businesses/source-deductions-and-employer-contributions/employers-principal-changes-for-2027/employers-principal-changes-for-2026-1/")return extractQuebecEmployer2026(new TextDecoder("utf-8",{fatal:true}).decode(bytes));

 if(source.id==="GB-SCT-HISTORY"&&source.url==="https://www.gov.uk/government/publications/rates-and-allowances-income-tax/income-tax-rates-and-allowances-current-and-past")return extractScottishHistorical2026(new TextDecoder("utf-8",{fatal:true}).decode(bytes));

 if(source.id==="US-OASDI-2026"&&source.url==="https://www.ssa.gov/news/en/cola/factsheets/2026.html")return extractSsa2026FactSheet(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
 if(source.id==="GB-SCT-PAYE-2026"&&source.url==="https://www.gov.uk/guidance/rates-and-thresholds-for-employers-2026-to-2027")return extractScottishEmployerBands(new TextDecoder("utf-8",{fatal:true}).decode(bytes));

 if(source.id==="CA-6"&&source.url==="https://www.canada.ca/en/revenue-agency/services/forms-publications/payroll/t4127-payroll-deductions-formulas/t4127-jan/t4127-jan-payroll-deductions-formulas-computer-programs.html")return extractCraFormulaPayroll(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
 if(source.id==="GB-HISTORY"&&source.url==="https://www.gov.uk/government/publications/rates-and-allowances-income-tax/income-tax-rates-and-allowances-current-and-past")return extractHmrcHistoricalOrdinaryIncome(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
 if(source.id==="AU-PIT"&&source.url==="https://www.ato.gov.au/tax-rates-and-codes/tax-rates-australian-residents")return extractAtoResidentBands(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
 if(source.id==='CA-6'&&['https://www.canada.ca/en/revenue-agency/services/forms-publications/payroll/t4032-payroll-deductions-tables/t4032oc-jan/t4032oc-january-general-information.html','https://www.canada.ca/en/revenue-agency/services/forms-publications/payroll/t4032-payroll-deductions-tables/t4032on-jan/t4032on-january-general-information.html','https://www.canada.ca/en/revenue-agency/services/forms-publications/payroll/t4032-payroll-deductions-tables/t4032pe-july/t4032pe-july-general-information.html'].includes(source.url))return extractCraPayroll(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 if(source.id==='GB-SCT-bands'&&['https://www.gov.uk/scottish-income-tax/how-it-works','https://www.gov.uk/scottish-rate-income-tax/how-it-works'].includes(source.url))return extractScottishIncomeBands(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 if(source.id==='GB-2'&&source.url==='https://www.gov.uk/income-tax-rates')return extractUkIncomeBands(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 if(source.id==='SG-8'&&source.url==='https://www.iras.gov.sg/taxes/individual-income-tax/basics-of-individual-income-tax/tax-residency-and-tax-rates/individual-income-tax-rates')return extractIrasResidentBrackets(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 if(source.id==='CA-QC-rate'&&['https://www.revenuquebec.ca/en/citizens/income-tax-return/completing-your-income-tax-return/income-tax-rates/','https://www-prd.revenuquebec.ca/en/citizens/income-tax-return/completing-your-income-tax-return/income-tax-rates/'].includes(source.url))return extractQuebecBrackets(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 if(source.id==='US-1'&&source.url==='https://www.ssa.gov/OACT/COLA/cbb.html')return extractSsaWageBase(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 const match=source.url.match(/^https:\/\/www\.gov\.uk\/guidance\/rates-and-thresholds-for-employers-(\d{4})-to-(\d{4})$/);
 if(source.id.startsWith('GB-NI-')&&match&&Number(match[2])===Number(match[1])+1)return extractUkNi(new TextDecoder('utf-8',{fatal:true}).decode(bytes),Number(match[1]));
 if(source.url==='https://www.canada.ca/en/revenue-agency/services/tax/individuals/tax-rates-brackets/current-year.html')return extractCraBrackets(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 return null;
}
