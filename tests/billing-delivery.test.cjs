const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=path.join(__dirname,'..');
const files=['Schema.gs','Core.gs','Sheets.gs','Delivery.gs'].map(n=>fs.readFileSync(path.join(root,'billing/server',n),'utf8')).join('\n');
const ctx=vm.createContext({});
const api=vm.runInContext(files+'\n;({schema:BILLING_SCHEMA_,core:BillingCore_,validate:billingValidateTables_,cell:billingCell_,crm:billingCrmRead_,config:billingConfig_,delivery:BillingDelivery_})',ctx);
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

// Fixtures use the same domain setup; Drive and recipient delivery are injected.
function archiveSetup(){
 const s=setup();const map=new Map();let writes=0,lose=false;const delivery=(method,params,request_id=crypto.randomUUID())=>clone(api.delivery.serve({api_version:1,method,params,request_id},s.e));
 s.e.archive={find:id=>map.get(id)||null,create:(id,html)=>{++writes;const d={id:'FILE-'+id,hash:crypto.createHash('sha256').update(html).digest('hex')};map.set(id,d);if(lose)throw Error('timeout after Drive create');return d;}};
 const draft=s.draft([{...line,description:'Ääkköset <script>test</script>'}]);
 const d=s.ok('invoices.updateDraft',{invoice_id:draft.invoice.invoice_id,expected_version:draft.version,patch:{recipient_snapshot_json:{email:'test@example.invalid'}}});
 const i=s.issue(d);return {s,i,delivery,map,lose:()=>{lose=true;},writes:()=>writes};
}
test('PDF snapshot is escaped, credit amounts signed, test watermark and repeatable headings',()=>{
 const {i}=archiveSetup();const h=api.delivery.html(i);
 assert.match(h,/TESTI – EI MAKSETTAVAKSI/);assert.match(h,/Ääkköset &lt;script&gt;/);assert.match(h,/table-header-group/);
 const c=clone(i);c.invoice.kind='CREDIT';c.invoice.gross_cents=-10000;assert.match(api.delivery.html(c),/Hyvityslasku/);assert.match(api.delivery.html(c),/−100,00 €/);
});
test('archive once, send simulation once, no live recipient or real send',()=>{
 const x=archiveSetup(),id=x.i.invoice.invoice_id,req=crypto.randomUUID();
 const a=x.delivery('pdf.archive',{invoice_id:id},req);assert.equal(a.ok,true,JSON.stringify(a));assert.deepEqual(x.delivery('pdf.archive',{invoice_id:id},req),a);
 assert.equal(x.delivery('pdf.archive',{invoice_id:id}).ok,true);assert.equal(x.writes(),1);
 const p={invoice_id:id,expected_version:x.i.version,channel:'EMAIL',recipient:{email:'test@example.invalid'},archive_hash:a.data.archive_hash,confirm_send:true};
 assert.equal(x.delivery('dispatches.send',{...p,recipient:{email:'test@example.com'}}).error.code,'VALIDATION');
 const sent=x.delivery('dispatches.send',p);assert.equal(sent.ok,true,JSON.stringify(sent));assert.equal(sent.data.state,'SIMULATED');assert.equal(sent.data.sent_at,null);
 assert.equal(x.delivery('dispatches.send',p).data.dispatch_id,sent.data.dispatch_id);
 assert.equal(x.s.tables.Dispatches.filter(d=>d.state==='SIMULATED').length,1);
});
test('Drive timeout after creation recovers existing file; other request cannot duplicate',()=>{
 const x=archiveSetup(),id=x.i.invoice.invoice_id,req=crypto.randomUUID();x.lose();
 assert.equal(x.delivery('pdf.archive',{invoice_id:id},req).error.code,'UNKNOWN_OUTCOME');
 assert.equal(x.s.ok('operations.get',{request_id:req}).state,'RESERVED');
 assert.equal(x.delivery('pdf.archive',{invoice_id:id}).error.code,'UNKNOWN_OUTCOME');
 const a=x.delivery('pdf.archive',{invoice_id:id},req);assert.equal(a.ok,true,JSON.stringify(a));assert.equal(x.writes(),1);
});
test('PDF tampered invoice blocked before Drive; viewer cannot archive',()=>{
 const x=archiveSetup(),id=x.i.invoice.invoice_id;x.s.tables.InvoiceRows[0].description='Tampered';
 assert.equal(x.delivery('pdf.archive',{invoice_id:id}).error.code,'UNKNOWN_OUTCOME');assert.equal(x.writes(),0);
 x.s.e.actor='viewer@example.invalid';x.s.tables.BillingAccess.push({access_id:'viewer2',identity:x.s.e.actor,role:'viewer',scope_json:{all_accounts:true},status:'ACTIVE',version:1});
 assert.equal(x.delivery('pdf.archive',{invoice_id:id}).error.code,'FORBIDDEN');
});
