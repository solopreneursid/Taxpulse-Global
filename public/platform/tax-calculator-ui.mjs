import {parseIncome,calculateIncomeTax} from "./tax-calculator.mjs";
const $=id=>document.getElementById(id);
const income=$("income"),output=$("output"),error=$("input-error");
const formatter=new Intl.NumberFormat("en-GB",{style:"currency",currency:"GBP"});
const money=n=>formatter.format(Number(n)/100);
function element(tag,value,className){const node=document.createElement(tag);node.textContent=value;if(className)node.className=className;return node;}
function row(list,label,value){const div=document.createElement("div");div.append(element("dt",label),element("dd",value));list.append(div);}
function render(){
  error.textContent="";income.removeAttribute("aria-invalid");
  if(!income.value.trim()){output.replaceChildren(element("p","Enter your income to see results."));return;}
  try{
    const r=calculateIncomeTax({jurisdiction:$("country").value,year:$("year").value,period:document.querySelector("input[name=period]:checked").value,income:parseIncome(income.value)});
    const list=document.createElement("dl");
    row(list,"Annual gross income",money(r.gross));
    row(list,"Personal allowance used",money(r.allowance));
    row(list,"Taxable income",money(r.taxable));
    row(list,"Effective income tax rate",(Number(r.effectiveRateHundredths)/100).toFixed(2)+"%");
    row(list,"Annual income tax",money(r.tax));
    row(list,"Employee National Insurance",money(r.employeeNI));
    row(list,"Annual salary after tax and NI",money(r.net));
    row(list,"Average monthly salary after tax and NI",money(r.monthlyNet));
    const details=document.createElement("details"),bands=document.createElement("dl");
    details.append(element("summary","View income tax brackets"));
    for(const b of r.breakdown)row(bands,b.rate+"% band · "+money(b.amount),money(b.tax));
    if(!r.breakdown.length)bands.append(element("p","No taxable income."));
    details.append(bands,element("p","Individual band rounding may differ from the rounded total by one penny."));
    output.replaceChildren(element("p","Estimated annual salary after tax and NI"),element("p",money(r.net),"total"),list,details);
  }catch(e){income.setAttribute("aria-invalid","true");error.textContent=e.message;output.replaceChildren(element("p","Enter a supported income to see results."));}
}
income.addEventListener("input",render);
for(const control of document.querySelectorAll("select,input[name=period]"))control.addEventListener("change",render);
$("clear").addEventListener("click",()=>{income.value="";render();income.focus();});
render();
document.documentElement.dataset.taxReady="true";
