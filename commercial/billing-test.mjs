// Test credentials only. Never provisions a live payment or a paid entitlement.
// Server-only adapter, no credentials in client output or logs.
const oid=/^order_[A-Za-z0-9]{1,80}$/,pid=/^pay_[A-Za-z0-9]{1,80}$/;
export function razorpayTestClient({keyId,keySecret,fetcher=fetch}){
 if(typeof keyId!=="string"||!/^rzp_test_[A-Za-z0-9]+$/.test(keyId)||typeof keySecret!=="string"||keySecret.length<12)throw Error("Razorpay test credentials required");
 const headers={authorization:"Basic "+btoa(keyId+":"+keySecret),"content-type":"application/json"};
 async function get(path){const r=await fetcher("https://api.razorpay.com/v1"+path,{method:"GET",headers,redirect:"error",signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error("Provider verification unavailable");return r.json();}
 return {async verify({orderId,paymentId,amount}){if(!oid.test(orderId)||!pid.test(paymentId)||!Number.isSafeInteger(amount)||amount<=0)throw Error("Invalid test order");const [order,payment]=await Promise.all([get("/orders/"+orderId),get("/payments/"+paymentId)]);if(order.id!==orderId||order.status!=="paid"||order.amount!==amount||order.amount_paid!==amount||order.currency!=="INR"||payment.id!==paymentId||payment.order_id!==orderId||payment.amount!==amount||payment.currency!=="INR"||payment.status!=="captured"||payment.captured!==true||payment.amount_refunded!==0)throw Error("Payment not fully captured or order mismatch");return {orderId,paymentId,amount,currency:"INR",testOnly:true};}};
}
export async function reconcileTestPayment({db,client,orderId,paymentId,now=Date.now()}){
 const order=await db.prepare("SELECT tenant_id,amount FROM test_orders WHERE order_id=?").bind(orderId).first();if(!order)throw Error("Unknown server-enrolled test order");
 const p=await client.verify({orderId,paymentId,amount:order.amount});
 if(p.testOnly!==true||p.orderId!==orderId||p.paymentId!==paymentId||p.amount!==order.amount||p.currency!=="INR")throw Error("Invalid provider verification result");
 const existing=await db.prepare("SELECT payment_id FROM test_reconciliations WHERE order_id=?").bind(orderId).first();if(existing){if(existing.payment_id!==paymentId)throw Error("Order already reconciled with another payment");return {status:"already-reconciled",testOnly:true,entitlementChanged:false};}
 const r=await db.prepare("INSERT INTO test_reconciliations(order_id,payment_id,verified_at,valid_until) VALUES(?,?,?,?) ON CONFLICT(order_id) DO NOTHING").bind(orderId,paymentId,now,now+30*86400000).run();
 if(r.meta.changes!==1){const x=await db.prepare("SELECT payment_id FROM test_reconciliations WHERE order_id=?").bind(orderId).first();if(x?.payment_id!==paymentId)throw Error("Concurrent reconciliation conflict");}
 return {status:"test-reconciliation-recorded",testOnly:true,entitlementChanged:false};
}
