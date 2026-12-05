import {createHandler,d1Store} from "./service.mjs";
import {calculateSalary} from "../public/india-first/model.mjs";
export default {fetch(request,env){if(!env.DB)return new Response("Service disabled",{status:503,headers:{"Cache-Control":"no-store","X-Robots-Tag":"noindex, nofollow"}});return createHandler({store:d1Store(env.DB),mode:env.RESEARCH_SERVICE_MODE,calculate:calculateSalary,paymentIntake:env.PAYMENT_INTAKE_MODE==="test-reconciliation-only",webhookSecret:env.RAZORPAY_WEBHOOK_SECRET})(request);}};
