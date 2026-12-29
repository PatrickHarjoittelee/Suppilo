const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=path.join(__dirname,'..');
const files=['Schema.gs','Core.gs','Sheets.gs'].map(n=>fs.readFileSync(path.join(root,'billing/server',n),'utf8')).join('\n');
const ctx=vm.createContext({});
const api=vm.runInContext(files+'\n;({schema:BILLING_SCHEMA_,core:BillingCore_,defs:billingTableDefs_,validate:billingValidateTables_,cell:billingCell_,crm:billingCrmRead_,config:billingConfig_})',ctx);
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
    t=Object.fromEntries(Object.entries(api.defs(next)).map(([n,def])=>[n,next[n].map(r=>Object.fromEntries(def.columns.map(k=>[k,clone(r[k]??null)])))]));
    if(commits===failAt&&failAfter)throw Object.assign(Error('katkos'),{billingCode:'UNKNOWN_OUTCOME'});
   },crm:{getCrmAccount:id=>id===a.spara_id?a:null,getCrmContact:()=>null,getCrmDeal:()=>null}};
 const rpc=(method,params,request_id=crypto.randomUUID())=>clone(api.core.serve({api_version:1,method,params,request_id},e));
 const ok=(...args)=>{const r=rpc(...args);assert.equal(r.ok,true,JSON.stringify(r));return r.data;};
 const draft=(rows=[line])=>{let d=ok('invoices.createDraft',{account_id:a.spara_id,currency:'EUR',rows});return ok('invoices.updateDraft',{invoice_id:d.invoice.invoice_id,expected_version:d.version,patch:{service_from:'2027-01-01'}});};
 const issue=(d,req)=>ok('invoices.issue',{invoice_id:d.invoice.invoice_id,expected_version:d.version},req);
 return {e,a,rpc,ok,draft,issue,get tables(){return t;},fail:(delta,after=false)=>{failAt=commits+delta;failAfter=after;},hold:()=>{locked=true;}};
}
test('generated schema exactly matches shared v1 contract',()=>assert.deepEqual(clone(api.schema),JSON.parse(fs.readFileSync(path.join(root,'docs/billing/schema-v1.json'),'utf8'))));
test('rounding, multiple tax rates, Finnish reference',()=>{
 assert.deepEqual(clone(api.core.money(line)),{net_cents:7968,vat_cents:2032,gross_cents:10000});
 assert.deepEqual(clone(api.core.money({...line,quantity_milli:1500,unit_net_cents:1,discount_bps:2500})),{net_cents:2,vat_cents:1,gross_cents:3});
 assert.equal(api.core.reference('900001'),'9000014');
 const s=setup();const d=s.draft([line,{...line,unit_net_cents:10000,vat_bps:1350,tax_code:'FI_TEST_REDUCED'}]);
 const i=s.issue(d);assert.equal(i.invoice.gross_cents,21350);assert.equal(i.invoice.tax_breakdown_json.length,2);
});
test('draft update validates fields and version, unsupported tax rejected',()=>{
 const s=setup();const d=s.draft();
 assert.equal(s.rpc('invoices.updateDraft',{invoice_id:d.invoice.invoice_id,expected_version:1,patch:{}}).error.code,'CONFLICT');
 assert.equal(s.rpc('invoices.updateDraft',{invoice_id:d.invoice.invoice_id,expected_version:d.version,patch:{invoice_number:'bad'}}).error.code,'VALIDATION');
 assert.equal(s.rpc('invoices.createDraft',{account_id:account.spara_id,currency:'EUR',rows:[{...line,vat_bps:0}]}).error.code,'UNSUPPORTED_TAX');
});
test('number, immutable buyer snapshot, and exact replay',()=>{
 const s=setup();const d=s.draft(),id=crypto.randomUUID();const i=s.issue(d,id);assert.equal(i.invoice.invoice_number,'TEST-900001');assert.equal(i.invoice.reference,'9000014');assert.match(i.invoice.immutable_hash,/^[0-9a-f]{64}$/);
 s.a.osoite='Uusi osoite';assert.equal(s.ok('invoices.get',{invoice_id:d.invoice.invoice_id}).invoice.buyer_snapshot_json.address,'Testikatu 1');
 assert.deepEqual(s.issue(d,id),i);
 assert.equal(s.rpc('invoices.issue',{invoice_id:d.invoice.invoice_id,expected_version:d.version}).error.code,'CONFLICT');
 assert.equal(s.rpc('invoices.updateDraft',{invoice_id:d.invoice.invoice_id,expected_version:i.version,patch:{}}).error.code,'CONFLICT');
 assert.equal(s.issue(s.draft()).invoice.invoice_number,'TEST-900002');
});
test('same request id changed payload rejected; replay scope checked',()=>{
 const s=setup(),id=crypto.randomUUID(),d=s.draft();s.issue(d,id);
 assert.equal(s.rpc('invoices.issue',{invoice_id:d.invoice.invoice_id,expected_version:999},id).error.code,'CONFLICT');
 s.tables.BillingAccess.forEach(a=>a.scope_json={account_ids:['OTHER']});
 assert.equal(s.rpc('operations.get',{request_id:id}).error.code,'FORBIDDEN');
});
test('interruption after reservation resumes same number; concurrent request cannot issue twice',()=>{
 const s=setup(),d=s.draft(),id=crypto.randomUUID(),p={invoice_id:d.invoice.invoice_id,expected_version:d.version};
 s.fail(2);
 assert.equal(s.rpc('invoices.issue',p,id).error.code,'UNKNOWN_OUTCOME');
 assert.equal(s.tables.Invoices[0].state,'ISSUING');
 assert.equal(s.ok('operations.get',{request_id:id}).state,'RESERVED');
 assert.equal(s.rpc('invoices.issue',p).error.code,'CONFLICT');
 assert.equal(s.issue(d,id).invoice.invoice_number,'TEST-900001');
 assert.equal(s.tables.Invoices.length,1);assert.equal(s.tables.Settings.find(x=>x.key==='next_invoice_number').value_json,900002);
});
for(const phase of [1,2])test('lost response after atomic phase '+phase+' replays safely',()=>{
 const s=setup(),d=s.draft(),id=crypto.randomUUID(),p={invoice_id:d.invoice.invoice_id,expected_version:d.version};s.fail(phase,true);
 assert.equal(s.rpc('invoices.issue',p,id).error.code,'UNKNOWN_OUTCOME');
 assert.equal(s.issue(d,id).invoice.invoice_number,'TEST-900001');
 assert.equal(s.tables.Invoices.length,1);assert.equal(s.tables.AuditLog.filter(x=>x.action==='ISSUE').length,1);
});
test('authorization and write lock deny unauthorized or parallel requests',()=>{
 const s=setup(),d=s.draft();s.e.actor='';assert.equal(s.rpc('invoices.issue',{invoice_id:d.invoice.invoice_id,expected_version:d.version}).error.code,'AUTH_REQUIRED');
 s.e.actor='viewer@example.invalid';s.tables.BillingAccess.push({access_id:'viewer2',identity:s.e.actor,role:'viewer',scope_json:{all_accounts:true},status:'ACTIVE',version:1});
 assert.equal(s.rpc('invoices.issue',{invoice_id:d.invoice.invoice_id,expected_version:d.version}).error.code,'FORBIDDEN');
 s.e.actor='test@example.invalid';s.hold();assert.equal(s.rpc('invoices.issue',{invoice_id:d.invoice.invoice_id,expected_version:d.version}).error.code,'LOCK_TIMEOUT');
});
test('credit links, negative sum, cumulative limits including simultaneous drafts',()=>{
 const s=setup(),i=s.issue(s.draft());const p={original_invoice_id:i.invoice.invoice_id,rows:[{original_row_id:i.rows[0].row_id,quantity_milli:1000,unit_net_cents:797}],reason:'Osahyvitys'};
 const c=s.ok('invoices.creditDraft',p);assert.equal(c.invoice.gross_cents,-1000);s.issue(c);
 assert.equal(s.ok('invoices.get',{invoice_id:i.invoice.invoice_id}).balance,9000);
 const p2={...p,rows:[{...p.rows[0],unit_net_cents:5000}]};const c2=s.ok('invoices.creditDraft',p2),c3=s.ok('invoices.creditDraft',p2);s.issue(c2);
 assert.equal(s.rpc('invoices.issue',{invoice_id:c3.invoice.invoice_id,expected_version:c3.version}).error.code,'VALIDATION');
 assert.equal(s.tables.CreditNotes.filter(x=>Object.keys(x).some(k=>k.endsWith('_cents'))).length,0);
});
test('invalid seller/recipient/service dates block issuance; issued snapshots survive deleted CRM',()=>{
 const s=setup();let d=s.ok('invoices.createDraft',{account_id:account.spara_id,currency:'EUR',rows:[line]});
 assert.equal(s.rpc('invoices.issue',{invoice_id:d.invoice.invoice_id,expected_version:d.version}).error.code,'VALIDATION');
 d=s.draft();s.issue(d);s.e.crm.getCrmAccount=()=>null;assert.equal(s.ok('invoices.get',{invoice_id:d.invoice.invoice_id}).invoice.state,'ISSUED');
});
test('raw sheet text is never interpreted as formula; validation catches duplicate keys',()=>{
 assert.deepEqual(clone(api.cell('description','=IMPORTXML("bad","bad")')),{userEnteredValue:{stringValue:'=IMPORTXML("bad","bad")'}});
 const s=setup();s.tables.Settings.push(clone(s.tables.Settings[0]));assert.throws(()=>api.validate(s.tables),/Taulujen avain/);
});
test('production or overlapping test config refused before reading workbook',()=>{
 ctx.PropertiesService={getScriptProperties:()=>({getProperties:()=>({BILLING_ENVIRONMENT:'TEST',BILLING_DELIVERY_ENABLED:'false',BILLING_TEST_SHEET_ID:'same',BILLING_TEST_CRM_ID:'same',CRM_PRODUCTION_SHEET_ID:'prod',BILLING_TEST_OWNER:'test@example.invalid'})})};
 ctx.Sheets={Spreadsheets:{get:()=>{throw Error('must not read')}}};
 assert.throws(()=>api.config(),/Testin työkirjat/);
});

