export const INDIA={id:'in',status:'preview',pilotCandidate:true,country:'India',jurisdiction:'India',aliases:['IN','IND','Republic of India'],checklist:['GSTR-2B source statement','Purchase register extract','GST review exceptions'],title:'GSTR-2B review',route:'gst',detail:'Compare the portal statement with your purchase register, or replay a revision.'};
const official=(label,url)=>({label,url});
export const PACKS={
 uk:{country:'United Kingdom',pilotCandidate:true,workbookInput:'b',aliases:['GB','GBR','UK','Great Britain','England','Scotland','Wales','Northern Ireland'],checklist:['VAT return snapshot','VAT control workpaper','VAT review exceptions'],boxPrefix:'BOX',title:'VAT return review',currency:'GBP',kind:'boxes',
   detail:'Check the nine VAT boxes against an independent workpaper or an earlier snapshot.',
   a:'Accountant’s workpaper',b:'VAT return snapshot',
   guide:'Use a workbook from the same entity and period. Export the saved VAT return snapshot to Excel for the workbook candidate, or copy the nine reported totals into the template. For Xero, use the VAT return, not its custom-date transaction list, which excludes late claims. This is not Making Tax Digital filing or bridging software.',
   boxes:{BOX1:'VAT due on sales',BOX2:'VAT on relevant acquisitions',BOX3:'Total VAT due',BOX4:'VAT reclaimed',BOX5:'Net VAT',BOX6:'Total sales and outputs',BOX7:'Total purchases and inputs',BOX8:'Relevant dispatches of goods',BOX9:'Relevant acquisitions of goods'},
   sources:[official('HMRC: VAT box guidance','https://www.gov.uk/guidance/how-to-fill-in-and-submit-your-vat-return-vat-notice-70012#section3'),official('Xero: export a VAT return','https://central.xero.com/0/article/The-VAT-Return')]},
 uae:{country:'United Arab Emirates',aliases:['AE','ARE','UAE'],checklist:['Draft VAT201 figures','VAT control totals','VAT review exceptions'],boxPrefix:'BOX',title:'VAT201 totals review',currency:'AED',kind:'boxes',
   detail:'Tie output VAT, recoverable input VAT and the signed net to the draft VAT201.',
   a:'Accountant’s VAT control totals',b:'Draft VAT201 totals',
   guide:'Copy the supplied totals for boxes 12–14 onto the templates. Keep the source sign, including negative net values. This review does not infer recoverability, check completeness of the VAT201, or connect to EmaraTax.',
   boxes:{BOX12:'Total value of due tax',BOX13:'Total value of recoverable tax',BOX14:'Net payable tax as reported'},
   sources:[official('Federal Tax Authority: VAT201 guide','https://tax.gov.ae/DataFolder/Files/Pdf/4-steps-file-vat-returns.pdf'),official('Ministry of Finance: e-invoicing','https://mof.gov.ae/en/about-us/initiatives/einvoicing/')]},
 au:{country:'Australia',aliases:['AU','AUS'],checklist:['Draft BAS figures','GST control totals and accounting basis','BAS review exceptions'],scopeFields:[{key:'basis',option:'basis',label:'GST accounting basis',choices:[['cash','Cash'],['accrual','Accrual']]},{key:'sales_basis',option:'salesBasis',label:'G1 sales amounts',choices:[['inclusive','GST-inclusive'],['exclusive','GST-exclusive']]}],title:'GST / BAS totals review',currency:'AUD',kind:'boxes',
   detail:'Check supplied G1, 1A and 1B values against the draft Business Activity Statement.',
   a:'Accountant’s GST control totals',b:'Draft BAS totals',
   guide:'Use the same cash or accrual basis, G1 convention and level of precision in both files. The tool compares amounts as supplied; cents and whole dollars can differ. It does not give a BAS payment amount or check the rest of the BAS.',
   boxes:{G1:'Total sales', '1A':'GST on sales', '1B':'GST on purchases'},
   sources:[official('ATO: BAS GST instructions','https://www.ato.gov.au/businesses-and-organisations/gst-excise-and-indirect-taxes/gst/completing-your-bas-for-gst/complete-your-bas'),official('ATO: Simpler BAS bookkeeping','https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/business-activity-statements-bas/goods-and-services-tax-gst/simpler-bas-gst-bookkeeping-guide')]},
 fr:{country:'France',aliases:['FR','FRA'],checklist:['Sales register snapshot','Platform status snapshot','Invoice status follow-up'],title:'E-invoice status review',currency:'EUR',kind:'status',
   detail:'Find missing platform statuses, rejections and buyer refusals against the sales register.',
   a:'Sales register',b:'Accredited platform status snapshot',
   guide:'Use one issuer, period and status snapshot. Match invoice references and document types; enter one status per document. Multiple supplied statuses stay ambiguous. A status found here is not proof of receipt, payment or compliance. This is not a platform integration.',
   sources:[official('DGFiP: e-invoicing guide','https://www.impots.gouv.fr/internationalenbusiness/i-want-understand-electronic-invoicing'),official('DGFiP: lifecycle guidance','https://www.impots.gouv.fr/sites/default/files/media/1_metier/2_professionnel/EV/2_gestion/290_facturation_electronique/guide_pratique_facturation_electronique.pdf#page=16')]},
 us:{country:'United States',market:'California',aliases:['US','USA','U.S.','U.S.A.','United States of America','California','US-CA','United States · California','California, United States'],marketAliases:['California','US-CA','United States · California','California, United States'],checklist:['California sales and refund register','Marketplace tax evidence','Direct sales review notes'],deliveryState:'CA',title:'Marketplace sales tax evidence',currency:'USD',kind:'marketplace',
   detail:'Tie marketplace sales and refunds to platform records; keep direct sales separate.',
   a:'Seller’s California sales and refunds',b:'Marketplace sales and tax evidence',
   guide:'Use one seller and one marketplace for the same reporting period, California deliveries only. Create a stable order-plus-line reference and supply sales and tax as recorded, including signs on refunds. This does not decide nexus, tax owed, or whether a facilitator remitted tax.',
   sources:[official('CDTFA: marketplace facilitator guide','https://cdtfa.ca.gov/industry/mpfact.htm'),official('CDTFA: California Regulation 1684.5','https://cdtfa.ca.gov/lawguides/vol1/sutr/1684-5.html')]}
};
// State-specific comparison examples are deliberately separate from the country catalog.
const stateMarket=(code,market,source)=>Object.freeze({
   country:'United States',market,deliveryState:code,currency:'USD',kind:'marketplace',
   title:'Marketplace sales tax evidence',
   a:'Seller’s '+market+' sales and refunds',b:'Marketplace sales and tax evidence',
   sources:[source]
});
export const US_BETA_MARKETS=Object.freeze({
   'us-tx':stateMarket('TX','Texas',official('Texas Comptroller: marketplace sellers and providers','https://comptroller.texas.gov/taxes/sales/marketplace-providers-sellers.php')),
   'us-ny':stateMarket('NY','New York',official('New York Tax Department: marketplace providers','https://www.tax.ny.gov/pubs_and_bulls/publications/sales/marketplace.htm')),
   'us-fl':stateMarket('FL','Florida',official('Florida Department of Revenue: sales and use tax','https://www.floridarevenue.com/taxes/taxesfees/Pages/sales_tax.aspx'))
});
export const REVIEW_PACKS=Object.freeze({...PACKS,...US_BETA_MARKETS});
export const countryCards=[...Object.entries(PACKS).map(([id,p])=>({id,route:'country-'+id,status:'preview',...p,jurisdiction:p.country})),INDIA]
 .sort((a,b)=>a.country.localeCompare(b.country));
