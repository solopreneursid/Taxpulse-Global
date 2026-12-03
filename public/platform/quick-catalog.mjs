export const catalog=Object.freeze({
  "career": {
    "slug": "job-offer-comparison",
    "title": "Job offer comparison calculator",
    "nav": "Compare job offers",
    "description": "Compare two monthly take-home salaries and optional work costs. See the monthly and first-year cash difference instantly.",
    "method": "Subtract monthly work costs from each take-home salary. Subtract the current result from the new result; multiply the difference by 12 and subtract one-time switching costs for the first-year comparison.",
    "example": "A current take-home of 50,000 and a new take-home of 65,000 produce a 15,000 monthly increase before optional costs.",
    "limit": "Does not calculate gross-to-net salary, taxes, pension entitlements or benefits."
  },
  "savings": {
    "slug": "savings-calculator",
    "title": "Monthly savings calculator",
    "nav": "See how much I can save",
    "description": "Enter monthly take-home income and total spending to estimate savings, annual cash change and future cash balances.",
    "method": "Subtract total monthly spending from monthly cash income. Multiply by the forecast months and add any opening savings.",
    "example": "Monthly income of 50,000 and spending of 35,000 produce 15,000 monthly savings and 180,000 annual cash change.",
    "limit": "Assumes constant income and spending. No investment returns, interest or inflation."
  },
  "affordability": {
    "slug": "monthly-affordability-calculator",
    "title": "Monthly expense affordability calculator",
    "nav": "Check affordability",
    "description": "Check what remains after a proposed recurring expense using two amounts: your current monthly surplus and the new expense.",
    "method": "Subtract the proposed expense from the cash remaining after existing commitments. A negative result indicates a monthly gap.",
    "example": "With 15,000 left each month, a new 5,000 expense leaves 10,000.",
    "limit": "A cash-flow check, not a lending decision or comprehensive affordability recommendation."
  },
  "debt": {
    "slug": "debt-payoff-calculator",
    "title": "Debt payoff calculator",
    "nav": "Become debt-free",
    "description": "Estimate loan payoff time from outstanding principal, fixed nominal annual interest and monthly payment.",
    "method": "Charge interest at the nominal annual rate divided by 12, rounded half up to the currency's minor unit. Apply the monthly payment, capped at the balance plus interest; repeat for up to 360 months.",
    "example": "A 1,000 loan at 0% with monthly payments of 300 takes four months to repay.",
    "limit": "Does not model variable rates, fees, daily interest, payment holidays or penalties."
  },
  "reserve": {
    "slug": "tax-reserve-calculator",
    "title": "Tax reserve calculator",
    "nav": "Set aside tax money",
    "description": "Work out how much to set aside each month using your own estimated tax liability and funding deadline.",
    "method": "Subtract payments and money already earmarked from the estimated liability; floor the remaining gap at zero and divide by months, rounding upward to the minor unit.",
    "example": "An estimated liability of 30,000 over six months requires 5,000 per month if nothing has been paid or reserved.",
    "limit": "Does not calculate statutory tax, eligibility, deductions or legal payment deadlines."
  },
  "freelance": {
    "slug": "freelance-hourly-rate-calculator",
    "title": "Freelance hourly rate calculator",
    "nav": "Price my freelance work",
    "description": "Estimate an hourly revenue target from desired monthly income and billable hours, with optional business costs and tax buffer.",
    "method": "Add the monthly target, business costs and additional tax reserve. Divide by billable hours, rounding upward to the minor unit.",
    "example": "A monthly target of 60,000 over 100 billable hours requires 600 per hour before optional costs and reserves.",
    "limit": "Not a market-rate recommendation; no statutory tax or utilization forecast."
  },
  "runway": {
    "slug": "emergency-fund-calculator",
    "title": "Emergency fund runway calculator",
    "nav": "Check my emergency savings",
    "description": "Estimate how many full months accessible cash could cover your spending if all income stops.",
    "method": "Divide accessible savings by monthly spending and round down to full months. Zero spending produces no modeled depletion.",
    "example": "100,000 of accessible cash and 35,000 monthly spending cover two full months.",
    "limit": "Assumes fixed spending, zero income and no returns or unforeseen costs."
  },
  "retirement": {
    "slug": "retirement-cash-runway-calculator",
    "title": "Retirement cash runway calculator",
    "nav": "Estimate retirement cash runway",
    "description": "Estimate how long accessible retirement cash may last with expected monthly income and spending.",
    "method": "Subtract expected income from spending. If there is a deficit, divide accessible cash by the deficit and round down to full months.",
    "example": "3,000,000 of cash with 15,000 income and 35,000 spending covers 150 full months.",
    "limit": "Nominal cash only. Does not model inflation, investment returns, pension eligibility or retirement suitability."
  },
  "mobility": {
    "slug": "relocation-savings-calculator",
    "title": "Relocation savings comparison calculator",
    "nav": "Compare a move abroad",
    "description": "Compare monthly after-tax income and spending in two locations, with an optional moving cost.",
    "method": "Subtract spending from take-home income in each location. Compare monthly savings; multiply by 12 and subtract moving costs for the first-year difference.",
    "example": "Current income of 50,000 and costs of 35,000 versus new income of 65,000 and costs of 45,000 increases monthly cash by 5,000.",
    "limit": "Convert both locations to the selected currency yourself. No live conversion or tax-residency calculation."
  }
});
