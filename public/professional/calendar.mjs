// Explicitly selected ordinary UK Self Assessment obligation only.
// Official guidance and dated HMRC announcement corroborate the date.
// No inference of liability from income calculations.
export const SOURCE="https://www.gov.uk/self-assessment-tax-returns/deadlines";
export const CORROBORATION="https://www.gov.uk/government/news/self-assessment-deadline-incoming-100-days-to-go";
export const REVIEWED="2026-12-05";
export const deadline={id:"gb-sa-2025-26",country:"GB",date:"2027-01-31",title:"UK Self Assessment online return and ordinary payment deadline",period:"2025–26",assumptions:"Ordinary individual online return; standard deadline applies, not late registration, special filing date, paper return, or payment through a tax code. Check HMRC notice and applicable exceptions.",source:SOURCE,corroboration:CORROBORATION,productionAuthorized:false};
const day=s=>{if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s)throw Error("Invalid date.");return Date.parse(s);};
export function calendarFor(profile,confirmed,today=new Date().toISOString().slice(0,10)){
 if(!profile||confirmed!==true)throw Error("Select a profile and confirm the specific UK filing obligation.");
 const days=(day(deadline.date)-day(today))/86400000,age=(day(today)-day(REVIEWED))/86400000;
 if(age<0)throw Error("Clock predates evidence review.");
 return {...deadline,profile:profile.name,daysRemaining:days,status:days<0?"past-date-check-with-HMRC":days<=30?"due-within-30-days":"upcoming",sourceFreshness:age>30?"recheck-official-source":"dated-reference",reviewed:REVIEWED};
}
export function ics(item){
 if(item?.id!==deadline.id||item.date!==deadline.date||item.sourceFreshness!=="dated-reference"||item.productionAuthorized!==false)throw Error("Recheck official source before exporting.");
 return ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//YorpHives//TaxPulse research preview//EN","CALSCALE:GREGORIAN","BEGIN:VEVENT","UID:gb-sa-2025-26@taxpulse.yorphives.com","DTSTAMP:20261205T000000Z","DTSTART;VALUE=DATE:20270131","DTEND;VALUE=DATE:20270201","SUMMARY:Check UK Self Assessment deadline","DESCRIPTION:Research reminder only. Confirm applicability with HMRC.","URL:"+SOURCE,"BEGIN:VALARM","TRIGGER:-P7D","ACTION:DISPLAY","DESCRIPTION:Check UK Self Assessment deadline","END:VALARM","END:VEVENT","END:VCALENDAR",""].join("\r\n");
}