export const COUNTRY_CATALOG=Object.freeze(Object.fromEntries(countryCards.map(p=>[p.id,p])));
const normalized=value=>String(value??'').normalize('NFKC').trim().toLowerCase().replace(/\./g,'').replace(/\s+/g,' ');
const aliases=new Map(countryCards.flatMap(p=>[p.id,p.country,p.jurisdiction,...p.aliases].map(key=>[normalized(key),p.id])));
export function countryOf(entity){
 if(!entity)return null;
 if(entity.countryCode!==undefined)return Object.hasOwn(COUNTRY_CATALOG,entity.countryCode)?COUNTRY_CATALOG[entity.countryCode]:null;
 return COUNTRY_CATALOG[aliases.get(normalized(entity.jurisdiction))]||null;
}
export const reviewCards=Object.freeze([
 ...countryCards,
 ...Object.entries(US_BETA_MARKETS).map(([id,p])=>({id,route:'country-'+id,status:'preview',...p,jurisdiction:'United States',detail:'Compare seller and marketplace records for '+p.market+' deliveries only.',guide:'Compare supplied seller and marketplace totals for one destination state and period. Separate direct sales and refunds. No rates, thresholds, exemptions, remittance or filing decisions are determined.'}))
]);
export const byRoute=Object.freeze(Object.fromEntries(reviewCards.map(p=>[p.route,p])));
export const countryDisplay=p=>p.market?p.country+' · '+p.market:p.country;

export function columnsFor(p,side){
 if(p.kind==='boxes')return ['reference','amount'];
 if(p.kind==='status')return side==='a'?['reference','document_type']:['reference','document_type','status'];
 return ['reference','event','state','sales','tax',...(side==='a'?['channel']:[])];
}

export const hasMarketScope=(pack,entity)=>!pack.market||(pack.marketAliases||[]).some(alias=>normalized(alias)===normalized(entity.jurisdiction));

export const COUNTRY_STAGES=Object.freeze({
 workspace:'Workspace only',
 preview:'Private preview',
 pilot:'Invited pilot',
 verified:'Verified workflow'
});
export const countryStage=(pack)=>COUNTRY_STAGES[pack?.status]||COUNTRY_STAGES.workspace;