test('Apps Script compatible exact safe-integer money matches BigInt oracle at boundaries',()=>{
 const oracle=(q,p,d,v)=>{
   const round=(n,den)=>(2n*n+den)/(2n*den);
   const base=round(BigInt(q)*BigInt(p),1000n);
   const net=round(base*BigInt(10000-d),10000n),tax=round(net*BigInt(v),10000n);
   return {net_cents:Number(net),vat_cents:Number(tax),gross_cents:Number(net+tax)};
 };
 const cases=[[1000000000,1000000000,0,10000],[999999999,999999999,4321,2550],[1,1,0,2550],[500,1,0,10000],[1500,1,2500,2550],[999999999,1000000000,9999,1350]];
 let x=123456789;
 const rand=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x;};
 for(let i=0;i<2000;i++)cases.push([1+rand()%1000000000,rand()%1000000001,rand()%10001,rand()%10001]);
 for(const [q,p,d,v] of cases){
   const row={...line,quantity_milli:q,unit_net_cents:p,discount_bps:d,vat_bps:v};
   const actual=clone(api.core.money(row)),expected=oracle(q,p,d,v);
   assert.deepEqual(actual,expected);
   assert.deepEqual(clone(api.core.money(row,-1)),Object.fromEntries(Object.entries(expected).map(([k,n])=>[k,-n||0])));
 }
 const server=fs.readFileSync(path.join(root,'billing/server/Core.gs'),'utf8');
 assert.doesNotMatch(server,/\b\d+n\b|\bBigInt\(/);
});

