import test from "node:test";
import assert from "node:assert/strict";
import {sandboxInputs,verifySandbox} from "../scripts/verify-razorpay-sandbox.mjs";
const env={RAZORPAY_TEST_KEY_ID:"rzp_test_fixture",RAZORPAY_TEST_KEY_SECRET:"synthetic-secret",TAXPULSE_TEST_ORDER_ID:"order_Test",TAXPULSE_TEST_PAYMENT_ID:"pay_Test",TAXPULSE_TEST_AMOUNT_PAISE:"10000"};
test("sandbox operator accepts only explicit test credentials and integer paise",()=>{
 assert.equal(sandboxInputs(env).amount,10000);
 for(const update of [{RAZORPAY_TEST_KEY_ID:"rzp_live_fixture"},{RAZORPAY_TEST_KEY_SECRET:""},{TAXPULSE_TEST_AMOUNT_PAISE:"100.00"},{TAXPULSE_TEST_AMOUNT_PAISE:"0"},{TAXPULSE_TEST_AMOUNT_PAISE:"1e4"},{TAXPULSE_TEST_ORDER_ID:"order_Test/other"}])assert.throws(()=>sandboxInputs({...env,...update}));
});
test("read-only sandbox runner reconciles a captured fixture once, without entitlement",async()=>{
 let calls=0;const fetcher=async(url,options)=>{
  calls++;assert.equal(options.method,"GET");assert.equal(options.redirect,"error");
  assert.equal(new URL(url).origin,"https://api.razorpay.com");
  return Response.json(url.endsWith("/orders/order_Test")?{id:"order_Test",status:"paid",amount:10000,amount_paid:10000,currency:"INR"}:{id:"pay_Test",order_id:"order_Test",amount:10000,currency:"INR",status:"captured",captured:true,amount_refunded:0});
 };
 const result=await verifySandbox(env,fetcher);assert.equal(calls,4);assert.equal(result.status,"test-payment-verified");assert.equal(result.duplicateReconciliationPrevented,true);assert.equal(result.entitlementChanged,false);assert.equal(result.commercialAuthorized,false);assert.equal(result.providerMutation,false);assert.equal(result.storage,"ephemeral-sqlite");
});
test("sandbox runner fails on refused or mismatched provider data",async()=>{
 await assert.rejects(verifySandbox(env,async()=>new Response("",{status:403})),/Provider verification unavailable/);
 await assert.rejects(verifySandbox(env,async()=>Response.json({id:"wrong"})),/Payment not fully captured/);
});
