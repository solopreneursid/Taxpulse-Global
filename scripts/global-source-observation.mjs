import {extractCandidate} from "../public/tax-engine/engine/source-adapters.mjs";
import {createHash} from "node:crypto";
import {mkdir,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
export const sources=Object.freeze([
 ["IT-EU-VAT-CORROBORATION","IT","https://europa.eu/youreurope/business/finance-and-tax/vat/vat-rules-rates/index_en.htm"],
 ["IT-EURES-VAT-CORROBORATION","IT","https://eures.europa.eu/living-and-working/living-and-working-conditions-europe/living-and-working-conditions-italy_en"],
 ["IN-SALARY-AY2026-REF","IN","https://www.incometaxindia.gov.in/en/income-from-salary"],
 ["IN-GST-CREDIT-RULES","IN","https://cbic-gst.gov.in/input-tax-credit-rules.html"],
["PARTNERSHIP-IN-0","IN","https://www.incometax.gov.in/iec/foportal/help/partnership-firm-llp"],
["PARTNERSHIP-IN-1","IN","https://www.incometaxindia.gov.in/en/firm"],
["GST-CREDIT-AU-0","AU","https://www.ato.gov.au/businesses-and-organisations/gst-excise-and-indirect-taxes/gst/claiming-gst-credits/when-you-can-claim-a-gst-credit"],
["GST-CREDIT-SG-0","SG","https://www.iras.gov.sg/taxes/goods-services-tax-(gst)/claiming-gst-(input-tax)/conditions-for-claiming-input-tax"],
 // Additional exact official reference URLs already cited by calculator scopes.
 // Acquisition alone is not statutory verification; no automatic activation.
 ["AU-LITO","AU","https://www.ato.gov.au/individuals-and-families/income-deductions-offsets-and-records/tax-offsets/low-income-tax-offset"],
 ["AU-MEDICARE","AU","https://www.ato.gov.au/individuals-and-families/medicare-and-private-health-insurance/medicare-levy"],
 ["AU-GST","AU","https://www.ato.gov.au/businesses-and-organisations/gst-excise-and-indirect-taxes/gst/how-gst-works"],
 ["CA-CPP-2026-REF","CA","https://www.canada.ca/en/revenue-agency/services/forms-publications/payroll/payroll-deductions-t4127-payroll-deductions-formulas/t4127-jan-122nd-edition-effective-january-1-2026/t4127-jan-payroll-deductions-formulas-computer-programs.html"],
 ["CA-GST-REF","CA","https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/gst-hst-businesses/charge-collect-which-rate/calculator.html"],
 ["CA-CORP-REF","CA","https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/corporations/corporation-tax-rates.html"],
 ["GB-ALLOWANCE-STATUTE","GB","https://www.legislation.gov.uk/ukpga/2007/3/section/35"],
 ["GB-CT-MARGINAL","GB","https://www.gov.uk/guidance/corporation-tax-marginal-relief"],
 ["GB-VAT-RECOVERY","GB","https://www.gov.uk/charge-reclaim-record-vat"],
 ["GB-DIVIDEND-STATUTE","GB","https://www.legislation.gov.uk/ukpga/2026/11/section/4"],
 ["US-CT-REF","US","https://www.irs.gov/instructions/i1120"],
 ["US-FICA-REF","US","https://www.irs.gov/taxtopics/tc560"],
 ["US-CGT-REF","US","https://www.irs.gov/taxtopics/tc409"],
 ["US-ESTIMATED-TAX","US","https://www.irs.gov/publications/p505"],
 ["US-PA-PIT","US","https://www.pa.gov/agencies/revenue/resources/tax-rates/personal-income-tax-rates"],
 ["US-IL-PIT","US","https://tax.illinois.gov/forms/withholding/currentyear/il-700-t-withholding-guide-tables.html"],
 ["US-TX-TAX","US","https://www.texas.gov/business-taxes/taxes"],
 ["US-TX-SALES","US","https://comptroller.texas.gov/taxes/sales/faq/local.php"],
 ["SG-CT-REF","SG","https://www.iras.gov.sg/quick-links/tax-rates/corporate-income-tax-rates"],
 ["SG-GST-REF","SG","https://www.iras.gov.sg/taxes/goods-services-tax-%28gst%29/basics-of-gst/current-gst-rates"],
 ["IN-TAX-ESTIMATOR","IN","https://www.incometax.gov.in/iec/foportal/help/all-topics/e-filing-services/income-and-tax-estimator-um"],
 ["IN-SPECIAL-TAX","IN","https://wm.incometaxindia.gov.in/w/determination-of-tax-in-certain-special-cases"],
 ["IN-TAX-RATE-REF","IN","https://wm.incometaxindia.gov.in/w/tax-rates-and-computation"],
 ["IT-VAT","IT","https://agenziaentrate.gov.it/portale/web/english/general-vat-rules-and-rates"],
 ["ES-VAT","ES","https://sede.agenciatributaria.gob.es/Sede/iva/calculo-iva-repercutido-clientes/tipos-impositivos-iva.html"],
 ["NL-VAT","NL","https://www.belastingdienst.nl/wps/wcm/connect/bldcontenten/belastingdienst/business/vat/vat_in_the_netherlands/calculating_vat/vat_tariffs"],
 ["IT-CT","IT","https://agenziaentrate.gov.it/portale/web/english/corporate-income-tax-ires"],
 ["ES-CT","ES","https://sede.agenciatributaria.gob.es/Sede/impuesto-sobre-sociedades/que-base-imponible-se-determina-sociedades/tipo-impositivo.html"],
 ["US-NY-ST","US","https://www.tax.ny.gov/bus/st/rates.htm"],
 ["CA-QC-EMPLOYER-2026","CA","https://www.revenuquebec.ca/en/businesses/source-deductions-and-employer-contributions/employers-principal-changes-for-2027/employers-principal-changes-for-2026-1/"],
 ["NZ-PIT","NZ","https://www.ird.govt.nz/income-tax/income-tax-for-individuals/tax-codes-and-tax-rates-for-individuals/tax-rates-for-individuals"],
 ["NZ-ACC","NZ","https://www.ird.govt.nz/income-tax/income-tax-for-individuals/acc-clients-and-carers/acc-earners-levy-rates"],
 ["NZ-GST","NZ","https://www.ird.govt.nz/gst/filing-and-paying-gst-and-refunds/calculating-gst"],
 ["IE-VAT","IE","https://www.revenue.ie/en/vat/vat-rates/search-vat-rates/current-VAT-rates.aspx"],
 ["IE-PIT","IE","https://www.revenue.ie/en/jobs-and-pensions/calculating-your-income-tax/how-income-tax-is-calculated.aspx"],
 ["FR-TAX","FR","https://www.impots.gouv.fr/international-professionnel/fiscalite-des-entreprises"],
 ["GB-CT","GB","https://www.gov.uk/corporation-tax-rates"],
 ["GB-CT-2026","GB","https://www.legislation.gov.uk/ukpga/2025/8/part/1/crossheading/corporation-tax-charge-and-rates"],
 ["GB-VAT","GB","https://www.gov.uk/vat-rates"],
 ["DE-VAT","DE","https://www.gesetze-im-internet.de/ustg_1980/__12.html"],
 ["DE-CT","DE","https://www.gesetze-im-internet.de/kstg_1977/__23.html"],
 ["DE-SOLI","DE","https://www.gesetze-im-internet.de/solzg_1995/__4.html"],
 ["AE-CT","AE","https://u.ae/en/information-and-services/finance-and-investment/taxation/corporate-tax"],
 ["AU-CT-2025","AU","https://www.ato.gov.au/tax-rates-and-codes/company-tax-rates/tax-rates-2025-26"],
 ["AU-SUPER","AU","https://www.ato.gov.au/tax-rates-and-codes/key-superannuation-rates-and-thresholds/super-guarantee"],
 ["SG-PROPERTY","SG","https://www.iras.gov.sg/taxes/property-tax/property-owners/property-tax-rates"],
 ["SG-DIVIDEND","SG","https://www.iras.gov.sg/taxes/individual-income-tax/basics-of-individual-income-tax/what-is-taxable-what-is-not/dividends"],
 ["SG-CPF","SG","https://www.cpf.gov.sg/employer/employer-obligations/how-much-cpf-contributions-to-pay"],
 ["GB-US-TREATY","GB","https://www.gov.uk/government/publications/usa-tax-treaties/2001-uk-usa-double-taxation-convention-as-amended-by-the-2002-protocol-in-force"],
 ["CA-US-TREATY","CA","https://www.canada.ca/en/department-finance/programs/tax-policy/tax-treaties/country/united-states-america-convention-consolidated-1980-1983-1984-1995-1997-2007.html"],
 ["IN-CT-AY2026","IN","https://www.incometaxindia.gov.in/en/domestic-company"],
 ["GB-DIVIDEND","GB","https://www.gov.uk/tax-on-dividends"],
 ["GB-CLASS4","GB","https://www.gov.uk/self-employed-national-insurance-rates"],
 ["GB-CGT","GB","https://www.gov.uk/guidance/capital-gains-tax-rates-and-allowances"],
 ["GB-RENTAL","GB","https://www.gov.uk/guidance/income-tax-when-you-rent-out-a-property-working-out-your-rental-income"],
 ["GB-SDLT","GB","https://www.gov.uk/stamp-duty-land-tax/residential-property-rates"],
 ["GB-ESTATE","GB","https://www.gov.uk/inheritance-tax/overview"],
 ["US-BACKUP","US","https://www.irs.gov/instructions/i945"],
 ["US-FICA","US","https://www.irs.gov/taxtopics/tc751"],
 ["US-SE","US","https://www.irs.gov/businesses/small-businesses-self-employed/self-employment-tax-social-security-and-medicare-taxes"],
 ["US-OASDI-2026","US","https://www.ssa.gov/news/en/cola/factsheets/2026.html"],
 ["GB-SCT-HISTORY","GB","https://www.gov.uk/government/publications/rates-and-allowances-income-tax/income-tax-rates-and-allowances-current-and-past"],
 ["GB-SCT-PAYE-2026","GB","https://www.gov.uk/guidance/rates-and-thresholds-for-employers-2026-to-2027"],
 ["US-1","US","https://www.ssa.gov/OACT/COLA/cbb.html"],
 ["US-0","US","https://www.irs.gov/irb/2025-45_IRB"],
 ["GB-2","GB","https://www.gov.uk/income-tax-rates"],
 ["GB-HISTORY","GB","https://www.gov.uk/government/publications/rates-and-allowances-income-tax/income-tax-rates-and-allowances-current-and-past"],
 ["GB-SCT-bands","GB","https://www.gov.uk/scottish-income-tax/how-it-works"],
 ["GB-NI-2026","GB","https://www.gov.uk/guidance/rates-and-thresholds-for-employers-2026-to-2027"],
 ["CA-regional-brackets","CA","https://www.canada.ca/en/revenue-agency/services/tax/individuals/tax-rates-brackets/current-year.html"],
 ["CA-6","CA","https://www.canada.ca/en/revenue-agency/services/forms-publications/payroll/t4127-payroll-deductions-formulas/t4127-jan/t4127-jan-payroll-deductions-formulas-computer-programs.html"],
 ["CA-QC-rate","CA","https://www.revenuquebec.ca/en/citizens/income-tax-return/completing-your-income-tax-return/income-tax-rates/"],
 ["SG-8","SG","https://www.iras.gov.sg/taxes/individual-income-tax/basics-of-individual-income-tax/tax-residency-and-tax-rates/individual-income-tax-rates"],
 ["IN-PIT","IN","https://www.incometax.gov.in/iec/foportal/help/individual/return-applicable-1"],
 ["IN-GST","IN","https://www.gstcouncil.gov.in/cgst-rate-notification"],
 ["DE-PIT","DE","https://www.gesetze-im-internet.de/estg/__32a.html"],
 ["AU-PIT","AU","https://www.ato.gov.au/tax-rates-and-codes/tax-rates-australian-residents"],
 ["AE-PIT","AE","https://u.ae/en/information-and-services/finance-and-investment/taxation"]
].map(([id,country,url])=>Object.freeze({id,country,url})));
const MAX=2*1024*1024,hash=b=>createHash("sha256").update(b).digest("hex");
// Retry transport failures and transient service errors only; never evade access denials.
export async function fetchWithRetry(url,fetcher=fetch,sleep=ms=>new Promise(r=>setTimeout(r,ms))){
 let last;
 for(let attempt=0;attempt<2;attempt++){
  if(attempt)await sleep(750);
  let response;try{response=await fetcher(url,{redirect:"error",signal:AbortSignal.timeout(12000),headers:{Accept:"text/html,application/xhtml+xml","User-Agent":"TaxPulseRegulatoryObservation/1.0"}});}catch(e){last=e;continue;}
  if([408,425,429,500,502,503,504].includes(response.status)){last=Error("Transient source response: "+response.status);await response.body?.cancel();if(response.headers.has("retry-after"))break;continue;}
  if(!response.ok||!response.body||! /^(?:text\/html|application\/xhtml\+xml)(?:\s*;|$)/i.test(response.headers.get("content-type")||"")){await response.body?.cancel();throw Error("Unexpected source response: "+response.status);}
  return response;
 }
 throw last||Error("Source unavailable");
}
export async function observeSource(source,fetcher=fetch){
 if(!sources.some(s=>s.id===source?.id&&s.url===source.url&&s.country===source.country))throw Error("Unapproved source");
 const response=await fetchWithRetry(source.url,fetcher);
 const reader=response.body.getReader(),chunks=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>MAX){await reader.cancel();throw Error("Source size exceeded");}chunks.push(value);}}finally{reader.releaseLock();}
 if(!size)throw Error("Empty source");const bytes=Buffer.concat(chunks),digest=hash(bytes);
 let candidate=null,status="observation-only",reason=null;
 try{candidate=extractCandidate(source,bytes);if(candidate){if(candidate.automaticActivation!==false)throw Error("Unsafe candidate");status="candidate-review-required";}}catch(e){status="quarantined";reason=String(e.message).slice(0,180);}
 return {bytes,row:{...source,digest,size,status,reason,candidate,activation:false}};
}
export async function collect(dir,fetcher=fetch){await mkdir(dir,{recursive:true});const rows=[];for(let i=0;i<sources.length;i+=3){const batch=await Promise.all(sources.slice(i,i+3).map(async s=>{try{const {bytes,row}=await observeSource(s,fetcher);await writeFile(join(dir,row.digest+".bin"),bytes);return row;}catch(e){return {...s,status:"unavailable",reason:String(e.message).slice(0,180),activation:false};}}));rows.push(...batch);}
 const report={schema:1,checkedAt:new Date().toISOString(),activation:false,rows};await writeFile(join(dir,"global-observations.json"),JSON.stringify(report,null,2)+"\n");return report;}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){const report=await collect(process.argv[2]||"global-observations");console.log(JSON.stringify(report.rows.map(({id,country,status,reason})=>({id,country,status,reason})),null,2));if(report.rows.some(r=>["unavailable","quarantined"].includes(r.status)))process.exitCode=1;}
