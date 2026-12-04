// Effective-period, bounded draft components. No authorization implied.
export const extensionScopes=[
{"id":"partnership-in-2026","title":"Partnership firm / LLP · India TY 2026–27","currency":"INR","period":"Tax Year 2026–27 (1 April 2026 to 31 March 2027)","description":"Ordinary partnership or LLP under Income-tax Act 2025. Already assessed ordinary taxable income in multiples of INR 10; maximum INR 1 crore. No special-rate income, minimum-tax liability, credits or additional adjustments. Includes 4% cess and statutory rounding.","fields":[{"label":"Assessed taxable income (multiple of INR 10)","type":"money","example":"1000000"}],"sources":["https://www.incometaxindia.gov.in/documents/d/guest/finance-act-2026-pdf-1","https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf"]},
{"id":"profit-in-2026-25","title":"Domestic company · India TY 2026–27 (25% ordinary rate)","currency":"INR","period":"Tax Year 2026–27 (1 April 2026 to 31 March 2027)","description":"Confirm FY 2024–25 turnover or gross receipts did not exceed INR 400 crore, ordinary regime applies and no special provisions. Already assessed ordinary taxable income in multiples of INR 10; maximum INR 1 crore. No special-rate income, minimum-tax liability, credits or additional adjustments. Includes 4% cess and statutory rounding.","fields":[{"label":"Assessed taxable income (multiple of INR 10)","type":"money","example":"1000000"}],"sources":["https://www.incometaxindia.gov.in/documents/d/guest/finance-act-2026-pdf-1","https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf"]},
{"id":"profit-in-2026-30","title":"Domestic company · India TY 2026–27 (30% ordinary rate)","currency":"INR","period":"Tax Year 2026–27 (1 April 2026 to 31 March 2027)","description":"Confirm ordinary regime and not eligible for 25% rate; taxable profit under Income-tax Act 2025. Already assessed ordinary taxable income in multiples of INR 10; maximum INR 1 crore. No special-rate income, minimum-tax liability, credits or additional adjustments. Includes 4% cess and statutory rounding.","fields":[{"label":"Assessed taxable income (multiple of INR 10)","type":"money","example":"1000000"}],"sources":["https://www.incometaxindia.gov.in/documents/d/guest/finance-act-2026-pdf-1","https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf"]},
{"id":"profit-in-2026-200","title":"Domestic company · India TY 2026–27 (section 200)","currency":"INR","period":"Tax Year 2026–27 (1 April 2026 to 31 March 2027)","description":"Confirm valid section 200 option, all conditions and deduction restrictions satisfied. Already assessed ordinary taxable income in multiples of INR 10; maximum INR 1 crore. No special-rate income, minimum-tax liability, credits or additional adjustments. Includes 4% cess and statutory rounding. Includes 10% surcharge regardless of income.","fields":[{"label":"Assessed taxable income (multiple of INR 10)","type":"money","example":"1000000"}],"sources":["https://www.incometaxindia.gov.in/documents/d/guest/finance-act-2026-pdf-1","https://www.incometaxindia.gov.in/documents/d/guest/income_tax_act_2025_as_amended_by_fa_act_2026-pdf","https://www.incometaxindia.gov.in/w/section-200-75"]},
{"id":"gst-credit-in","title":"GST credit reconciliation · India (single tax head)","currency":"INR","period":"Calendar 2026 · same tax period","description":"Already assessed output liability and eligible credit for the same GST tax head, after legal restrictions, reversals and utilization order have been independently determined. No cross-head offset, reverse charge, minimum cash payment, refund entitlement or return filing. Arithmetic only.","fields":[{"label":"Output liability for confirmed tax head","type":"money","example":"1800"},{"label":"Eligible usable credit for same head","type":"money","example":"600"}],"sources":["https://cbic-gst.gov.in/input-tax-credit-rules.html","https://www.gstcouncil.gov.in/cgst-rate-notification"]},
{"id":"vat-in-gst-exclusive","title":"India GST · price excluding tax","currency":"INR","period":"Calendar 2026 · user-confirmed rate","description":"Arithmetic for a single ordinary domestic taxable supply using the total GST percentage independently confirmed by the caller for the transaction. No automatic HSN/SAC classification, rate determination, cess, exemptions, tax-head allocation, return preparation or input-credit eligibility. Supported rate input 0–100% is a software input bound, not a list of lawful rates.","fields":[{"label":"Price excluding GST","type":"money","example":"1000"},{"label":"Confirmed total GST rate (%)","type":"money","example":"18"}],"sources":["https://www.gstcouncil.gov.in/cgst-rate-notification"]},
{"id":"vat-in-gst-inclusive","title":"India GST · price including tax","currency":"INR","period":"Calendar 2026 · user-confirmed rate","description":"Arithmetic for a single ordinary domestic taxable supply using the total GST percentage independently confirmed by the caller for the transaction. No automatic HSN/SAC classification, rate determination, cess, exemptions, tax-head allocation, return preparation or input-credit eligibility. Supported rate input 0–100% is a software input bound, not a list of lawful rates.","fields":[{"label":"Price including GST","type":"money","example":"1180"},{"label":"Confirmed total GST rate (%)","type":"money","example":"18"}],"sources":["https://www.gstcouncil.gov.in/cgst-rate-notification"]},
{"id":"partnership-in","title":"Partnership firm / LLP · India","currency":"INR","period":"AY 2026–27 (FY 2025–26)","description":"Ordinary income already assessed under the firm provisions; taxable income at most INR 1 crore and a multiple of INR 10. Confirm no AMT liability, special-rate income, credits, partner-level assessment or other adjustments. Includes cess and final rounding. Historical period only.","fields":[{"label":"Assessed taxable income (multiple of INR 10)","type":"money","example":"1000000"}],"sources":["https://www.incometax.gov.in/iec/foportal/help/partnership-firm-llp","https://www.incometaxindia.gov.in/en/firm"]},
{"id":"gst-credit-au","title":"GST credit reconciliation · Australia","currency":"AUD","period":"Calendar 2026 · same reporting period","description":"GST-registered business. Enter already determined output GST and eligible input GST for the same reporting period. Confirm input credits meet all legal requirements and are not duplicated. Arithmetic reconciliation only; no refund entitlement, credit eligibility, apportionment or BAS preparation.","fields":[{"label":"Output GST already assessed","type":"money","example":"1000"},{"label":"Eligible input GST already assessed","type":"money","example":"400"}],"sources":["https://www.ato.gov.au/businesses-and-organisations/gst-excise-and-indirect-taxes/gst/claiming-gst-credits/when-you-can-claim-a-gst-credit"]},
{"id":"gst-credit-sg","title":"GST credit reconciliation · Singapore","currency":"SGD","period":"Calendar 2026 · same accounting period","description":"GST-registered business. Enter already determined output GST and eligible input GST for the same accounting period, supported by valid documents. Arithmetic reconciliation only; no refund entitlement, claim eligibility or return preparation.","fields":[{"label":"Output GST already assessed","type":"money","example":"900"},{"label":"Eligible input GST already assessed","type":"money","example":"300"}],"sources":["https://www.iras.gov.sg/taxes/goods-services-tax-(gst)/claiming-gst-(input-tax)/conditions-for-claiming-input-tax"]},
  {
    "id": "profit-gb",
    "title": "Company profit tax · UK",
    "currency": "GBP",
    "period": "2026-04-01 to 2027-03-31",
    "description": "UK resident trading company, full financial year, no associated companies, taxable and augmented profits equal, eligible for small profits and marginal relief. Excludes ring fence, other credits and reliefs.",
    "fields": [
      {
        "label": "Taxable company profit",
        "type": "money",
        "example": "100000"
      }
    ],
    "sources": [
      "https://www.gov.uk/corporation-tax-rates",
      "https://www.gov.uk/guidance/corporation-tax-marginal-relief",
      "https://www.legislation.gov.uk/ukpga/2025/8/part/1/crossheading/corporation-tax-charge-and-rates"
    ]
  },
  {
    "id": "profit-ae",
    "title": "Company profit tax · UAE",
    "currency": "AED",
    "period": "Calendar 2026",
    "description": "Ordinary UAE resident juridical person, taxable profit already assessed. No qualifying free-zone treatment, small-business relief, exempt income, foreign credit, or domestic minimum top-up tax.",
    "fields": [
      {
        "label": "Taxable company profit",
        "type": "money",
        "example": "500000"
      }
    ],
    "sources": [
      "https://u.ae/en/information-and-services/finance-and-investment/taxation/corporate-tax"
    ]
  },
  {
    "id": "profit-au",
    "title": "Company profit tax · Australia",
    "currency": "AUD",
    "period": "2025-07-01 to 2026-06-30",
    "description": "Ordinary resident company, full-year taxable profit, confirmed not eligible for base-rate entity reduction, no credits or other concessions.",
    "fields": [
      {
        "label": "Taxable company profit",
        "type": "money",
        "example": "100000"
      }
    ],
    "sources": [
      "https://www.ato.gov.au/tax-rates-and-codes/company-tax-rates/tax-rates-2025-26"
    ]
  },
  {
    "id": "profit-au-bre",
    "title": "Company profit tax · Australia base-rate entity",
    "currency": "AUD",
    "period": "2025-07-01 to 2026-06-30",
    "description": "Ordinary resident company, full-year taxable profit, confirmed base-rate entity eligibility. No determination of turnover, passive income or other concessions.",
    "fields": [
      {
        "label": "Taxable company profit",
        "type": "money",
        "example": "100000"
      }
    ],
    "sources": [
      "https://www.ato.gov.au/tax-rates-and-codes/company-tax-rates/tax-rates-2025-26"
    ]
  },
  {
    "id": "profit-de",
    "title": "Corporate tax and solidarity surcharge · Germany",
    "currency": "EUR",
    "period": "Calendar 2026",
    "description": "Ordinary corporation; assessed taxable profit in whole euros. Corporate income tax and solidarity surcharge only; excludes municipal trade tax, minimum tax, relief and adjustments.",
    "fields": [
      {
        "label": "Taxable company profit",
        "type": "money",
        "example": "100000"
      }
    ],
    "sources": [
      "https://www.gesetze-im-internet.de/kstg_1977/__23.html",
      "https://www.gesetze-im-internet.de/solzg_1995/__4.html"
    ]
  },
  {
    "id": "vat-gb-reduced",
    "title": "Reduced VAT · UK",
    "currency": "GBP",
    "period": "Calendar 2026",
    "description": "Confirmed reduced-rated domestic supply by a registered seller, e.g. qualifying domestic fuel. No classification or place-of-supply determination.",
    "fields": [
      {
        "label": "Price excluding VAT",
        "type": "money",
        "example": "200"
      }
    ],
    "sources": [
      "https://www.gov.uk/vat-rates",
      "https://www.gov.uk/charge-reclaim-record-vat"
    ]
  },
  {
    "id": "vat-gb-zero",
    "title": "Zero-rated VAT · UK",
    "currency": "GBP",
    "period": "Calendar 2026",
    "description": "Confirmed zero-rated domestic supply, not exempt or outside scope. Registered seller; no product classification, registration or recovery assessment.",
    "fields": [
      {
        "label": "Price excluding VAT",
        "type": "money",
        "example": "100"
      }
    ],
    "sources": [
      "https://www.gov.uk/vat-rates"
    ]
  },
  {
    "id": "vat-de-reduced",
    "title": "Reduced VAT · Germany",
    "currency": "EUR",
    "period": "Calendar 2026",
    "description": "Confirmed supply subject to reduced 7% rate under UStG §12(2); no classification or place-of-supply determination.",
    "fields": [
      {
        "label": "Price excluding VAT",
        "type": "money",
        "example": "100"
      }
    ],
    "sources": [
      "https://www.gesetze-im-internet.de/ustg_1980/__12.html"
    ]
  },
  {
    "id": "property-sg-owner",
    "title": "Annual property tax · Singapore owner-occupied",
    "currency": "SGD",
    "period": "Calendar 2026",
    "description": "Full-year residential owner-occupier eligibility, official assessed annual value unchanged. Gross annual property tax before rebates, remission and prorating; annual value is not purchase price.",
    "fields": [
      {
        "label": "Assessed annual value",
        "type": "money",
        "example": "36000"
      }
    ],
    "sources": [
      "https://www.iras.gov.sg/taxes/property-tax/property-owners/property-tax-rates"
    ]
  },
  {
    "id": "property-sg-let",
    "title": "Annual property tax · Singapore non-owner-occupied",
    "currency": "SGD",
    "period": "Calendar 2026",
    "description": "Full-year non-owner-occupied ordinary residential property, not an excluded use. Gross annual tax before rebates, remission and prorating; official assessed annual value unchanged.",
    "fields": [
      {
        "label": "Assessed annual value",
        "type": "money",
        "example": "36000"
      }
    ],
    "sources": [
      "https://www.iras.gov.sg/taxes/property-tax/property-owners/property-tax-rates"
    ]
  },
  {
    "id": "dividend-sg",
    "title": "Dividend tax · Singapore one-tier",
    "currency": "SGD",
    "period": "YA 2026 (2025 income)",
    "description": "Individual shareholder receiving only ordinary dividends from a Singapore resident company under the one-tier system. Excludes co-operatives, foreign dividends, REITs, partnerships and business income.",
    "fields": [
      {
        "label": "Qualifying dividend",
        "type": "money",
        "example": "10000"
      }
    ],
    "sources": [
      "https://www.iras.gov.sg/taxes/individual-income-tax/basics-of-individual-income-tax/what-is-taxable-what-is-not/dividends"
    ]
  },
  {
    "id": "employer-ca",
    "title": "Employer cost · Canada CPP/EI",
    "currency": "CAD",
    "period": "Calendar 2026",
    "description": "One ordinary full-year employee outside Quebec, 18–64, all wages pensionable and insurable, standard employer EI premium without reduced rate. Annual components only; excludes provincial levies, benefits, vacation pay and pay-period rounding.",
    "fields": [
      {
        "label": "Annual gross wages",
        "type": "money",
        "example": "80000"
      }
    ],
    "sources": [
      "https://www.canada.ca/en/services/benefits/publicpensions/cpp/contributions.html",
      "https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/payroll/payroll-deductions-contributions/employment-insurance-ei/ei-premium-rates-maximums.html"
    ]
  },
  {
    "id": "employer-au",
    "title": "Employer cost · Australia super",
    "currency": "AUD",
    "period": "2026-07-01 to 2027-06-30",
    "description": "Ordinary eligible employee, not Norfolk Island, salary equals qualifying earnings, full-year earnings do not exceed $270,830. No additional contributions, state payroll tax, insurance or benefits. Super is not employee income tax.",
    "fields": [
      {
        "label": "Annual qualifying earnings",
        "type": "money",
        "example": "100000"
      }
    ],
    "sources": [
      "https://www.ato.gov.au/businesses-and-organisations/super-for-employers/paying-super-on-payday/how-to-work-out-and-pay-super",
      "https://www.ato.gov.au/businesses-and-organisations/super-for-employers/paying-super-on-payday/what-payments-are-qualifying-earnings/maximum-contributions-base"
    ]
  },
  {
    "id": "employer-sg",
    "title": "Employer cost · Singapore CPF",
    "currency": "SGD",
    "period": "Calendar 2026",
    "description": "Singapore citizen or third-year-or-later PR aged 55 or below throughout year, twelve identical ordinary monthly wages above $750, no additional wages. Whole-dollar input. Employer CPF component only, excludes SDL, benefits and levies.",
    "fields": [
      {
        "label": "Monthly ordinary wages",
        "type": "money",
        "example": "5000"
      }
    ],
    "sources": [
      "https://www.cpf.gov.sg/employer/employer-obligations/how-much-cpf-contributions-to-pay",
      "https://www.cpf.gov.sg/service/article/what-is-the-ordinary-wage-ow-ceiling"
    ]
  },
  {
    "id": "treaty-us-gb",
    "title": "US dividends · UK treaty resident",
    "currency": "USD",
    "period": "Calendar 2026",
    "description": "Ordinary US company dividends to a UK-resident non-US individual beneficial owner entitled to Article 10(2)(b) and Article 23 benefits, valid documentation supplied. No US citizenship, permanent establishment, REIT/RIC, pension, special distribution or saving-clause issue. Source withholding ceiling only; not total tax.",
    "fields": [
      {
        "label": "Gross US dividend",
        "type": "money",
        "example": "1000"
      }
    ],
    "sources": [
      "https://www.gov.uk/government/publications/usa-tax-treaties/2001-uk-usa-double-taxation-convention-as-amended-by-the-2002-protocol-in-force",
      "https://www.irs.gov/individuals/international-taxpayers/tax-treaty-tables"
    ]
  },
  {
    "id": "credit-gb-us",
    "title": "Foreign tax credit · UK on US dividends",
    "currency": "GBP",
    "period": "2026-04-06 to 2027-04-05",
    "description": "Same ordinary dividend and treaty eligibility as US-to-UK dividend tool. Enter gross dividend, eligible US tax actually paid and UK tax attributable to same dividend, all converted to GBP using confirmed applicable exchange rates. No carryforward, special rules, reclaim or computation of residence or attributable UK tax. Estimate credit ceiling only.",
    "fields": [
      {
        "label": "Gross dividend in GBP",
        "type": "money",
        "example": "1000"
      },
      {
        "label": "Eligible US tax paid in GBP",
        "type": "money",
        "example": "150"
      },
      {
        "label": "UK tax attributable in GBP",
        "type": "money",
        "example": "200"
      }
    ],
    "sources": [
      "https://www.gov.uk/government/publications/usa-tax-treaties/2001-uk-usa-double-taxation-convention-as-amended-by-the-2002-protocol-in-force",
      "https://www.gov.uk/tax-foreign-income/taxed-twice"
    ]
  },
  {
    "id": "profit-in",
    "title": "Company profit tax · India concessional regime",
    "currency": "INR",
    "period": "AY 2026–27 (FY 2025–26)",
    "description": "Domestic company that validly opted for section 115BAA under Income-tax Act 1961, all ordinary taxable profit already assessed. No special-rate income, MAT, credits or reliefs; includes flat surcharge and cess, final liability rounded to nearest ₹10. This is the previous income year, not FY 2026–27.",
    "fields": [
      {
        "label": "Taxable profit (whole rupees, multiple of 10)",
        "type": "money",
        "example": "1000000"
      }
    ],
    "sources": [
      "https://www.incometaxindia.gov.in/en/domestic-company",
      "https://wm.incometaxindia.gov.in/w/tax-rates-and-computation"
    ]
  },
  {
    "id": "treaty-us-ca",
    "title": "US dividends · Canadian treaty resident",
    "currency": "USD",
    "period": "Calendar 2026",
    "description": "Ordinary US resident company dividends to Canadian-resident non-US individual beneficial owner entitled to treaty Article X(2)(b), with valid documentation and no saving-clause, permanent-establishment, REIT/RIC, pension or special distribution issue. Source withholding ceiling only; no final tax assessment.",
    "fields": [
      {
        "label": "Gross US dividend",
        "type": "money",
        "example": "1000"
      }
    ],
    "sources": [
      "https://www.canada.ca/en/department-finance/programs/tax-policy/tax-treaties/country/united-states-america-convention-consolidated-1980-1983-1984-1995-1997-2007.html"
    ]
  },
  {
    "id": "treaty-ca-us",
    "title": "Canadian dividends · US treaty resident",
    "currency": "CAD",
    "period": "Calendar 2026",
    "description": "Ordinary Canadian resident company dividends to a US-resident non-Canadian individual beneficial owner entitled to treaty Article X(2)(b), valid documentation and no permanent-establishment, pension or special distribution issue. Source withholding ceiling only; excludes residence-country tax and foreign credits.",
    "fields": [
      {
        "label": "Gross Canadian dividend",
        "type": "money",
        "example": "1000"
      }
    ],
    "sources": [
      "https://www.canada.ca/en/department-finance/programs/tax-policy/tax-treaties/country/united-states-america-convention-consolidated-1980-1983-1984-1995-1997-2007.html"
    ]
  }
];

