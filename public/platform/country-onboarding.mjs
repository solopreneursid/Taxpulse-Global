// Declarative, preview-only country components. An effective period describes the modeled period, not statutory approval.
const links=Object.freeze({"nzPit":"https://www.ird.govt.nz/income-tax/income-tax-for-individuals/tax-codes-and-tax-rates-for-individuals/tax-rates-for-individuals","nzAcc":"https://www.ird.govt.nz/income-tax/income-tax-for-individuals/acc-clients-and-carers/acc-earners-levy-rates","nzGst":"https://www.ird.govt.nz/gst/filing-and-paying-gst-and-refunds/calculating-gst","ieVat":"https://www.revenue.ie/en/vat/vat-rates/search-vat-rates/current-VAT-rates.aspx","iePit":"https://www.revenue.ie/en/jobs-and-pensions/calculating-your-income-tax/how-income-tax-is-calculated.aspx","fr":"https://www.impots.gouv.fr/international-professionnel/fiscalite-des-entreprises","it":"https://agenziaentrate.gov.it/portale/web/english/general-vat-rules-and-rates","es":"https://sede.agenciatributaria.gob.es/Sede/iva/calculo-iva-repercutido-clientes/tipos-impositivos-iva.html","nl":"https://www.belastingdienst.nl/wps/wcm/connect/bldcontenten/belastingdienst/business/vat/vat_in_the_netherlands/calculating_vat/vat_tariffs","itCorp":"https://agenziaentrate.gov.it/portale/web/english/corporate-income-tax-ires","esCorp":"https://sede.agenciatributaria.gob.es/Sede/impuesto-sobre-sociedades/que-base-imponible-se-determina-sociedades/tipo-impositivo.html","qc":"https://www.revenuquebec.ca/en/citizens/income-tax-return/completing-your-income-tax-return/income-tax-rates/","ny":"https://www.tax.ny.gov/bus/st/rates.htm"});

