const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const cp=require('node:child_process');
const {webcrypto}=require('node:crypto');
const gateway=require('../billing/client/billingGatewayTransport.js');
const baseClient=require('../billing/client/billingClient.js');
const native=require('../billing/client/nativeFinance.js');
const root=path.join(__dirname,'..');
const src=p=>fs.readFileSync(path.join(root,p),'utf8');
const config={environment:'TEST',origin:'https://synthetic.example.invalid',googleClientId:'synthetic.apps.googleusercontent.com'};
const buyer={name:'Synteettinen Asiakas Oy',tax_id:'TEST-ONLY',address:'Testikatu 1',postal_code:'00000',city:'Testikaupunki',country:'FI'};
const account={spara_id:'ID99990001',yritys_nimi:'Synteettinen Asiakas Oy',y_tunnus:'TEST-ONLY',osoite:'Testikatu 1',postinumero:'00000',kaupunki:'Testikaupunki'};
function platform(){const map=new Map();return {map,localStorage:{getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)},navigator:{locks:{request:(_key,fn)=>fn()}},crypto:webcrypto,TextEncoder};}
const rid='00000000-0000-4000-8000-000000000001';
const rows=[{description:'TEST-Palvelu',unit:'kpl',quantity_milli:1000,unit_net_cents:10000}];
const envelope=(method,params={})=>({api_version:1,method,request_id:rid,params});
const success=(req,data)=>({ok:true,api_version:1,request_id:req.request_id,data});
const failure=(req,code)=>({ok:false,api_version:1,request_id:req.request_id,error:{code,message:'TEST',retryable:false}});
const response=data=>({ok:true,json:async()=>data});
test('native TEST gateway is unset, not configurable from browser URL or storage, and template is in sync',()=>{
 const ctx=vm.createContext({});vm.runInContext(src('billing/client/billingGatewayConfig.js'),ctx);
 assert.equal(gateway.validatedConfig(ctx.suppiloBillingGatewayConfig),null);
 assert.equal(gateway.validatedConfig({...config,environment:'PROD'}),null);
 for(const origin of ['http://synthetic.example.invalid','https://synthetic.example.invalid/path','https://synthetic.example.invalid?x=y','https://user@synthetic.example.invalid','https://synthetic.example.invalid#x','https://synthetic.example.invalid:1234'])assert.equal(gateway.validatedConfig({...config,origin}),null);
 assert.deepEqual(gateway.validatedConfig(config),config);
 cp.execFileSync(process.execPath,['tools/build-native-finance-console.cjs','--check'],{cwd:root});
 const html=src('crm.html');
 assert.match(html,/suppiloNativeFinance\.render\(el,prodLinkHtml\)/);
 assert.match(html,/suppiloNativeFinance\.logout\(\)/);
 assert.doesNotMatch(html,/<script[^>]+billing-dev-fixture\.js/);
 assert.match(src('billing/client/nativeFinance.js'),/attachShadow/);
});
test('client refuses production account data, no PDF, payments or accounting write/preview',()=>{
 const create={account_id:'ID99990001',currency:'EUR',rows};
 assert.equal(gateway.permitted(envelope('invoices.createDraft',create)),true);
 assert.equal(gateway.permitted(envelope('invoices.createDraft',{...create,account_id:'ID000001'})),false);
 assert.equal(gateway.permitted(envelope('invoices.createDraft',{...create,rows:[{description:'Customer work',unit:'kpl'}]})),false);
 assert.equal(gateway.permitted(envelope('invoices.updateDraft',{rows,patch:{buyer_snapshot_json:{...buyer,tax_id:'1234567-8'}}})),false);
 assert.equal(gateway.permitted(envelope('invoices.updateDraft',{rows,patch:{buyer_snapshot_json:buyer}})),true);
 assert.equal(gateway.permitted(envelope('invoices.updateDraft',{rows,patch:{buyer_snapshot_json:buyer,order_ref:'Real order'}})),false);
 assert.equal(gateway.permitted(envelope('invoices.updateDraft',{rows,patch:{buyer_snapshot_json:buyer,order_ref:'TEST-Tilaus'}})),true);
 assert.equal(gateway.permitted(envelope('accounts.search',{query:'Real company'})),false);
 for(const method of ['payments.import','payments.allocate','pdf.archive','dispatches.send','accounting.approveCashVatEvent','accounting.recordCashVatPurchase','accounting.previewCashVatOpeningImport','accounting.previewCashVatBankStatement','exports.create','subscriptions.generateDue'])assert.equal(gateway.permitted(envelope(method)),false,method);
 assert.equal(gateway.permitted(envelope('operations.cancelUnseen',{method:'payments.import'})),false);
 assert.equal(gateway.permitted(envelope('operations.cancelUnseen',{method:'invoices.createDraft'})),true);
 assert.throws(()=>gateway.testResponse(envelope('invoices.list'),success(envelope('invoices.list'),{items:[{account_id:'ID99990001',invoice_number:'PROD-NUMERO'}]})),/mismatch/);
 assert.throws(()=>gateway.testResponse(envelope('accounts.get'),success(envelope('accounts.get'),{...account,y_tunnus:'real'})),/mismatch/);
});
test('gateway uses authenticated exact envelope, isolated client and fails closed before production requests',async()=>{
 const p=platform(),calls=[];
 const c=gateway.createConnector({config,platform:p,baseClient,getIdToken:()=> 'synthetic-id-token',fetchImpl:async(url,opt)=>{
   calls.push({url,opt});
   if(url.endsWith('/health'))return response({ok:true,environment:'TEST',api_version:1});
   const req=JSON.parse(opt.body);return response(success(req,account));
 }});
 await c.health();
 assert.equal((await c.client.call('accounts.get',{account_id:'ID99990001'},{request_id:rid})).ok,true);
 assert.equal((await baseClient.call('accounts.get',{account_id:'ID99990001'})).error.code,'NOT_READY');
 assert.equal((await c.client.call('accounts.get',{account_id:'REAL'})).error.code,'FORBIDDEN');
 assert.equal(calls.length,2);
 assert.equal(calls[0].opt.headers,undefined);
 assert.equal(calls[1].url,config.origin+'/v1/billing/rpc');
 assert.deepEqual(JSON.parse(calls[1].opt.body),envelope('accounts.get',{account_id:'ID99990001'}));
 assert.equal(calls[1].opt.headers.Authorization,'Bearer synthetic-id-token');
 assert.equal(calls[1].opt.credentials,'omit');
 assert.equal(calls[1].opt.redirect,'error');
 assert.equal(p.map.size,0);
 c.close();
 assert.equal((await c.client.call('accounts.get',{account_id:'ID99990001'})).error.code,'NOT_READY');
});
test('unknown outcome stores only namespaced request fingerprint and can recover without duplicate write',async()=>{
 const p=platform(),calls=[],ledger=new Map(),invoice={account_id:'ID99990001',state:'DRAFT',invoice_number:null,buyer_snapshot_json:buyer};
 function connect(){
   return gateway.createConnector({config,platform:p,baseClient,getIdToken:()=> 'synthetic-id-token',fetchImpl:async(url,opt)=>{
     const req=JSON.parse(opt.body);calls.push(req);
     if(req.method==='operations.get'){
       const result=ledger.get(req.params.request_id);
       return response(result?success(req,{request_id:req.params.request_id,state:'COMMITTED',result}):failure(req,'NOT_FOUND'));
     }
     ledger.set(req.request_id,{invoice});throw Error('Network failed after commit');
   }});
 }
 const params={account_id:'ID99990001',currency:'EUR',rows};
 let c=connect();const first=await c.client.call('invoices.createDraft',params,{request_id:rid});
 assert.equal(first.error.code,'UNKNOWN_OUTCOME');
 assert.equal(p.map.size,1);
 const [k,v]=[...p.map][0];assert.match(k,/suppilo\.finance\.TEST\./);assert.doesNotMatch(v,/synthetic-id-token|ID99990001|TEST-Palvelu/);
 c.close();c=connect();
 const second=await c.client.call('invoices.createDraft',params);
 assert.equal(second.ok,true);assert.equal(second.request_id,rid);
 assert.equal(calls.filter(x=>x.method==='invoices.createDraft').length,1);assert.equal(p.map.size,0);
});
test('native TEST token expiry is a display hint, not authorization',()=>{
 const t='synthetic.'+Buffer.from(JSON.stringify({exp:1234})).toString('base64url')+'.test';
 assert.equal(native.tokenExpiry(t),1234000);assert.equal(native.tokenExpiry('not-token'),0);
});
