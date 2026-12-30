const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=path.join(__dirname,'..');
const files=['Schema.gs','Core.gs','Sheets.gs','Delivery.gs'].map(n=>fs.readFileSync(path.join(root,'billing/server',n),'utf8')).join('\n');
const ctx=vm.createContext({});
const api=vm.runInContext(files+'\n;({schema:BILLING_SCHEMA_,core:BillingCore_,validate:billingValidateTables_,cell:billingCell_,crm:billingCrmRead_,config:billingConfig_,environment:billingEnvironment_,delivery:BillingDelivery_})',ctx);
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

test('isolated PROD owner can issue and archive payment PDF, but never send or automate',()=>{
 const s=setup();
 const set=(key,v)=>{const a=s.tables.Settings.find(x=>x.key===key);if(a)a.value_json=v;else s.tables.Settings.push({key,value_json:v,version:1});};
 set('environment','PROD');set('manual_pdf_enabled',true);set('next_invoice_number',7300000001);set('invoice_prefix','SP-');
 const bban='00000000000000',check=String(98-Number(BigInt(bban+'151800')%97n)).padStart(2,'0');
 const fakeIban='FI'+check+bban;
 set('seller',{...seller,tax_id:'1234567-1',vat_id:'FI12345671',iban:fakeIban,bic:'TESTFIHH'});
 s.a.y_tunnus='7654321-2';
 assert.equal(s.rpc('invoices.list',{}).error.code,'CONFIG_MISMATCH');
 s.e.mode='PROD';s.e.earliestIssueDate='2027-01-01';s.e.owner='other@example.invalid';
 assert.equal(s.rpc('invoices.list',{}).error.code,'FORBIDDEN');
 s.e.owner=s.e.actor;
 assert.equal(s.rpc('payments.import',{}).error.code,'NOT_READY');
 let d=s.draft();const p=s.ok('invoices.preview',{invoice_id:d.invoice.invoice_id,expected_version:d.version});assert.equal(p.validation.length,0);
 const i=s.issue(d);assert.equal(i.invoice.invoice_number,'SP-7300000001');assert.equal(i.invoice.reference,api.core.reference('7300000001'));
 let captured='',writes=0; s.e.archive={find:()=>null,create:(id,html)=>{captured=html;writes++;return {id:'private-file',hash:crypto.createHash('sha256').update(html).digest('hex')};}};
 const delivery=(method,params)=>clone(api.delivery.serve({api_version:1,method,params,request_id:crypto.randomUUID()},s.e));
 assert.equal(delivery('dispatches.send',{invoice_id:i.invoice.invoice_id}).error.code,'FORBIDDEN');
 const a=delivery('pdf.archive',{invoice_id:i.invoice.invoice_id});
 assert.equal(a.ok,true,JSON.stringify(a));assert.equal(writes,1);
 assert.match(captured,/IBAN FI/);assert.match(captured,/ALV-tunnus FI12345671/);assert.doesNotMatch(captured,/TESTI – EI MAKSETTAVAKSI/);
 assert.equal(delivery('pdf.archive',{invoice_id:i.invoice.invoice_id}).ok,true);assert.equal(writes,1);
 const originalHash=i.invoice.immutable_hash;
 const c=s.ok('invoices.creditDraft',{original_invoice_id:i.invoice.invoice_id,reason:'Korjaus <test>',rows:[{original_row_id:i.rows[0].row_id,quantity_milli:1000,unit_net_cents:1000}]});
 assert.equal(s.ok('invoices.preview',{invoice_id:c.invoice.invoice_id,expected_version:c.version}).validation.length,0);
 const credit=s.issue(c); assert.ok(credit.totals.gross_cents<0);
 assert.equal(credit.invoice.invoice_number,'SP-7300000002');
 assert.equal(delivery('pdf.archive',{invoice_id:credit.invoice.invoice_id}).ok,true);
 assert.match(captured,/Hyvityslasku/);assert.match(captured,/SP-7300000001/);assert.match(captured,/Korjaus &lt;test&gt;/);
 assert.doesNotMatch(captured,/Maksutiedot/);
 assert.equal(s.tables.Invoices.find(x=>x.invoice_id===i.invoice.invoice_id).immutable_hash,originalHash);
 const abandoned=s.ok('invoices.creditDraft',{original_invoice_id:i.invoice.invoice_id,reason:'Tarpeeton',rows:[{original_row_id:i.rows[0].row_id,quantity_milli:1000,unit_net_cents:1000}]});
 const abandonedResult=s.ok('invoices.abandonDraft',{invoice_id:abandoned.invoice.invoice_id,expected_version:abandoned.version,reason:'Virhe luonnoksessa'});
 assert.equal(abandonedResult.invoice.state,'ABANDONED');assert.equal(abandonedResult.invoice.invoice_number,null);
 assert.equal(s.tables.Settings.find(x=>x.key==='next_invoice_number').value_json,7300000003);
 set('manual_pdf_enabled',false);
 assert.equal(delivery('pdf.archive',{invoice_id:i.invoice.invoice_id}).error.code,'FORBIDDEN');
});
test('incomplete production configuration is rejected before touching any sheet',()=>{
 ctx.PropertiesService={getScriptProperties:()=>({getProperties:()=>({BILLING_ENVIRONMENT:'PROD',BILLING_DELIVERY_ENABLED:'false',BILLING_PROD_MANUAL_ENABLED:'true'})})};
 ctx.Sheets={Spreadsheets:{get:()=>{throw Error('must not read')}}};
 assert.throws(()=>api.config(),/varmennettu testiketju/);
});

