const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const {webcrypto}=require('node:crypto');
function platform(){const map=new Map();return {map,storage:{getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)},locks:{request:(_key,fn)=>fn()},crypto:webcrypto,TextEncoder};}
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
  for(const [id,pane] of panes){
    if(id==='reskontra-body'){
      assert.match(pane.innerHTML,/Tallenna tuotantolaskutuksen osoite/);
      assert.doesNotMatch(pane.innerHTML,/Yhteenvedon haku epäonnistui/);
    }else assert.match(pane.innerHTML,/Laskutuspalvelua ei ole vielä liitetty/);
    assert.doesNotMatch(pane.innerHTML,/Synteettinen Asiakas|Uusi laskuluonnos|Lisää tuote|Lataa CSV|Avoinna yhteensä/);
  }
});
test('Reskontra owner entry saves only a valid private Apps Script exec link and survives reload',async()=>{
  const p=platform(), pane={innerHTML:''}, input={value:''}, toasts=[];
  const panes=new Map([['reskontra-body',pane],['rk-prod-console-url',input]]);
  const sample='https://script.google.com/macros/s/SYNTHETIC_ABC-123/exec';
  function load(){
    const env=freshClient();
    Object.assign(env,{document:{getElementById:id=>panes.get(id)},localStorage:p.storage,esc:x=>String(x??''),showToast:(...a)=>toasts.push(a)});
    vm.runInContext(html.slice(html.indexOf('let reskontraOpenDrafts=new Set()'),html.indexOf('// ── Laskutus: tuoterekisteri/hinnasto')),env);
    return env;
  }
  let env=load();
  await vm.runInContext('renderReskontra()',env);
  assert.match(pane.innerHTML,/rk-prod-console-url/);
  for(const url of ['','javascript:alert(1)','https://example.com/macros/s/ABC/exec','https://script.google.com.evil.example/macros/s/ABC/exec','https://script.google.com/macros/s/ABC/dev','https://script.google.com/macros/s/ABC/exec?url=x']){
    input.value=url;vm.runInContext('saveReskontraProdUrl()',env);
    assert.equal(p.map.size,0);
  }
  input.value=sample;
  vm.runInContext('saveReskontraProdUrl()',env);
  await vm.runInContext('renderReskontra()',env);
  assert.equal(p.map.get('suppilo.billingProdConsoleUrl'),sample);
  assert.match(pane.innerHTML,/Avaa tuotantolaskutus/);
  assert.ok(pane.innerHTML.includes('href="'+sample+'"'));
  assert.match(pane.innerHTML,/noopener noreferrer/);
  assert.doesNotMatch(pane.innerHTML,/NOT_READY|Avoinna yhteensä|Synteettinen Asiakas/);
  env=load();
  await vm.runInContext('renderReskontra()',env);
  assert.ok(pane.innerHTML.includes(sample));
  p.map.set('suppilo.billingProdConsoleUrl','https://evil.example/exec');
  await vm.runInContext('renderReskontra()',env);
  assert.doesNotMatch(pane.innerHTML,/evil.example/);
  assert.match(pane.innerHTML,/Tallenna tuotantolaskutuksen osoite/);
  env.localStorage={getItem(){throw Error('disabled')},setItem(){throw Error('disabled')}};
  await vm.runInContext('renderReskontra()',env);
  input.value=sample;vm.runInContext('saveReskontraProdUrl()',env);
  assert.match(toasts.at(-1)[0],/ei voitu tallentaa/);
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
  client.setTransport(client.createGoogleScriptTransport({withSuccessHandler(){return {withFailureHandler(fail){return {billingRpc(){calls++;fail(new Error('response lost'));}};}};}},platform()));
  const r=await client.call('invoices.issue',{}, {request_id:rid});
  assert.equal(r.error.code,'UNKNOWN_OUTCOME');
  assert.equal(r.request_id,rid);
  assert.equal(calls,failures.length+1);
});

test('HtmlService guards lost writes across reload; same payload reconciles committed operation without duplicate write',async()=>{
  const p=platform(),ledger=new Map(),calls=[];
  function runner(){return {withSuccessHandler(success){return {withFailureHandler(fail){return {billingRpc(req){
    calls.push({method:req.method,request_id:req.request_id});
    if(req.method==='operations.get'){
      const id=req.params.request_id;
      return success(ledger.has(id)?{ok:true,data:{request_id:id,state:'COMMITTED',result:ledger.get(id)},request_id:req.request_id,api_version:1}:{ok:false,error:{code:'NOT_FOUND'},request_id:req.request_id,api_version:1});
    }
    ledger.set(req.request_id,{invoice_id:'I-SAFE'});
    fail(new Error('response lost after commit'));
  }};}};}};}
  let client=freshClient().billingClient;client.setTransport(client.createGoogleScriptTransport(runner(),p));
  const params={account_id:'ID-TEST',rows:[{description:'Do not persist this customer content'}]};
  const a=await client.call('invoices.createDraft',params);assert.equal(a.error.code,'UNKNOWN_OUTCOME');
  assert.equal(ledger.size,1);assert.equal(p.map.size,1);
  assert.doesNotMatch([...p.map.values()][0],/ID-TEST|customer content/);
  client=freshClient().billingClient;client.setTransport(client.createGoogleScriptTransport(runner(),p));
  const different=await client.call('invoices.createDraft',{...params,account_id:'OTHER'});
  assert.equal(different.error.code,'UNKNOWN_OUTCOME');assert.equal(ledger.size,1);
  const same=await client.call('invoices.createDraft',params);
  assert.equal(same.ok,true);assert.equal(same.request_id,a.request_id);assert.equal(same.data.invoice_id,'I-SAFE');
  assert.equal(p.map.size,0);assert.equal(ledger.size,1);
  assert.equal(calls.filter(x=>x.method==='invoices.createDraft').length,1);
});

