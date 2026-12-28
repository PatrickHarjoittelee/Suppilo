const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=path.join(__dirname,'..');
const files=['Schema.gs','Core.gs','Sheets.gs','Delivery.gs','Subscriptions.gs'].map(n=>fs.readFileSync(path.join(root,'billing/server',n),'utf8')).join('\n');
const ctx=vm.createContext({});
const api=vm.runInContext(files+'\n;({schema:BILLING_SCHEMA_,core:BillingCore_,validate:billingValidateTables_,cell:billingCell_,crm:billingCrmRead_,config:billingConfig_,subscriptions:BillingSubscriptions_})',ctx);
const clone=x=>JSON.parse(JSON.stringify(x));
const account={spara_id:'ID99990001',yritys_nimi:'Synteettinen Asiakas Oy',y_tunnus:'TEST-ONLY',osoite:'Testikatu 1',postinumero:'00000',kaupunki:'Testikaupunki'};
const seller={name:'Synteettinen Myyjä Oy',tax_id:'TEST-ONLY',address:'Testikatu 2',postal_code:'00000',city:'Testikaupunki',country:'FI'};
const settings={environment:'TEST',delivery_enabled:false,next_invoice_number:900001,invoice_prefix:'TEST-',payment_term_days:14,allowed_tax_rates:{FI_STANDARD:2550,FI_TEST_REDUCED:1350},seller};
const line={description:'Testituote',unit:'kpl',quantity_milli:1000,unit_net_cents:7968,discount_bps:0,vat_bps:2550,tax_code:'FI_STANDARD'};
function setup(){
 let seq=0, commits=0, failAt=Infinity, failAfter=false, locked=false;
 let t=Object.fromEntries(Object.keys(api.schema.tables).map(n=>[n,[]]));
 t.Settings=Object.entries(settings).map(([key,value_json])=>({key,value_json:clone(value_json),version:1}));
 t.BillingAccess=['viewer','editor','approver','accountant'].map(role=>({access_id:role,identity:'test@example.invalid',role,scope_json:{all_accounts:true},status:'ACTIVE',version:1}));
 const a=clone(account);
 const e={actor:'test@example.invalid',uuid:()=>String(++seq),hash:s=>crypto.createHash('sha256').update(s).digest('hex'),now:()=> '2027-01-01T10:00:00Z',today:()=> '2027-01-01',
   lock:f=>{if(locked)throw Object.assign(Error('lukko'),{billingCode:'LOCK_TIMEOUT',retryable:true});locked=true;try{return f();}finally{locked=false;}},
   load:()=>clone(t),commit:next=>{
    api.validate(next);++commits;if(commits===failAt&&!failAfter)throw Object.assign(Error('katkos'),{billingCode:'UNKNOWN_OUTCOME'});
    t=Object.fromEntries(Object.entries(api.schema.tables).map(([n,def])=>[n,next[n].map(r=>Object.fromEntries(def.columns.map(k=>[k,clone(r[k]??null)])))]));
    if(commits===failAt&&failAfter)throw Object.assign(Error('katkos'),{billingCode:'UNKNOWN_OUTCOME'});
   },crm:{getCrmAccount:id=>id===a.spara_id?a:null,getCrmContact:()=>null,getCrmDeal:()=>null}};
 const rpc=(method,params,request_id=crypto.randomUUID())=>clone(api.core.serve({api_version:1,method,params,request_id},e));
 const ok=(...args)=>{const r=rpc(...args);assert.equal(r.ok,true,JSON.stringify(r));return r.data;};
 const draft=(rows=[line])=>{let d=ok('invoices.createDraft',{account_id:a.spara_id,currency:'EUR',rows});return ok('invoices.updateDraft',{invoice_id:d.invoice.invoice_id,expected_version:d.version,patch:{service_from:'2027-01-01'}});};
 const issue=(d,req)=>ok('invoices.issue',{invoice_id:d.invoice.invoice_id,expected_version:d.version},req);
 return {e,a,rpc,ok,draft,issue,get tables(){return t;},fail:(delta,after=false)=>{failAt=commits+delta;failAfter=after;},hold:()=>{locked=true;}};
}