test('PROD earliest issue date is fail-closed and uses Helsinki day only for fresh reservation',()=>{
 const s=setup();
 const set=(key,v)=>{const a=s.tables.Settings.find(x=>x.key===key);if(a)a.value_json=v;else s.tables.Settings.push({key,value_json:v,version:1});};
 set('environment','PROD');set('manual_pdf_enabled',true);set('next_invoice_number',123456);set('invoice_prefix','SP-');
 const bban='00000000000000',check=String(98-Number(BigInt(bban+'151800')%97n)).padStart(2,'0');
 set('seller',{...seller,tax_id:'1234567-1',vat_id:'FI12345671',iban:'FI'+check+bban,bic:'TESTFIHH'});
 s.a.y_tunnus='7654321-2';s.e.mode='PROD';s.e.owner=s.e.actor;
 const start='2027-01-01';
 // Inject deterministic time into the actual Sheets runtime's Helsinki clock.
 let clock='2026-12-31T21:59:00Z';
 const savedDate=ctx.Date,savedUtilities=ctx.Utilities;
 ctx.Date=class extends Date{constructor(...a){super(...(a.length?a:[clock]));}};
 ctx.Utilities={formatDate:(d,zone,format)=>{assert.equal(zone,'Europe/Helsinki');assert.equal(format,'yyyy-MM-dd');return new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(d);}};
 try{
   const runtime=api.environment({mode:'PROD',owner:s.e.actor,earliestIssueDate:start},s.e.actor);
   assert.equal(runtime.earliestIssueDate,start);
   s.e.today=runtime.today;s.e.now=runtime.now;
   assert.equal(s.e.today(),'2026-12-31');
   const d=s.draft(),id=d.invoice.invoice_id,params={invoice_id:id,expected_version:d.version};
   assert.equal(s.ok('invoices.preview',params).validation.length,0);
   assert.equal(s.rpc('invoices.issue',params).error.code,'CONFIG_MISMATCH');
   s.e.earliestIssueDate='2027-02-31';assert.equal(s.rpc('invoices.issue',params).error.code,'CONFIG_MISMATCH');
   s.e.earliestIssueDate=runtime.earliestIssueDate;
   assert.equal(s.rpc('invoices.issue',params).error.code,'NOT_READY');
   assert.equal(s.tables.Settings.find(x=>x.key==='next_invoice_number').value_json,123456);
   assert.equal(s.tables.Invoices.find(i=>i.invoice_id===id).state,'DRAFT');
   assert.equal(s.tables.Operations.filter(o=>o.method==='invoices.issue').length,0);
   const other=s.draft();assert.equal(s.ok('invoices.abandonDraft',{invoice_id:other.invoice.invoice_id,expected_version:other.version,reason:'Synthetic'}).invoice.state,'ABANDONED');
   clock='2026-12-31T22:00:00Z';assert.equal(s.e.today(),start);
   const req=crypto.randomUUID();s.fail(1,true);
   assert.equal(s.rpc('invoices.issue',params,req).error.code,'UNKNOWN_OUTCOME');
   const reserved=s.tables.Invoices.find(i=>i.invoice_id===id);assert.equal(reserved.state,'ISSUING');assert.equal(reserved.issue_date,start);
   assert.equal(reserved.invoice_number,'SP-123456');
   // Retry the same reserved operation despite a changed cutover and later Helsinki day.
   s.e.earliestIssueDate='2027-02-01';clock='2027-01-01T22:00:00Z';
   const issued=s.ok('invoices.issue',params,req);
   assert.equal(issued.invoice.state,'ISSUED');assert.equal(issued.invoice.invoice_number,reserved.invoice_number);assert.equal(issued.invoice.issue_date,start);
   assert.equal(s.tables.Settings.find(x=>x.key==='next_invoice_number').value_json,123457);
 }finally{if(savedDate===undefined)delete ctx.Date;else ctx.Date=savedDate;if(savedUtilities===undefined)delete ctx.Utilities;else ctx.Utilities=savedUtilities;}
});