test('missing safe persistent storage prevents any HtmlService write',async()=>{
  const client=freshClient().billingClient;
  let calls=0;
  client.setTransport(client.createGoogleScriptTransport({withSuccessHandler(){calls++;throw Error('Do not call');}},{}));
  const r=await client.call('invoices.issue',{invoice_id:'I-TEST'});
  assert.equal(r.error.code,'CONFIG_MISMATCH');assert.equal(calls,0);
});

test('reskontra actual UI loads all pages and blocks reminder after dispute or balance change',async()=>{
  const env=freshClient();
  const panes=new Map([['reskontra-body',{innerHTML:''}],['rk-draft-I-51',{innerHTML:''}]]);
  const calls=[],toasts=[];
  const row=(n)=>({invoice_id:'I-'+n,account_id:'ID-X',account_name:'Test',invoice_number:'TEST-'+n,kind:'INVOICE',state:'ISSUED',version:1,due_date:'2027-01-15',balance_cents:n===51?5000:0,dispute_state:'RESOLVED'});
  let current={eligible:false,reason:'DISPUTED',balance:5000};
  env.billingClient.setTransport(req=>{
    calls.push(req.method);
    let data;
    if(req.method==='reskontra.summary')data={as_of:'2027-01-16',open_cents:5000,overdue_cents:5000,disputed_cents:0,forecast_cents:{d30:0,d60:0,d90plus:0},mrr_net_cents:0,arr_net_cents:0,open_invoice_count:1,unallocated_payments:[]};
    else if(req.method==='invoices.list')data=req.params.cursor?{items:[row(51)],next_cursor:null}:{items:Array.from({length:50},(_,i)=>row(i+1)),next_cursor:'50'};
    else if(req.method==='invoices.get')data={invoice:row(51),balance:current.balance};
    else if(req.method==='invoices.reminderCheck')data={...current,delivery_count:0,simulated:true};
    else throw Error('Unexpected request');
    return {ok:true,data,request_id:req.request_id,api_version:1};
  });
  Object.assign(env,{document:{getElementById:id=>panes.get(id)},esc:x=>String(x??''),fmtEur:String,fmtDateShort:String,showToast:(...a)=>toasts.push(a)});
  vm.runInContext(html.slice(html.indexOf('let reskontraOpenDrafts=new Set()'),html.indexOf('// ── Laskutus: tuoterekisteri/hinnasto')),env);
  await vm.runInContext('renderReskontra()',env);
  assert.match(panes.get('reskontra-body').innerHTML,/TEST-51/);
  assert.match(panes.get('reskontra-body').innerHTML,/Tee muistutusluonnos/);
  assert.equal(calls.filter(x=>x==='invoices.list').length,2);
  await vm.runInContext("loadReskontraReminderDraft('I-51')",env);
  await vm.runInContext("sendReskontraReminderSimulated('I-51')",env);
  assert.match(toasts.at(-1)[0],/DISPUTED/);
  current={eligible:true,reason:null,balance:5000};
  await vm.runInContext("loadReskontraReminderDraft('I-51')",env);
  current={eligible:true,reason:null,balance:4000};
  await vm.runInContext("sendReskontraReminderSimulated('I-51')",env);
  assert.match(toasts.at(-1)[0],/Saldo muuttui/);
  assert.equal(calls.includes('dispatches.send'),false);
});

test('explicit review releases missing request only after server tombstone, blocking late writes',async()=>{
  const p=platform(),calls=[],stopped=new Set();
  const runner={withSuccessHandler(success){return {withFailureHandler(fail){return {billingRpc(req){
    calls.push(req);
    if(req.method==='operations.get')return success({ok:false,error:{code:'NOT_FOUND'},request_id:req.request_id,api_version:1});
    if(req.method==='operations.cancelUnseen'){
      stopped.add(req.params.request_id);
      return success({ok:true,data:{request_id:req.params.request_id,state:'FAILED_SAFE'},request_id:req.request_id,api_version:1});
    }
    fail(Error('lost prior request'));
  }};}};}};
  const client=freshClient().billingClient;client.setTransport(client.createGoogleScriptTransport(runner,p));
  const result=await client.call('invoices.createDraft',{account_id:'ID-TEST',rows:[]});
  assert.equal(result.error.code,'UNKNOWN_OUTCOME');
  const status=await client.reviewPending();assert.equal(status.state,'CANCELLED_UNSEEN');
  assert.ok(stopped.has(result.request_id));assert.equal(p.map.size,0);
  assert.equal(calls[2].method,'operations.cancelUnseen');assert.equal(calls[2].params.confirm_cancel_unseen,true);
});

test('accounting preview/list/summary are read-only; posting needs persistent recovery guard',async()=>{
 const client=freshClient().billingClient,calls=[];
 const runner={withSuccessHandler(success){return {withFailureHandler(){return {billingRpc(req){calls.push(req.method);success({ok:true,data:{},request_id:req.request_id,api_version:1});}};}};}};
 client.setTransport(client.createGoogleScriptTransport(runner,{}));
 for(const method of ['accounting.journalConfig','accounting.salesProposal','accounting.journalList','accounting.salesJournalSummary','accounting.cashVatPreview','accounting.cashVatInvoicePreview'])assert.equal((await client.call(method,{})).ok,true);
 const denied=await client.call('accounting.approveSalesProposal',{invoice_id:'SYNTHETIC'});
 assert.equal(denied.error.code,'CONFIG_MISMATCH');assert.equal(calls.includes('accounting.approveSalesProposal'),false);
});
