'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const {READ,WRITES,SALES_WRITES,BUYER,SELLER,validate,validateResponse}=require('../billing/gateway/policy.js');
const {scriptWrapper,createSyntheticGatewayCore}=require('./helpers/billing-gateway-fixture.cjs');
const {createBillingGateway,MAX_BODY_BYTES,RPC_PATH}=require('../billing/gateway/http.cjs');
const {createGoogleScriptsRun,createGoogleRuntime}=require('../billing/gateway/google.cjs');
const {configuration}=require('../billing/gateway/index.cjs');
const origin='https://crm.example.invalid',audience='TEST-GIS.apps.googleusercontent.com',subject='1234567890';
const token='valid.jwt.test',rid=()=>crypto.randomUUID();
const claims=(extra={})=>({aud:audience,iss:'https://accounts.google.com',sub:subject,exp:Math.floor(Date.now()/1000)+3600,...extra});
const req=(method='reskontra.summary',params={},request_id=rid())=>({api_version:1,method,request_id,params});
const accountData={spara_id:'ID99990001',yritys_nimi:BUYER.name,juridinen_yhtio:BUYER.name,y_tunnus:BUYER.tax_id,osoite:BUYER.address,postinumero:BUYER.postal_code,kaupunki:BUYER.city};
const sampleInvoice=(state='ISSUED')=>({invoice_id:'synthetic-invoice',account_id:'ID99990001',kind:'INVOICE',currency:'EUR',state,invoice_number:state==='ISSUED'?'TEST-900001':null,buyer_snapshot_json:BUYER,seller_snapshot_json:SELLER,recipient_snapshot_json:null});
const sampleInvoiceResult=(state='ISSUED')=>({invoice:sampleInvoice(state),rows:[{invoice_id:'synthetic-invoice',description:'TEST-rivi'}],version:2,totals:{}});
const sampleProduct={product_id:'synthetic-product',sku:'TEST-SKU',name:'TEST-tuote',description:'TEST-selite'};
const goodData=r=>{
  if(r.method==='accounts.get')return accountData;
  if(r.method==='accounts.search')return {items:[{account_id:'ID99990001',name:BUYER.name,tax_id:BUYER.tax_id}]};
  if(r.method==='invoices.list')return {items:[sampleInvoice()],next_cursor:null};
  if(r.method==='invoices.preview')return {snapshot:sampleInvoiceResult('DRAFT'),totals:{},draft_label:'LUONNOS',validation:[]};
  if(['invoices.createDraft','invoices.updateDraft','invoices.creditDraft'].includes(r.method))return sampleInvoiceResult('DRAFT');
  if(r.method==='invoices.abandonDraft')return sampleInvoiceResult('ABANDONED');
  if(r.method.startsWith('invoices.')&&r.method!=='invoices.reminderCheck')return sampleInvoiceResult();
  if(r.method==='products.list')return {items:[sampleProduct],next_cursor:null};
  if(r.method==='products.save')return {product:sampleProduct};
  if(r.method==='operations.get')return {request_id:r.params.request_id,state:'COMMITTED',result:sampleInvoiceResult()};
  if(r.method==='operations.cancelUnseen')return {request_id:r.params.request_id,state:'FAILED_SAFE'};
  return {fixture:true};
};
const wrap=(r,data=goodData(r))=>({environment:'TEST',response:{api_version:1,request_id:r.request_id,ok:true,data}});
const failure=(r,code)=>({environment:'TEST',response:{api_version:1,request_id:r.request_id,ok:false,error:{code,message:'TEST engine error',field_errors:[],retryable:false}}});
const clone=x=>JSON.parse(JSON.stringify(x));
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function start(t,overrides={}){
  const calls=[],checks=[];
  const server=createBillingGateway({origin,audience,ownerSub:subject,
    verifyIdToken:async (actual,aud)=>{checks.push([actual,aud]);if(actual!==token)throw Error('sensitive exception');return claims();},
    runScript:async r=>{calls.push(clone(r));return wrap(r);},...overrides});
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();}));
  const base='http://127.0.0.1:'+server.address().port;
  const post=async (body=req(),headers={},target=RPC_PATH)=>{
    const response=await fetch(base+target,{method:'POST',
      headers:{origin,authorization:'Bearer '+token,'content-type':'application/json',...headers},
      body:typeof body==='string'?body:JSON.stringify(body)});
    return {status:response.status,headers:response.headers,body:await response.json()};
  };
  return {base,post,calls,checks};
}
test('real HTTP health and exact CORS preflight expose only the TEST service and no credentials',async t=>{
  const s=await start(t);
  const h=await fetch(s.base+'/health');
  assert.deepEqual(await h.json(),{ok:true,environment:'TEST',api_version:1});
  assert.equal(h.headers.get('cache-control'),'no-store');
  assert.equal(h.headers.get('access-control-allow-origin'),null);
  const p=await fetch(s.base+RPC_PATH,{method:'OPTIONS',headers:{
    origin,'access-control-request-method':'POST','access-control-request-headers':'authorization,content-type'
  }});
  assert.equal(p.status,204);assert.equal(p.headers.get('access-control-allow-origin'),origin);
  assert.equal(p.headers.get('access-control-allow-credentials'),null);
  const bad=await fetch(s.base+RPC_PATH,{method:'OPTIONS',headers:{
    origin:origin+'.evil.invalid','access-control-request-method':'POST','access-control-request-headers':'authorization,content-type'
  }});
  assert.equal(bad.status,403);assert.equal(bad.headers.get('access-control-allow-origin'),null);
  const badHeader=await fetch(s.base+RPC_PATH,{method:'OPTIONS',headers:{
    origin,'access-control-request-method':'POST','access-control-request-headers':'authorization,x-something'
  }});
  assert.equal(badHeader.status,403);assert.equal(s.calls.length,0);assert.equal(s.checks.length,0);
});
test('direct POST requires exact origin, Bearer Google token and verified owner subject',async t=>{
  const s=await start(t);
  const r=req();
  for(const [headers,status] of [[{origin:origin+'.evil.invalid'},403],[{origin:'null'},403],
      [{authorization:''},401],[{authorization:'Basic abc'},401],[{authorization:'Bearer another.jwt.token'},401]]){
    const x=await s.post(r,headers);assert.equal(x.status,status);
    assert.equal(x.body.ok,false);assert.doesNotMatch(JSON.stringify(x.body),/sensitive exception/);
  }
  assert.equal(s.calls.length,0);
  const success=await s.post(r);
  assert.equal(success.status,200);assert.deepEqual(success.body,wrap(r).response);
  assert.equal(success.headers.get('access-control-allow-origin'),origin);
  assert.equal(success.headers.get('cache-control'),'no-store');
  assert.deepEqual(s.calls,[r]);assert.deepEqual(s.checks.at(-1),[token,audience]);
});
test('verified token still fails closed for non-owner, wrong audience/issuer or expired identity',async t=>{
  let actual=claims({sub:'other'});
  const s=await start(t,{verifyIdToken:async()=>actual});
  const r=req();
  assert.equal((await s.post(r)).status,403);
  for(const payload of [claims({aud:'other'}),claims({iss:'https://evil.invalid'}),claims({exp:1}),claims({sub:''}),null]){
    actual=payload;const x=await s.post(r);assert.equal(x.status,401);assert.equal(x.body.request_id,r.request_id);
  }
  assert.equal(s.calls.length,0);
  actual=claims({iss:'accounts.google.com'});
  assert.equal((await s.post(r)).body.ok,true);
});
test('invalid input, body limits, query paths and forbidden overrides fail before dispatch',async t=>{
  const s=await start(t);
  const r=req();
  for(const body of ['{',[],null,{...r,api_version:2},{...r,params:[]},{...r,request_id:'not-a-uuid'},
      {...r,extra:1},req('accounts.get',{account_id:'ID-PROD'}),req('reskontra.summary',{sheet_id:'external-sheet'}),
      req('reskontra.summary',{nested:{deploymentId:'override'}}),
      '{"api_version":1,"method":"reskontra.summary","request_id":"'+r.request_id+'","params":{"__proto__":{}}}']){
    const x=await s.post(body);assert.ok([400,403].includes(x.status),JSON.stringify(x.body));
  }
  const big=await s.post(req('reskontra.summary',{huge:'x'.repeat(MAX_BODY_BYTES)}));
  assert.equal(big.status,413);
  assert.equal((await s.post(r,{'content-type':'text/plain'})).status,415);
  assert.equal((await s.post(r,{'content-encoding':'gzip'})).status,415);
  assert.equal((await s.post(r,{},RPC_PATH+'?deployment=evil')).status,404);
  assert.equal(s.calls.length,0);
});
test('first-stage allowlist matches client read methods and only selected synthetic sales writes',async t=>{
  const client=fs.readFileSync(path.join(__dirname,'../billing/client/billingClient.js'),'utf8');
  const readSource=client.match(/var readMethods\s*=\s*\[([\s\S]*?)\];/)?.[1];
  assert.ok(readSource,'existing read-method source');
  for(const method of READ)assert.ok(readSource.includes("'"+method+"'"),method);
  const s=await start(t);
  const blocked=['dispatches.send','pdf.archive','subscriptions.generateDue','contracts.save','payments.import',
    'payments.allocate','exports.create','exports.get','dispatches.get','contracts.list','accounting.approveSalesProposal','accounting.recordCashVatPurchase',
    'accounting.approveCashVatEvent','accounting.reviewCashVatMonth','accounting.previewCashVatBankStatement',
    'accounting.previewCashVatOpeningImport','runBillingSmokeTest','billingRpc','setupBillingProduction_'];
  for(const method of blocked){
    const x=await s.post(req(method,{}));
    assert.equal(x.status,403,method);assert.equal(x.body.error.code,'NOT_READY');
    assert.ok(!READ.includes(method)&&!WRITES.includes(method));
  }
  const original=rid();
  const bad=await s.post(req('operations.cancelUnseen',{request_id:original,method:'payments.import',confirm_cancel_unseen:true}));
  assert.equal(bad.body.error.code,'FORBIDDEN');assert.equal(s.calls.length,0);
  for(const [method,params] of [['products.save',{product:sampleProduct}],['invoices.createDraft',{rows:[{description:'TEST-rivi'}]}],
    ['invoices.updateDraft',{rows:[{description:'Synteettinen rivi'}]}],['invoices.issue',{}],
    ['invoices.creditDraft',{reason:'TEST-hyvitys'}],['invoices.abandonDraft',{reason:'TEST-hylkäys'}],['invoices.setDispute',{reason:'TEST-riita'}]]){
    assert.ok(SALES_WRITES.includes(method));assert.equal(validate(req(method,params)),null);
  }
  const cancel=req('operations.cancelUnseen',{request_id:original,method:'invoices.issue',confirm_cancel_unseen:true});
  assert.equal((await s.post(cancel)).body.ok,true);assert.deepEqual(s.calls,[cancel]);
});
test('synthetic customer selection and fixture snapshot only; no real recipient or references',async t=>{
  const s=await start(t);
  for(const bad of [
    req('accounts.search',{query:'Real company'}),req('accounts.search',{query:'oy'}),req('accounts.search',{query:'synt'}),req('accounts.search',{query:'test-only'}),
    req('accounts.get',{account_id:'ID12345678'}),
    req('invoices.createDraft',{account_id:'ID99990002'}),
    req('invoices.updateDraft',{patch:{buyer_snapshot_json:{...BUYER,tax_id:'1234567-8'}}}),
    req('invoices.updateDraft',{patch:{recipient_snapshot_json:{email:'real@example.com'}}}),
    req('invoices.updateDraft',{patch:{recipient_snapshot_json:{name:'Real Person',email:'test@example.invalid'}}}),
    req('invoices.updateDraft',{patch:{recipient_contact_id:'CONTACT-REAL'}}),
    req('invoices.createDraft',{deal_id:'REAL-DEAL'}),
    req('invoices.updateDraft',{patch:{order_ref:'REAL-REFERENCE'}})
  ])assert.equal((await s.post(bad)).body.error.code,'FORBIDDEN');
  assert.equal(s.calls.length,0);
  for(const good of [req('accounts.search',{query:'Synteettinen'}),req('accounts.get',{account_id:'ID99990001'}),
      req('invoices.updateDraft',{patch:{buyer_snapshot_json:BUYER,recipient_snapshot_json:{email:'test@example.invalid'},order_ref:'TEST-1'}})]){
    assert.equal((await s.post(good)).body.ok,true);
  }
  assert.equal(s.calls.length,3);
  for(const query of ['synteettinen','SYNTEETTINEN ASIAKAS OY','id99990001'])assert.equal((await s.post(req('accounts.search',{query}))).body.ok,true);
});
test('synthetic free text is enforced on selected sales writes',async t=>{
  const s=await start(t);
  for(const body of [
    req('products.save',{product:{...sampleProduct,sku:'REAL-SKU'}}),
    req('products.save',{product:{...sampleProduct,name:'Unmarked product'}}),
    req('products.save',{product:{...sampleProduct,description:'Unmarked description'}}),
    req('invoices.createDraft',{account_id:'ID99990001',rows:[{description:'Real service'}]}),
    req('invoices.updateDraft',{rows:[{description:'No marker'}]}),
    req('invoices.creditDraft',{reason:'Unmarked reason'}),
    req('invoices.abandonDraft',{reason:'Unmarked reason'}),
    req('invoices.setDispute',{reason:'Unmarked reason'}),
    req('invoices.updateDraft',{patch:{order_ref:'Synteettinen viite'}})
  ])assert.equal((await s.post(body)).body.error.code,'FORBIDDEN');
  assert.equal(s.calls.length,0);
  assert.equal((await s.post(req('products.save',{product:sampleProduct}))).body.ok,true);
  assert.equal((await s.post(req('invoices.createDraft',{rows:[{description:'TEST-rivi'}]}))).body.ok,true);
  assert.equal((await s.post(req('invoices.creditDraft',{reason:'Synteettinen hyvityssyy'}))).body.ok,true);
});
test('mixed account/invoice data is rejected at both boundaries, write and recovery cannot be cleared',async t=>{
  let reply;
  const s=await start(t,{runScript:async()=>reply});
  const w=scriptWrapper(()=>reply.response);
  const realAccount={...accountData,spara_id:'REAL-ID',yritys_nimi:'DO_NOT_LEAK'};
  const wrongBuyer={...BUYER,name:'DO_NOT_LEAK'};
  const badInvoice={...sampleInvoice(),invoice_number:'SP-7300000',buyer_snapshot_json:wrongBuyer};
  const realSeller={...SELLER,tax_id:'1234567-8'};
  const badCases=[
    [req('accounts.get',{account_id:'ID99990001'}),realAccount],
    [req('accounts.get',{account_id:'ID99990001'}),{...accountData,private_note:'DO_NOT_LEAK'}],
    [req('accounts.search',{query:'Synteettinen'}),{items:[...goodData(req('accounts.search')).items,{account_id:'REAL-ID',name:'DO_NOT_LEAK',tax_id:'1234567-8'}]}],
    [req('invoices.list'),{items:[sampleInvoice(),badInvoice],next_cursor:null}],
    [req('invoices.get'),{...sampleInvoiceResult(),invoice:badInvoice}],
    [req('invoices.get'),{...sampleInvoiceResult(),invoice:{...sampleInvoice(),seller_snapshot_json:realSeller}}],
    [req('invoices.get'),{...sampleInvoiceResult(),rows:[{invoice_id:'synthetic-invoice',description:'DO_NOT_LEAK'}]}],
    [req('invoices.get'),{...sampleInvoiceResult(),dispatches:[{archive_id:'DO_NOT_LEAK'}]}],
    [req('invoices.preview'),{snapshot:{...sampleInvoiceResult(),invoice:badInvoice},totals:{},draft_label:null,validation:[]}],
    [req('invoices.createDraft',{rows:[{description:'TEST-rivi'}]}),{...sampleInvoiceResult(),invoice:badInvoice}],
    [req('invoices.updateDraft'),{...sampleInvoiceResult(),invoice:badInvoice}],
    [req('invoices.issue'),{...sampleInvoiceResult(),invoice:badInvoice}],
    [req('invoices.creditDraft',{reason:'TEST-hyvitys'}),{...sampleInvoiceResult(),invoice:badInvoice}],
    [req('products.save',{product:sampleProduct}),{product:{...sampleProduct,name:'DO_NOT_LEAK'}}],
    [req('operations.get',{request_id:rid()}),{request_id:'wrong',state:'COMMITTED',result:{...sampleInvoiceResult(),invoice:badInvoice}}],
    [req('accounting.cashVatInvoicePreview'),{invoice_number:'SP-7300000',details:'DO_NOT_LEAK'}]
  ];
  for(const [request,data] of badCases){
    reply=wrap(request,data);
    assert.equal(validateResponse(request,reply.response),false,request.method);
    assert.deepEqual(w.run(request),{environment:'REFUSED'},request.method);
    const res=await s.post(request);
    assert.equal(res.status,502,request.method);
    assert.equal(res.body.request_id,request.request_id);
    assert.equal(res.body.error.code,WRITES.includes(request.method)?'UNKNOWN_OUTCOME':'NOT_READY');
    assert.doesNotMatch(JSON.stringify(res.body),/DO_NOT_LEAK|SP-7300000|1234567-8/);
  }
  const lookup=req('operations.get',{request_id:rid()});
  reply=wrap(lookup,{request_id:lookup.params.request_id,state:'COMMITTED',result:{...sampleInvoiceResult(),invoice:badInvoice}});
  assert.equal((await s.post(lookup)).body.error.code,'NOT_READY');
  const write=req('invoices.issue');
  reply=failure(write,'VALIDATION');reply.response.error.message='DO_NOT_LEAK SP-7300000';
  reply.response.error.field_errors=[{private:'DO_NOT_LEAK'}];
  assert.doesNotMatch(JSON.stringify(w.run(write)),/DO_NOT_LEAK|SP-7300000/);
  const sanitized=await s.post(write);assert.equal(sanitized.body.error.code,'VALIDATION');
  assert.doesNotMatch(JSON.stringify(sanitized.body),/DO_NOT_LEAK|SP-7300000/);
  const preview=req('invoices.preview');
  reply=wrap(preview,{...goodData(preview),validation:[{code:'VALIDATION',message:'DO_NOT_LEAK'}]});
  assert.doesNotMatch(JSON.stringify(w.run(preview)),/DO_NOT_LEAK/);
  assert.doesNotMatch(JSON.stringify((await s.post(preview)).body),/DO_NOT_LEAK/);
  reply=wrap(write);assert.equal((await s.post(write)).body.ok,true);
});
test('a timeout is explicit unknown only for mutations; no retry or replacement ID in gateway',async t=>{
  const sent=[];
  const s=await start(t,{timeoutMs:25,runScript:async (r,signal)=>{
    sent.push(clone(r));
    await new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error('private secret')), {once:true}));
  }});
  const read=req(),write=req('invoices.issue',{invoice_id:'synthetic',expected_version:2});
  const a=await s.post(read);assert.equal(a.body.error.code,'NOT_READY');assert.equal(a.body.error.retryable,true);
  const b=await s.post(write);assert.equal(b.body.error.code,'UNKNOWN_OUTCOME');assert.equal(b.body.request_id,write.request_id);
  assert.equal(b.body.error.retryable,false);assert.doesNotMatch(JSON.stringify(b.body),/private secret/);
  assert.deepEqual(sent,[read,write]);await delay(35);assert.equal(sent.length,2);
});
test('upstream response marker, version, ID and envelope checked; invalid writes remain unknown',async t=>{
  let reply;
  const s=await start(t,{runScript:async()=>reply});
  const r=req('invoices.issue',{});
  for(const x of [null,{environment:'PROD',response:wrap(r).response},{environment:'REFUSED'},
      wrap(req('invoices.issue')), {environment:'TEST',response:{...wrap(r).response,api_version:2}},
      {environment:'TEST',response:{ok:true,api_version:1,request_id:r.request_id}},
      {environment:'TEST',response:{ok:true,api_version:1,request_id:r.request_id,data:{},error:{}}},
      failure(r,'UNRECOGNIZED')]){
    reply=x;const y=await s.post(r);assert.equal(y.status,502);assert.equal(y.body.error.code,'UNKNOWN_OUTCOME');assert.equal(y.body.request_id,r.request_id);
  }
  reply=failure(r,'CONFLICT');
  const x=await s.post(r);assert.equal(x.status,200);assert.equal(x.body.error.code,'CONFLICT');
  reply=wrap(r);
  assert.deepEqual((await s.post(r)).body,reply.response);
});
test('fixed Google scripts.run adapter uses private server token, deployed function and rejects uncertain operations',async ()=>{
  const made=[],r=req('invoices.createDraft',{account_id:'ID99990001'});
  const deploymentId='TEST_DEPLOYMENT_1234567890';
  let op={done:true,response:{result:wrap(r)}},status=200;
  const run=createGoogleScriptsRun({deploymentId,getAccessToken:async()=>'SERVER_TOKEN',fetchImpl:async(url,options)=>{
    made.push({url,options});return new Response(JSON.stringify(op),{status,headers:{'content-type':'application/json'}});
  }});
  const signal=new AbortController().signal;
  assert.deepEqual(await run(r,signal),wrap(r));
  assert.equal(made[0].url,'https://script.googleapis.com/v1/scripts/'+deploymentId+':run');
  assert.equal(made[0].options.headers.Authorization,'Bearer SERVER_TOKEN');
  assert.equal(made[0].options.redirect,'error');
  assert.deepEqual(JSON.parse(made[0].options.body),{function:'billingGatewayTestRpc',parameters:[r],devMode:false});
  assert.doesNotMatch(JSON.stringify(JSON.parse(made[0].options.body)),/SERVER_TOKEN/);
  for(const bad of [{done:false},{done:true,error:{message:'private error'}},{done:true,response:{}}]){
    op=bad;await assert.rejects(run(r,signal),/uncertain/);
  }
  status=403;await assert.rejects(run(r,signal),/failed/);
  assert.equal(made.length,5,'one call per invocation, no retry');
  let dispatches=0,resolveToken;
  const delayed=createGoogleScriptsRun({deploymentId,getAccessToken:()=>new Promise(resolve=>{resolveToken=resolve;}),fetchImpl:async()=>{dispatches++;throw Error('late write');}});
  const controller=new AbortController(),pending=delayed(r,controller.signal);
  controller.abort();resolveToken('LATE_TOKEN');await assert.rejects(pending);
  assert.equal(dispatches,0,'aborted authentication must not dispatch later');
});
test('Google library uses distinct identity and TEST execution clients; credentials are not derived from browser token',async ()=>{
  const calls=[],verified=claims();
  class FakeGoogleClient {
    constructor(...args){calls.push(['new',...args]);}
    setCredentials(x){calls.push(['credentials',x]);}
    async verifyIdToken(x){calls.push(['verify',x]);return {getPayload:()=>verified};}
    async getAccessToken(){calls.push(['access']);return {token:'SERVER'};}
  }
  const cfg={audience,executionClientId:'TEST-EXEC.apps.googleusercontent.com',executionClientSecret:'FAKE_SECRET',
    executionRefreshToken:'FAKE_REFRESH',testDeploymentId:'TEST_DEPLOYMENT_1234567890'};
  const r=req();
  const runtime=createGoogleRuntime(cfg,FakeGoogleClient,async(_,options)=>{
    assert.equal(options.headers.Authorization,'Bearer SERVER');
    return new Response(JSON.stringify({done:true,response:{result:wrap(r)}}));
  });
  const signal=new AbortController().signal;
  assert.deepEqual(await runtime.verifyIdToken(token,audience,signal),verified);
  assert.deepEqual(await runtime.runScript(r,signal),wrap(r));
  assert.deepEqual(calls,[
    ['new',audience],['new',cfg.executionClientId,'FAKE_SECRET'],
    ['credentials',{refresh_token:'FAKE_REFRESH'}],['verify',{idToken:token,audience}],['access']
  ]);
});
test('startup fails closed without TEST switch, distinct OAuth clients and private configuration',()=>{
  const e={BILLING_GATEWAY_ENVIRONMENT:'TEST',BILLING_GATEWAY_TEST_ENABLED:'true',BILLING_GATEWAY_ORIGIN:origin,
    BILLING_GATEWAY_WEB_CLIENT_ID:audience,BILLING_GATEWAY_OWNER_SUB:subject,
    BILLING_GATEWAY_TEST_API_DEPLOYMENT_ID:'TEST_DEPLOYMENT_1234567890',
    BILLING_GATEWAY_TEST_OAUTH_CLIENT_ID:'TEST-EXEC.apps.googleusercontent.com',
    BILLING_GATEWAY_TEST_OAUTH_CLIENT_SECRET:'FAKE_SECRET',BILLING_GATEWAY_TEST_OAUTH_REFRESH_TOKEN:'FAKE_REFRESH'};
  assert.equal(configuration(e).port,8080);
  for(const patch of [{BILLING_GATEWAY_ENVIRONMENT:'PROD'},{BILLING_GATEWAY_TEST_ENABLED:'false'},
      {BILLING_GATEWAY_OWNER_SUB:'*'},{BILLING_GATEWAY_ORIGIN:'*'},
      {BILLING_GATEWAY_ORIGIN:origin+'/'},{BILLING_GATEWAY_TEST_API_DEPLOYMENT_ID:'https://evil.invalid'},
      {BILLING_GATEWAY_TEST_OAUTH_CLIENT_ID:audience},{BILLING_GATEWAY_TEST_OAUTH_REFRESH_TOKEN:''}]){
    assert.throws(()=>configuration({...e,...patch}),{message:/TEST/});
  }
});
test('Apps Script wrapper independently refuses PROD, disabled mode, wrong owner and non-allowlisted calls before billingRpc',()=>{
  const calls=[],w=scriptWrapper(r=>{calls.push(clone(r));return wrap(r).response;});
  const r=req();
  for(const [key,value] of [['BILLING_GATEWAY_TEST_ENABLED','false'],['BILLING_ENVIRONMENT','PROD'],
      ['BILLING_DELIVERY_ENABLED','true'],['BILLING_PROD_MANUAL_ENABLED','true']]){
    const before=w.props[key];w.props[key]=value;
    assert.deepEqual(w.run(r),{environment:'REFUSED'});
    if(before===undefined)delete w.props[key];else w.props[key]=before;
  }
  w.setActive('other@example.invalid');assert.deepEqual(w.run(r),{environment:'REFUSED'});
  w.setActive('synthetic@example.invalid');w.setEffective('other@example.invalid');
  assert.deepEqual(w.run(r),{environment:'REFUSED'});w.setEffective('synthetic@example.invalid');
  assert.equal(w.run(req('payments.import')).response.error.code,'NOT_READY');
  assert.equal(w.run(req('invoices.createDraft',{account_id:'REAL'})).response.error.code,'FORBIDDEN');
  assert.equal(calls.length,0);
  assert.deepEqual(w.run(r),wrap(r));assert.deepEqual(calls,[r]);
  assert.deepEqual(clone(w.policy.READ),READ);assert.deepEqual(clone(w.policy.WRITES),WRITES);
});
test('HTTP + actual shared policy and Apps Script wrapper + actual core: lost issue response, status/replay, one TEST number',async t=>{
  const core=createSyntheticGatewayCore(),w=core.wrapper,synthetic=core.synthetic;
  let lost=false;
  const calls=[];
  const s=await start(t,{runScript:async r=>{
    calls.push(clone(r));
    const result=w.run(r);
    if(r.method==='invoices.issue'&&!lost){lost=true;throw Error('simulated transport loss after engine commit');}
    return result;
  }});
  const found=(await s.post(req('accounts.search',{query:'Synteettinen'}))).body;
  assert.equal(found.ok,true,JSON.stringify(found));
  assert.deepEqual(found.data.items,[{account_id:synthetic.spara_id,name:synthetic.yritys_nimi,tax_id:synthetic.y_tunnus}]);
  const detail=(await s.post(req('accounts.get',{account_id:synthetic.spara_id}))).body;
  assert.equal(detail.ok,true,JSON.stringify(detail));assert.deepEqual(detail.data,synthetic);
  const line={description:'Synteettinen TEST-laskurivi',unit:'kpl',quantity_milli:1000,unit_net_cents:10000,discount_bps:0,vat_bps:2550,tax_code:'FI_STANDARD'};
  const draft=(await s.post(req('invoices.createDraft',{account_id:synthetic.spara_id,currency:'EUR',rows:[line]}))).body;
  assert.equal(draft.ok,true,JSON.stringify(draft));
  const prepared=(await s.post(req('invoices.updateDraft',{invoice_id:draft.data.invoice.invoice_id,expected_version:draft.data.version,patch:{service_from:'2027-01-01'}}))).body;
  assert.equal(prepared.ok,true,JSON.stringify(prepared));
  const issue=req('invoices.issue',{invoice_id:prepared.data.invoice.invoice_id,expected_version:prepared.data.version});
  assert.equal((await s.post(issue)).body.error.code,'UNKNOWN_OUTCOME');
  assert.equal(core.tables.Invoices[0].invoice_number,'TEST-900001');
  const status=(await s.post(req('operations.get',{request_id:issue.request_id}))).body;
  assert.equal(status.ok,true,JSON.stringify(status));assert.equal(status.data.state,'COMMITTED');
  const replay=(await s.post(issue)).body;
  assert.equal(replay.ok,true);assert.deepEqual(replay.data,status.data.result);
  assert.equal(replay.data.invoice.gross_cents,12550);assert.equal(core.tables.Invoices.length,1);
  assert.equal(core.tables.Settings.find(x=>x.key==='next_invoice_number').value_json,900002);
  assert.equal(core.tables.AuditLog.filter(x=>x.action==='ISSUE').length,1);
  assert.deepEqual(calls.filter(x=>x.method==='invoices.issue'),[issue,issue]);
});