const max=(a,b)=>a>b?a:b,min=(a,b)=>a<b?a:b;
const round=(n,d=10000n)=>(n+d/2n)/d;
const money=n=>Number(n)/100;
const rows=(...entries)=>entries.map(([label,v])=>({label,amount:money(v)}));
function progressive(x,bounds,rates){let lower=0n,raw=0n;for(let i=0;i<rates.length;i++){const upper=i<bounds.length?BigInt(bounds[i])*100n:x;raw+=max(0n,min(x,upper)-lower)*BigInt(rates[i]);lower=upper;}return round(raw);}
export function extensionEstimate(id,v){
 const scope=extensionScopes.find(x=>x.id===id);if(!scope||v.length!==scope.fields.length||v.some(x=>typeof x!=="bigint"||x<0n))throw Error("Invalid extension scope");
 const [a,b,c]=v;let tax,label="Estimated tax",detail=[];
 if(["partnership-in-2026","profit-in-2026-25","profit-in-2026-30","profit-in-2026-200"].includes(id)){if(a%1000n!==0n||a>1000000000n)throw Error("Taxable income must be a multiple of INR 10 and at most INR 1 crore");const rate=id==="profit-in-2026-200"?2200n:id==="profit-in-2026-25"?2500n:3000n;const base=round(a*rate),surcharge=id==="profit-in-2026-200"?round(base*1000n):0n,cess=round((base+surcharge)*400n),before=base+surcharge+cess;tax=round(before/100n,10n)*1000n;detail=rows(["Assessed taxable income",a],["Income tax before surcharge and cess",base],["Surcharge",surcharge],["Cess",cess],["Final rounding adjustment",tax-before]);}
 else if(id==="vat-in-gst-exclusive"||id==="vat-in-gst-inclusive"){if(b>10000n)throw Error("Enter a confirmed rate from 0 to 100 percent");const exclusive=id.endsWith("-exclusive");const net=exclusive?a:round(a*10000n,10000n+b);tax=exclusive?round(a*b):a-net;label="GST amount at supplied rate";detail=rows(["Price excluding GST",net],["Price including GST",net+tax]);}
 else if(id==="partnership-in"){if(a%1000n!==0n||a>1000000000n)throw Error("Taxable income must be a multiple of INR 10 and at most INR 1 crore");const base=round(a*3000n),cess=round(base*400n),before=base+cess;tax=round(before,1000n)*1000n;label="Estimated ordinary firm income tax";detail=rows(["Taxable income",a],["Income tax before cess",base],["Cess",cess],["Final rounding adjustment",tax-before]);}
 else if(id==="gst-credit-au"||id==="gst-credit-sg"||id==="gst-credit-in"){tax=max(0n,a-b);label="Positive GST balance (arithmetic only)";detail=rows(["Output GST",a],["Confirmed eligible input GST",b],["Excess credits (not a refund determination)",max(0n,b-a)]);}
 else if(id==="profit-gb"){const small=5000000n,upper=25000000n;const relief=a>small&&a<upper?round((upper-a)*3n,200n):0n;tax=a<=small?round(a*1900n):round(a*2500n-(a<upper?(upper-a)*150n:0n));detail=rows(["Taxable profit",a],["Marginal relief",relief],["Profit after modeled tax",a-tax]);}
 else if(id==="profit-in"){if(a%1000n!==0n)throw Error("Taxable profit must be a multiple of INR 10");const base=round(a*2200n),surcharge=round(base*1000n),cess=round((base+surcharge)*400n);tax=round(base+surcharge+cess,1000n)*1000n;detail=rows(["Ordinary income tax",base],["Surcharge",surcharge],["Cess",cess],["Profit after modeled tax",a-tax]);}
 else if(id==="profit-ae"){tax=round(max(0n,a-37500000n)*900n);detail=rows(["Taxable profit above zero-rate band",max(0n,a-37500000n)],["Profit after modeled tax",a-tax]);}
 else if(id==="profit-au"||id==="profit-au-bre"){tax=round(a*(id==="profit-au"?3000n:2500n));detail=rows(["Taxable profit",a],["Profit after modeled tax",a-tax]);}
 else if(id==="profit-de"){if(a%100n!==0n)throw Error("Whole euros required");const corporate=round(a*1500n),solidarity=corporate*550n/10000n;tax=corporate+solidarity;detail=rows(["Corporate income tax",corporate],["Solidarity surcharge",solidarity]);}
 else if(id.startsWith("vat-")){const rate=id==="vat-gb-reduced"?500n:id==="vat-de-reduced"?700n:0n;tax=round(a*rate);detail=rows(["Price excluding VAT",a],["Price including VAT",a+tax]);}
 else if(id==="property-sg-owner"||id==="property-sg-let"){tax=id==="property-sg-owner"?progressive(a,[12000,40000,50000,75000,85000,100000,140000],[0,400,600,1000,1400,2000,2600,3200]):progressive(a,[30000,45000,60000],[1200,2000,2800,3600]);detail=rows(["Assessed annual value",a]);label="Gross annual property tax before rebates";}
 else if(id==="dividend-sg"){tax=0n;detail=rows(["Confirmed qualifying dividend",a],["Exempt amount",a]);}
 else if(id==="employer-ca"){const cpp=round(max(0n,min(a,7460000n)-350000n)*595n),cpp2=round(max(0n,min(a,8500000n)-7460000n)*400n),ei=round(min(a,6890000n)*2282n,100000n);tax=a+cpp+cpp2+ei;label="Annual employer cost (CPP/EI only)";detail=rows(["Gross wages",a],["Employer CPP",cpp],["Employer CPP2",cpp2],["Employer EI",ei]);}
 else if(id==="employer-au"){if(a>27083000n)throw Error("Earnings exceed supported annual maximum");const superannuation=round(a*1200n);tax=a+superannuation;label="Annual employer cost (super only)";detail=rows(["Qualifying earnings",a],["Employer super guarantee",superannuation]);}
 else if(id==="employer-sg"){if(a%100n!==0n||a<=75000n||a>10000000n)throw Error("Whole-dollar wages from SGD 751 to 100,000 required");const base=min(a,800000n),total=round(base*37n,10000n)*100n,employee=base*20n/10000n*100n,employer=total-employee;tax=(a+employer)*12n;label="Annual employer cost (CPF only)";detail=rows(["Annual gross wages",a*12n],["Annual employer CPF",employer*12n],["Annual employee CPF",employee*12n]);}
 else if(["treaty-us-gb","treaty-us-ca","treaty-ca-us"].includes(id)){tax=round(a*1500n);label="Treaty source withholding ceiling";detail=rows(["Gross dividend",a],["Indicative cash after maximum withholding",a-tax]);}
 else if(id==="credit-gb-us"){if(b>a||c>a)throw Error("Tax amounts cannot exceed gross dividend within this scope");const eligible=min(b,round(a*1500n));tax=min(eligible,c);label="Estimated foreign tax credit ceiling";detail=rows(["US tax within treaty ceiling",eligible],["UK attributable tax before credit",c],["UK attributable tax after modeled credit",c-tax],["US tax above treaty ceiling (not credited)",b-eligible]);}
 else throw Error("Unsupported extension");
 return {id,currency:scope.currency,period:scope.period,label,amount:money(tax),detail,sources:scope.sources,warnings:[],activation:false,taxRulesVerified:false};
}