function recurringSetup(start='2027-01-31',cadence='MONTHLY'){
 const s=setup();s.e.today=()=>start;s.e.now=()=>start+'T10:00:00Z';
 const rpc=(method,params,request_id=crypto.randomUUID())=>clone(api.subscriptions.serve({api_version:1,method,params,request_id},s.e));
 const ok=(...args)=>{const r=rpc(...args);assert.equal(r.ok,true,JSON.stringify(r));return r.data;};
 const product=s.ok('products.save',{product:{sku:'TEST-REC',name:'Kuukausipalvelu',unit:'kk',unit_net_cents:10000,vat_bps:2550,tax_code:'FI_STANDARD'}}).product;
 const result=ok('contracts.save',{contract:{account_id:account.spara_id,agreement_ref:'SYNTHETIC',status:'ACTIVE',start_on:start},subscriptions:[{product_id:product.product_id,quantity_milli:1000,unit_net_cents:10000,discount_bps:0,vat_bps:2550,tax_code:'FI_STANDARD',cadence,anchor_day:Number(start.slice(-2)),anchor_eom:true,start_on:start,status:'ACTIVE'}]});
 return {s,rpc,ok,result,generate:(id)=>ok('subscriptions.generateDue',{as_of:s.e.today()},id)};
}
test('month-end and leap-day anchor recover to original date',()=>{
 const next=api.subscriptions.nextDate,monthly={cadence:'MONTHLY',anchor_day:31,anchor_eom:true},annual={cadence:'ANNUAL',anchor_day:29,anchor_eom:true};
 assert.equal(next('2027-01-31',monthly),'2027-02-28');assert.equal(next('2027-02-28',monthly),'2027-03-31');
 assert.equal(next('2028-02-29',annual),'2029-02-28');assert.equal(next('2031-02-28',annual),'2032-02-29');
 assert.equal(next('2027-01-30',{cadence:'MONTHLY',anchor_day:30,anchor_eom:false}),'2027-02-28');assert.equal(next('2027-02-28',{cadence:'MONTHLY',anchor_day:30,anchor_eom:false}),'2027-03-30');
});
test('recurring draft only, next date and replay; never duplicate same period',()=>{
 const x=recurringSetup(),id=crypto.randomUUID(),g=x.generate(id);
 assert.equal(g.drafts.length,1);const inv=x.s.tables.Invoices[0],row=x.s.tables.InvoiceRows[0];
 assert.equal(inv.state,'DRAFT');assert.equal(inv.invoice_number,null);assert.equal(inv.gross_cents,12550);assert.equal(inv.service_through,'2027-02-27');
 assert.equal(row.period_key,x.result.subscriptions[0].subscription_id+'|2027-01-31|2027-02-28');
 assert.equal(x.s.tables.Subscriptions[0].next_charge_on,'2027-02-28');
 assert.deepEqual(x.generate(id),g);assert.equal(x.generate().drafts.length,0);assert.equal(x.s.tables.Invoices.length,1);
 assert.equal(x.s.ok('operations.get',{request_id:id}).state,'COMMITTED');assert.equal(x.s.issue({invoice:inv,version:inv.version}).invoice.state,'ISSUED');
});
test('pause blocks issuing existing draft; ended and partial periods skipped',()=>{
 const x=recurringSetup();x.generate();const inv=x.s.tables.Invoices[0],sub=x.s.tables.Subscriptions[0],c=x.s.tables.Contracts[0];
 x.ok('contracts.save',{contract:{...c,status:'PAUSED'},expected_version:c.version,subscriptions:[{...sub,status:'PAUSED',paused_on:'2027-01-31'}]});
 assert.equal(x.s.rpc('invoices.issue',{invoice_id:inv.invoice_id,expected_version:inv.version}).error.code,'VALIDATION');
 x.s.e.today=()=> '2027-02-28';assert.equal(x.generate().drafts.length,0);
 const y=recurringSetup();let cc=y.s.tables.Contracts[0];y.ok('contracts.save',{contract:{...cc,end_on:'2027-02-01'},expected_version:cc.version,subscriptions:[]});
 assert.equal(y.generate().skipped[0].reason,'PARTIAL_OR_INACTIVE_PERIOD_REVIEW');
 const z=recurringSetup();cc=z.s.tables.Contracts[0];z.ok('contracts.save',{contract:{...cc,status:'ENDED'},expected_version:cc.version,subscriptions:[]});assert.equal(z.generate().drafts.length,0);
});
test('no silent catch-up or arbitrary backdating, edit period rows forbidden',()=>{
 const x=recurringSetup();x.s.e.today=()=> '2027-02-01';assert.equal(x.generate().skipped[0].reason,'PAST_DUE_REVIEW');
 assert.equal(x.rpc('subscriptions.generateDue',{as_of:'2027-01-31'}).error.code,'VALIDATION');
 const y=recurringSetup();y.generate();const i=y.s.tables.Invoices[0];assert.equal(y.s.rpc('invoices.updateDraft',{invoice_id:i.invoice_id,expected_version:i.version,rows:[line]}).error.code,'VALIDATION');
});
test('interrupted batch commits once, cursor paging and role checks',()=>{
 const x=recurringSetup(),id=crypto.randomUUID();x.s.fail(1,true);
 assert.equal(x.rpc('subscriptions.generateDue',{as_of:x.s.e.today()},id).error.code,'UNKNOWN_OUTCOME');
 assert.equal(x.generate(id).drafts.length,1);assert.equal(x.s.tables.Invoices.length,1);
 x.s.e.actor='viewer@example.invalid';x.s.tables.BillingAccess.push({access_id:'viewer2',identity:x.s.e.actor,role:'viewer',scope_json:{all_accounts:true},status:'ACTIVE',version:1});
 assert.equal(x.rpc('subscriptions.generateDue',{as_of:x.s.e.today()}).error.code,'FORBIDDEN');
});

