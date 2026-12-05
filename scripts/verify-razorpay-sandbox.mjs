import {DatabaseSync} from "node:sqlite";
import {readFile} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {razorpayTestClient,reconcileTestPayment} from "../commercial/billing-test.mjs";

export function sandboxInputs(env){
 const {RAZORPAY_TEST_KEY_ID:keyId,RAZORPAY_TEST_KEY_SECRET:keySecret,TAXPULSE_TEST_ORDER_ID:orderId,TAXPULSE_TEST_PAYMENT_ID:paymentId,TAXPULSE_TEST_AMOUNT_PAISE:raw}=env;
 if(typeof keyId!=="string"||!/^rzp_test_[A-Za-z0-9]+$/.test(keyId)||typeof keySecret!=="string"||keySecret.length<12||typeof orderId!=="string"||!/^order_[A-Za-z0-9]{1,80}$/.test(orderId)||typeof paymentId!=="string"||!/^pay_[A-Za-z0-9]{1,80}$/.test(paymentId)||typeof raw!=="string"||!/^[1-9][0-9]{0,8}$/.test(raw))throw Error("Valid test-only credentials, order, payment and expected amount in paise required");
 return {keyId,keySecret,orderId,paymentId,amount:Number(raw)};
}
export async function verifySandbox(env,fetcher=fetch){
 const {keyId,keySecret,orderId,paymentId,amount}=sandboxInputs(env);
 const client=razorpayTestClient({keyId,keySecret,fetcher});
 const db=new DatabaseSync(":memory:");
 try{
  db.exec(await readFile(new URL("../commercial/schema.sql",import.meta.url),"utf8"));
  db.prepare("INSERT INTO tenants VALUES(?,1)").run("sandbox-verification");
  db.prepare("INSERT INTO test_orders VALUES(?,?,?,'INR',?)").run(orderId,"sandbox-verification",amount,Date.now());
  const adapter={prepare(sql){return {bind(...args){const statement=db.prepare(sql);return {first:async()=>statement.get(...args)??null,run:async()=>({meta:{changes:Number(statement.run(...args).changes)}})};}};}};
  const first=await reconcileTestPayment({db:adapter,client,orderId,paymentId});
  const second=await reconcileTestPayment({db:adapter,client,orderId,paymentId});
  if(first.status!=="test-reconciliation-recorded"||second.status!=="already-reconciled"||first.entitlementChanged!==false||second.entitlementChanged!==false||db.prepare("SELECT count(*) AS n FROM test_reconciliations").get().n!==1||db.prepare("SELECT count(*) AS n FROM entitlements").get().n!==0)throw Error("Sandbox reconciliation acceptance failed");
  return {status:"test-payment-verified",currency:"INR",duplicateReconciliationPrevented:true,entitlementChanged:false,commercialAuthorized:false,productionAuthorized:false,providerMutation:false,storage:"ephemeral-sqlite"};
 }finally{db.close();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{console.log(JSON.stringify(await verifySandbox(process.env),null,2));}
 catch{console.error("Sandbox acceptance failed: check test-only credentials, independently recorded order amount, captured payment and provider availability. No live charge or entitlement was attempted.");process.exitCode=1;}
}