const chartConfig={enabled:true,mapping_verified:true,chart_id:'TEST-CHART',fiscal_year_id:'TEST-2027',
 accounts:{receivables:'TEST-AR',sales_income:'TEST-SALES',output_vat:'TEST-VAT'},
 periods:[{period_id:'TEST-JAN',starts_on:'2027-01-01',ends_before:'2027-02-01',status:'OPEN'}]};
const configureLedger=s=>s.tables.Settings.push({key:'accounting_sales_v1',value_json:clone(chartConfig),version:1});
const proposalParams=i=>({invoice_id:i.invoice.invoice_id,accounting_date:'2027-01-01',period_id:'TEST-JAN'});
test('accounting proposal balances 100 + 25.50 invoice and full/partial credits, no ledger writes',()=>{
 const s=setup();configureLedger(s);
 const i=s.issue(s.draft([{...line,unit_net_cents:10000}]));
 const params=proposalParams(i),before=clone(s.tables);
 const p=s.ok('accounting.salesProposal',params);
 assert.deepEqual(p.lines.map(x=>[x.role,x.debit_cents,x.credit_cents]),[['receivables',12550,0],['sales_income',0,10000],['output_vat',0,2550]]);
 assert.equal(p.total_debit_cents,p.total_credit_cents);
 assert.equal(p.approval_required,true);assert.equal(p.ledger_posted,false);
 assert.deepEqual(p,s.ok('accounting.salesProposal',params));assert.deepEqual(s.tables,before);
 const credit=amount=>s.issue(s.ok('invoices.creditDraft',{original_invoice_id:i.invoice.invoice_id,
  rows:[{original_row_id:i.rows[0].row_id,quantity_milli:1000,unit_net_cents:amount}],reason:'Synteettinen hyvitys'}));
 const c=credit(4000),d=credit(6000),pc=s.ok('accounting.salesProposal',proposalParams(c)),pd=s.ok('accounting.salesProposal',proposalParams(d));
 assert.deepEqual(pc.lines.map(x=>[x.debit_cents,x.credit_cents]),[[0,5020],[4000,0],[1020,0]]);
 assert.deepEqual(pd.lines.map(x=>[x.debit_cents,x.credit_cents]),[[0,7530],[6000,0],[1530,0]]);
 assert.equal(pc.source.original_invoice.invoice_id,i.invoice.invoice_id);assert.notEqual(p.source_key,pc.source_key);
 assert.equal(pc.source.original_invoice.immutable_hash,i.invoice.immutable_hash);
 assert.ok(pc.review_reasons.includes('CHECK_ORIGINAL_POSTING_ACCOUNTS_AND_PERIOD'));
 assert.equal(s.ok('invoices.get',{invoice_id:i.invoice.invoice_id}).balance,0);
 const revenue=x=>x.lines.filter(l=>l.role==='sales_income').reduce((n,l)=>n+l.credit_cents-l.debit_cents,0);
 assert.equal(revenue(p)+revenue(pc),6000);assert.equal(revenue(p)+revenue(pc)+revenue(pd),0);
 assert.deepEqual(s.ok('accounting.salesProposal',params),p);
});
test('accounting proposal fails safely on missing mapping, locked period, draft, tamper or unauthorized role',()=>{
 const s=setup(),d=s.draft(),i=s.issue(d),params=proposalParams(i);
 assert.equal(s.rpc('accounting.salesProposal',params).error.code,'NOT_READY');
 configureLedger(s);
 const draft=s.draft();assert.equal(s.rpc('accounting.salesProposal',proposalParams(draft)).error.code,'CONFLICT');
 const cfg=s.tables.Settings.find(x=>x.key==='accounting_sales_v1').value_json;
 cfg.periods[0].status='LOCKED';assert.equal(s.rpc('accounting.salesProposal',params).error.code,'CONFLICT');
 cfg.periods[0].status='OPEN';assert.equal(s.rpc('accounting.salesProposal',{...params,accounting_date:'2027-02-01'}).error.code,'CONFLICT');
 assert.equal(s.rpc('accounting.salesProposal',{...params,accounts:{receivables:'X'}}).error.code,'VALIDATION');
 s.tables.BillingAccess.find(x=>x.role==='accountant').scope_json={account_ids:['OTHER']};
 assert.equal(s.rpc('accounting.salesProposal',params).error.code,'FORBIDDEN');
 s.tables.BillingAccess.find(x=>x.role==='accountant').scope_json={all_accounts:true};
 const p=s.ok('accounting.salesProposal',{...params,accounting_date:'2027-01-02'});
 assert.ok(p.review_reasons.includes('CHECK_RECOGNITION_AND_VAT_PERIOD'));
 s.tables.InvoiceRows.find(x=>x.invoice_id===i.invoice.invoice_id).net_cents++;
 assert.equal(s.rpc('accounting.salesProposal',params).error.code,'CONFLICT');
});

