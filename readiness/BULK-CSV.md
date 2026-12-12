# Real and large CSV files in TaxPulse

Bulk CSV is the new high-volume reconciliation path. It does not increase the input limits of the earlier Compare Records, Payout Explainer, Review Replay or Response Inbox screens.

## Reconcile an export

1. Choose two CSV or TSV files for the same entity and period. Each file can be up to 50 MiB and 250,000 data records, whichever limit comes first. Use a current desktop browser for large files.
2. Choose comma, semicolon or tab and UTF-8 or Windows-1252. Columns are detected from the header, not from a template. Select a reference, amount, and currency column or an explicit fixed currency for each file. Where a reference is reused, map a second key in both files. Choose the actual number format; the importer never guesses decimal separators.
3. Compare. Matches are exact after trimming keys and require the same currency. Duplicates remain ambiguous. Invalid rows retain source line numbers. When a rejected row has a valid mapped key and the other file contains an accepted row with that same key, the result is **Counterpart rejected**, not matched or missing. It includes the affected file and source lines. Results with any rejected rows remain partial; rows without a reliable key cannot be linked. Fix rejected lines in the original export before relying on partial results.
4. Search or page through results, then download exceptions, all results, or rejected source lines. For duplicate and rejected groups the full count and first eight source lines per side are shown. The rejected-lines CSV lists every rejected input row, with its mapped key when readable. When opening a CSV in a spreadsheet, explicitly import reference columns as text to preserve leading zeros.

A dedicated worker processes files in chunks, retains only mapped fields and summarized groups, and returns 50 display rows at a time. It does not use TaxPulse servers or send source files to analytics. Source files, matches and reject details are not saved by the workspace. Use Clear or leave the view to discard the worker state. Treat exports and the operating device as sensitive. This is not encrypted document storage, identity-based sign-off, a multi-user batch queue, tax-credit eligibility, or filing. XLSX files must be exported to CSV first.

## Evidence for this release

These runs used the same reconciliation engine as the browser worker. They verify these inputs, not every file shape or device.

| Run | Inputs | Observed result |
| --- | --- | --- |
| Unmodified public files | Leeds City Council April and June 2026 expenditure CSVs, 6,726,891 and 6,154,904 bytes; Windows-1252; reference mapped to Transaction Number, amount to Amount, fixed currency GBP | 26,326 and 24,056 accepted rows; 0 rejected. As expected these distinct reporting periods had no shared keys. The April file compared with itself yielded 26,326 matches and no differences. |
| Boundary-sized generated volume | 250,000 records per file, approximately 41 MiB per file, with different header names and 250 seeded amount changes | 249,750 matches, 250 differences, 0 rejected. The full results export was 33,017,286 bytes. This is a controlled cloud run, not a phone or customer speed claim. |
| Browser exercise | Built-in synthetic benchmark, 100,000 records per file | Runs from the actual app through the background worker, with paging and CSV export verified. |

Public inputs: [Leeds Council spending catalogue](https://www.data.gov.uk/dataset/814c2684-f2ca-48d7-8503-785d55f87b3b/council-spending), [April file](https://datamillnorth.org/download/2gpp0/s40/spending_2026_4.csv), [June file](https://datamillnorth.org/download/2gpp0/qlp/spending_2026_06.csv). Neither the public CSV contents nor any customer records are checked into this repo.

Use [bulk-benchmark.mjs](scripts/bulk-benchmark.mjs) with the two public file paths, or run it without inputs for the synthetic stress check. The tested SHA-256 digests are:

- April: bbdaa90ac566c75dae722d762c4667ce3c709332f61e0fae113de0bd3877d62f
- June: 861268c3e3af69e21995f31d7e6bde477fc22fd793f69b251a92c6edd38fdcd7