test('paged batch resumes by cursor and resumed subscription only bills approved future anchor',()=>{
 const x=recurringSetup();const c=x.s.tables.Contracts[0],sub=x.s.tables.Subscriptions[0];
 const additional={...sub,subscription_id:undefined,version:undefined};
 x.ok('contracts.save',{contract:c,expected_version:c.version,subscriptions:[additional]});
 const a=x.ok('subscriptions.generateDue',{as_of:x.s.e.today(),limit:1});
 assert.equal(a.drafts.length,1);assert.ok(a.next_cursor);
 const b=x.ok('subscriptions.generateDue',{as_of:x.s.e.today(),limit:1,batch_cursor:a.next_cursor});
 assert.equal(b.drafts.length,1);assert.equal(b.next_cursor,null);assert.equal(x.s.tables.Invoices.length,2);
 const y=recurringSetup();let cc=y.s.tables.Contracts[0],ss=y.s.tables.Subscriptions[0];
 y.ok('contracts.save',{contract:cc,expected_version:cc.version,subscriptions:[{...ss,status:'PAUSED',paused_on:'2027-01-31'}]});
 y.s.e.today=()=> '2027-02-28';cc=y.s.tables.Contracts[0];ss=y.s.tables.Subscriptions[0];
 y.ok('contracts.save',{contract:cc,expected_version:cc.version,subscriptions:[{...ss,status:'ACTIVE',resumed_on:'2027-02-28',next_charge_on:'2027-02-28'}]});
 assert.equal(y.generate().drafts.length,1);assert.equal(y.s.tables.InvoiceRows[0].period_start,'2027-02-28');
});