test('explicit TEST journal approval is atomic, idempotent and nets revenue on full and partial credits',()=>{
 const s=setup();configureLedger(s);
 s.tables.Settings.push({key:'accounting_journal_test_enabled',value_json:true,version:1});s.tables.JournalEntries=[];
 const i=s.issue(s.draft([{...line,unit_net_cents:10000}]));
 const params=proposalParams(i),proposal=s.ok('accounting.salesProposal',params),req=crypto.randomUUID();
 const postParams={...params,fingerprint:proposal.fingerprint,confirm_post:true,review_reason:'Testikirjanpitäjä tarkisti'};
 assert.equal(s.rpc('accounting.approveSalesProposal',{...postParams,confirm_post:false}).error.code,'VALIDATION');
 assert.equal(s.rpc('accounting.approveSalesProposal',{...postParams,fingerprint:'invalid'}).error.code,'CONFLICT');
 s.fail(1,true);assert.equal(s.rpc('accounting.approveSalesProposal',postParams,req).error.code,'UNKNOWN_OUTCOME');
 const j=s.ok('accounting.approveSalesProposal',postParams,req);
 assert.equal(j.journal.status,'POSTED_TEST');assert.equal(s.tables.JournalEntries.length,1);
 assert.equal(s.ok('accounting.approveSalesProposal',postParams).duplicate,true);assert.equal(s.tables.JournalEntries.length,1);
 const credit=amount=>s.issue(s.ok('invoices.creditDraft',{original_invoice_id:i.invoice.invoice_id,rows:[{original_row_id:i.rows[0].row_id,quantity_milli:1000,unit_net_cents:amount}],reason:'Testi'}));
 const book=c=>{const p=proposalParams(c),pr=s.ok('accounting.salesProposal',p);return s.ok('accounting.approveSalesProposal',{...p,fingerprint:pr.fingerprint,confirm_post:true,review_reason:'Testi tarkistettu'});};
 const balance=role=>s.tables.JournalEntries.filter(x=>x.status==='POSTED_TEST').flatMap(x=>x.proposal_json.lines).filter(l=>l.role===role).reduce((n,l)=>n+l.credit_cents-l.debit_cents,0);
 assert.equal(balance('sales_income'),10000);assert.equal(balance('output_vat'),2550);
 book(credit(4000));assert.equal(balance('sales_income'),6000);assert.equal(balance('output_vat'),1530);
 book(credit(6000));assert.equal(balance('sales_income'),0);assert.equal(balance('output_vat'),0);
 assert.equal(s.tables.JournalEntries.length,3);assert.equal(s.tables.AuditLog.filter(a=>a.action==='POST_TEST').length,3);
 assert.equal(s.ok('invoices.get',{invoice_id:i.invoice.invoice_id}).balance,0);
 const d=s.draft();assert.equal(s.rpc('accounting.approveSalesProposal',{...postParams,invoice_id:d.invoice.invoice_id}).error.code,'CONFLICT');
});

