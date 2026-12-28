const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const src = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const clientSrc=src('billing/client/billingClient.js');
const fixtureSrc=src('billing/client/billing-dev-fixture.js');
const html=src('crm.html');
function freshClient(){
  const env=vm.createContext({});
  vm.runInContext(clientSrc,env);
  return env;
}
test('normal CRM never loads the fixture; even loading its script does not activate it',async()=>{
  assert.doesNotMatch(html,/<script[^>]+src=["'][^"']*billing-dev-fixture\.js/);
  const env=freshClient(), client=env.billingClient;
  vm.runInContext(fixtureSrc,env);
  for(const [method,params] of [['account.summary',{account_id:'ID99990001'}],['reskontra.summary',{}],['products.list',{}],['invoices.createDraft',{}],['payments.import',{}],['exports.create',{}]]){
    const r=await client.call(method,params);
    assert.equal(r.ok,false);
    assert.equal(r.error.code,'NOT_READY');
    assert.match(r.error.message,/ei ole vielä liitetty/);
  }
  env.activateBillingDevFixture();
  const r=await client.call('account.summary',{account_id:'ID99990001',as_of:'2027-01-16'});
  assert.equal(r.data.totals.open_cents,5000);
});
test('normal unmatched transport has no fake balances, products or draft button in actual UI',async()=>{
  const env=freshClient();
  const panes=new Map(['billing-summary','reskontra-body','billing-products','billing-invoices'].map(id=>[id,{innerHTML:''}]));
  Object.assign(env,{document:{getElementById:id=>panes.get(id)},currentId:'ID99990001',esc:x=>String(x??''),fmtEur:String});
  const section=html.slice(html.indexOf('let billingSummaryRequestSeq=0;'),html.indexOf('// ── Laskutus: luonnos + rivit'));
  vm.runInContext(section,env);
  await vm.runInContext("Promise.all([renderBillingSummary({spara_id:currentId}),renderReskontra(),renderBillingProducts(),renderBillingInvoices({spara_id:currentId})])",env);
  for(const pane of panes.values()){
    assert.match(pane.innerHTML,/Laskutuspalvelua ei ole vielä liitetty/);
    assert.doesNotMatch(pane.innerHTML,/Synteettinen Asiakas|Uusi laskuluonnos|Lisää tuote|Lataa CSV|Avoinna yhteensä/);
  }
});
test('HtmlService adapter passes only exact RPC envelope and preserves request ID',async()=>{
  const client=freshClient().billingClient;
  const calls=[];
  const scriptRun={withSuccessHandler(success){return {withFailureHandler(fail){return {billingRpc(request){calls.push(request);success({ok:true,data:{items:[]},request_id:request.request_id,api_version:1});}};}};}};
  client.setTransport(client.createGoogleScriptTransport(scriptRun));
  const rid='00000000-0000-4000-8000-000000000001';
  const r=await client.call('products.list',{}, {request_id:rid});
  assert.equal(r.ok,true);
  assert.equal(r.request_id,rid);
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0])),{api_version:1,method:'products.list',request_id:rid,params:{}});
});
test('lost response and sync throw are UNKNOWN_OUTCOME without optimistic success or automatic retry',async()=>{
  const client=freshClient().billingClient;
  const rid='00000000-0000-4000-8000-000000000002';
  let calls=0;
  const failures=[()=>{throw Error('private details');},()=>Promise.reject(Error('private details')),()=>({ok:true,api_version:1,request_id:'different',data:{}}),()=>null];
  for(const impl of failures){
    client.setTransport(req=>{calls++;return impl(req);});
    const r=await client.call('invoices.issue',{invoice_id:'I-TEST'},{request_id:rid});
    assert.equal(r.ok,false);
    assert.equal(r.error.code,'UNKNOWN_OUTCOME');
    assert.equal(r.request_id,rid);
    assert.equal(r.error.retryable,false);
    assert.doesNotMatch(r.error.message,/private details/);
  }
  assert.equal(calls,failures.length);
  client.setTransport(client.createGoogleScriptTransport({withSuccessHandler(){return {withFailureHandler(fail){return {billingRpc(){calls++;fail(new Error('response lost'));}};}};}}));
  const r=await client.call('invoices.issue',{}, {request_id:rid});
  assert.equal(r.error.code,'UNKNOWN_OUTCOME');
  assert.equal(r.request_id,rid);
  assert.equal(calls,failures.length+1);
});