test('owner can save a versioned invoice layout; old snapshots remain byte-for-byte rendered the same',()=>{
 const s=setup();s.e.mode='TEST';s.e.owner=s.e.actor;
 s.tables.BillingAccess.push({access_id:'admin',identity:s.e.actor,role:'admin',scope_json:{all_accounts:true},status:'ACTIVE',version:1});
 const prior=s.issue(s.draft()),oldHtml=api.delivery.html(prior);
 const defaults=s.ok('templates.get',{});assert.equal(defaults.version,0);
 const template={...defaults.template,title:'Spara – Lasku',accent:'#006644',table_fill:'#101010',font:'Georgia',body_pt:11,title_pt:26,seller_position:'right',payment_position:'top',logo_position:'right',footer:'Kiitos! <script>bad</script>',logo:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0voAAAAASUVORK5CYII='};
 const params={expected_version:0,template},rid=crypto.randomUUID();
 const saved=s.ok('templates.save',params,rid);
 assert.equal(saved.version,1);assert.deepEqual(s.ok('templates.save',params,rid),saved);
 assert.equal(s.rpc('templates.save',params).error.code,'CONFLICT');
 assert.equal(s.tables.AuditLog.filter(r=>r.action==='SAVE_TEMPLATE').length,1);
 assert.equal(s.ok('operations.get',{request_id:rid}).state,'COMMITTED');
 const draft=s.draft(),frozen=draft.invoice.seller_snapshot_json.invoice_template_v1;
 assert.deepEqual(frozen,saved.template);
 const revision=s.ok('templates.save',{expected_version:1,template:{...template,title:'Uusi otsikko',logo:null}});
 const fresh=s.draft();assert.equal(fresh.invoice.seller_snapshot_json.invoice_template_v1.title,revision.template.title);
 const issued=s.issue(draft),html=api.delivery.html(issued);
 assert.match(html,/Spara – Lasku/);assert.match(html,/Georgia, serif/);assert.match(html,/color:#FFFFFF/);
 assert.match(html,/data:image\/png;base64,iVBORw0KGgoAAA/);assert.match(html,/&lt;script&gt;bad&lt;\/script&gt;/);
 assert.doesNotMatch(html,/<script>/);assert.ok(html.indexOf('<strong>Ostaja</strong>')<html.indexOf('<strong>Myyjä</strong>'));
 assert.match(html,/ALV/);assert.match(html,/Viite/);
 assert.equal(api.delivery.html(s.ok('invoices.get',{invoice_id:prior.invoice.invoice_id})),oldHtml);
 const credit=s.ok('invoices.creditDraft',{original_invoice_id:issued.invoice.invoice_id,reason:'TESTI',rows:[{original_row_id:issued.rows[0].row_id,quantity_milli:1000,unit_net_cents:100}]});
 assert.deepEqual(credit.invoice.seller_snapshot_json.invoice_template_v1,frozen);
 assert.match(api.delivery.html(s.issue(credit)),/<h1>Hyvityslasku<\/h1>/);
});
test('sample PDF and HTML preview use only synthetic data, require owner admin and never reserve or write',()=>{
 const s=setup();s.e.mode='TEST';s.e.owner=s.e.actor;
 const template=clone(api.core.defaultInvoiceTemplate()),before=clone(s.tables);
 const delivery=(method,params)=>clone(api.delivery.serve({api_version:1,method,params,request_id:crypto.randomUUID()},s.e));
 assert.equal(delivery('pdf.templatePreview',{template}).error.code,'FORBIDDEN');
 assert.equal(s.rpc('templates.get',{}).error.code,'FORBIDDEN');
 s.tables.BillingAccess.push({access_id:'admin',identity:s.e.actor,role:'admin',scope_json:{all_accounts:true},status:'ACTIVE',version:1});
 const unchanged=clone(s.tables);let converted='';
 s.e.previewPdf=html=>{converted=html;return 'JVBERi0xLjQ=';};
 const preview=delivery('pdf.templatePreview',{template});
 assert.equal(preview.ok,true,JSON.stringify(preview));assert.equal(preview.data.test_only,true);
 assert.match(preview.data.html,/TESTI – EI MAKSETTAVAKSI/);
 assert.match(preview.data.html,/TESTINÄYTE \(ei laskunumeroa\)/);
 assert.match(preview.data.html,/Esimerkkimyyjä Oy/);
 assert.doesNotMatch(preview.data.html,/Synteettinen Myyjä Oy/);
 assert.match(preview.data.html,/Maksutiedot/);
 const sample=delivery('pdf.templateSample',{template});
 assert.equal(sample.ok,true,JSON.stringify(sample));assert.equal(sample.data.pdf_base64,'JVBERi0xLjQ=');
 assert.equal(converted,preview.data.html);
 assert.deepEqual(s.tables,unchanged);
 for(const bad of [{...template,logo:'https://example.invalid/logo.png'},{...template,logo:'data:image/svg+xml;base64,AAAA'},{...template,logo:'data:image/png;base64,'+'A'.repeat(10000)},{...template,accent:'red;display:none'},{...template,font:'evil;font-size:0pt'},{...template,body_pt:0},{...template,extra:'<script>'}]){
   assert.equal(s.rpc('templates.save',{expected_version:0,template:bad}).error.code,'VALIDATION');
   assert.equal(delivery('pdf.templatePreview',{template:bad}).error.code,'VALIDATION');
 }
 s.e.owner='someone@example.invalid';
 assert.equal(s.rpc('templates.get',{}).error.code,'FORBIDDEN');
 assert.equal(delivery('pdf.templateSample',{template}).error.code,'FORBIDDEN');
 assert.equal(s.tables.Invoices.length,before.Invoices.length);
 assert.equal(s.tables.Operations.length,before.Operations.length);
});

test('custom PROD invoice keeps payable details and sample cannot become a real invoice',()=>{
 const s=setup();
 const set=(key,v)=>{const a=s.tables.Settings.find(x=>x.key===key);if(a)a.value_json=v;else s.tables.Settings.push({key,value_json:v,version:1});};
 set('environment','PROD');set('manual_pdf_enabled',true);set('next_invoice_number',123456);set('invoice_prefix','SP-');
 const bban='00000000000000',check=String(98-Number(BigInt(bban+'151800')%97n)).padStart(2,'0');
 set('seller',{...seller,tax_id:'1234567-1',vat_id:'FI12345671',iban:'FI'+check+bban,bic:'TESTFIHH'});
 s.a.y_tunnus='7654321-2';s.e.mode='PROD';s.e.owner=s.e.actor;s.e.earliestIssueDate='2027-01-01';
 s.tables.BillingAccess.push({access_id:'admin',identity:s.e.actor,role:'admin',scope_json:{all_accounts:true},status:'ACTIVE',version:1});
 const template={...clone(api.core.defaultInvoiceTemplate()),payment_position:'top',title:'Myyntilasku'};
 s.ok('templates.save',{expected_version:0,template});
 const issued=s.issue(s.draft()),html=api.delivery.html(issued,'PROD');
 assert.match(html,/SP-123456/);assert.match(html,/FI12345671/);assert.match(html,/BIC TESTFIHH/);
 assert.ok(html.indexOf('<div class="payment">')<html.indexOf('<table class="lines">'));
 assert.doesNotMatch(html,/TESTI – EI MAKSETTAVAKSI|LUONNOS – EI MAKSETTAVAKSI/);
 const n=s.tables.Settings.find(x=>x.key==='next_invoice_number').value_json;
 const p=api.delivery.serve({api_version:1,method:'pdf.templatePreview',request_id:crypto.randomUUID(),params:{template}},s.e);
 assert.equal(p.ok,true);assert.match(p.data.html,/TESTI – EI MAKSETTAVAKSI/);
 assert.doesNotMatch(p.data.html,/FI12345671|SP-123456|TESTFIHH/);
 assert.equal(s.tables.Settings.find(x=>x.key==='next_invoice_number').value_json,n);
});