test('journal requires prior original, respects month boundaries and has no PROD activation',()=>{
 const s=setup();configureLedger(s);
 s.tables.Settings.find(x=>x.key==='accounting_sales_v1').value_json.periods.push({period_id:'TEST-FEB',starts_on:'2027-02-01',ends_before:'2027-03-01',status:'OPEN'});
 s.tables.Settings.push({key:'accounting_journal_test_enabled',value_json:true,version:1});s.tables.JournalEntries=[];
 const orig=s.issue(s.draft([{...line,unit_net_cents:10000}]));
 const credit=s.issue(s.ok('invoices.creditDraft',{original_invoice_id:orig.invoice.invoice_id,rows:[{original_row_id:orig.rows[0].row_id,quantity_milli:1000,unit_net_cents:10000}],reason:'Testi'}));
 const accept=(i,date,period)=>{const pp={invoice_id:i.invoice.invoice_id,accounting_date:date,period_id:period},p=s.ok('accounting.salesProposal',pp);return {...pp,fingerprint:p.fingerprint,confirm_post:true,review_reason:'Testikirjanpitäjä varmisti kirjaus- ja verokauden'};};
 const cp=accept(credit,'2027-02-01','TEST-FEB');
 assert.equal(s.rpc('accounting.approveSalesProposal',cp).error.code,'VALIDATION');
 s.ok('accounting.approveSalesProposal',accept(orig,'2027-01-01','TEST-JAN'));
 s.ok('accounting.approveSalesProposal',cp);
 const balance=(period,role)=>s.tables.JournalEntries.filter(j=>j.period_id===period&&j.status==='POSTED_TEST').flatMap(j=>j.proposal_json.lines).filter(l=>l.role===role).reduce((n,l)=>n+l.credit_cents-l.debit_cents,0);
 assert.equal(balance('TEST-JAN','sales_income'),10000);assert.equal(balance('TEST-FEB','sales_income'),-10000);
 assert.equal(balance('TEST-JAN','output_vat'),2550);assert.equal(balance('TEST-FEB','output_vat'),-2550);
 assert.equal(s.tables.JournalEntries.filter(j=>j.status!=='POSTED_TEST').length,0);
 s.tables.Settings.find(x=>x.key==='environment').value_json='PROD';
 s.tables.Settings.push({key:'manual_pdf_enabled',value_json:true,version:1});s.e.mode='PROD';s.e.owner=s.e.actor;
 assert.equal(s.rpc('accounting.approveSalesProposal',cp).error.code,'NOT_READY');
 assert.equal(s.tables.JournalEntries.length,2);
});

