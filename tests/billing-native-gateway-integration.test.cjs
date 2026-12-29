const test=require('node:test');
const assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
const {createSyntheticGatewayCore}=require('./helpers/billing-gateway-fixture.cjs');
const {createBillingGateway}=require('../billing/gateway/http.cjs');
const native=require('../billing/client/billingGatewayTransport.js');
const baseClient=require('../billing/client/billingClient.js');
const config={environment:'TEST',origin:'https://synthetic-gateway.example.invalid',googleClientId:'synthetic.apps.googleusercontent.com'};
const crmOrigin='https://synthetic-crm.example.invalid';
const account='ID99990001';
const buyer={name:'Synteettinen Asiakas Oy',tax_id:'TEST-ONLY',address:'Testikatu 1',postal_code:'00000',city:'Testikaupunki',country:'FI'};
const row={description:'TEST-Palvelu',unit:'kpl',quantity_milli:1000,unit_net_cents:10000,discount_bps:0,vat_bps:2550,tax_code:'FI_STANDARD'};
function platform(){
  const map=new Map();
  return {map,localStorage:{getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)},
    navigator:{locks:{request:(_key,fn)=>fn()}},crypto:webcrypto,TextEncoder};
}
function ok(r){assert.equal(r.ok,true,JSON.stringify(r.error||r));return r.data;}
test('native CRM transport -> real localhost gateway -> TEST wrapper/core, issue loss and credit recovery',async t=>{
  const fixture=createSyntheticGatewayCore();
  const calls=[];let lostIssue=false;
  const server=createBillingGateway({
    origin:crmOrigin,audience:config.googleClientId,ownerSub:'synthetic-owner-sub',
    verifyIdToken:async token=>{
      assert.equal(token,'synthetic.owner.token');
      return {aud:config.googleClientId,iss:'https://accounts.google.com',sub:'synthetic-owner-sub',exp:Math.floor(Date.now()/1000)+600};
    },
    runScript:async rpc=>{
      calls.push(JSON.parse(JSON.stringify(rpc)));
      const result=fixture.wrapper.run(rpc);
      if(rpc.method==='invoices.issue'&&!lostIssue){lostIssue=true;throw Error('synthetic lost reply after commit');}
      return result;
    }
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const endpoint='http://127.0.0.1:'+server.address().port;
  const p=platform();
  const connect=()=>native.createConnector({config,platform:p,baseClient,getIdToken:()=> 'synthetic.owner.token',
    fetchImpl:(url,opt)=>{
      assert.ok(url.startsWith(config.origin+'/'));
      return fetch(endpoint+url.slice(config.origin.length),{...opt,headers:{...opt.headers,Origin:crmOrigin}});
    }});
  let c=connect();
  t.after(()=>c.close());
  await c.health();
  const a=ok(await c.client.call('accounts.get',{account_id:account}));
  assert.equal(native.isTestAccount(a),true);
  const search=ok(await c.client.call('accounts.search',{query:'Synteettinen'}));
  assert.deepEqual(search.items,[{account_id:account,name:buyer.name,tax_id:buyer.tax_id}]);
  const before=calls.length;
  assert.equal((await c.client.call('accounts.get',{account_id:'OTHER-SYNTHETIC'})).error.code,'FORBIDDEN');
  assert.equal((await c.client.call('payments.import',{})).error.code,'FORBIDDEN');
  assert.equal((await baseClient.call('account.summary',{account_id:account})).error.code,'NOT_READY');
  assert.equal(calls.length,before);
  const draft=ok(await c.client.call('invoices.createDraft',{account_id:account,currency:'EUR',rows:[row]}));
  const ready=ok(await c.client.call('invoices.updateDraft',{invoice_id:draft.invoice.invoice_id,expected_version:draft.version,
    patch:{buyer_snapshot_json:buyer,service_from:'2027-01-01',due_date:'2027-01-15',order_ref:'TEST-Tilaus'},rows:[row]}));
  const preview=ok(await c.client.call('invoices.preview',{invoice_id:ready.invoice.invoice_id,expected_version:ready.version}));
  assert.equal(preview.snapshot.invoice.gross_cents,12550);
  const issueParams={invoice_id:ready.invoice.invoice_id,expected_version:ready.version};
  const unknown=await c.client.call('invoices.issue',issueParams);
  assert.equal(unknown.error.code,'UNKNOWN_OUTCOME');
  assert.equal(p.map.size,1);
  const pending=[...p.map.values()][0];
  assert.doesNotMatch(pending,/synthetic\.owner\.token|ID99990001|TEST-Palvelu/);
  c.close();c=connect();
  const committed=ok(await c.client.call('invoices.issue',issueParams));
  assert.equal(committed.invoice.invoice_number,'TEST-900001');
  assert.equal(p.map.size,0);
  assert.equal(calls.filter(x=>x.method==='invoices.issue').length,1);
  assert.equal(fixture.tables.Invoices.length,1);
  assert.equal(fixture.tables.Settings.find(x=>x.key==='next_invoice_number').value_json,900002);
  const credit=ok(await c.client.call('invoices.creditDraft',{original_invoice_id:committed.invoice.invoice_id,reason:'TEST-Hyvitys',
    rows:[{original_row_id:committed.rows[0].row_id,quantity_milli:1000,unit_net_cents:10000,discount_bps:0}]}));
  const creditIssued=ok(await c.client.call('invoices.issue',{invoice_id:credit.invoice.invoice_id,expected_version:credit.version}));
  assert.equal(creditIssued.invoice.invoice_number,'TEST-900002');
  assert.equal(creditIssued.invoice.gross_cents,-12550);
  assert.equal(fixture.tables.Invoices.length,2);
  assert.equal(fixture.tables.Settings.find(x=>x.key==='next_invoice_number').value_json,900003);
  const invoices=ok(await c.client.call('invoices.list',{}));
  assert.equal(invoices.items.length,2);
  assert.ok(invoices.items.every(i=>i.account_id===account&&i.invoice_number.startsWith('TEST-')));
  assert.equal(fixture.tables.AuditLog.filter(x=>x.action==='ISSUE').length,2);
});
