# Country Review

Country Review compares two prepared files for one entity and period. It reports what the files say, not what a tax return should say. A match is not evidence that either source is correct, complete or filed.

## Run a review

1. Open **Country Review** and choose the workflow. Run its fictional example or download its two templates.
2. Export or obtain the two source records described below. Keep the originals and use the templates to prepare UTF-8 CSV or TSV copies. These are TaxPulse templates, not native exports. Use non-sensitive aliases and omit tax IDs, customer details, bank data and credentials.
3. Confirm the entity, period and currency, plus any workflow-specific comparison basis. Where a file supplies per-row entity, period or currency, those fields are checked against the declared scope; otherwise the declaration is not independently verified. Each file supports up to 25,000 data rows and 12 MiB.
4. Inspect one-sided records, duplicates, mismatches and status exceptions before handing over the result. Compare supplied amounts exactly; no tax rates, currency conversions or inferred corrections are applied. Verify anything unexpected against the original source records.

## Five workflows

### United Kingdom · VAT workpaper (GBP)

- **Left:** An independently prepared workpaper. **Right:** The saved Xero UK VAT Return snapshot for the same organization and VAT period.
- **Columns:** `reference,amount`. Use one line per supplied box, `BOX1` through `BOX9`. Include explicit zeros where the source supplies them. Do not treat a blank or missing value as zero.
- Xero documents Excel and PDF exports from its VAT Return screen. Map the return totals into the template; a custom-date VAT transaction list is not a like-for-like substitute because it omits late claims. HMRC says filed returns are viewable in the Business Tax Account and retrievable through its authenticated API. The UK preview also accepts a constrained .xlsx workbook for the second file when one clear nine-box grid with stored numeric values is found. Values remain as recorded, with workbook row provenance. This workbook option is a pilot candidate: representative authorized Xero export versions have not yet been qualified. Neither a native HMRC CSV nor automatic compatibility with all workbooks is assumed. This is not Making Tax Digital bridging or part of a filing chain.
- Sources: [Xero UK VAT Return](https://central.xero.com/0/article/The-VAT-Return) · [HMRC VAT Return boxes](https://www.gov.uk/guidance/how-to-fill-in-and-submit-your-vat-return-vat-notice-70012#section3) · [HMRC filed returns](https://developer.service.hmrc.gov.uk/guides/vat-mtd-end-to-end-service-guide/documentation/obligations.html#view-a-previously-submitted-vat-return) · [MTD digital links](https://www.gov.uk/government/publications/vat-notice-70022-making-tax-digital-for-vat/vat-notice-70022-making-tax-digital-for-vat#digital-record-keeping)

### United Arab Emirates · VAT201 controls (AED)

- **Left:** Ledger-derived control totals already prepared by the reviewer. **Right:** The corresponding totals shown in the draft VAT201 for the same entity and tax period. Use a normalized comparison copy of the draft figures; no portal export is assumed.
- **Columns:** `reference,amount`. Use `BOX12` for total due tax, `BOX13` for total recoverable tax and `BOX14` for the supplied net figure. Retain the source sign. This check does not derive box 14, review the underlying tax treatment or establish a refund entitlement.
- Sources: [FTA VAT Returns User Guide](https://tax.gov.ae/-/media/Files/EN/PDF/Guides/VAT-Returns-User-Guide.pdf#page=23) · [FTA VAT filing and payments](https://tax.gov.ae/en/taxes/Vat/vat.topics/filing.vat.returns.and.making.payments.aspx)

### Australia · BAS controls (AUD)

- **Left:** Ledger-derived BAS control totals. **Right:** The same entity's draft Business Activity Statement totals for the same period.
- **Columns:** `reference,amount`, with `G1` (total sales), `1A` (GST on sales) and `1B` (GST on purchases). Confirm the accounting basis and whether G1 includes GST before comparing. Do not compare inclusive and exclusive sales figures or cash and non-cash basis totals as if they were alike. This is not a BAS for lodgment.
- Sources: [ATO GST reporting methods](https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/business-activity-statements-bas/goods-and-services-tax-gst/gst-reporting-methods) · [ATO G1 reporting conventions](https://www.ato.gov.au/businesses-and-organisations/gst-excise-and-indirect-taxes/gst/completing-your-bas-for-gst/choose-a-method-to-complete-your-bas) · [ATO 1A and 1B](https://www.ato.gov.au/businesses-and-organisations/gst-excise-and-indirect-taxes/gst/completing-your-bas-for-gst/complete-your-bas/step-5-summary)

### France · E-invoice status (EUR)

- **Left:** Sales register for one French issuer. **Right:** A selected snapshot of that issuer's records and statuses from one accredited platform (`plateforme agréée`).
- **Columns:** `reference,document_type` on both sides; add `status` on the platform side. Distinguish invoices from credit notes. Map provider statuses explicitly using the template, keeping rejected, refused and pending distinct. The tool does not choose the latest event; duplicate keys stay ambiguous. A missing row is not proof of rejection, and a reported status is not proof of legal transmission.
- Sources: [DGFiP e-invoicing overview](https://www.impots.gouv.fr/professionnel/je-decouvre-la-facturation-electronique) · [DGFiP accredited platform list](https://www.impots.gouv.fr/je-consulte-la-liste-des-plateformes-agreees) · [DGFiP practical guide to rejection and refusal](https://www.impots.gouv.fr/sites/default/files/media/1_metier/2_professionnel/EV/2_gestion/290_facturation_electronique/guide_pratique_facturation_electronique.pdf)

### United States · California marketplace sales (USD)

- **Left:** One seller's California order-line ledger, with direct and marketplace channels identified. **Right:** One marketplace's event-level report for the same seller, period and scope. Use order plus line as the reference and keep sales and refunds separate.
- **Columns:** `reference,event,state,sales,tax` on both sides; add `channel` (`direct` or `marketplace`) on the seller side only. Use state `CA`; declare comparable amount and refund conventions. Direct transactions are outside the marketplace control. Do not substitute settlement or payout amounts for order-line sales and tax. The tool does not decide legal responsibility, taxability, nexus, or rates.
- Sources: [CDTFA Marketplace Facilitator Act guide](https://cdtfa.ca.gov/industry/mpfact.htm) · [CDTFA online marketplace guidance](https://cdtfa.ca.gov/formspubs/pub109/online-marketplaces-and-fulfillment-centers.htm)

## Before using real client files

Obtain one sanitized source pair per workflow and confirm the current report or portal format with its owner. Validate the mapping and amount conventions with a local reviewer, including explicit zero versus missing rows, fractional differences, duplicates, refund signs, entity/period mismatches, French status vocabulary, and California direct versus marketplace transactions. Do not claim native import support until it has been tested against representative exports. Recheck the official guidance when a filing period, form, provider or mapping changes. Country Review does not file returns, authorize corrections or replace the official records or professional review.