const prodChart={enabled:true,mapping_verified:true,environment:'PROD',basis:'INVOICE',chart_id:'SYNTHETIC-CHART',fiscal_year_id:'SYNTHETIC-2027',
 fiscal_year_start:'2027-01-01',fiscal_year_end_exclusive:'2028-01-01',
 accounts:{receivables:'9001',sales_income:'9002',output_vat:'9003'},
 chart_accounts:[{code:'9001',name:'Synthetic receivables',active:true},{code:'9002',name:'Synthetic sales',active:true},{code:'9003',name:'Synthetic output VAT',active:true}],
 periods:[{period_id:'JAN',starts_on:'2027-01-01',ends_before:'2027-02-01',status:'OPEN'},{period_id:'FEB',starts_on:'2027-02-01',ends_before:'2027-03-01',status:'OPEN'}],
 vat_period_mode:'MONTHLY',vat_periods:[{period_id:'2027-01',starts_on:'2027-01-01',ends_before:'2027-02-01',status:'OPEN'},{period_id:'2027-02',starts_on:'2027-02-01',ends_before:'2027-03-01',status:'OPEN'}]};
function syntheticProd(){
 const s=setup();let now='2027-01-31';const set=(key,v)=>{const a=s.tables.Settings.find(x=>x.key===key);if(a)a.value_json=clone(v);else s.tables.Settings.push({key,value_json:clone(v),version:1});};
 set('environment','PROD');set('manual_pdf_enabled',true);set('next_invoice_number',123456789);set('invoice_prefix','SP-SYN');
 const bban='00000000000000',check=String(98-Number(BigInt(bban+'151800')%97n)).padStart(2,'0');
 set('seller',{...seller,tax_id:'1234567-1',vat_id:'FI12345671',iban:'FI'+check+bban,bic:'TESTFIHH'});
 s.a.y_tunnus='7654321-2';s.e.mode='PROD';s.e.owner=s.e.actor;s.e.earliestIssueDate='2027-01-01';s.e.today=()=>now;s.e.now=()=>now+'T10:00:00Z';
 return {...s,set,date:v=>now=v,get tables(){return s.tables;}};
}
const prodParams=(i,accounting_date='2027-01-31',period_id='JAN',vat_date='2027-01-31',vat_period_id='2027-01')=>({invoice_id:i.invoice.invoice_id,accounting_date,period_id,vat_date,vat_period_id});
const approval=(s,p)=>{const q=s.ok('accounting.salesProposal',p);return {...p,fingerprint:q.fingerprint,confirm_post:true,review_reason:'Synthetic accountant verified accounting and VAT periods'};};
test('synthetic PROD sales posting requires enabled private chart and explicit separate monthly VAT period',()=>{
 const s=syntheticProd(),i=s.issue(s.draft([{...line,unit_net_cents:10000}]));
 const params=prodParams(i);
 assert.equal(s.ok('accounting.journalConfig',{}).enabled,false);
 assert.equal(s.rpc('accounting.approveSalesProposal',{...params,confirm_post:true}).error.code,'NOT_READY');
 assert.equal(s.rpc('accounting.salesProposal',params).error.code,'NOT_READY');
 s.set('accounting_sales_v1',prodChart);
 assert.equal(s.ok('accounting.journalConfig',{}).enabled,false);
 assert.equal(s.rpc('accounting.salesProposal',{...params,vat_date:undefined}).error.code,'VALIDATION');
 s.tables.JournalEntries=[];s.set('accounting_journal_prod_enabled',true);
 assert.equal(s.ok('accounting.journalConfig',{}).enabled,true);
 const cfg=()=>s.tables.Settings.find(x=>x.key==='accounting_sales_v1').value_json;
 cfg().accounts.output_vat='NOT-IN-CHART';assert.equal(s.rpc('accounting.salesProposal',params).error.code,'VALIDATION');
 cfg().accounts.output_vat='9003';
 cfg().vat_periods[0].status='LOCKED';assert.equal(s.rpc('accounting.salesProposal',params).error.code,'CONFLICT');cfg().vat_periods[0].status='OPEN';
 assert.equal(s.rpc('accounting.salesProposal',{...params,vat_period_id:'2027-02'}).error.code,'CONFLICT');
 assert.equal(s.rpc('accounting.salesProposal',{...params,accounting_date:'2026-12-31'}).error.code,'CONFLICT');
 assert.equal(s.rpc('accounting.salesProposal',{...params,vat_date:'2027-02-01',vat_period_id:'2027-02'}).error.code,'VALIDATION');
 const a=approval(s,params);assert.equal(s.rpc('accounting.approveSalesProposal',{...a,review_reason:''}).error.code,'VALIDATION');
 assert.equal(s.rpc('accounting.approveSalesProposal',{...a,confirm_post:false}).error.code,'VALIDATION');
 const rid=crypto.randomUUID();s.fail(1,true);
 assert.equal(s.rpc('accounting.approveSalesProposal',a,rid).error.code,'UNKNOWN_OUTCOME');
 const j=s.ok('accounting.approveSalesProposal',a,rid);assert.equal(j.journal.status,'POSTED');
 assert.equal(s.ok('accounting.approveSalesProposal',a).duplicate,true);assert.equal(s.tables.JournalEntries.length,1);
 assert.equal(s.tables.AuditLog.filter(x=>x.action==='POST').length,1);
 assert.equal(s.ok('accounting.journalList',{fiscal_year_id:'SYNTHETIC-2027'}).items.length,1);
 assert.equal(s.ok('accounting.salesJournalSummary',{fiscal_year_id:'SYNTHETIC-2027',period_id:'JAN',vat_period_id:'2027-01'}).output_vat_cents,2550);
 s.tables.BillingAccess.find(x=>x.role==='accountant').scope_json={account_ids:['OTHER']};
 assert.equal(s.rpc('accounting.journalList',{fiscal_year_id:'SYNTHETIC-2027'}).error.code,'FORBIDDEN');
});
test('synthetic PROD credit posts to approved different VAT period without silently changing accounting period',()=>{
 const s=syntheticProd();s.set('accounting_sales_v1',prodChart);s.set('accounting_journal_prod_enabled',true);s.tables.JournalEntries=[];
 const i=s.issue(s.draft([{...line,unit_net_cents:10000}]));
 s.ok('accounting.approveSalesProposal',approval(s,prodParams(i)));
 s.date('2027-02-01');
 const credit=amount=>s.issue(s.ok('invoices.creditDraft',{original_invoice_id:i.invoice.invoice_id,rows:[{original_row_id:i.rows[0].row_id,quantity_milli:1000,unit_net_cents:amount}],reason:'Synthetic credit'}));
 const partial=credit(4000),p=prodParams(partial,'2027-02-01','FEB','2027-02-01','2027-02');
 s.ok('accounting.approveSalesProposal',approval(s,p));
 const report=(period_id,vat_period_id)=>s.ok('accounting.salesJournalSummary',{fiscal_year_id:'SYNTHETIC-2027',period_id,vat_period_id});
 assert.equal(report('JAN','2027-01').net_sales_cents,10000);assert.equal(report('FEB','2027-02').net_sales_cents,-4000);
 assert.equal(report('JAN','2027-01').output_vat_cents,2550);assert.equal(report('FEB','2027-02').output_vat_cents,-1020);
 const last=credit(6000),different=prodParams(last,'2027-02-01','FEB','2027-01-31','2027-01');
 const proposal=s.ok('accounting.salesProposal',different);assert.ok(proposal.review_reasons.includes('CHECK_VAT_PERIOD'));
 s.ok('accounting.approveSalesProposal',approval(s,different));
 assert.equal(report('FEB','2027-02').net_sales_cents,-10000);
 assert.equal(report('JAN','2027-01').output_vat_cents,1020);assert.equal(report('FEB','2027-02').output_vat_cents,-1020);
 assert.equal(report('JAN','2027-02').net_sales_cents,10000);assert.equal(report('JAN','2027-02').output_vat_cents,-1020);
 assert.equal(report('JAN','2027-01').official_vat_return,false);
 assert.equal(report('JAN','2027-01').scope,'POSTED_SALES_ONLY');
});
test('same-period fully credited synthetic PROD VAT and revenue net to zero, POSTED_TEST excluded',()=>{
 const s=syntheticProd();s.set('accounting_sales_v1',prodChart);s.set('accounting_journal_prod_enabled',true);s.tables.JournalEntries=[];
 const i=s.issue(s.draft([{...line,unit_net_cents:10000}]));
 s.ok('accounting.approveSalesProposal',approval(s,prodParams(i)));
 const credit=amount=>s.issue(s.ok('invoices.creditDraft',{original_invoice_id:i.invoice.invoice_id,rows:[{original_row_id:i.rows[0].row_id,quantity_milli:1000,unit_net_cents:amount}],reason:'Synthetic credit'}));
 const report=()=>s.ok('accounting.salesJournalSummary',{fiscal_year_id:'SYNTHETIC-2027',period_id:'JAN',vat_period_id:'2027-01'});
 s.ok('accounting.approveSalesProposal',approval(s,prodParams(credit(4000))));
 assert.equal(report().net_sales_cents,6000);assert.equal(report().output_vat_cents,1530);
 s.ok('accounting.approveSalesProposal',approval(s,prodParams(credit(6000))));
 assert.equal(report().net_sales_cents,0);assert.equal(report().output_vat_cents,0);
 assert.equal(report().receivables_net_debit_cents,0);
 const other=s.issue(s.draft([{...line,unit_net_cents:10000}]));
 s.ok('accounting.approveSalesProposal',approval(s,prodParams(other)));
 s.tables.JournalEntries.find(j=>j.source_invoice_id===other.invoice.invoice_id).status='POSTED_TEST';
 assert.equal(report().accounting_entries,3);assert.equal(report().vat_entries,3);
 assert.equal(report().net_sales_cents,0);assert.equal(report().output_vat_cents,0);
 s.tables.JournalEntries.find(j=>j.source_invoice_id===i.invoice.invoice_id).status='POSTED_TEST';
 assert.equal(s.rpc('accounting.salesJournalSummary',{fiscal_year_id:'SYNTHETIC-2027',period_id:'JAN',vat_period_id:'2027-01'}).error.code,'CONFLICT');
});

test('cash-basis election disables invoice-basis PROD approval even if old enabled flag remains',()=>{
 const s=syntheticProd(),i=s.issue(s.draft([{...line,unit_net_cents:10000}]));
 s.set('accounting_sales_v1',{...prodChart,basis:'CASH'});s.set('accounting_journal_prod_enabled',true);s.tables.JournalEntries=[];
 const cfg=s.ok('accounting.journalConfig',{});assert.equal(cfg.basis,'CASH');assert.equal(cfg.enabled,false);assert.equal(cfg.cash_activation_ready,false);assert.equal(cfg.cash_preview_test_only,false);
 assert.equal(s.rpc('accounting.salesProposal',prodParams(i)).error.code,'NOT_READY');
 assert.equal(s.rpc('accounting.approveSalesProposal',{...prodParams(i),confirm_post:true,review_reason:'Synthetic'}).error.code,'NOT_READY');
 assert.equal(s.rpc('accounting.cashVatInvoicePreview',{invoice_id:i.invoice.invoice_id,as_of:'2027-01-31'}).error.code,'NOT_READY');
 assert.equal(s.tables.JournalEntries.length,0);
});