const countries={NZ:{name:"New Zealand",currency:"NZD"},IE:{name:"Ireland",currency:"EUR"},FR:{name:"France",currency:"EUR"},IT:{name:"Italy",currency:"EUR"},ES:{name:"Spain",currency:"EUR"},NL:{name:"Netherlands",currency:"EUR"},CA:{name:"Canada",currency:"CAD"},US:{name:"United States",currency:"USD"}};
const year={start:"2026-01-01",end:"2027-01-01"},nzYear={start:"2026-04-01",end:"2027-04-01"},snapshot={start:"2026-12-04",end:"2026-12-05"};
const nzBands={bounds:[15600,53500,78100,180000],rates:[1050,1750,3000,3300,3900]},ieBands={bounds:[44000],rates:[2000,4000]};
const record=(id,country,kind,title,period,description,field,example,parameters,sources,basis="effective-period")=>({id,country,kind,title,period,description,field,example:String(example),parameters,sources,basis,status:"draft",activation:false});
const gstScope="One confirmed standard-rated domestic transaction by a registered seller. No registration, exemption, place-of-supply or product classification determination.";
const tx=(country,rate,url,period,basis)=>["exclusive","inclusive"].map(kind=>record("vat-"+country.toLowerCase()+"-"+kind,country,"transaction-"+kind,"Standard VAT/GST "+(kind==="exclusive"?"added":"included")+" · "+countries[country].name,period,gstScope,kind==="exclusive"?"Amount excluding tax":"Amount including tax",kind==="exclusive"?100:100+rate/100,{rate},[url],basis));
const draft=[
...tx("IT",2200,links.it,snapshot,"current-snapshot"),
...tx("ES",2100,links.es,snapshot,"current-snapshot"),
...tx("NL",2100,links.nl,snapshot,"current-snapshot"),
record("profit-it","IT","flat","Standard corporate IRES · Italy",snapshot,"Standard IRES component only on confirmed taxable profit; excludes IRAP, special or temporary rates, credits and reliefs.","Taxable profit",100000,{rate:2400},[links.itCorp],"current-snapshot"),
record("profit-es","ES","flat","Standard company tax · Spain",year,"Ordinary company confirmed subject to the general 25% rate, excluding special regimes, reduced small-company rates, credits and other adjustments.","Taxable profit",100000,{rate:2500},[links.esCorp]),
record("regional-ca-qc","CA","progressive","Provincial income tax · Quebec",year,"Basic Quebec tax on already assessed provincial taxable income before credits, deductions and other adjustments. Excludes federal income tax and payroll contributions.","Provincial taxable income",100000,{bounds:[54345,108680,132245],rates:[1400,1900,2400,2575]},[links.qc]),
record("regional-us-ny-sales","US","transaction-exclusive","State sales tax component · New York",snapshot,"State sales tax only on a confirmed taxable sale. Excludes local and MCTD tax; not a complete sales tax quote.","Taxable selling price",100,{rate:400},[links.ny],"current-snapshot"),

record("income-nz","NZ","progressive","Income tax · New Zealand",nzYear,"Full-year individual ordinary taxable income; before tax credits, ACC, student loans and other adjustments. Gross rate-schedule income tax only.","Annual taxable income",80000,nzBands,[links.nzPit]),
record("salary-nz","NZ","salary-levy","Salary remainder · New Zealand",nzYear,"Ordinary full-year employment, annual taxable income equals gross wages, all earnings subject to ACC up to cap. Excludes KiwiSaver, student loan, credits and pay-period rounding; not actual PAYE withholding.","Annual gross wages",80000,{...nzBands,levyRate:175,levyCap:156641},[links.nzPit,links.nzAcc]),
...tx("NZ",1500,links.nzGst,snapshot,"current-snapshot"),
record("income-ie","IE","progressive-credit","Income tax · Ireland",year,"Single resident employee, ordinary taxable pay, full standard rate band and both €2,000 personal and employee credits confirmed. Excludes USC, PRSI, other reliefs and payroll timing.","Annual taxable pay",48000,{...ieBands,credit:4000},[links.iePit]),
...tx("IE",2300,links.ieVat,year,"dated-rate-schedule"),
...tx("FR",2000,links.fr,snapshot,"current-snapshot"),
record("profit-fr","FR","flat","Corporate income tax · France",year,"Ordinary company taxable profit for 2026, standard 25% rate only; not eligible for SME reduction, no social contribution, exceptional contribution, credits or other taxes. Confirm eligibility.","Annual taxable profit",100000,{rate:2500},[links.fr])
];
const kinds=new Set(["progressive","salary-levy","progressive-credit","transaction-exclusive","transaction-inclusive","flat"]);
const validDate=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const rate=n=>Number.isSafeInteger(n)&&n>=0&&n<=10000;
const positiveInt=n=>Number.isSafeInteger(n)&&n>0&&n<=1e9;
export function validateCountryRecords(records){
 if(!Array.isArray(records)||!records.length||records.length>1000)throw Error("Invalid country registry");
 const seen=new Set();for(const r of records){if(!r||!Object.hasOwn(countries,r.country)||!kinds.has(r.kind)||typeof r.id!=="string"||!/^[a-z][a-z0-9-]{2,80}$/.test(r.id)||seen.has(r.id)||r.status!=="draft"||r.activation!==false||!validDate(r.period?.start)||!validDate(r.period?.end)||r.period.start>=r.period.end||!["effective-period","current-snapshot","dated-rate-schedule"].includes(r.basis)||!r.sources?.length||r.sources.some(u=>!Object.values(links).includes(u)))throw Error("Invalid country component");seen.add(r.id);
 const p=r.parameters,progressive=["progressive","salary-levy","progressive-credit"].includes(r.kind);
 if(progressive){if(!Array.isArray(p.bounds)||!Array.isArray(p.rates)||p.rates.length!==p.bounds.length+1||p.bounds.some((x,i)=>!positiveInt(x)||(i>0&&x<=p.bounds[i-1]))||p.rates.some((x,i)=>!rate(x)||(i>0&&x<p.rates[i-1])))throw Error("Invalid progressive parameters");}else if(!rate(p.rate))throw Error("Invalid flat rate");
 if(r.kind==="salary-levy"&&(!rate(p.levyRate)||!positiveInt(p.levyCap)))throw Error("Invalid levy");
 if(r.kind==="progressive-credit"&&!positiveInt(p.credit))throw Error("Invalid credit");
 }return records;
}
const freeze=v=>{if(v&&typeof v==="object"&&!Object.isFrozen(v)){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;};
export const countryRecords=freeze(validateCountryRecords(draft));
export const onboardingScopes=freeze(countryRecords.map(r=>({id:r.id,title:r.title,country:r.country,currency:countries[r.country].currency,period:r.basis==="current-snapshot"?"Rates observed 4 December 2026 only":r.period.start+" to "+new Date(Date.parse(r.period.end)-86400000).toISOString().slice(0,10),description:r.description,fields:[{label:r.field,type:"money",example:r.example}],sources:r.sources})));
const max=(a,b)=>a>b?a:b,min=(a,b)=>a<b?a:b,round=(n,d=10000n)=>(n+d/2n)/d,minor=x=>BigInt(x)*100n;
function bands(x,p){let lo=0n,raw=0n;for(let i=0;i<p.rates.length;i++){const hi=i<p.bounds.length?minor(p.bounds[i]):x;raw+=max(0n,min(x,hi)-lo)*BigInt(p.rates[i]);lo=hi;}return round(raw);}
export function onboardingEstimate(id,values){const r=countryRecords.find(r=>r.id===id),s=onboardingScopes.find(s=>s.id===id);if(!r||!Array.isArray(values)||values.length!==1||typeof values[0]!=="bigint"||values[0]<0n||values[0]>100000000000n)throw Error("Invalid country calculator input");
 const a=values[0],p=r.parameters,rows=(...entries)=>entries.map(([label,n])=>({label,amount:Number(n)/100}));let amount,label="Estimated tax",detail;
 if(r.kind==="transaction-exclusive"||r.kind==="transaction-inclusive"){const included=r.kind==="transaction-inclusive";amount=round(a*BigInt(p.rate),BigInt(included?10000+p.rate:10000));detail=rows(["Price excluding tax",included?a-amount:a],["Price including tax",included?a:a+amount]);label="Transaction tax";}
 else if(r.kind==="flat"){amount=round(a*BigInt(p.rate));detail=rows(["Taxable profit",a],["Profit after modeled tax",a-amount]);}
 else {const raw=bands(a,p);if(r.kind==="salary-levy"){const levy=round(min(a,minor(p.levyCap))*BigInt(p.levyRate));amount=a-raw-levy;label="Annual salary after modeled deductions";detail=rows(["Gross wages",a],["Income tax before credits",raw],["ACC earners' levy",levy]);}else if(r.kind==="progressive-credit"){const applied=min(raw,minor(p.credit));amount=raw-applied;detail=rows(["Gross income tax",raw],["Nonrefundable credits applied",applied]);}else{amount=raw;detail=rows(["Taxable income",a],["After modeled income tax",a-raw]);}}
 return {id,currency:s.currency,period:s.period,label,amount:Number(amount)/100,detail,sources:s.sources,warnings:["Draft country component; no production approval. "+(r.basis==="current-snapshot"?"Current snapshot, not historical rate evidence.":"Only the stated period is modeled.")],activation:false,taxRulesVerified:false};
}
