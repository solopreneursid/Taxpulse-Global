import {runCountry} from './country-review.mjs';
const nativeSheet=f=>/\.(?:xlsx|xlsm|xls|xlsb)$/i.test(f?.name||'');
export async function reviewCountryFiles(a,b,options,progress=()=>{}){
 if(!nativeSheet(a)&&!nativeSheet(b))return runCountry(a,b,options,progress);
 if(options.pack!=='uk'||nativeSheet(a)||!(/\.xlsx$/i.test(b?.name||'')))throw Error('Only the second file in UK VAT review can use .xlsx. Use the CSV/TSV templates for other inputs.');
 progress('Reading the UK VAT workbook locally…');
 const {readUKVATWorkbook}=await import('./uk-vat-xlsx.mjs');
 const result=await readUKVATWorkbook(b);
 const source={name:b.name,sheetName:result.sheetName,positions:new Map(result.positions.map(({reference,cell})=>[reference,cell])),warnings:result.warnings||[]};
 const normalized={...options,files:{...options.files,b:{separator:'comma',encoding:'utf-8',amountFormat:'dot'}}};
 return runCountry(a,result.file,normalized,progress,source);
}
