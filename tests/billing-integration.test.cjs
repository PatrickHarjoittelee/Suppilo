const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=path.join(__dirname,'..');
const schema=require('../docs/billing/schema-v1.json');
const fixture=require('./fixtures/billing/scenarios-v1.json');
const folder=path.join(root,'billing/server');
const scriptNames=['Schema.gs','Core.gs',...fs.readdirSync(folder).filter(n=>n.endsWith('.gs')&&!['Schema.gs','Core.gs'].includes(n)).sort()];
const script=scriptNames.map(n=>fs.readFileSync(path.join(folder,n),'utf8')).join('\n');
const clone=x=>JSON.parse(JSON.stringify(x));
const owner='integration-owner@example.invalid',viewer='integration-viewer@example.invalid';
const account=fixture.crm.accounts[0].spara_id;
const day='2027-01-31';
const trim=row=>{const a=[...row];while(a.length&&(a.at(-1)==null||a.at(-1)===''))a.pop();return a.map(v=>v??'');};
const matrixRows=rows=>{const result=rows.map(trim);while(result.length&&!result.at(-1).length)result.pop();return result;};
const makeSheet=(title,sheetId,rows=[])=>({title,sheetId,gridProperties:{rowCount:1000,columnCount:Math.max(28,...rows.map(r=>r.length))},rows});
const getCell=cell=>{
  const v=cell?.userEnteredValue||{};
  assert.equal(Object.keys(v).filter(k=>['stringValue','numberValue','boolValue'].includes(k)).length,Object.keys(v).length,'mock must reject unexpected cell/formula writes');
  return v.stringValue??v.numberValue??v.boolValue??'';
};
function fakeCrm(){
  const p=Array(28).fill('');p[0]=account;p[4]='Synteettinen Asiakas Oy';p[5]='Synteettinen Asiakas Oy';p[6]='Testikatu 1';p[7]='Testikaupunki';p[8]='TEST-ONLY';
  const branch=Array(28).fill('');branch[0]=fixture.crm.accounts[1].spara_id;branch[4]='Testitoimipaikka';
  const state=Array(13).fill('');state[0]=account;state[6]=JSON.stringify([{id:'TK-TEST-1',tyyppi:'kauppa',arvo:100,arr:1200}]);state[9]=JSON.stringify({postinumero:'00000'});
  const state2=Array(13).fill('');state2[0]=branch[0];state2[9]=JSON.stringify({parent_tili_id:account});
  return [makeSheet('Tilit',1,[['Spara Account ID'],p,branch]),makeSheet('CRM-tila',2,[['spara_id'],state,state2]),makeSheet('Yhteyshenkilöt',3,[['id','tili_id','nimi','titteli','puhelin','sahkoposti','linkedin','created_at'],['YH-TEST-1',account,'Testiyhteyshenkilö','','','test@example.invalid','','']])];
}
// Runs the actual GAS adapter and RPC in a VM. These fakes deliberately do not
// expose network, real credentials or any production workbook contents.
function setup(){
  let actor=owner, now=day, clockOffset=0, advanceClock=false, held=false, writes=0, failAt=Infinity, failAfter=false, archives=0, quotaArmed=false, quotaTable='JournalEntries',quotaRows=4, quotaExhausted=false;
  let props={BILLING_ENVIRONMENT:'TEST',BILLING_DELIVERY_ENABLED:'false',BILLING_TEST_SHEET_ID:'BILL-TEST',BILLING_TEST_CRM_ID:'CRM-TEST',CRM_PRODUCTION_SHEET_ID:'PROD-NEVER-OPEN',BILLING_TEST_OWNER:owner,BILLING_TEST_ARCHIVE_FOLDER_ID:'TEST-ARCHIVE'};
  const originals=fakeCrm();
  const books=new Map([['BILL-TEST',{title:'SUPPILO BILLING TEST',sheets:[makeSheet('Sheet1',1)]}],['CRM-TEST',{title:'SUPPILO CRM SYNTHETIC TEST',sheets:originals}]]);
  const reads=[], mutations=[], sleeps=[], files=new Map();
  function book(id){reads.push(id);if(quotaExhausted)throw Error('Quota exceeded for Sheets read requests per minute per user');assert.notEqual(id,'PROD-NEVER-OPEN','production ID must never be opened');assert.ok(books.has(id),'only synthetic workbooks exist');return books.get(id);}
  function metadata(id){const b=book(id);return {spreadsheetId:id,properties:{title:b.title},sheets:b.sheets.map(({rows,...properties})=>({properties:clone(properties)}))};}
  function values(id,query){const b=book(id),name=query.match(/^'([^']+)'/)?.[1]||query.split('!')[0];const s=b.sheets.find(x=>x.title===name);assert.ok(s,'missing sheet '+name);return {range:query,values:matrixRows(s.rows)};}
  function batch(data,id){
    assert.ok(['BILL-TEST','BILL-PROD-SYNTHETIC'].includes(id),'only isolated synthetic billing mocks may be written');assert.ok(held,'every storage mutation must hold script lock');
    const proposed=clone(book(id));++writes;
    if(writes===failAt&&!failAfter)throw Error('emulated failure before atomic commit');
    for(const req of data.requests){
      if(req.addSheet){const p=req.addSheet.properties;assert.ok(!proposed.sheets.some(s=>s.title===p.title||s.sheetId===p.sheetId));proposed.sheets.push({...clone(p),rows:[]});}
      else if(req.appendDimension){const p=req.appendDimension;assert.equal(p.dimension,'ROWS');proposed.sheets.find(s=>s.sheetId===p.sheetId).gridProperties.rowCount+=p.length;}
      else if(req.updateCells){
        const p=req.updateCells,start=p.range||p.start,s=proposed.sheets.find(x=>x.sheetId===start.sheetId);
        assert.equal(p.fields,'userEnteredValue');assert.ok(s);
        const row0=start.rowIndex??start.startRowIndex??0,col0=start.columnIndex??start.startColumnIndex??0;
        const rowEnd=start.endRowIndex??row0+p.rows.length,colEnd=start.endColumnIndex??col0+Math.max(0,...p.rows.map(r=>r.values.length));
        assert.ok(rowEnd<=s.gridProperties.rowCount&&colEnd<=s.gridProperties.columnCount,'grid limits');
        for(let i=row0;i<rowEnd;i++){const row=s.rows[i]||[];for(let j=col0;j<colEnd;j++)row[j]=getCell(p.rows[i-row0]?.values[j-col0]);s.rows[i]=row;}
      }else throw Error('Unsupported mock request '+Object.keys(req));
    }
    books.set(id,proposed);mutations.push(id);
    if(quotaArmed&&proposed.sheets.find(x=>x.title===quotaTable)?.rows.length===quotaRows){quotaArmed=false;quotaExhausted=true;}
    if(writes===failAt&&failAfter)throw Error('emulated response lost after atomic commit');
    return {replies:[]};
  }
  class FixedDate extends Date{constructor(...a){super(...(a.length?a:[new Date(now+'T10:00:00Z').valueOf()+clockOffset]));}static now(){return new Date(now+'T10:00:00Z').valueOf()+clockOffset;}}
  const enumeration=list=>{let i=0;return {hasNext:()=>i<list.length,next:()=>list[i++]};};
  const digest=bytes=>Array.from(crypto.createHash('sha256').update(typeof bytes==='string'?bytes:Buffer.from(bytes)).digest());
  const privateObject={getOwner:()=>({getEmail:()=>owner}),getSharingAccess:()=> 'PRIVATE',getEditors:()=>[],getViewers:()=>[]};
  const mockFolder={getName:()=> 'SUPPILO BILLING ARCHIVE TEST',getFilesByName:name=>enumeration([...files.values()].filter(f=>f.name===name)),createFile:blob=>{
    assert.equal(held,false,'archive I/O must be outside script lock');
    assert.match(blob.name,/^suppilo-TEST-/);assert.match(blob.html,/TESTI/);
    const file={name:blob.name,html:blob.html,getId:()=>file.name,getBlob:()=>({getBytes:()=>Buffer.from('%PDF-'+blob.html)})};
    files.set(blob.name,file);archives++;return file;
  }};
  const blob=html=>({html,name:'',getAs(type){assert.equal(type,'application/pdf');return this;},setName(n){this.name=n;return this;}});
  const context=vm.createContext({
    Date:FixedDate,
    Session:{getActiveUser:()=>({getEmail:()=>actor}),getEffectiveUser:()=>({getEmail:()=>actor})},
    PropertiesService:{getScriptProperties:()=>({getProperties:()=>clone(props),getProperty:k=>props[k]??null,setProperty:(k,v)=>props[k]=v})},
    LockService:{getScriptLock:()=>({tryLock:()=>{if(held)return false;held=true;return true;},releaseLock:()=>{assert.equal(held,true);held=false;}})},
    Sheets:{Spreadsheets:{get:(id)=>metadata(id),Values:{batchGet:(id,p)=>({valueRanges:p.ranges.map(q=>values(id,q))})},batchUpdate:batch}},
    Utilities:{sleep:ms=>{assert.equal(held,false,'sleep must not hold script lock');sleeps.push(ms);if(advanceClock)clockOffset+=ms;},getUuid:crypto.randomUUID,computeDigest:(_algorithm,s)=>digest(s),DigestAlgorithm:{SHA_256:'SHA_256'},Charset:{UTF_8:'UTF-8'},formatDate:(_date,zone,format)=>{assert.equal(zone,'Europe/Helsinki');assert.equal(format,'yyyy-MM-dd');return now;},newBlob:html=>blob(html)},
    DriveApp:{Access:{PRIVATE:'PRIVATE'},getFolderById:id=>{if(id==='SYNTHETIC-PROD-ARCHIVE')return {...privateObject,getName:()=> 'SUPPILO BILLING ARCHIVE PROD'};assert.equal(id,'TEST-ARCHIVE');return mockFolder;},getFileById:id=>{assert.equal(id,'BILL-PROD-SYNTHETIC');return privateObject;}},
    GmailApp:{sendEmail:()=>assert.fail('no real mail')},MailApp:{sendEmail:()=>assert.fail('no real mail')}
  });
  const api=vm.runInContext(script+'\n;({rpc:billingRpc,setup:setupBillingTest_,read:billingReadTables_,smoke:runBillingSmokeTest_,manualSmoke:runBillingSmokeTest,journalSetup:setupBillingJournalTest,cashVatSetup:setupBillingCashVatTest,cashBankSetup:setupBillingCashVatBankTest,cashPurchaseSetup:setupBillingCashVatPurchasesTest,purchaseIntakeSetup:setupBillingPurchaseIntakeTest,cashMonthSetup:setupBillingCashVatMonthTest,cashOpeningSetup:setupBillingCashVatOpeningTest,cashExceptionSetup:setupBillingCashVatExceptionTest,combinedCashSmoke:runBillingCashVatSmokeTest,closeCombinedCashSmoke:closeBillingCashVatSmokeTest,verifyCombinedCashSmoke:verifyBillingCashVatSmokeTest,journalSmoke:runBillingJournalSmokeTest,journalRecovery:recoverBillingJournalSmokeTest,journalProductionSetup:setupBillingJournalProduction})',context);
  function rpc(method,params,request_id=crypto.randomUUID()){return clone(api.rpc({method,params,request_id,api_version:1}));}
  function ok(...args){const r=rpc(...args);assert.equal(r.ok,true,JSON.stringify(r));return r.data;}
  function tables(){return clone(api.read('BILL-TEST',metadata('BILL-TEST').sheets.map(s=>s.properties)));}
  function snapshot(){return clone(book('BILL-TEST'));}
  function restore(s){books.set('BILL-TEST',clone(s));}
  return {api,rpc,ok,tables,snapshot,restore,books,reads,mutations,sleeps,get writes(){return writes;},get archives(){return archives;},files,actor:v=>actor=v,day:v=>{now=v;clockOffset=0;},advanceClock:()=>advanceClock=true,props,hold:()=>held=true,release:()=>held=false,fail:(offset,after)=>{failAt=writes+offset;failAfter=after;},quotaAfterJournal:()=>{quotaTable='JournalEntries';quotaRows=4;quotaArmed=true;},quotaAfterCash:()=>{quotaTable='CashVatEntries';quotaRows=2;quotaArmed=true;},resetQuota:()=>quotaExhausted=false,crmBefore:clone(originals)};
}
const line={description:'Testikuukausi Ääkköset <b>',unit:'kk',quantity_milli:1000,unit_net_cents:7968,discount_bps:0,vat_bps:2550,tax_code:'FI_STANDARD'};
function setupDraft(s){
  const p=s.ok('products.save',{product:{sku:'TEST-203',name:'Kuukausi',unit:'kk',unit_net_cents:7968,vat_bps:2550,tax_code:'FI_STANDARD'}}).product;
  const c=s.ok('contracts.save',{contract:{account_id:account,source_account_id:fixture.crm.accounts[1].spara_id,deal_account_id:account,deal_id:'TK-TEST-1',agreement_ref:'SYNTHETIC',status:'ACTIVE',start_on:day},subscriptions:[{product_id:p.product_id,quantity_milli:1000,unit_net_cents:7968,discount_bps:0,vat_bps:2550,tax_code:'FI_STANDARD',cadence:'MONTHLY',anchor_day:31,anchor_eom:true,start_on:day,status:'ACTIVE'}]});
  const req=crypto.randomUUID(),gen=s.ok('subscriptions.generateDue',{as_of:day},req);
  assert.equal(gen.drafts.length,1);assert.deepEqual(s.ok('subscriptions.generateDue',{as_of:day},req),gen);
  assert.equal(s.ok('subscriptions.generateDue',{as_of:day}).drafts.length,0);
  const t=s.tables(),inv=t.Invoices[0];assert.equal(inv.gross_cents,10000);assert.equal(t.Subscriptions[0].next_charge_on,'2027-02-28');assert.equal(inv.account_id,account);
  return s.ok('invoices.updateDraft',{invoice_id:inv.invoice_id,expected_version:inv.version,patch:{recipient_snapshot_json:{email:'test@example.invalid'}}});
}
test('#203 actual RPC / storage adapter: setup, contract, recurring draft, issue, archive and dispatch simulation',()=>{
  const s=setup();s.api.setup();const initialized=s.snapshot();s.api.setup();assert.deepEqual(s.snapshot(),initialized);
  const d=setupDraft(s),r=crypto.randomUUID(),args={invoice_id:d.invoice.invoice_id,expected_version:d.version};
  const i=s.ok('invoices.issue',args,r);assert.equal(i.invoice.state,'ISSUED');assert.equal(i.invoice.invoice_number,'TEST-900001');assert.deepEqual(s.ok('invoices.issue',args,r),i);
  const pdfReq=crypto.randomUUID(),archive=s.ok('pdf.archive',{invoice_id:i.invoice.invoice_id},pdfReq);assert.deepEqual(s.ok('pdf.archive',{invoice_id:i.invoice.invoice_id},pdfReq),archive);assert.equal(s.archives,1);
  const send={invoice_id:i.invoice.invoice_id,expected_version:i.version,channel:'EMAIL',recipient:{email:'test@example.invalid'},archive_hash:archive.archive_hash,confirm_send:true};
  const dispatch=s.ok('dispatches.send',send);assert.equal(dispatch.state,'SIMULATED');assert.equal(dispatch.sent_at,null);assert.equal(s.ok('dispatches.send',send).dispatch_id,dispatch.dispatch_id);
  assert.equal(s.rpc('dispatches.send',{...send,channel:'EINVOICE'}).ok,false);
  const cr=s.ok('invoices.creditDraft',{original_invoice_id:i.invoice.invoice_id,rows:[{original_row_id:i.rows[0].row_id,quantity_milli:1000,unit_net_cents:797}],reason:'Synthetic credit'});
  s.ok('invoices.issue',{invoice_id:cr.invoice.invoice_id,expected_version:cr.version});
  assert.equal(s.ok('invoices.get',{invoice_id:i.invoice.invoice_id}).balance,9000);
  const t=s.tables();assert.equal(t.Dispatches.filter(d=>d.state==='SIMULATED').length,1);assert.ok(t.AuditLog.length>4);assert.deepEqual(s.books.get('CRM-TEST').sheets,s.crmBefore);assert.ok(s.mutations.every(id=>id==='BILL-TEST'));assert.ok(!s.reads.includes('PROD-NEVER-OPEN'));
});
test('#203 exact setup/adapter guards: wrong workbook/title, blank identity, forbidden and lock',()=>{
  const s=setup();s.actor('');assert.equal(s.rpc('products.list',{}).error.code,'AUTH_REQUIRED');assert.equal(s.reads.length,0);
  s.actor(owner);s.props.BILLING_TEST_SHEET_ID='PROD-NEVER-OPEN';assert.equal(s.rpc('products.list',{}).error.code,'CONFIG_MISMATCH');assert.equal(s.reads.length,0);
  s.props.BILLING_TEST_SHEET_ID='BILL-TEST';s.books.get('BILL-TEST').title='wrong';assert.equal(s.rpc('products.list',{}).error.code,'CONFIG_MISMATCH');assert.equal(s.writes,0);
  s.books.get('BILL-TEST').title='SUPPILO BILLING TEST';s.api.setup();const before=s.snapshot();
  s.actor(viewer);assert.equal(s.rpc('invoices.createDraft',{account_id:account,rows:[line]}).error.code,'FORBIDDEN');assert.deepEqual(s.snapshot(),before);
  s.actor(owner);s.hold();assert.equal(s.rpc('products.save',{product:{sku:'NO',name:'No'}}).error.code,'LOCK_TIMEOUT');s.release();assert.deepEqual(s.snapshot(),before);
});
test('#203 adapter lost response and isolated backup/restore preserve reserved invoice, hash, and no CRM writes',()=>{
  const s=setup();s.api.setup();const d=setupDraft(s),req=crypto.randomUUID(),p={invoice_id:d.invoice.invoice_id,expected_version:d.version};
  s.fail(1,true);assert.equal(s.rpc('invoices.issue',p,req).error.code,'UNKNOWN_OUTCOME');assert.equal(s.ok('operations.get',{request_id:req}).state,'RESERVED');
  const backup=s.snapshot();s.restore(JSON.parse(JSON.stringify(backup)));
  const issued=s.ok('invoices.issue',p,req);
  assert.equal(issued.invoice.invoice_number,'TEST-900001');assert.equal(s.tables().Invoices.length,1);
  const completedBackup=s.snapshot();s.restore(JSON.parse(JSON.stringify(completedBackup)));
  assert.equal(s.ok('invoices.get',{invoice_id:issued.invoice.invoice_id}).invoice.immutable_hash,issued.invoice.immutable_hash);
  assert.deepEqual(s.ok('invoices.issue',p,req),issued);assert.equal(s.tables().AuditLog.filter(a=>a.action==='ISSUE').length,1);
  assert.deepEqual(s.books.get('CRM-TEST').sheets,s.crmBefore);
});

// Exercise the exact account-card handlers, not a reconstruction of their
// payloads. HTML fields are emulated; RPC and Sheets adapter are the real code.
function cardHarness(transport){
  const html=fs.readFileSync(path.join(root,'crm.html'),'utf8');
  const draft=html.slice(html.indexOf('let billingDraftRows=[];'),html.indexOf('// Ei aiemmin tarkistettu'));
  const product=html.slice(html.indexOf('async function saveBillingProduct()'),html.indexOf('// ── Laskutus: tilin laskut'));
  const fields=new Map(),calls=[],toasts=[];
  const pane={scrollIntoView(){},set innerHTML(value){
    this.rendered=value;fields.clear();
    for(const match of value.matchAll(/<input[^>]*id="([^"]+)"[^>]*>/g)){
      const tag=match[0];fields.set(match[1],{value:tag.match(/value="([^"]*)"/)?.[1]||'',disabled:/\bdisabled\b/.test(tag)});
    }
    for(const match of value.matchAll(/id="(bd-[^"]+)"/g)) if(!fields.has(match[1])) fields.set(match[1],{});
  }};
  const client=require('../billing/client/billingClient.js');
  client.setTransport(request=>{calls.push(clone(request));return transport(request);});
  const context=vm.createContext({currentId:account,allProspects:[{spara_id:account}],billingProductsCache:[],billingClient:client,
    document:{getElementById:id=>id==='billing-draft'?pane:fields.get(id)},
    esc:x=>String(x??''),fmtEur:x=>String(x),showToast:(...args)=>toasts.push(args),
    renderBillingInvoices:async()=>{},renderBillingSummary:async()=>{},renderBillingProducts:async()=>{},confirm:()=>true});
  vm.runInContext(product+'\n'+draft,context);
  return {run:source=>vm.runInContext(source,context),set:(id,value)=>{const field=fields.get(id)||{};field.value=value;fields.set(id,field);},get:id=>fields.get(id),pane,calls,toasts};
}
test('#203 actual customer card payload: product, missing service date, correct same draft and issue with exact version',async()=>{
  const s=setup();s.api.setup();
  const ui=cardHarness(r=>s.rpc(r.method,r.params,r.request_id));
  ui.set('bp-nimi','Testituote');ui.set('bp-sku','TEST-PARITY');ui.set('bp-hinta','79,68');ui.set('bp-alv','25,5');ui.set('bp-yksikko','kpl');
  await ui.run('saveBillingProduct()');
  assert.equal(s.tables().Products.length,1);assert.equal(s.tables().Products[0].tax_code,'FI_STANDARD');
  ui.run('startNewBillingDraft()');
  ui.set('bd-maara','1');ui.set('bd-kuvaus','Testi');ui.set('bd-ahinta','79,68');
  ui.run('addBillingDraftRow()');
  await ui.run('saveBillingDraft()');
  const inv=s.tables().Invoices[0];assert.equal(inv.service_from,null);
  assert.match(ui.get('bd-date-error').textContent,/Valitse palvelu/);
  await ui.run('previewBillingDraft()');assert.match(ui.get('bd-preview').innerHTML,/⚠/);
  const bad=s.rpc('invoices.issue',{invoice_id:inv.invoice_id,expected_version:inv.version});assert.equal(bad.error.code,'VALIDATION');
  const calls=ui.calls.length;await ui.run('issueBillingDraft()');assert.equal(ui.calls.length,calls);
  ui.set('bd-service_from','2027-01-31');ui.set('bd-service_through','2027-01-30');
  await ui.run('saveBillingDraft()');assert.match(ui.get('bd-date-error').textContent,/Loppupäivä/);
  ui.set('bd-service_through','2027-02-01');
  await ui.run('saveBillingDraft()');assert.equal(s.tables().Invoices.length,1);
  const saved=s.tables().Invoices[0];assert.equal(saved.invoice_id,inv.invoice_id);assert.equal(saved.service_from,'2027-01-31');assert.equal(saved.service_through,'2027-02-01');
  const update=ui.calls.findLast(x=>x.method==='invoices.updateDraft');assert.equal(update.params.expected_version,inv.version);
  await ui.run('previewBillingDraft()');assert.doesNotMatch(ui.get('bd-preview').innerHTML,/⚠/);
  await ui.run('issueBillingDraft()');
  const issued=s.tables().Invoices[0];assert.equal(issued.state,'ISSUED');assert.equal(issued.gross_cents,10000);assert.equal(issued.invoice_id,inv.invoice_id);
  assert.equal(s.tables().Invoices.length,1);assert.deepEqual(s.books.get('CRM-TEST').sheets,s.crmBefore);
});
test('#203 exact card date patch failure reuses draft; recurring interval and rows remain locked',async()=>{
  const s=setup();s.api.setup();
  let failPatch=true;
  const ui=cardHarness(r=>{if(failPatch&&r.method==='invoices.updateDraft'){failPatch=false;return {ok:false,error:{code:'LOCK_TIMEOUT',message:'Test retry'},request_id:r.request_id,api_version:1};}return s.rpc(r.method,r.params,r.request_id);});
  ui.run('startNewBillingDraft()');ui.set('bd-service_from','2027-01-31');
  ui.set('bd-maara','1');ui.set('bd-kuvaus','Testi');ui.set('bd-ahinta','79,68');ui.run('addBillingDraftRow()');
  await ui.run('saveBillingDraft()');assert.equal(s.tables().Invoices.length,1);assert.equal(s.tables().Invoices[0].service_from,null);
  assert.match(ui.get('bd-date-error').textContent,/Test retry/);
  await ui.run('saveBillingDraft()');assert.equal(s.tables().Invoices.length,1);assert.equal(s.tables().Invoices[0].service_from,'2027-01-31');
  const other=setup();other.api.setup();const recurring=setupDraft(other);
  const recurringUI=cardHarness(r=>other.rpc(r.method,r.params,r.request_id));
  await recurringUI.run('openBillingDraft('+JSON.stringify(recurring.invoice.invoice_id)+')');
  assert.equal(recurringUI.get('bd-service_from').disabled,true);
  assert.equal(recurringUI.get('bd-service_through').disabled,true);
  assert.doesNotMatch(recurringUI.pane.rendered,/Poista rivi/);
  const before=other.tables().InvoiceRows;
  await recurringUI.run('saveBillingDraft()');
  const update=recurringUI.calls.findLast(x=>x.method==='invoices.updateDraft');assert.equal(update.params.rows,undefined);assert.equal(update.params.patch,undefined);
  assert.deepEqual(other.tables().InvoiceRows,before);
});

test('#203 actual RPC reconciles issue, payment, credit, reversal and export; repeated import is atomic and idempotent',()=>{
  const s=setup();s.api.setup();
  const d=setupDraft(s),i=s.ok('invoices.issue',{invoice_id:d.invoice.invoice_id,expected_version:d.version});
  const archive=s.ok('pdf.archive',{invoice_id:i.invoice.invoice_id});
  const invoiceId=i.invoice.invoice_id,hash=i.invoice.immutable_hash;
  const bank={external_account_key:'BANK-TEST',external_transaction_id:'PM-203',amount_cents:4000,booking_date:'2027-01-31',reference:i.invoice.reference};
  const req=crypto.randomUUID(),params={source:'SYNTHETIC',batch_id:'B-203',transactions:[bank]};
  // Response lost after commit must replay the original result, not a second payment.
  s.fail(1,true);
  assert.equal(s.rpc('payments.import',params,req).error.code,'UNKNOWN_OUTCOME');
  const op=s.ok('operations.get',{request_id:req});assert.equal(op.state,'COMMITTED');
  const imported=s.ok('payments.import',params,req);assert.deepEqual(imported,op.result);
  const paymentId=imported.accepted[0];
  assert.equal(s.tables().Payments.length,1);assert.equal(s.tables().PaymentAllocations.length,1);
  assert.equal(s.ok('payments.import',{...params,batch_id:'B-OTHER'}).duplicates[0],paymentId);
  assert.equal(s.rpc('payments.import',{...params,transactions:[{...bank,amount_cents:4001}]}).error.code,'CONFLICT');
  assert.equal(s.ok('invoices.get',{invoice_id:invoiceId}).balance,6000);
  const cr=s.ok('invoices.creditDraft',{original_invoice_id:invoiceId,rows:[{original_row_id:i.rows[0].row_id,quantity_milli:1000,unit_net_cents:797}],reason:'Synthetic credit'});
  s.ok('invoices.issue',{invoice_id:cr.invoice.invoice_id,expected_version:cr.version});
  const totals=()=>s.ok('account.summary',{account_id:account}).totals;
  const global=()=>s.ok('reskontra.summary',{});
  const balance=()=>s.ok('invoices.get',{invoice_id:invoiceId}).balance;
  assert.equal(balance(),5000);assert.equal(totals().open_cents,5000);assert.equal(global().open_cents,5000);
  assert.equal(s.ok('invoices.list',{}).items.find(x=>x.invoice_id===invoiceId).balance_cents,5000);
  const exp={period_start:'2027-01-01',period_end_exclusive:'2027-03-01',format:'csv'};
  const exported=s.ok('exports.create',exp);assert.equal(exported.invoice_gross_cents,9000);assert.equal(exported.payment_cents,4000);assert.equal(exported.allocated_cents,4000);
  assert.equal(exported.invoice_gross_cents-exported.allocated_cents,balance());
  assert.equal(exported.invoice_tax.find(x=>x.invoice_id===invoiceId).tax_breakdown[0].vat_cents,2032);
  assert.equal(exported.allocations[0].payment_id,paymentId);
  assert.ok(exported.invoice_ids.includes(invoiceId));assert.ok(exported.credit_links.some(x=>x.original_invoice_id===invoiceId));
  assert.equal(s.ok('exports.create',exp).export_id,exported.export_id);
  assert.deepEqual(s.ok('exports.get',{export_id:exported.export_id}),exported);
  // Past due: current server date and DISPUTED vs RESOLVED consistently.
  s.day('2027-02-20');assert.equal(totals().overdue_cents,5000);
  assert.equal(s.ok('invoices.reminderCheck',{invoice_id:invoiceId}).eligible,true);
  const current=()=>s.ok('invoices.get',{invoice_id:invoiceId}).invoice;
  s.ok('invoices.setDispute',{invoice_id:invoiceId,expected_version:current().version,dispute_state:'DISPUTED',reason:'Synthetic review'});
  assert.equal(totals().disputed_cents,5000);assert.equal(totals().open_cents,0);assert.equal(global().overdue_cents,0);
  const blocked=s.ok('invoices.reminderCheck',{invoice_id:invoiceId});assert.equal(blocked.reason,'DISPUTED');assert.equal(blocked.delivery_count,0);
  s.ok('invoices.setDispute',{invoice_id:invoiceId,expected_version:current().version,dispute_state:'RESOLVED',reason:'Synthetic resolved'});
  assert.equal(totals().overdue_cents,5000);assert.equal(global().overdue_cents,5000);
  const reversal={source:'SYNTHETIC',batch_id:'R-203',transactions:[{...bank,external_transaction_id:'REV-203',booking_date:'2027-02-20',amount_cents:-4000,reverses_payment_id:paymentId}]};
  const reversed=s.ok('payments.import',reversal).accepted[0];assert.equal(balance(),9000);assert.equal(global().open_cents,9000);
  assert.deepEqual(s.ok('payments.import',reversal).duplicates,[reversed]);assert.equal(balance(),9000);
  assert.equal(s.tables().PaymentAllocations.length,2);
  assert.equal(s.tables().PaymentAllocations[1].reverses_allocation_id,s.tables().PaymentAllocations[0].allocation_id);
  const newer=s.ok('exports.create',exp);assert.notEqual(newer.export_id,exported.export_id);assert.equal(newer.payment_cents,0);assert.equal(newer.allocated_cents,0);assert.equal(newer.invoice_gross_cents-newer.allocated_cents,balance());
  assert.match(newer.csv_text,/MAKSUOIKAISU/);assert.deepEqual(s.ok('exports.get',{export_id:exported.export_id}),exported);
  assert.equal(current().immutable_hash,hash);assert.equal(s.ok('pdf.archive',{invoice_id:invoiceId}).archive_hash,archive.archive_hash);
  assert.ok(s.tables().Dispatches.every(x=>x.state==='PREPARED'&&x.sent_at===null));assert.equal(s.archives,1);assert.deepEqual(s.books.get('CRM-TEST').sheets,s.crmBefore);
});

test('#203 real RPC partial / excess payment, stale allocation, full payment after reminder draft and scopes',()=>{
  const s=setup();s.api.setup();const d=setupDraft(s),i=s.ok('invoices.issue',{invoice_id:d.invoice.invoice_id,expected_version:d.version});
  const id=i.invoice.invoice_id,snapshot=()=>s.snapshot();
  const bank={source:'MANUAL_TEST',batch_id:'B-PART',transactions:[{external_account_key:'TEST',external_transaction_id:'T-1',booking_date:day,amount_cents:12000}]};
  const payment=s.ok('payments.import',bank).accepted[0];assert.equal(s.ok('reskontra.summary',{}).unallocated_payments[0].remaining_cents,12000);
  const before=snapshot();assert.equal(s.rpc('payments.allocate',{payment_id:payment,invoice_id:id,expected_version:i.version,amount_cents:10001}).error.code,'VALIDATION');assert.deepEqual(snapshot(),before);
  s.ok('payments.allocate',{payment_id:payment,invoice_id:id,expected_version:i.version,amount_cents:4000});
  assert.equal(s.rpc('payments.allocate',{payment_id:payment,invoice_id:id,expected_version:i.version,amount_cents:6000}).error.code,'CONFLICT');
  s.day('2027-02-20');assert.equal(s.ok('invoices.reminderCheck',{invoice_id:id}).eligible,true);
  const current=s.ok('invoices.get',{invoice_id:id}).invoice;
  s.ok('payments.allocate',{payment_id:payment,invoice_id:id,expected_version:current.version,amount_cents:6000});
  assert.equal(s.ok('invoices.reminderCheck',{invoice_id:id}).reason,'NO_BALANCE');assert.equal(s.tables().Dispatches.length,0);
  assert.equal(s.ok('reskontra.summary',{}).unallocated_payments[0].remaining_cents,2000);
  // Direct synthetic grant setup: one account-scoped viewer cannot read the global bank queue.
  const sh=s.books.get('BILL-TEST').sheets.find(x=>x.title==='BillingAccess');
  const grant={access_id:'SCOPED',identity:viewer,role:'viewer',scope_json:{account_ids:[account]},status:'ACTIVE',version:1};
  sh.rows.push(schema.tables.BillingAccess.columns.map(k=>k.endsWith('_json')?JSON.stringify(grant[k]??null):grant[k]??''));
  s.actor(viewer);
  assert.equal(s.rpc('reskontra.summary',{}).error.code,'FORBIDDEN');
  assert.equal(s.rpc('invoices.list',{}).error.code,'FORBIDDEN');
  assert.equal(s.rpc('account.summary',{account_id:fixture.crm.accounts[1].spara_id}).error.code,'FORBIDDEN');
  assert.equal(s.rpc('payments.import',bank).error.code,'FORBIDDEN');
  assert.equal(s.rpc('exports.create',{period_start:day,period_end_exclusive:'2027-03-01'}).error.code,'FORBIDDEN');
  assert.equal(s.rpc('account.summary',{account_id:account}).ok,true);
  assert.equal(s.ok('invoices.list',{account_id:account}).items[0].balance_cents,0);
});

test('#203 actual current contract value uses effective terms and parent status, not past invoice rows',()=>{
  const s=setup();s.api.setup();const d=setupDraft(s);const inv=s.ok('invoices.issue',{invoice_id:d.invoice.invoice_id,expected_version:d.version});
  const c=s.tables().Contracts[0],sub=s.tables().Subscriptions[0];
  const summary=()=>s.ok('account.summary',{account_id:account}).totals;
  assert.equal(summary().mrr_net_cents,7968);
  assert.equal(s.ok('account.summary',{account_id:account,as_of:'2027-01-30'}).totals.mrr_net_cents,0);
  s.ok('contracts.save',{contract:c,expected_version:c.version,subscriptions:[{...sub,unit_net_cents:20000}]});
  assert.equal(summary().mrr_net_cents,20000);assert.equal(s.ok('reskontra.summary',{}).arr_net_cents,240000);
  assert.equal(s.ok('invoices.get',{invoice_id:inv.invoice.invoice_id}).rows[0].net_cents,7968);
  const current=s.tables().Contracts[0],updatedSub=s.tables().Subscriptions[0];
  s.ok('contracts.save',{contract:{...current,status:'PAUSED'},expected_version:current.version,subscriptions:[updatedSub]});
  assert.equal(summary().mrr_net_cents,0);assert.equal(s.ok('reskontra.summary',{}).arr_net_cents,0);
});

test('#203 actual RPC list honors cursor for over 50 rows and default business date',()=>{
  const s=setup();s.api.setup();
  for(let n=0;n<53;n++)s.ok('invoices.createDraft',{account_id:account,currency:'EUR',rows:[line]});
  const first=s.ok('invoices.list',{}),last=s.ok('invoices.list',{cursor:first.next_cursor});
  assert.equal(first.items.length,50);assert.equal(last.items.length,3);assert.equal(last.next_cursor,null);
  assert.equal(new Set([...first.items,...last.items].map(x=>x.invoice_id)).size,53);
  assert.equal(s.ok('reskontra.summary',{}).as_of,day);
});

test('#203 actual RPC safely cancels an unseen request, and late original cannot create draft',()=>{
  const s=setup();s.api.setup();const rid=crypto.randomUUID();
  const stopped=s.ok('operations.cancelUnseen',{request_id:rid,method:'invoices.createDraft',confirm_cancel_unseen:true});
  assert.equal(stopped.state,'FAILED_SAFE');
  assert.equal(s.ok('operations.get',{request_id:rid}).state,'FAILED_SAFE');
  const late=s.rpc('invoices.createDraft',{account_id:account,currency:'EUR',rows:[line]},rid);
  assert.equal(late.ok,false);assert.equal(s.tables().Invoices.length,0);
  const successful=crypto.randomUUID(),draft=s.ok('invoices.createDraft',{account_id:account,currency:'EUR',rows:[line]},successful);
  assert.equal(s.ok('operations.cancelUnseen',{request_id:successful,method:'invoices.createDraft',confirm_cancel_unseen:true}).state,'COMMITTED');
  assert.equal(s.tables().Invoices[0].invoice_id,draft.invoice.invoice_id);
  assert.equal(s.tables().Invoices.length,1);
});

test('#203 actual card repeats the exact uncertain date-patch, not newly assembled rows',async()=>{
  const s=setup();s.api.setup();let failure=true;
  const ui=cardHarness(r=>{if(failure&&r.method==='invoices.updateDraft'){failure=false;return {ok:false,error:{code:'UNKNOWN_OUTCOME',message:'Test lost response'},request_id:r.request_id,api_version:1};}return s.rpc(r.method,r.params,r.request_id);});
  ui.run('startNewBillingDraft()');ui.set('bd-service_from','2027-01-31');
  ui.set('bd-maara','1');ui.set('bd-kuvaus','Testi');ui.set('bd-ahinta','79,68');ui.run('addBillingDraftRow()');
  await ui.run('saveBillingDraft()');assert.equal(s.tables().Invoices.length,1);
  await ui.run('saveBillingDraft()');
  const patches=ui.calls.filter(x=>x.method==='invoices.updateDraft');
  assert.equal(patches.length,2);assert.deepEqual(patches[0].params,patches[1].params);
  assert.equal(s.tables().Invoices[0].service_from,'2027-01-31');
});

test('#203 owner-only manual Google rehearsal runs exact production source against isolated adapters, safely repeats',()=>{
  const s=setup();
  s.actor(viewer);assert.throws(()=>s.api.smoke(),/Vain testinomistaja/);assert.equal(s.writes,0);
  s.actor(owner);const r=clone(s.api.smoke());
  assert.equal(r.test_only,true);assert.equal(r.balance_cents,5000);assert.equal(r.pdf_verified,true);
  assert.equal(r.dispatch_state,'SIMULATED');assert.equal(r.duplicate_import_blocked,true);assert.equal(r.export_verified,true);
  const t=s.tables();assert.equal(t.Invoices.length,2);assert.equal(t.Payments.length,1);assert.equal(s.archives,1);
  assert.deepEqual(clone(s.api.smoke()),r);
  assert.equal(s.tables().Invoices.length,2);assert.equal(s.tables().Payments.length,1);assert.equal(s.archives,1);
  assert.equal(s.tables().Dispatches.filter(d=>d.state==='SIMULATED').length,1);
  assert.deepEqual(s.books.get('CRM-TEST').sheets,s.crmBefore);
});

test('#203 editor-visible one-shot smoke wrapper requires explicit owner TEST arming and disables itself',()=>{
  const s=setup();assert.throws(()=>s.api.manualSmoke(),/Manuaalista testiajoa ei ole sallittu/);assert.equal(s.writes,0);
  s.props.BILLING_TEST_SMOKE_ENABLED='true';s.actor(viewer);assert.throws(()=>s.api.manualSmoke(),/Vain testinomistaja/);assert.equal(s.writes,0);
  s.actor(owner);assert.equal(s.api.manualSmoke().balance_cents,5000);assert.equal(s.props.BILLING_TEST_SMOKE_ENABLED,'false');
  assert.throws(()=>s.api.manualSmoke(),/Manuaalista testiajoa ei ole sallittu/);
});

test('#232 actual owner-only journal rehearsal preserves prior synthetic smoke chain and verifies VAT reversals',()=>{
 const s=setup();
 s.props.BILLING_TEST_SMOKE_ENABLED='true';const previous=s.api.manualSmoke();
 assert.equal(previous.balance_cents,5000);
 const before=s.tables();
 s.props.BILLING_TEST_JOURNAL_SETUP_ENABLED='true';s.api.journalSetup();
 assert.equal(s.props.BILLING_TEST_JOURNAL_SETUP_ENABLED,'false');assert.equal(s.tables().JournalEntries.length,0);
 assert.throws(()=>s.api.journalSmoke(),/Manuaalista kirjanpitotestiä/);
 s.props.BILLING_TEST_JOURNAL_SMOKE_ENABLED='true';
 s.actor(viewer);assert.throws(()=>s.api.journalSmoke(),/Vain testinomistaja/);s.actor(owner);
 const result=clone(s.api.journalSmoke());
 assert.deepEqual(result.output_vat_cents,[2550,1530,0]);assert.deepEqual(result.net_sales_cents,[10000,6000,0]);
 assert.equal(result.duplicate_post_blocked,true);assert.equal(result.unrelated_chain_unchanged,true);
 assert.equal(s.sleeps.length,15);assert.ok(s.sleeps.every(ms=>ms===8500));
 assert.equal(s.props.BILLING_TEST_JOURNAL_SMOKE_ENABLED,'false');
 const after=s.tables();assert.equal(after.Settings.find(r=>r.key==='accounting_journal_test_enabled').value_json,false);
 assert.equal(after.Invoices.length,before.Invoices.length+3);
 for(const table of ['Invoices','InvoiceRows','CreditNotes'])assert.deepEqual(after[table].slice(0,before[table].length),before[table]);
 for(const table of ['Payments','PaymentAllocations','Dispatches','ExportBatches'])assert.deepEqual(after[table],before[table]);
 assert.equal(after.JournalEntries.length,3);assert.equal(s.archives,1);
 assert.equal(s.ok('reskontra.summary',{}).open_cents,5000);
 const operations=after.Operations.length;
 s.props.BILLING_TEST_JOURNAL_SMOKE_ENABLED='true';
 assert.deepEqual(clone(s.api.journalSmoke()),result);assert.equal(s.tables().Operations.length,operations);assert.equal(s.tables().JournalEntries.length,3);
 assert.ok(s.mutations.every(id=>id==='BILL-TEST'));assert.ok(!s.reads.includes('PROD-NEVER-OPEN'));
});
test('#232 journal smoke disarms on failure, same persisted plan resumes without duplicate source',()=>{
 const s=setup();s.api.setup();s.props.BILLING_TEST_JOURNAL_SETUP_ENABLED='true';s.api.journalSetup();
 s.props.BILLING_TEST_JOURNAL_SMOKE_ENABLED='true';
 // First mutation is config, next draft write commits then response is lost.
 s.fail(2,true);
 assert.throws(()=>s.api.journalSmoke(),/Kirjanpitotesti keskeytyi: invoices.createDraft/);
 assert.equal(s.props.BILLING_TEST_JOURNAL_SMOKE_ENABLED,'false');assert.equal(s.tables().Settings.find(r=>r.key==='accounting_journal_test_enabled').value_json,false);
 const plan=s.props.BILLING_TEST_JOURNAL_SMOKE_PLAN;
 s.props.BILLING_TEST_JOURNAL_SMOKE_ENABLED='true';const r=clone(s.api.journalSmoke());
 assert.equal(r.journal_entries,3);assert.equal(s.props.BILLING_TEST_JOURNAL_SMOKE_PLAN,plan);
 assert.equal(s.tables().Invoices.length,3);assert.equal(s.tables().JournalEntries.length,3);
});

test('#232 interrupted by Sheets read quota after 3 journals, recovery verifies and closes without more invoices or IDs',()=>{
 const s=setup();s.props.BILLING_TEST_SMOKE_ENABLED='true';s.api.manualSmoke();
 s.props.BILLING_TEST_JOURNAL_SETUP_ENABLED='true';s.api.journalSetup();
 s.props.BILLING_TEST_JOURNAL_SMOKE_ENABLED='true';s.quotaAfterJournal();
 assert.throws(()=>s.api.journalSmoke(),/Quota exceeded/);
 assert.equal(s.props.BILLING_TEST_JOURNAL_SMOKE_ENABLED,'false');
 const plan=JSON.parse(s.props.BILLING_TEST_JOURNAL_SMOKE_PLAN);
 s.resetQuota();const b=s.tables();
 assert.equal(b.JournalEntries.length,3);assert.equal(b.Invoices.length,5);
 assert.equal(b.Operations.some(o=>o.request_id===plan.ids.duplicatePost),false);
 assert.equal(b.Settings.find(r=>r.key==='accounting_journal_test_enabled').value_json,true);
 assert.throws(()=>s.api.journalRecovery(),/Manuaalista palautusta/);
 s.props.BILLING_TEST_JOURNAL_RECOVERY_ENABLED='true';
 s.actor(viewer);assert.throws(()=>s.api.journalRecovery(),/Vain testinomistaja/);s.actor(owner);
 const r=clone(s.api.journalRecovery());
 assert.deepEqual(r.output_vat_cents,[2550,1530,0]);assert.equal(r.duplicate_post_blocked,true);assert.equal(r.prior_smoke_verified,true);
 const after=s.tables();assert.deepEqual(after.Invoices,b.Invoices);assert.deepEqual(after.JournalEntries,b.JournalEntries);
 assert.equal(after.Operations.length,b.Operations.length+1);assert.equal(after.Operations.find(o=>o.request_id===plan.ids.duplicatePost).result_json.duplicate,true);
 assert.equal(after.Settings.find(r=>r.key==='accounting_journal_test_enabled').value_json,false);
 assert.equal(s.props.BILLING_TEST_JOURNAL_RECOVERY_ENABLED,'false');
 s.props.BILLING_TEST_JOURNAL_RECOVERY_ENABLED='true';const repeat=s.writes;
 assert.deepEqual(clone(s.api.journalRecovery()),r);assert.equal(s.writes,repeat);
 assert.ok(s.mutations.every(id=>id==='BILL-TEST'));assert.ok(!s.reads.includes('PROD-NEVER-OPEN'));
});
test('#232 recovery duplicate write lost response is disarmed and exact saved receipt verifies on retry',()=>{
 const s=setup();s.api.setup();s.props.BILLING_TEST_JOURNAL_SETUP_ENABLED='true';s.api.journalSetup();
 s.props.BILLING_TEST_JOURNAL_SMOKE_ENABLED='true';s.quotaAfterJournal();
 assert.throws(()=>s.api.journalSmoke(),/Quota exceeded/);s.resetQuota();
 s.props.BILLING_TEST_JOURNAL_RECOVERY_ENABLED='true';s.fail(1,true);
 assert.throws(()=>s.api.journalRecovery(),/UNKNOWN_OUTCOME/);
 assert.equal(s.props.BILLING_TEST_JOURNAL_RECOVERY_ENABLED,'false');
 assert.equal(s.tables().Settings.find(r=>r.key==='accounting_journal_test_enabled').value_json,false);
 s.props.BILLING_TEST_JOURNAL_RECOVERY_ENABLED='true';
 const r=clone(s.api.journalRecovery());assert.equal(r.journal_gate_disabled,true);assert.equal(r.prior_smoke_verified,false);
 assert.equal(s.tables().JournalEntries.length,3);assert.equal(s.tables().Invoices.length,3);
});

test('#232 optional synthetic PROD journal migration is one-shot and additive, preserves invoice sequence and history',()=>{
 const s=setup();s.api.setup();const initial=s.snapshot();
 const target=clone(initial);target.title='SUPPILO BILLING PROD';s.books.set('BILL-PROD-SYNTHETIC',target);
 s.books.set('CRM-PROD-SYNTHETIC',{title:'CUSTOM SYNTHETIC PROD CRM',sheets:clone(s.crmBefore)});
 Object.assign(s.props,{BILLING_ENVIRONMENT:'PROD',BILLING_PROD_MANUAL_ENABLED:'true',BILLING_PROD_TEST_VERIFIED:'true',
  BILLING_PROD_SHEET_ID:'BILL-PROD-SYNTHETIC',CRM_PRODUCTION_SHEET_ID:'CRM-PROD-SYNTHETIC',BILLING_PROD_OWNER:owner,
  BILLING_PROD_CRM_TITLE:'CUSTOM SYNTHETIC PROD CRM',BILLING_PROD_ARCHIVE_FOLDER_ID:'SYNTHETIC-PROD-ARCHIVE',BILLING_PROD_EARLIEST_ISSUE_DATE:'2027-01-01'});
 assert.throws(()=>s.api.journalProductionSetup(),/Vain omistajan luvitettu siirtymä/);
 s.props.BILLING_PROD_JOURNAL_SETUP_ENABLED='true';s.props.BILLING_PROD_TEST_VERIFIED='false';
 assert.throws(()=>s.api.journalProductionSetup(),/Tuotannon erilliset tiedostot/);
 assert.equal(s.props.BILLING_PROD_JOURNAL_SETUP_ENABLED,'false');s.props.BILLING_PROD_TEST_VERIFIED='true';
 s.props.BILLING_PROD_JOURNAL_SETUP_ENABLED='true';
 s.fail(1,true);assert.throws(()=>s.api.journalProductionSetup(),/emulated response lost/);
 assert.equal(s.props.BILLING_PROD_JOURNAL_SETUP_ENABLED,'false');
 const after=s.books.get('BILL-PROD-SYNTHETIC');assert.equal(after.sheets.length,target.sheets.length+1);
 assert.deepEqual(after.sheets.slice(0,target.sheets.length),target.sheets);
 const count=s.writes;s.props.BILLING_PROD_JOURNAL_SETUP_ENABLED='true';s.api.journalProductionSetup();
 assert.equal(s.writes,count);assert.equal(s.props.BILLING_PROD_JOURNAL_SETUP_ENABLED,'false');
 assert.deepEqual(s.snapshot(),initial);
});

test('#232 cash VAT preview reads persisted TEST invoice, allocations and credit notes without any journal writes',()=>{
 const s=setup();s.api.setup();
 const put=(key,value_json)=>{
   const rows=s.books.get('BILL-TEST').sheets.find(x=>x.title==='Settings').rows,old=rows.find(x=>x[0]===key);
   if(old)old[1]=JSON.stringify(value_json);else rows.push([key,JSON.stringify(value_json),1,'2027-01-31T10:00:00Z',owner]);
 };
 const policy={basis:'CASH',preview_enabled:true,eligibility_verified:true,consistent_sales_and_purchases:true,statutory_calendar_turnover_cents:50000000,eligibility_year:'2027',transition_date:'2027-01-01',credit_allocations:{}};
 put('accounting_sales_v1',{basis:'CASH'});put('accounting_cash_policy_v1',policy);
 const c=s.ok('accounting.journalConfig',{});assert.equal(c.basis,'CASH');assert.equal(c.enabled,false);assert.equal(c.cash_activation_ready,false);assert.equal(c.cash_preview_test_only,true);assert.equal(c.cash_eligibility.status,'NEAR_LIMIT_REVIEW');
 const d=s.ok('invoices.createDraft',{account_id:account,currency:'EUR',rows:[{...line,unit_net_cents:10000}]});
 const prepared=s.ok('invoices.updateDraft',{invoice_id:d.invoice.invoice_id,expected_version:d.version,patch:{service_from:day}});
 const i=s.ok('invoices.issue',{invoice_id:d.invoice.invoice_id,expected_version:prepared.version});
 const preview=(as_of)=>s.ok('accounting.cashVatInvoicePreview',{invoice_id:i.invoice.invoice_id,as_of});
 assert.equal(preview(day).reportable_vat_cents,0);assert.equal(preview(day).deferred_vat_cents,2550);
 s.day('2027-02-01');
 const bank={external_account_key:'SYNTHETIC-CASH',external_transaction_id:'SYNTHETIC-PARTIAL',amount_cents:5020,booking_date:'2027-02-01',reference:i.invoice.reference};
 const tx={source:'SYNTHETIC',batch_id:'SYNTHETIC-CASH-1',transactions:[bank]};
 s.ok('payments.import',tx);s.ok('payments.import',tx);
 const paid=preview('2027-02-01');assert.equal(paid.reportable_vat_cents,1020);assert.equal(paid.deferred_vat_cents,1530);
 assert.equal(paid.events.length,1);assert.equal(paid.events[0].reference,i.invoice.reference);assert.ok(paid.events[0].allocation_id);
 s.day('2027-02-02');
 const credit=amount=>{const x=s.ok('invoices.creditDraft',{original_invoice_id:i.invoice.invoice_id,rows:[{original_row_id:i.rows[0].row_id,quantity_milli:1000,unit_net_cents:amount}],reason:'Synthetic cash VAT credit'});return s.ok('invoices.issue',{invoice_id:x.invoice.invoice_id,expected_version:x.version});};
 const partial=credit(6000);
 assert.equal(s.rpc('accounting.cashVatInvoicePreview',{invoice_id:i.invoice.invoice_id,as_of:'2027-02-02'}).error.code,'VALIDATION');
 policy.credit_allocations[partial.invoice.invoice_id]={pending:{gross_cents:7530,vat_cents:1530}};put('accounting_cash_policy_v1',policy);
 const unpaidCredit=preview('2027-02-02');assert.equal(unpaidCredit.reportable_vat_cents,1020);assert.equal(unpaidCredit.deferred_vat_cents,0);assert.equal(unpaidCredit.events.at(-1).recognized_vat_delta_cents,0);
 s.day('2027-02-03');credit(4000);
 const snapshot=s.snapshot(),before=s.writes,full=preview('2027-02-03');
 assert.equal(full.reportable_vat_cents,0);assert.equal(full.refund_due_gross_cents,5020);assert.equal(full.events.at(-1).recognized_vat_delta_cents,-1020);
 assert.deepEqual(s.snapshot(),snapshot);assert.equal(s.writes,before);
 assert.equal(s.rpc('accounting.approveSalesProposal',{invoice_id:i.invoice.invoice_id}).error.code,'NOT_READY');
 assert.ok(s.mutations.every(id=>id==='BILL-TEST'));assert.ok(!s.reads.includes('PROD-NEVER-OPEN'));
});
test('#232 persisted TEST cash VAT reversal derives date from bank booking and restores deferred amount',()=>{
 const s=setup();s.api.setup();
 const rows=s.books.get('BILL-TEST').sheets.find(x=>x.title==='Settings').rows;
 rows.push(['accounting_sales_v1',JSON.stringify({basis:'CASH'}),1,'2027-01-31T10:00:00Z',owner]);
 rows.push(['accounting_cash_policy_v1',JSON.stringify({basis:'CASH',preview_enabled:true,eligibility_verified:true,consistent_sales_and_purchases:true,statutory_calendar_turnover_cents:10000000,eligibility_year:'2027',transition_date:'2027-01-01'}),1,'2027-01-31T10:00:00Z',owner]);
 const d=s.ok('invoices.createDraft',{account_id:account,currency:'EUR',rows:[{...line,unit_net_cents:10000}]});
 const prep=s.ok('invoices.updateDraft',{invoice_id:d.invoice.invoice_id,expected_version:d.version,patch:{service_from:day}});
 const i=s.ok('invoices.issue',{invoice_id:d.invoice.invoice_id,expected_version:prep.version});
 const bank={external_account_key:'SYNTHETIC-BANK',external_transaction_id:'SYNTHETIC-PAY',amount_cents:5020,booking_date:'2027-02-01',reference:i.invoice.reference};
 s.day('2027-02-01');const pm=s.ok('payments.import',{source:'SYNTHETIC',batch_id:'SYNTHETIC-PAY',transactions:[bank]}).accepted[0];
 s.day('2027-02-20');s.ok('payments.import',{source:'SYNTHETIC',batch_id:'SYNTHETIC-REV',transactions:[{...bank,external_transaction_id:'SYNTHETIC-REV',booking_date:'2027-02-20',amount_cents:-5020,reverses_payment_id:pm}]});
 const p=s.ok('accounting.cashVatInvoicePreview',{invoice_id:i.invoice.invoice_id,as_of:'2027-02-20'});
 assert.equal(p.reportable_vat_cents,0);assert.equal(p.deferred_vat_cents,2550);assert.equal(p.events[1].date,'2027-02-20');
 assert.equal(p.events[1].recognized_vat_delta_cents,-1020);assert.ok(p.events[1].reverses_event_id);
});

test('#232 synthetic purchase VAT projection through TEST RPC, statutory threshold guard and no posting',()=>{
 const s=setup();s.api.setup();const rows=s.books.get('BILL-TEST').sheets.find(x=>x.title==='Settings').rows;
 const policy={basis:'CASH',preview_enabled:true,eligibility_verified:true,consistent_sales_and_purchases:true,statutory_calendar_turnover_cents:50000000,eligibility_year:'2027',transition_date:'2027-01-01'};
 rows.push(['accounting_sales_v1',JSON.stringify({basis:'CASH'}),1,'2027-01-31T10:00:00Z',owner]);
 rows.push(['accounting_cash_policy_v1',JSON.stringify(policy),1,'2027-01-31T10:00:00Z',owner]);
 const source={kind:'PURCHASE',source_id:'SYNTHETIC-PURCHASE',currency:'EUR',domestic:true,ordinary:true,tax_code:'FI_STANDARD',vat_bps:2550,fully_deductible:true,performance_date:'2027-01-15',gross_cents:12550,vat_cents:2550,transition:'POST_CUTOVER'};
 const events=[{type:'PAYMENT',event_id:'SYNTHETIC-AP1',date:'2027-02-01',sequence:1,gross_cents:5020,approved:true,evidence_id:'SYNTHETIC-AP-ALLOCATION',reason:'Synthetic AP approval'}];
 const before=s.snapshot(),p=s.ok('accounting.cashVatPreview',{source,events,as_of:'2028-03-01'});
 assert.equal(p.reportable_vat_cents,1020);assert.equal(p.vat_direction,'DEDUCTIBLE_INPUT');assert.equal(p.deferred_vat_cents,1530);
 assert.deepEqual(p.periods,[{period_id:'2027-02',recognized_vat_delta_cents:1020}]);assert.equal(p.official_vat_return,false);assert.deepEqual(s.snapshot(),before);
 rows.find(r=>r[0]==='accounting_cash_policy_v1')[1]=JSON.stringify({...policy,statutory_calendar_turnover_cents:50000001});
 assert.equal(s.ok('accounting.journalConfig',{}).cash_eligibility.status,'LIMIT_EXCEEDED_REVIEW');
 assert.equal(s.rpc('accounting.cashVatPreview',{source,events,as_of:'2028-03-01'}).error.code,'VALIDATION');
 s.actor(viewer);assert.equal(s.rpc('accounting.cashVatPreview',{source,events,as_of:'2028-03-01'}).error.code,'FORBIDDEN');
});

test('#232 cash TEST journal atomic approval, exact chronological replay and monthly posted balances',()=>{
 const s=setup();s.api.setup();
 const put=(key,v)=>{
   const rows=s.books.get('BILL-TEST').sheets.find(x=>x.title==='Settings').rows,old=rows.find(x=>x[0]===key);
   if(old)old[1]=JSON.stringify(v);else rows.push([key,JSON.stringify(v),1,'2027-01-31T10:00:00Z',owner]);
 };
 const roles=['receivables','sales_income','deferred_output_vat','output_vat','bank_clearing'];
 const journal_accounts=Object.fromEntries(roles.map(r=>[r,'TEST-'+r]));
 const policy={basis:'CASH',preview_enabled:true,eligibility_verified:true,consistent_sales_and_purchases:true,statutory_calendar_turnover_cents:10000000,eligibility_year:'2027',transition_date:'2027-01-01',
   journal_test_enabled:true,journal_chart_verified:true,journal_chart_id:'SYNTHETIC-CASH-CHART',journal_accounts,journal_chart_accounts:Object.values(journal_accounts).map(code=>({code})),
   journal_periods:['2027-01','2027-02','2027-03','2028-01'].map(period_id=>({period_id,status:'OPEN'})),credit_allocations:{}};
 put('accounting_sales_v1',{basis:'CASH'});put('accounting_cash_policy_v1',policy);
 assert.equal(s.ok('accounting.journalConfig',{}).cash_event_posting_test_only,false);
 assert.throws(()=>s.api.cashVatSetup(),/omistajan/);
 s.props.BILLING_TEST_CASH_VAT_SETUP_ENABLED='true';s.api.cashVatSetup();
 assert.equal(s.props.BILLING_TEST_CASH_VAT_SETUP_ENABLED,'false');
 const prior=s.snapshot();s.props.BILLING_TEST_CASH_VAT_SETUP_ENABLED='true';s.api.cashVatSetup();assert.deepEqual(s.snapshot(),prior);
 assert.equal(s.ok('accounting.journalConfig',{}).cash_event_posting_test_only,true);
 const d=s.ok('invoices.createDraft',{account_id:account,currency:'EUR',rows:[{...line,unit_net_cents:10000}]});
 const invoice_id=d.invoice.invoice_id,params={invoice_id};
 assert.equal(s.rpc('accounting.cashVatEventProposals',params).ok,false);
 const prep=s.ok('invoices.updateDraft',{invoice_id,expected_version:d.version,patch:{service_from:day}});
 const i=s.ok('invoices.issue',{invoice_id,expected_version:prep.version});
 const proposals=()=>s.ok('accounting.cashVatEventProposals',params).proposals;
 const input=q=>({...params,source_key:q.source_key,fingerprint:q.fingerprint,confirm_post:true,review_reason:'Synthetic owner reviewed'});
 const approve=(q,rid)=>s.ok('accounting.approveCashVatEvent',input(q),rid);
 const journal=()=>s.ok('accounting.cashVatTestJournal',params);
 let q=proposals()[0];assert.equal(q.entry_type,'ACCRUAL');assert.equal(q.can_approve,true);
 assert.equal(q.total_debit_cents,12550);assert.equal(q.total_credit_cents,12550);
 approve(q);assert.equal(journal().output_vat_cents,0);assert.equal(journal().deferred_output_vat_cents,2550);
 s.day('2027-02-01');
 const bank={external_account_key:'SYNTHETIC-CASH',external_transaction_id:'SYNTHETIC-PARTIAL',amount_cents:5020,booking_date:'2027-02-01',reference:i.invoice.reference};
 s.ok('payments.import',{source:'SYNTHETIC',batch_id:'SYNTHETIC-CASH-1',transactions:[bank]});
 q=proposals()[1];assert.equal(q.entry_type,'PAYMENT');assert.equal(q.recognized_vat_delta_cents,1020);
 policy.journal_periods[1].status='LOCKED';put('accounting_cash_policy_v1',policy);assert.equal(proposals()[1].can_approve,false);
 assert.equal(s.rpc('accounting.approveCashVatEvent',input(q)).ok,false);
 policy.journal_periods[1].status='OPEN';put('accounting_cash_policy_v1',policy);
 const rid=crypto.randomUUID();s.fail(1,true);assert.equal(s.rpc('accounting.approveCashVatEvent',input(q),rid).error.code,'UNKNOWN_OUTCOME');
 assert.equal(approve(q,rid).duplicate,false);assert.equal(approve(q).duplicate,true);
 assert.equal(journal().entries.length,2);assert.equal(journal().output_vat_cents,1020);assert.equal(journal().deferred_output_vat_cents,1530);assert.equal(journal().receivables_net_debit_cents,7530);
 assert.equal(journal().bank_clearing_net_debit_cents,5020);
 assert.equal(journal().net_sales_cents,10000);
 s.day('2027-02-02');
 const credit=amount=>{const x=s.ok('invoices.creditDraft',{original_invoice_id:invoice_id,rows:[{original_row_id:i.rows[0].row_id,quantity_milli:1000,unit_net_cents:amount}],reason:'Synthetic cash VAT credit'});return s.ok('invoices.issue',{invoice_id:x.invoice.invoice_id,expected_version:x.version});};
 const partial=credit(6000);policy.credit_allocations[partial.invoice.invoice_id]={pending:{gross_cents:7530,vat_cents:1530}};put('accounting_cash_policy_v1',policy);
 q=proposals()[2];approve(q);
 assert.equal(journal().deferred_output_vat_cents,0);assert.equal(journal().output_vat_cents,1020);
 s.day('2027-03-01');credit(4000);q=proposals()[3];approve(q);
 const result=journal();assert.equal(result.output_vat_cents,0);assert.equal(result.net_sales_cents,0);assert.equal(result.receivables_net_debit_cents,-5020);
 assert.deepEqual(result.periods.map(x=>[x.period_id,x.output_vat_cents]),[['2027-01',0],['2027-02',1020],['2027-03',-1020]]);
 assert.equal(result.official_vat_return,false);
 assert.equal(s.tables().CashVatEntries.length,4);assert.ok(s.mutations.every(id=>id==='BILL-TEST'));
 // Original order and local ledger cannot be rewritten by later edited sources.
 const saved=s.snapshot();
 const paymentSheet=s.books.get('BILL-TEST').sheets.find(x=>x.title==='Payments'),booking=paymentSheet.rows[0].indexOf('booking_date'),value=paymentSheet.rows[0].indexOf('value_date');
 paymentSheet.rows[1][booking]='2027-01-31';paymentSheet.rows[1][value]='2027-01-31';
 assert.equal(s.rpc('accounting.cashVatEventProposals',params).error.code,'CONFLICT');
 s.restore(saved);
 // New unpaid invoice and full credit have no VAT reported, even after expiry.
 const d2=s.ok('invoices.createDraft',{account_id:account,currency:'EUR',rows:[{...line,unit_net_cents:10000}]});
 const id2=d2.invoice.invoice_id,prep2=s.ok('invoices.updateDraft',{invoice_id:id2,expected_version:d2.version,patch:{service_from:'2027-03-01'}});
 const i2=s.ok('invoices.issue',{invoice_id:id2,expected_version:prep2.version});
 const approve2=x=>s.ok('accounting.approveCashVatEvent',{...input(x),invoice_id:id2});
 const props2=()=>s.ok('accounting.cashVatEventProposals',{invoice_id:id2}).proposals;
 approve2(props2()[0]);
 const credit2=s.ok('invoices.creditDraft',{original_invoice_id:id2,rows:[{original_row_id:i2.rows[0].row_id,quantity_milli:1000,unit_net_cents:10000}],reason:'Synthetic full unpaid'});
 s.ok('invoices.issue',{invoice_id:credit2.invoice.invoice_id,expected_version:credit2.version});
 approve2(props2()[1]);
 const j2=()=>s.ok('accounting.cashVatTestJournal',{invoice_id:id2});
 assert.equal(j2().output_vat_cents,0);assert.equal(j2().deferred_output_vat_cents,0);assert.equal(j2().net_sales_cents,0);
 s.day('2028-03-01');policy.journal_periods.push({period_id:'2028-03',status:'OPEN'});put('accounting_cash_policy_v1',policy);
 assert.equal(props2()[2].can_approve,false);
 policy.journal_cross_year_reviewed=['2028'];put('accounting_cash_policy_v1',policy);
 const stop=props2()[2];assert.equal(stop.entry_type,'BACKSTOP');assert.equal(stop.total_debit_cents,0);approve2(stop);
 assert.equal(j2().output_vat_cents,0);

});

test('#232 imported TEST bank journal posts once across two allocations and exact reversal',()=>{
 const s=setup();s.api.setup();const settings=s.books.get('BILL-TEST').sheets.find(x=>x.title==='Settings').rows;
 const roles=['receivables','sales_income','deferred_output_vat','output_vat','bank_clearing'];
 const journal_accounts=Object.fromEntries(roles.map(r=>[r,'TEST-'+r]));
 const policy={basis:'CASH',preview_enabled:true,eligibility_verified:true,consistent_sales_and_purchases:true,statutory_calendar_turnover_cents:10000000,eligibility_year:'2027',transition_date:'2027-01-01',
   journal_test_enabled:true,journal_bank_test_enabled:true,journal_bank_required:true,journal_chart_verified:true,journal_chart_id:'SYNTHETIC-CASH-CHART',journal_accounts,
   journal_chart_accounts:[...Object.values(journal_accounts),'TEST-BANK'].map(code=>({code})),journal_bank_accounts:{'SYNTHETIC-BANK':'TEST-BANK'},
   journal_periods:['2027-01','2027-02','2027-03'].map(period_id=>({period_id,status:'OPEN'}))};
 settings.push(['accounting_sales_v1',JSON.stringify({basis:'CASH'}),1,'2027-01-31T10:00:00Z',owner]);
 settings.push(['accounting_cash_policy_v1',JSON.stringify(policy),1,'2027-01-31T10:00:00Z',owner]);
 s.props.BILLING_TEST_CASH_VAT_SETUP_ENABLED='true';s.api.cashVatSetup();
 assert.equal(s.ok('accounting.journalConfig',{}).cash_bank_posting_test_only,false);
 assert.throws(()=>s.api.cashBankSetup(),/omistajan/);
 s.props.BILLING_TEST_CASH_BANK_SETUP_ENABLED='true';s.api.cashBankSetup();
 assert.equal(s.props.BILLING_TEST_CASH_BANK_SETUP_ENABLED,'false');assert.equal(s.ok('accounting.journalConfig',{}).cash_bank_posting_test_only,true);
 const initial=s.snapshot();s.props.BILLING_TEST_CASH_BANK_SETUP_ENABLED='true';s.api.cashBankSetup();assert.deepEqual(s.snapshot(),initial);
 const propsFor=invoice_id=>s.ok('accounting.cashVatEventProposals',{invoice_id}).proposals;
 const approve=q=>s.ok('accounting.approveCashVatEvent',{invoice_id:q.source_invoice_id,source_key:q.source_key,fingerprint:q.fingerprint,confirm_post:true,review_reason:'Synthetic allocation accountant'});
 const issue=()=>{const d=s.ok('invoices.createDraft',{account_id:account,currency:'EUR',rows:[{...line,unit_net_cents:10000}]});
 const u=s.ok('invoices.updateDraft',{invoice_id:d.invoice.invoice_id,expected_version:d.version,patch:{service_from:day}});
 const i=s.ok('invoices.issue',{invoice_id:d.invoice.invoice_id,expected_version:u.version});approve(propsFor(i.invoice.invoice_id)[0]);return i.invoice;};
 const i1=issue(),i2=issue();s.day('2027-02-01');
 const tx={external_account_key:'SYNTHETIC-BANK',external_transaction_id:'SYNTHETIC-ONE',amount_cents:10040,booking_date:'2027-02-01'};
 const payment_id=s.ok('payments.import',{source:'SYNTHETIC',batch_id:'SYNTHETIC-BANK-1',transactions:[tx]}).accepted[0];
 const allocate=(i,amount_cents)=>s.ok('payments.allocate',{payment_id,invoice_id:i.invoice_id,expected_version:i.version,amount_cents});
 allocate(i1,5020);
 const bankProp=(id=payment_id)=>s.ok('accounting.cashVatBankProposal',{payment_id:id});
 const bankArgs=q=>({payment_id:q.payment_id,fingerprint:q.fingerprint,confirm_post:true,review_reason:'Synthetic bank accountant'});
 const bankApprove=(q,rid)=>s.ok('accounting.approveCashVatBank',bankArgs(q),rid);
 const rec=(id=payment_id)=>s.ok('accounting.cashVatBankReconciliation',{payment_id:id});
 let q=bankProp();assert.equal(q.total_debit_cents,10040);assert.equal(q.can_approve,true);
 assert.equal(propsFor(i1.invoice_id)[1].can_approve,false);
 assert.equal(rec().unallocated_cents,5020);assert.equal(rec().bank_posted,false);
 const rid=crypto.randomUUID();s.fail(1,true);assert.equal(s.rpc('accounting.approveCashVatBank',bankArgs(q),rid).error.code,'UNKNOWN_OUTCOME');
 assert.equal(bankApprove(q,rid).duplicate,false);assert.equal(bankApprove(q).duplicate,true);
 assert.equal(rec().clearing_net_credit_cents,10040);
 approve(propsFor(i1.invoice_id)[1]);assert.equal(rec().clearing_net_credit_cents,5020);
 allocate(i2,5020);assert.equal(rec().pending_approval_cents,5020);
 approve(propsFor(i2.invoice_id)[1]);assert.equal(rec().clearing_net_credit_cents,0);assert.equal(rec().reconciled,true);
 assert.equal(s.tables().CashVatBankEntries.length,1);
 s.day('2027-03-01');const reversed=s.ok('payments.import',{source:'SYNTHETIC',batch_id:'SYNTHETIC-BANK-2',transactions:[{...tx,external_transaction_id:'SYNTHETIC-REVERSE',amount_cents:-10040,booking_date:'2027-03-01',reverses_payment_id:payment_id}]}).accepted[0];
 assert.equal(propsFor(i1.invoice_id).at(-1).can_approve,false);
 q=bankProp(reversed);assert.equal(q.can_approve,true);bankApprove(q);
 approve(propsFor(i1.invoice_id).at(-1));approve(propsFor(i2.invoice_id).at(-1));
 assert.equal(rec(reversed).reconciled,true);assert.equal(rec(reversed).bank_net_debit_cents,-10040);
 assert.equal(rec().reconciled,true);assert.equal(s.tables().CashVatBankEntries.length,2);
 for(const i of [i1,i2]){
   const j=s.ok('accounting.cashVatTestJournal',{invoice_id:i.invoice_id});
   assert.equal(j.output_vat_cents,0);assert.equal(j.deferred_output_vat_cents,2550);assert.equal(j.bank_clearing_net_debit_cents,0);
   assert.deepEqual(j.periods.map(p=>p.output_vat_cents),[0,1020,-1020]);
 }
 assert.ok(s.mutations.every(id=>id==='BILL-TEST'));assert.ok(!s.reads.includes('PROD-NEVER-OPEN'));
});

test('#232 reviewed TEST write-off, recovery, refund and prior-reported cutover have no duplicate VAT',()=>{
 const s=setup();s.api.setup();const settings=s.books.get('BILL-TEST').sheets.find(x=>x.title==='Settings').rows;
 const roles=['receivables','sales_income','deferred_output_vat','output_vat','bank_clearing'];
 const journal_accounts=Object.fromEntries(roles.map(r=>[r,'TEST-'+r]));
 const policy={basis:'CASH',preview_enabled:true,eligibility_verified:true,consistent_sales_and_purchases:true,statutory_calendar_turnover_cents:10000000,eligibility_year:'2027',transition_date:'2027-01-01',
   journal_test_enabled:true,journal_exception_test_enabled:true,journal_chart_verified:true,journal_chart_id:'SYNTHETIC-CASH-CHART',journal_accounts,
   journal_chart_accounts:[...Object.values(journal_accounts),'TEST-BANK','TEST-LOSS'].map(code=>({code})),journal_bank_accounts:{'SYNTHETIC-BANK':'TEST-BANK'},journal_bad_debt_expense_account:'TEST-LOSS',
   journal_cross_year_reviewed:['2028'],journal_periods:['2027-01','2027-02','2027-03','2027-04','2027-05','2027-06','2028-01','2028-02','2028-03'].map(period_id=>({period_id,status:'OPEN'}))};
 settings.push(['accounting_sales_v1',JSON.stringify({basis:'CASH'}),1,'2027-01-31T10:00:00Z',owner]);
 settings.push(['accounting_cash_policy_v1',JSON.stringify(policy),1,'2027-01-31T10:00:00Z',owner]);
 s.props.BILLING_TEST_CASH_VAT_SETUP_ENABLED='true';s.api.cashVatSetup();
 assert.equal(s.ok('accounting.journalConfig',{}).cash_exception_review_test_only,false);
 assert.throws(()=>s.api.cashExceptionSetup(),/omistajan/);
 s.props.BILLING_TEST_CASH_EXCEPTION_SETUP_ENABLED='true';s.api.cashExceptionSetup();
 assert.equal(s.props.BILLING_TEST_CASH_EXCEPTION_SETUP_ENABLED,'false');assert.equal(s.ok('accounting.journalConfig',{}).cash_exception_review_test_only,true);
 const initial=s.snapshot();s.props.BILLING_TEST_CASH_EXCEPTION_SETUP_ENABLED='true';s.api.cashExceptionSetup();assert.deepEqual(s.snapshot(),initial);
 const propsFor=invoice_id=>s.ok('accounting.cashVatEventProposals',{invoice_id}).proposals;
 const approve=q=>s.ok('accounting.approveCashVatEvent',{invoice_id:q.source_invoice_id,source_key:q.source_key,fingerprint:q.fingerprint,confirm_post:true,review_reason:'Synthetic accountant'});
 const journal=i=>s.ok('accounting.cashVatTestJournal',{invoice_id:i.invoice_id});
 const issue=(date,approval=true)=>{s.day(date);const d=s.ok('invoices.createDraft',{account_id:account,currency:'EUR',rows:[{...line,unit_net_cents:10000}]});
 const u=s.ok('invoices.updateDraft',{invoice_id:d.invoice.invoice_id,expected_version:d.version,patch:{service_from:date}});
 const x=s.ok('invoices.issue',{invoice_id:d.invoice.invoice_id,expected_version:u.version});if(approval)approve(propsFor(x.invoice.invoice_id)[0]);return x;};
 const doc=(kind,name,date,extras)=>({kind,document_ref:'SYNTHETIC-'+name,document_hash:crypto.createHash('sha256').update(name).digest('hex'),date,...extras});
 const args=(i,evidence)=>({invoice_id:i.invoice_id,evidence,confirm_review:true,review_reason:'Synthetic evidence review'});
 const record=(i,evidence,rid)=>s.ok('accounting.recordCashVatException',args(i,evidence),rid);
 const bank=(name,date,related_event_id,gross_cents)=>({source:'SYNTHETIC',external_account_key:'SYNTHETIC-BANK',external_transaction_id:'SYNTHETIC-'+name,value_date:date,related_event_id,gross_cents});
 const legacy=issue('2026-12-31',false).invoice, i=issue('2027-01-31').invoice, late=issue('2027-01-31').invoice, refund=issue('2027-01-31');
 const inv=refund.invoice;
 // A historical invoice is already reported and fully open. No new accrual.
 const cut=doc('CUTOVER','CUTOVER','2027-01-01',{prior_period:'2026-12',reported_gross_cents:12550,reported_vat_cents:2550,open_gross_cents:12550});
 record(legacy,cut);assert.equal(s.rpc('accounting.cashVatEventProposals',{invoice_id:legacy.invoice_id}).ok,false);
 s.day('2027-02-01');
 s.ok('payments.import',{source:'SYNTHETIC',batch_id:'SYNTHETIC-LEGACY',transactions:[{external_account_key:'SYNTHETIC-BANK',external_transaction_id:'SYNTHETIC-LEGACY',amount_cents:5020,booking_date:'2027-02-01',reference:legacy.reference}]});
 const oldPreview=s.ok('accounting.cashVatInvoicePreview',{invoice_id:legacy.invoice_id,as_of:'2027-02-01'});
 assert.equal(oldPreview.reportable_vat_cents,0);assert.equal(oldPreview.opening_reported_vat_cents,2550);assert.equal(oldPreview.deferred_vat_cents,0);
 // Unpaid bad debt before backstop does not reduce a VAT return that never included it.
 const loss=doc('BAD_DEBT','LOSS','2027-02-01',{gross_cents:12550,vat_cents:2550});
 const rid=crypto.randomUUID();s.fail(1,true);assert.equal(s.rpc('accounting.recordCashVatException',args(i,loss),rid).error.code,'UNKNOWN_OUTCOME');
 const first=record(i,loss,rid);assert.equal(first.duplicate,false);assert.equal(record(i,loss).duplicate,true);
 let q=propsFor(i.invoice_id).at(-1);assert.equal(q.entry_type,'BAD_DEBT');assert.equal(q.recognized_vat_delta_cents,0);approve(q);
 assert.equal(journal(i).output_vat_cents,0);assert.equal(journal(i).deferred_output_vat_cents,0);assert.equal(journal(i).bad_debt_expense_net_debit_cents,10000);assert.equal(journal(i).receivables_net_debit_cents,0);
 s.day('2027-03-01');const recovery=doc('RECOVERY','RECOVERY','2027-03-01',bank('RECOVERY-BANK','2027-03-01','exception:'+first.evidence.evidence_id,5020));
 record(i,recovery);q=propsFor(i.invoice_id).at(-1);assert.equal(q.recognized_vat_delta_cents,1020);approve(q);
 assert.equal(journal(i).output_vat_cents,1020);assert.equal(journal(i).bad_debt_expense_net_debit_cents,6000);assert.equal(journal(i).exception_bank_net_debit_cents,5020);
 const duplicateBank=s.rpc('payments.import',{source:'SYNTHETIC',batch_id:'SYNTHETIC-DOUBLE',transactions:[{external_account_key:'SYNTHETIC-BANK',external_transaction_id:'SYNTHETIC-RECOVERY-BANK',amount_cents:5020,booking_date:'2027-03-01'}]});
 assert.equal(duplicateBank.error.code,'CONFLICT');
 // Paid credit adjusts VAT once; later actual refund only clears negative AR.
 s.day('2027-04-01');
 s.ok('payments.import',{source:'SYNTHETIC',batch_id:'SYNTHETIC-REFUND-ORIGINAL',transactions:[{external_account_key:'SYNTHETIC-BANK',external_transaction_id:'SYNTHETIC-ORIGINAL',amount_cents:12550,booking_date:'2027-04-01',reference:inv.reference}]});
 approve(propsFor(inv.invoice_id).at(-1));assert.equal(journal(inv).output_vat_cents,2550);
 s.day('2027-05-01');
 const cd=s.ok('invoices.creditDraft',{original_invoice_id:inv.invoice_id,rows:[{original_row_id:refund.rows[0].row_id,quantity_milli:1000,unit_net_cents:10000}],reason:'Synthetic full credit'});
 const credit=s.ok('invoices.issue',{invoice_id:cd.invoice.invoice_id,expected_version:cd.version});approve(propsFor(inv.invoice_id).at(-1));
 assert.equal(journal(inv).output_vat_cents,0);assert.equal(journal(inv).receivables_net_debit_cents,-12550);
 s.day('2027-06-01');const ret=doc('REFUND','REFUND','2027-06-01',bank('REFUND-BANK','2027-06-01','credit:'+credit.invoice.invoice_id,12550));
 record(inv,ret);q=propsFor(inv.invoice_id).at(-1);assert.equal(q.recognized_vat_delta_cents,0);approve(q);
 assert.equal(journal(inv).output_vat_cents,0);assert.equal(journal(inv).receivables_net_debit_cents,0);
 assert.equal(journal(inv).exception_bank_net_debit_cents,-12550);
 // Backstop recognizes unpaid VAT exactly once; later reviewed loss reverses it.
 s.day('2028-01-31');q=propsFor(late.invoice_id).at(-1);assert.equal(q.entry_type,'BACKSTOP');assert.equal(q.recognized_vat_delta_cents,2550);approve(q);
 assert.equal(journal(late).output_vat_cents,2550);
 const backdated=doc('BAD_DEBT','BACKDATED','2027-12-31',{gross_cents:12550,vat_cents:2550});
 const before=s.snapshot();assert.equal(s.rpc('accounting.recordCashVatException',args(late,backdated)).error.code,'CONFLICT');assert.deepEqual(s.snapshot(),before);
 s.day('2028-02-01');const ll=record(late,doc('BAD_DEBT','LOSS-LATE','2028-02-01',{gross_cents:12550,vat_cents:2550}));
 q=propsFor(late.invoice_id).at(-1);assert.equal(q.recognized_vat_delta_cents,-2550);approve(q);
 assert.equal(journal(late).output_vat_cents,0);
 s.day('2028-03-01');record(late,doc('RECOVERY','RECOVER-LATE','2028-03-01',bank('RECOVER-LATE-BANK','2028-03-01','exception:'+ll.evidence.evidence_id,5020)));
 q=propsFor(late.invoice_id).at(-1);assert.equal(q.recognized_vat_delta_cents,1020);approve(q);
 assert.deepEqual(journal(late).periods.map(x=>x.output_vat_cents),[0,2550,-2550,1020]);
 assert.ok(s.mutations.every(id=>id==='BILL-TEST'));assert.ok(!s.reads.includes('PROD-NEVER-OPEN'));
});

test('#232 owner-only TEST purchase evidence, partial payments, reversals, credits and monthly posted deductible VAT',()=>{
 const s=setup();s.api.setup();
 const put=(key,v)=>{const rows=s.books.get('BILL-TEST').sheets.find(x=>x.title==='Settings').rows,old=rows.find(x=>x[0]===key);if(old)old[1]=JSON.stringify(v);else rows.push([key,JSON.stringify(v),1,'2027-01-31T10:00:00Z',owner]);};
 const roles=['expense','payables','deferred_input_vat','deductible_input_vat'],purchase_accounts=Object.fromEntries(roles.map(r=>[r,'TEST-'+r]));
 const policy={basis:'CASH',preview_enabled:true,eligibility_verified:true,consistent_sales_and_purchases:true,statutory_calendar_turnover_cents:10000000,eligibility_year:'2027',transition_date:'2027-01-01',
   purchase_journal_test_enabled:true,journal_chart_verified:true,journal_chart_id:'SYNTHETIC-AP-CHART',purchase_accounts,
   journal_chart_accounts:[...Object.values(purchase_accounts),'TEST-AP-BANK'].map(code=>({code})),journal_bank_accounts:{'SYNTHETIC-AP-ACCOUNT':'TEST-AP-BANK'},
   journal_periods:['2027-01','2027-02','2027-03'].map(period_id=>({period_id,status:'OPEN'}))};
 put('accounting_sales_v1',{basis:'CASH'});put('accounting_cash_policy_v1',policy);
 assert.equal(s.ok('accounting.journalConfig',{}).cash_purchase_test_only,false);
 assert.equal(s.rpc('accounting.cashVatPurchaseList',{}).error.code,'NOT_READY');
 assert.throws(()=>s.api.cashPurchaseSetup(),/omistajan/);
 s.props.BILLING_TEST_CASH_PURCHASE_SETUP_ENABLED='true';s.api.cashPurchaseSetup();assert.equal(s.props.BILLING_TEST_CASH_PURCHASE_SETUP_ENABLED,'false');
 const prior=s.snapshot();s.props.BILLING_TEST_CASH_PURCHASE_SETUP_ENABLED='true';s.api.cashPurchaseSetup();assert.deepEqual(s.snapshot(),prior);
 assert.equal(s.ok('accounting.journalConfig',{}).cash_purchase_test_only,true);
 const evidence=x=>({evidence_id:'SYNTHETIC-'+x,evidence_sha256:crypto.createHash('sha256').update('synthetic-'+x).digest('hex')});
 const source={document_kind:'INVOICE',supplier_key:'SYNTHETIC-SUPPLIER',document_number:'SYNTHETIC-DOC1',...evidence('DOC1'),invoice_date:day,performance_date:day,gross_cents:12550,vat_cents:2550,currency:'EUR',domestic:true,ordinary:true,fully_deductible:true,tax_code:'FI_STANDARD',vat_bps:2550};
 const reviewed={confirm_review:true,review_reason:'Synthetic owner reviewed'};
 const record=source=>s.ok('accounting.recordCashVatPurchase',{source,...reviewed});
 assert.equal(s.rpc('accounting.recordCashVatPurchase',{source}).ok,false);
 assert.equal(s.rpc('accounting.recordCashVatPurchase',{source:{...source,fully_deductible:false},...reviewed}).ok,false);
 const req=crypto.randomUUID(),created=s.ok('accounting.recordCashVatPurchase',{source,...reviewed},req),purchase_id=created.purchase.purchase_id;
 assert.equal(created.duplicate,false);assert.deepEqual(s.ok('accounting.recordCashVatPurchase',{source,...reviewed},req),created);
 assert.equal(record(source).duplicate,true);assert.equal(s.tables().CashVatPurchases.length,1);
 assert.equal(s.rpc('accounting.recordCashVatPurchase',{source:{...source,gross_cents:25100,vat_cents:5100},...reviewed}).error.code,'CONFLICT');
 assert.equal(s.rpc('accounting.recordCashVatPurchase',{source:{...source,document_number:'SYNTHETIC-REUSE'},...reviewed}).ok,false);
 const receipt=record({...source,document_kind:'RECEIPT',document_number:'SYNTHETIC-DOC2',...evidence('DOC2')}).purchase;
 assert.equal(s.ok('accounting.cashVatPurchaseList',{}).purchases.length,2);
 const query={purchase_id},props=()=>s.ok('accounting.cashVatPurchaseProposals',query).proposals,journal=()=>s.ok('accounting.cashVatPurchaseJournal',query);
 const input=q=>({...query,source_key:q.source_key,fingerprint:q.fingerprint,confirm_post:true,review_reason:'Synthetic posting review'});
 const approve=(q,rid)=>s.ok('accounting.approveCashVatPurchaseEvent',input(q),rid);
 assert.equal(props()[0].can_approve,true);assert.equal(props()[0].entry_type,'ACCRUAL');approve(props()[0]);
 assert.equal(journal().deferred_input_vat_cents,2550);assert.equal(journal().deductible_input_vat_cents,0);assert.equal(journal().payables_net_credit_cents,12550);
 s.day('2027-02-01');
 const pay=(id,amount,dt,extra={})=>({source:'SYNTHETIC',external_account_key:'SYNTHETIC-AP-ACCOUNT',external_transaction_id:'SYNTHETIC-'+id,amount_cents:amount,booking_date:dt,value_date:dt,reference:'SYNTHETIC-REF',...evidence(id),...extra});
 const payment=(x,pid=purchase_id)=>s.ok('accounting.recordCashVatPurchasePayment',{purchase_id:pid,payment:x,...reviewed});
 const p1=pay('BANK1',5020,'2027-02-01'),paid=payment(p1);
 assert.equal(payment(p1).duplicate,true);assert.equal(s.tables().CashVatPurchaseEvents.length,1);
 assert.equal(s.rpc('payments.import',{source:'SYNTHETIC',batch_id:'SYNTHETIC-AP-COLLISION',transactions:[{external_account_key:p1.external_account_key,external_transaction_id:p1.external_transaction_id,amount_cents:5020,booking_date:p1.booking_date,reference:'1000'}]}).ok,false);
 assert.equal(s.rpc('accounting.recordCashVatPurchasePayment',{purchase_id:receipt.purchase_id,payment:p1,...reviewed}).error.code,'CONFLICT');
 assert.equal(s.rpc('accounting.recordCashVatPurchasePayment',{purchase_id,payment:{...p1,amount_cents:4000},...reviewed}).error.code,'CONFLICT');
 let q=props()[1];assert.equal(q.entry_type,'PAYMENT');assert.equal(q.recognized_vat_delta_cents,1020);
 const old=s.ok('accounting.cashVatPurchaseJournal',query);policy.journal_periods[1].status='LOCKED';put('accounting_cash_policy_v1',policy);assert.equal(props()[1].can_approve,false);assert.equal(s.rpc('accounting.approveCashVatPurchaseEvent',input(q)).ok,false);assert.deepEqual(journal(),old);
 policy.journal_periods[1].status='OPEN';put('accounting_cash_policy_v1',policy);
 const uncertain=crypto.randomUUID();s.fail(1,true);assert.equal(s.rpc('accounting.approveCashVatPurchaseEvent',input(q),uncertain).error.code,'UNKNOWN_OUTCOME');assert.equal(approve(q,uncertain).duplicate,false);assert.equal(approve(q).duplicate,true);
 assert.equal(s.ok('operations.get',{request_id:uncertain}).state,'COMMITTED');assert.equal(journal().deductible_input_vat_cents,1020);assert.equal(journal().deferred_input_vat_cents,1530);assert.equal(journal().payables_net_credit_cents,7530);
 s.day('2027-02-02');
 assert.equal(s.rpc('accounting.recordCashVatPurchasePayment',{purchase_id,payment:pay('WRONG-REV',-5000,'2027-02-02',{reverses_payment_id:paid.event.event_id}),...reviewed}).ok,false);
 payment(pay('REV1',-5020,'2027-02-02',{reverses_payment_id:paid.event.event_id}));q=props()[2];assert.equal(q.entry_type,'REVERSAL');assert.equal(q.recognized_vat_delta_cents,-1020);approve(q);
 assert.equal(journal().deductible_input_vat_cents,0);assert.equal(journal().payables_net_credit_cents,12550);
 s.day('2027-03-01');payment(pay('BANK2',5020,'2027-03-01'));approve(props()[3]);
 const credit=(id,g,v,allocation=null)=>({document_number:'SYNTHETIC-'+id,...evidence(id),issue_date:'2027-03-01',gross_cents:g,vat_cents:v,allocation});
 const postCredit=x=>s.ok('accounting.recordCashVatPurchaseCredit',{purchase_id,credit:x,...reviewed});
 assert.equal(s.rpc('accounting.recordCashVatPurchaseCredit',{purchase_id,credit:credit('AMBIGUOUS',7530,1530),...reviewed}).ok,false);
 postCredit(credit('CREDIT1',7530,1530,{pending:{gross_cents:7530,vat_cents:1530}}));approve(props()[4]);
 assert.equal(journal().deferred_input_vat_cents,0);assert.equal(journal().deductible_input_vat_cents,1020);
 const refundCredit=postCredit(credit('CREDIT2',5020,1020));approve(props()[5]);
 assert.equal(journal().payables_net_credit_cents,-5020);assert.equal(journal().deductible_input_vat_cents,0);
 payment(pay('REFUND1',-5020,'2027-03-01',{refunds_credit_id:refundCredit.event.event_id}));approve(props()[6]);
 const result=journal();assert.equal(result.expense_net_debit_cents,0);assert.equal(result.payables_net_credit_cents,0);assert.equal(result.bank_net_debit_cents,0);assert.equal(result.deductible_input_vat_cents,0);assert.equal(result.deferred_input_vat_cents,0);
 assert.deepEqual(result.periods.map(x=>[x.period_id,x.deductible_input_vat_cents]),[['2027-01',0],['2027-02',0],['2027-03',0]]);
 assert.equal(result.official_vat_return,false);assert.equal(result.entries.length,7);
 // Existing bank source cannot be reused for a separate purchase.
 const existing={external_account_key:'SYNTHETIC-AP-ACCOUNT',external_transaction_id:'SYNTHETIC-EXISTING',amount_cents:100,booking_date:'2027-03-01',reference:'1000'};
 s.ok('payments.import',{source:'SYNTHETIC',batch_id:'SYNTHETIC-AP-BANK-EXISTING',transactions:[existing]});
 assert.equal(s.rpc('accounting.recordCashVatPurchasePayment',{purchase_id:receipt.purchase_id,payment:pay('EXISTING',100,'2027-03-01'),...reviewed}).ok,false);
 // Non-owner cannot read or post; all actual adapter writes remain isolated.
 s.actor(viewer);assert.equal(s.rpc('accounting.cashVatPurchaseList',{}).ok,false);s.actor(owner);
 assert.ok(s.mutations.every(id=>id==='BILL-TEST'));assert.ok(!s.reads.includes('PROD-NEVER-OPEN'));
});

test('#232 purchase APIs and migration are denied in synthetic PROD before purchase data writes',()=>{
 const s=setup();s.api.setup();const initial=s.snapshot();
 const target=clone(initial);target.title='SUPPILO BILLING PROD';s.books.set('BILL-PROD-SYNTHETIC',target);
 s.books.set('CRM-PROD-SYNTHETIC',{title:'CUSTOM SYNTHETIC PROD CRM',sheets:clone(s.crmBefore)});
 Object.assign(s.props,{BILLING_ENVIRONMENT:'PROD',BILLING_PROD_MANUAL_ENABLED:'true',BILLING_PROD_TEST_VERIFIED:'true',
  BILLING_PROD_SHEET_ID:'BILL-PROD-SYNTHETIC',CRM_PRODUCTION_SHEET_ID:'CRM-PROD-SYNTHETIC',BILLING_PROD_OWNER:owner,
  BILLING_PROD_CRM_TITLE:'CUSTOM SYNTHETIC PROD CRM',BILLING_PROD_ARCHIVE_FOLDER_ID:'SYNTHETIC-PROD-ARCHIVE',BILLING_PROD_EARLIEST_ISSUE_DATE:'2027-01-01',BILLING_TEST_CASH_PURCHASE_SETUP_ENABLED:'true'});
 const writes=s.writes;assert.throws(()=>s.api.cashPurchaseSetup());
 for(const method of ['accounting.cashVatPurchaseList','accounting.recordCashVatPurchase','accounting.recordCashVatPurchasePayment','accounting.recordCashVatPurchaseCredit','accounting.cashVatPurchaseProposals','accounting.approveCashVatPurchaseEvent','accounting.cashVatPurchaseJournal'])assert.equal(s.rpc(method,{}).ok,false,method);
 assert.equal(s.writes,writes);assert.deepEqual(s.books.get('BILL-PROD-SYNTHETIC'),target);
});

test('#232 combined cash TEST editor smoke resumes exact plan after lost response and quota, restores prior test chart',()=>{
 const s=setup();s.api.setup();
 s.props.BILLING_TEST_JOURNAL_SETUP_ENABLED='true';s.api.journalSetup();
 s.props.BILLING_TEST_JOURNAL_SMOKE_ENABLED='true';s.api.journalSmoke();
 s.props.BILLING_TEST_CASH_VAT_SETUP_ENABLED='true';s.api.cashVatSetup();
 s.props.BILLING_TEST_CASH_BANK_SETUP_ENABLED='true';s.api.cashBankSetup();
 s.props.BILLING_TEST_CASH_EXCEPTION_SETUP_ENABLED='true';s.api.cashExceptionSetup();
 s.props.BILLING_TEST_CASH_PURCHASE_SETUP_ENABLED='true';s.api.cashPurchaseSetup();
 const original=s.tables(),stableSettings=rows=>rows.filter(r=>r.key!=='next_invoice_number');
 assert.throws(()=>s.api.combinedCashSmoke(),/sallittu/);
 assert.equal(s.props.BILLING_TEST_CASH_SMOKE_PLAN,undefined);
 s.advanceClock();
 const run=()=>{s.props.BILLING_TEST_CASH_SMOKE_STEP_ENABLED='true';return s.api.combinedCashSmoke();};
 // Lose the response after the first draft commit; cleanup still restores
 // exact prior settings. The persisted plan keeps the original request ID.
 s.fail(2,true);assert.throws(run,/UNKNOWN_OUTCOME/);
 assert.equal(s.props.BILLING_TEST_CASH_SMOKE_STEP_ENABLED,'false');
 const interrupted=JSON.parse(s.props.BILLING_TEST_CASH_SMOKE_PLAN);
 assert.equal(interrupted.index,0);assert.equal(s.tables().Invoices.length,original.Invoices.length+1);
 assert.deepEqual(stableSettings(s.tables().Settings),stableSettings(original.Settings));
 s.quotaAfterCash();
 assert.throws(run,/UNKNOWN_OUTCOME/);
 assert.equal(s.props.BILLING_TEST_CASH_SMOKE_STEP_ENABLED,'false');
 const quota=JSON.parse(s.props.BILLING_TEST_CASH_SMOKE_PLAN);
 assert.equal(quota.index,3);assert.deepEqual(quota.ids,interrupted.ids);
 s.resetQuota();
 assert.equal(s.tables().CashVatEntries.length,1);
 let result;
 for(let n=0;n<10;n++){result=run();assert.equal(s.props.BILLING_TEST_CASH_SMOKE_STEP_ENABLED,'false');if(result.status!=='ACTIVE')break;assert.equal(result.configuration_restored,true);assert.deepEqual(stableSettings(s.tables().Settings),stableSettings(original.Settings));}
 assert.equal(result.test_only,true);assert.equal(result.sales_entries,6);assert.equal(result.bank_entries,1);assert.equal(result.exception_evidence,2);assert.equal(result.purchase_entries,3);
 assert.equal(result.sales_output_vat_cents,1530);assert.equal(result.fully_credited_output_vat_cents,0);assert.equal(result.purchase_deductible_vat_cents,0);assert.equal(result.purchase_deferred_vat_cents,2550);assert.equal(result.duplicate_post_blocked,true);
 assert.deepEqual(stableSettings(s.tables().Settings),stableSettings(original.Settings));
 assert.equal(s.tables().Settings.find(r=>r.key==='next_invoice_number').value_json,original.Settings.find(r=>r.key==='next_invoice_number').value_json+3);
 const final=JSON.parse(s.props.BILLING_TEST_CASH_SMOKE_PLAN);assert.equal(final.status,'COMPLETE');assert.deepEqual(final.ids,interrupted.ids);
 const writes=s.writes;s.props.BILLING_TEST_CASH_SMOKE_VERIFY_ENABLED='true';assert.deepEqual(clone(s.api.verifyCombinedCashSmoke()),clone(result));assert.equal(s.writes,writes);
 assert.equal(s.props.BILLING_TEST_CASH_SMOKE_VERIFY_ENABLED,'false');
 s.props.BILLING_TEST_CASH_SMOKE_CLOSE_ENABLED='true';assert.equal(s.api.closeCombinedCashSmoke().status,'COMPLETE');assert.equal(s.writes,writes);
 assert.ok(s.sleeps.includes(12000));assert.ok(s.mutations.every(id=>id==='BILL-TEST'));assert.ok(!s.reads.includes('PROD-NEVER-OPEN'));
});

test('#232 combined cash TEST explicit close disarms an incomplete plan without deleting history',()=>{
 const s=setup();s.api.setup();
 for(const [key,fn] of [['BILLING_TEST_JOURNAL_SETUP_ENABLED','journalSetup'],['BILLING_TEST_CASH_VAT_SETUP_ENABLED','cashVatSetup'],
  ['BILLING_TEST_CASH_BANK_SETUP_ENABLED','cashBankSetup'],['BILLING_TEST_CASH_EXCEPTION_SETUP_ENABLED','cashExceptionSetup'],['BILLING_TEST_CASH_PURCHASE_SETUP_ENABLED','cashPurchaseSetup']]){
   s.props[key]='true';s.api[fn]();
 }
 const original=s.tables();
 s.props.BILLING_TEST_CASH_SMOKE_STEP_ENABLED='true';s.fail(2,true);
 assert.throws(()=>s.api.combinedCashSmoke(),/UNKNOWN_OUTCOME/);
 const saved=s.tables();assert.equal(saved.Invoices.length,1);assert.deepEqual(saved.Settings,original.Settings);
 s.props.BILLING_TEST_CASH_SMOKE_CLOSE_ENABLED='true';
 const closed=s.api.closeCombinedCashSmoke();assert.equal(closed.status,'ABORTED');assert.equal(closed.restored,true);
 assert.equal(s.props.BILLING_TEST_CASH_SMOKE_CLOSE_ENABLED,'false');assert.deepEqual(s.tables(),saved);
 s.props.BILLING_TEST_CASH_SMOKE_STEP_ENABLED='true';assert.throws(()=>s.api.combinedCashSmoke(),/nollata/);assert.equal(s.props.BILLING_TEST_CASH_SMOKE_STEP_ENABLED,'false');assert.deepEqual(s.tables(),saved);
 s.props.BILLING_ENVIRONMENT='PROD';s.props.BILLING_TEST_CASH_SMOKE_STEP_ENABLED='true';const reads=s.reads.length;
 assert.throws(()=>s.api.combinedCashSmoke(),/omistaja/);assert.equal(s.reads.length,reads);
});

test('#209/#232 persisted synthetic purchase intake converges forwarded copies and reviewed bank match while foreign VAT is quarantined',()=>{
 const s=setup();s.api.setup();
 const put=(key,v)=>{const rows=s.books.get('BILL-TEST').sheets.find(x=>x.title==='Settings').rows,old=rows.find(x=>x[0]===key);if(old)old[1]=JSON.stringify(v);else rows.push([key,JSON.stringify(v),1,'2027-01-31T10:00:00Z',owner]);};
 put('purchase_intake_v1',{test_enabled:true});
 assert.equal(s.ok('accounting.journalConfig',{}).purchase_intake_test_only,false);
 assert.throws(()=>s.api.purchaseIntakeSetup(),/omistajan/);
 s.props.BILLING_TEST_PURCHASE_INTAKE_SETUP_ENABLED='true';s.api.purchaseIntakeSetup();
 assert.equal(s.props.BILLING_TEST_PURCHASE_INTAKE_SETUP_ENABLED,'false');assert.equal(s.ok('accounting.journalConfig',{}).purchase_intake_test_only,true);
 const initial=s.snapshot();s.props.BILLING_TEST_PURCHASE_INTAKE_SETUP_ENABLED='true';s.api.purchaseIntakeSetup();assert.deepEqual(s.snapshot(),initial);
 const evidence=(id,channel='ORIGINAL')=>({channel,evidence_id:'SYNTHETIC-'+id,evidence_sha256:crypto.createHash('sha256').update('synthetic-'+id).digest('hex')});
 const reviewed={confirm_review:true,review_reason:'Synthetic owner reviewed supplier legal entity and actual evidence'};
 const source={supplier_legal_key:'SYNTHETIC-SUPPLIER',supplier_country:'FI',supplier_identity_verified:true,document_number:'SYNTHETIC-DOC1',document_kind:'INVOICE',document_date:day,performance_date:day,currency:'EUR',gross_cents:12550,supplier_vat_cents:2550,reverse_charge:false,deduction:'FULL',ordinary:true,tax_lines:[{gross_cents:12550,supplier_vat_cents:2550,vat_bps:2550}]};
 const record=(source,evidence,rid)=>s.ok('accounting.recordPurchaseIntake',{source,evidence,...reviewed},rid);
 assert.equal(s.rpc('accounting.recordPurchaseIntake',{source:{...source,supplier_identity_verified:false},evidence:evidence('BAD'),...reviewed}).ok,false);
 const r=record(source,evidence('ORIGINAL')),id=r.intake.intake_id;
 assert.equal(r.intake.review_status,'READY_FOR_AP_TEST');
 const copied=record({...source,document_number:source.document_number.toLowerCase()},evidence('FORWARDED','FORWARDED'));
 assert.equal(copied.intake.intake_id,id);assert.equal(copied.duplicate,true);
 assert.equal(record(source,evidence('FORWARDED','FORWARDED')).evidence_duplicate,true);
 assert.equal(s.rpc('accounting.recordPurchaseIntake',{source:{...source,document_number:'SYNTHETIC-OTHER'},evidence:evidence('ORIGINAL'),...reviewed}).error.code,'CONFLICT');
 assert.equal(s.rpc('accounting.recordPurchaseIntake',{source:{...source,supplier_country:'DE'},evidence:evidence('OTHER'),...reviewed}).error.code,'CONFLICT');
 const bank={source:'SYNTHETIC',external_account_key:'SYNTHETIC-BANK',external_transaction_id:'SYNTHETIC-TX',amount_cents:5020,booking_date:day,value_date:day,reference:'SYNTHETIC-REF',...Object.fromEntries(Object.entries(evidence('BANK')).filter(([k])=>k!=='channel'))};
 const match=(intake_id,bank,rid)=>s.ok('accounting.matchPurchaseIntakeBank',{intake_id,bank,...reviewed},rid);
 const lost=crypto.randomUUID();s.fail(1,true);assert.equal(s.rpc('accounting.matchPurchaseIntakeBank',{intake_id:id,bank,...reviewed},lost).error.code,'UNKNOWN_OUTCOME');
 assert.equal(match(id,bank,lost).duplicate,false);assert.equal(match(id,bank).duplicate,true);
 assert.equal(s.ok('operations.get',{request_id:lost}).state,'COMMITTED');
 const detail=s.ok('accounting.purchaseIntakeGet',{intake_id:id});assert.equal(detail.evidence.length,2);assert.equal(detail.bank_matches.length,1);assert.equal(detail.intake.purchase_id,null);
 const foreign={...source,supplier_legal_key:'SYNTHETIC-EU-SAAS',supplier_country:'DE',document_number:'SYNTHETIC-SAAS',gross_cents:10000,supplier_vat_cents:0,reverse_charge:true,tax_lines:[{gross_cents:10000,supplier_vat_cents:0,vat_bps:0}]};
 const fx=record(foreign,evidence('EU-SAAS'));assert.equal(fx.intake.review_status,'QUARANTINED');assert.ok(fx.intake.tax_review_reason_codes_json.includes('REVERSE_CHARGE_REVIEW'));assert.ok(fx.intake.tax_review_reason_codes_json.includes('FOREIGN_SUPPLIER'));assert.ok(fx.intake.tax_review_reason_codes_json.includes('SUPPLIER_VAT_REVIEW'));
 assert.equal(s.rpc('accounting.matchPurchaseIntakeBank',{intake_id:fx.intake.intake_id,bank:{...bank,source:'BANK_TEST'},...reviewed}).error.code,'CONFLICT');
 assert.equal(s.rpc('payments.import',{source:'BANK_TEST',batch_id:'SYNTHETIC-COLLISION',transactions:[{external_account_key:bank.external_account_key.toLowerCase(),external_transaction_id:bank.external_transaction_id.toLowerCase(),amount_cents:5020,booking_date:day}]}).ok,false);
 const multi=record({...source,document_number:'SYNTHETIC-MULTI',gross_cents:22550,supplier_vat_cents:2550,tax_lines:[...source.tax_lines,{gross_cents:10000,supplier_vat_cents:0,vat_bps:0}]},evidence('MULTI'));
 assert.equal(multi.intake.review_status,'QUARANTINED');assert.ok(multi.intake.tax_review_reason_codes_json.includes('MULTI_RATE_REVIEW'));
 const nondeduct=record({...source,document_number:'SYNTHETIC-NONDEDUCT',deduction:'NONE'},evidence('NONDEDUCT'));assert.equal(nondeduct.intake.review_status,'QUARANTINED');assert.ok(nondeduct.intake.tax_review_reason_codes_json.includes('DEDUCTION_REVIEW'));
 const override=record({...source,document_number:'SYNTHETIC-OVERRIDE'},{channel:'REVIEWED_OVERRIDE',evidence_id:'SYNTHETIC-OVERRIDE',override_reason:'Synthetic missing attachment',evidence_sha256:null});
 assert.equal(override.intake.review_status,'DOMESTIC_REVIEW');assert.equal(record({...source,document_number:'SYNTHETIC-OVERRIDE'},evidence('LATE-ORIGINAL')).intake.review_status,'READY_FOR_AP_TEST');
 const roles=['expense','payables','deferred_input_vat','deductible_input_vat'],purchase_accounts=Object.fromEntries(roles.map(r=>[r,'TEST-'+r]));
 const policy={basis:'CASH',preview_enabled:true,eligibility_verified:true,consistent_sales_and_purchases:true,statutory_calendar_turnover_cents:10000000,eligibility_year:'2027',transition_date:'2027-01-01',purchase_journal_test_enabled:true,journal_chart_verified:true,journal_chart_id:'SYNTHETIC-AP-CHART',purchase_accounts,journal_chart_accounts:[...Object.values(purchase_accounts),'TEST-AP-BANK'].map(code=>({code})),journal_bank_accounts:{'SYNTHETIC-BANK':'TEST-AP-BANK'},journal_periods:[{period_id:'2027-01',status:'OPEN'}]};
 put('accounting_sales_v1',{basis:'CASH'});put('accounting_cash_policy_v1',policy);s.props.BILLING_TEST_CASH_PURCHASE_SETUP_ENABLED='true';s.api.cashPurchaseSetup();
 const ap={document_kind:'INVOICE',supplier_key:source.supplier_legal_key,document_number:source.document_number,evidence_id:evidence('ORIGINAL').evidence_id,evidence_sha256:evidence('ORIGINAL').evidence_sha256,invoice_date:day,performance_date:day,gross_cents:12550,vat_cents:2550,currency:'EUR',domestic:true,ordinary:true,fully_deductible:true,tax_code:'FI_STANDARD',vat_bps:2550};
 assert.equal(s.rpc('accounting.recordCashVatPurchase',{source:{...ap,supplier_key:foreign.supplier_legal_key,document_number:foreign.document_number,evidence_id:evidence('EU-SAAS').evidence_id,evidence_sha256:evidence('EU-SAAS').evidence_sha256},...reviewed}).ok,false);
 const purchase=s.ok('accounting.recordCashVatPurchase',{source:ap,...reviewed}).purchase;
 assert.equal(s.ok('accounting.purchaseIntakeGet',{intake_id:id}).intake.purchase_id,purchase.purchase_id);assert.equal(s.ok('accounting.purchaseIntakeGet',{intake_id:id}).intake.review_status,'LINKED_AP_TEST');
 assert.equal(s.rpc('accounting.recordCashVatPurchasePayment',{purchase_id:purchase.purchase_id,payment:{...bank,amount_cents:5010},...reviewed}).ok,false);
 s.ok('accounting.recordCashVatPurchasePayment',{purchase_id:purchase.purchase_id,payment:bank,...reviewed});
 assert.equal(s.tables().CashVatPurchaseEntries.length,0);assert.equal(s.tables().CashVatPurchases.length,1);assert.equal(s.tables().CashPurchaseIntake.length,5);
 assert.equal(s.ok('accounting.purchaseIntakeList',{}).items.filter(x=>x.review_status==='QUARANTINED').length,3);
 s.actor(viewer);assert.equal(s.rpc('accounting.purchaseIntakeList',{}).ok,false);s.actor(owner);
 assert.ok(s.mutations.every(id=>id==='BILL-TEST'));assert.ok(!s.reads.includes('PROD-NEVER-OPEN'));
});
test('#209 TEST intake is denied in synthetic PROD before any document write',()=>{
 const s=setup();s.api.setup();const initial=s.snapshot(),target=clone(initial);target.title='SUPPILO BILLING PROD';s.books.set('BILL-PROD-SYNTHETIC',target);
 s.books.set('CRM-PROD-SYNTHETIC',{title:'CUSTOM SYNTHETIC PROD CRM',sheets:clone(s.crmBefore)});
 Object.assign(s.props,{BILLING_ENVIRONMENT:'PROD',BILLING_PROD_MANUAL_ENABLED:'true',BILLING_PROD_TEST_VERIFIED:'true',BILLING_PROD_SHEET_ID:'BILL-PROD-SYNTHETIC',CRM_PRODUCTION_SHEET_ID:'CRM-PROD-SYNTHETIC',BILLING_PROD_OWNER:owner,BILLING_PROD_CRM_TITLE:'CUSTOM SYNTHETIC PROD CRM',BILLING_PROD_ARCHIVE_FOLDER_ID:'SYNTHETIC-PROD-ARCHIVE',BILLING_PROD_EARLIEST_ISSUE_DATE:'2027-01-01',BILLING_TEST_PURCHASE_INTAKE_SETUP_ENABLED:'true'});
 const writes=s.writes;assert.throws(()=>s.api.purchaseIntakeSetup());
 for(const method of ['accounting.purchaseIntakeList','accounting.purchaseIntakeGet','accounting.recordPurchaseIntake','accounting.matchPurchaseIntakeBank'])assert.equal(s.rpc(method,{}).ok,false);
 assert.equal(s.writes,writes);assert.deepEqual(s.books.get('BILL-PROD-SYNTHETIC'),target);
});

test('#232 monthly cash VAT reconciles posted sales, purchase and bank across periods and blocks unresolved packet review',()=>{
 const s=setup();s.api.setup();
 for(const [key,fn] of [['BILLING_TEST_JOURNAL_SETUP_ENABLED','journalSetup'],['BILLING_TEST_CASH_VAT_SETUP_ENABLED','cashVatSetup'],
  ['BILLING_TEST_CASH_BANK_SETUP_ENABLED','cashBankSetup'],['BILLING_TEST_CASH_EXCEPTION_SETUP_ENABLED','cashExceptionSetup'],['BILLING_TEST_CASH_PURCHASE_SETUP_ENABLED','cashPurchaseSetup']]){
   s.props[key]='true';s.api[fn]();
 }
 assert.throws(()=>s.api.cashMonthSetup(),/omistajan/);
 s.props.BILLING_TEST_CASH_MONTH_SETUP_ENABLED='true';s.api.cashMonthSetup();
 assert.equal(s.props.BILLING_TEST_CASH_MONTH_SETUP_ENABLED,'false');
 const old=s.snapshot();s.props.BILLING_TEST_CASH_MONTH_SETUP_ENABLED='true';s.api.cashMonthSetup();assert.deepEqual(s.snapshot(),old);
 const put=(key,v)=>{const rs=s.books.get('BILL-TEST').sheets.find(x=>x.title==='Settings').rows,old=rs.find(x=>x[0]===key);if(old)old[1]=JSON.stringify(v);else rs.push([key,JSON.stringify(v),1,'2027-01-31T10:00:00Z',owner]);};
 const roles=['receivables','sales_income','deferred_output_vat','output_vat','bank_clearing'];
 const journal_accounts=Object.fromEntries(roles.map(r=>[r,'TEST-'+r]));
 const purchase_accounts=Object.fromEntries(['expense','payables','deferred_input_vat','deductible_input_vat'].map(r=>[r,'TEST-'+r]));
 const policy={basis:'CASH',preview_enabled:true,eligibility_verified:true,consistent_sales_and_purchases:true,statutory_calendar_turnover_cents:10000000,eligibility_year:'2027',transition_date:'2027-01-01',
   journal_test_enabled:true,journal_bank_test_enabled:true,journal_bank_required:true,journal_exception_test_enabled:true,purchase_journal_test_enabled:true,monthly_reconciliation_test_enabled:true,
   journal_chart_verified:true,journal_chart_id:'SYNTHETIC-MONTH-CHART',journal_accounts,purchase_accounts,
   journal_chart_accounts:[...Object.values(journal_accounts),...Object.values(purchase_accounts),'TEST-BANK'].map(code=>({code})),journal_bank_accounts:{'SYNTHETIC-BANK':'TEST-BANK'},
   journal_periods:['2027-01','2027-02'].map(period_id=>({period_id,status:'OPEN'}))};
 put('accounting_sales_v1',{basis:'CASH'});put('accounting_cash_policy_v1',policy);
 assert.equal(s.ok('accounting.journalConfig',{}).cash_monthly_review_test_only,true);
 const d=s.ok('invoices.createDraft',{account_id:account,currency:'EUR',rows:[{...line,unit_net_cents:10000}]});
 const u=s.ok('invoices.updateDraft',{invoice_id:d.invoice.invoice_id,expected_version:d.version,patch:{service_from:day}});
 const i=s.ok('invoices.issue',{invoice_id:d.invoice.invoice_id,expected_version:u.version}).invoice;
 // Explicit as_of omitted to use the current fixed day.
 const approveSale=type=>{const q=s.ok('accounting.cashVatEventProposals',{invoice_id:i.invoice_id}).proposals.find(x=>x.entry_type===type);return s.ok('accounting.approveCashVatEvent',{invoice_id:i.invoice_id,source_key:q.source_key,fingerprint:q.fingerprint,confirm_post:true,review_reason:'Synthetic month'});};
 approveSale('ACCRUAL');
 const evidence=x=>({evidence_id:'SYNTHETIC-'+x,evidence_sha256:crypto.createHash('sha256').update('synthetic-'+x).digest('hex')});
 const review={confirm_review:true,review_reason:'Synthetic purchase month'};
 const purchase_id=s.ok('accounting.recordCashVatPurchase',{source:{document_kind:'INVOICE',supplier_key:'SYNTHETIC-MONTH-SUPPLIER',document_number:'SYNTHETIC-MONTH-AP',...evidence('MONTH-AP'),invoice_date:day,performance_date:day,gross_cents:12550,vat_cents:2550,currency:'EUR',domestic:true,ordinary:true,fully_deductible:true,tax_code:'FI_STANDARD',vat_bps:2550},...review}).purchase.purchase_id;
 const approvePurchase=type=>{const q=s.ok('accounting.cashVatPurchaseProposals',{purchase_id}).proposals.find(x=>x.entry_type===type);return s.ok('accounting.approveCashVatPurchaseEvent',{purchase_id,source_key:q.source_key,fingerprint:q.fingerprint,confirm_post:true,review_reason:'Synthetic month'});};
 approvePurchase('ACCRUAL');
 s.day('2027-02-01');
 const payment_id=s.ok('payments.import',{source:'SYNTHETIC',batch_id:'SYNTHETIC-MONTH-SALE',transactions:[{external_account_key:'SYNTHETIC-BANK',external_transaction_id:'SYNTHETIC-MONTH-IN',amount_cents:5020,booking_date:'2027-02-01',reference:i.reference}]}).accepted[0];
 const q=s.ok('accounting.cashVatBankProposal',{payment_id});s.ok('accounting.approveCashVatBank',{payment_id,fingerprint:q.fingerprint,confirm_post:true,review_reason:'Synthetic month'});
 approveSale('PAYMENT');
 s.ok('accounting.recordCashVatPurchasePayment',{purchase_id,payment:{source:'SYNTHETIC',external_account_key:'SYNTHETIC-BANK',external_transaction_id:'SYNTHETIC-MONTH-OUT',amount_cents:5020,booking_date:'2027-02-01',value_date:'2027-02-01',reference:null,...evidence('MONTH-OUT')},...review});
 approvePurchase('PAYMENT');
 const report=()=>s.ok('accounting.cashVatMonthlyReconciliation',{period_id:'2027-02'}).packet;
 let r=report();assert.equal(r.output_vat_cents,1020);assert.equal(r.deductible_input_vat_cents,1020);assert.equal(r.net_vat_cents,0);
 assert.deepEqual(r.deferred_output_vat,{opening_cents:2550,movement_cents:-1020,closing_cents:1530});assert.deepEqual(r.deferred_input_vat,{opening_cents:2550,movement_cents:-1020,closing_cents:1530});
 assert.equal(r.bank_clearing_net_credit_cents,0);assert.equal(r.bank_movement_cents,0);assert.equal(r.official_vat_return,false);
 assert.ok(r.blockers.some(x=>x.code==='MONTH_NOT_ENDED'));assert.ok(r.blockers.some(x=>x.code==='STATUTORY_TURNOVER_UNVERIFIED'));
 s.day('2027-03-01');policy.journal_periods.forEach(x=>x.status='LOCKED');
 const checked=name=>({verified:true,...evidence(name),reviewed_on:'2027-03-01'});
 policy.monthly_review_registers={'2027-02':{bank_statement:{...checked('BANK-COVERAGE'),accounts:[{account_code:'TEST-BANK',opening_cents:10000,closing_cents:10000,net_movement_cents:0}]},receipt_register:checked('RECEIPTS'),opening_register:checked('OPENING'),unsupported_cases:checked('UNSUPPORTED')}};
 policy.statutory_turnover_registers={'2027':{...checked('TURNOVER'),calendar_year:'2027',method:'STATUTORY_CALENDAR_YEAR',includes_outside_suppilo:true,total_cents:45000000,reviewed_through:'2027-02-28'}};
 put('accounting_cash_policy_v1',policy);
 r=report();assert.equal(r.statutory_turnover.statutory_turnover_cents,45000000);assert.equal(r.statutory_turnover.status,'NEAR_LIMIT_REVIEW');assert.ok(r.warnings.includes('STATUTORY_TURNOVER_NEAR_LIMIT'));
 assert.ok(r.blockers.some(x=>x.code==='RECEIPT_INTAKE_NOT_CONFIGURED'));
 assert.equal(s.rpc('accounting.reviewCashVatMonth',{period_id:'2027-02',fingerprint:r.fingerprint,confirm_review:true,review_reason:'Synthetic month review'}).ok,false);
 assert.equal(s.tables().CashVatReviewPackets.length,0);
 s.props.BILLING_TEST_PURCHASE_INTAKE_SETUP_ENABLED='true';s.api.purchaseIntakeSetup();put('purchase_intake_v1',{test_enabled:true});
 r=report();assert.equal(r.review_status,'READY_FOR_OWNER_REVIEW',JSON.stringify(r.blockers));assert.equal(r.blocker_count,0);
 const reviewArgs={period_id:'2027-02',fingerprint:r.fingerprint,confirm_review:true,review_reason:'Synthetic month review'},req=crypto.randomUUID();
 s.fail(1,true);assert.equal(s.rpc('accounting.reviewCashVatMonth',reviewArgs,req).error.code,'UNKNOWN_OUTCOME');
 const reviewed=s.ok('accounting.reviewCashVatMonth',reviewArgs,req);
 assert.equal(reviewed.duplicate,false);assert.equal(reviewed.packet.status,'REVIEWED_TEST');
 assert.equal(s.ok('accounting.reviewCashVatMonth',reviewArgs).duplicate,true);assert.equal(s.tables().CashVatReviewPackets.length,1);
 assert.equal(s.ok('accounting.cashVatMonthlyReconciliation',{period_id:'2027-02'}).reviewed_packet.review_matches_current,true);
 // A late foreign/reverse-charge receipt cannot silently alter a reviewed
 // packet or create deductible VAT. The current match is explicitly stale.
 const foreign={supplier_legal_key:'SYNTHETIC-EU-MONTH',supplier_country:'DE',supplier_identity_verified:true,document_number:'SYNTHETIC-EU-SAAS-MONTH',document_kind:'INVOICE',document_date:'2027-02-15',performance_date:'2027-02-15',currency:'EUR',gross_cents:10000,supplier_vat_cents:0,reverse_charge:true,deduction:'FULL',ordinary:true,tax_lines:[{gross_cents:10000,supplier_vat_cents:0,vat_bps:0}]};
 const fx=s.ok('accounting.recordPurchaseIntake',{source:foreign,evidence:{channel:'ORIGINAL',...evidence('MONTH-FOREIGN')},...review});
 assert.equal(fx.intake.review_status,'QUARANTINED');
 const stale=s.ok('accounting.cashVatMonthlyReconciliation',{period_id:'2027-02'});
 assert.equal(stale.reviewed_packet.review_matches_current,false);assert.ok(stale.packet.blockers.some(x=>x.code==='RECEIPT_REVIEW_PENDING'&&x.detail_codes.includes('REVERSE_CHARGE_REVIEW')));
 assert.equal(stale.packet.output_vat_cents,1020);assert.equal(stale.packet.deductible_input_vat_cents,1020);
 assert.equal(s.rpc('accounting.reviewCashVatMonth',{...reviewArgs,fingerprint:stale.packet.fingerprint}).error.code,'CONFLICT');
 assert.equal(s.tables().CashVatReviewPackets.length,1);
 s.ok('payments.import',{source:'SYNTHETIC',batch_id:'SYNTHETIC-MONTH-UNMATCHED',transactions:[{external_account_key:'SYNTHETIC-BANK',external_transaction_id:'SYNTHETIC-MONTH-UNMATCHED',amount_cents:1000,booking_date:'2027-02-20'}]});
 assert.ok(report().blockers.some(x=>x.code==='UNMATCHED_BANK_AMOUNT'));assert.ok(report().blockers.some(x=>x.code==='BANK_ENTRY_UNPOSTED'));
 const domestic={...foreign,supplier_legal_key:'SYNTHETIC-DOMESTIC-MONTH',supplier_country:'FI',document_number:'SYNTHETIC-DOMESTIC-MONTH',gross_cents:12550,supplier_vat_cents:2550,reverse_charge:false,tax_lines:[{gross_cents:12550,supplier_vat_cents:2550,vat_bps:2550}]};
 const docEvidence=evidence('MONTH-DOMESTIC');
 const staged=s.ok('accounting.recordPurchaseIntake',{source:domestic,evidence:{channel:'ORIGINAL',...docEvidence},...review});
 const linked=s.ok('accounting.recordCashVatPurchase',{source:{document_kind:'INVOICE',supplier_key:domestic.supplier_legal_key,document_number:domestic.document_number,...docEvidence,invoice_date:domestic.document_date,performance_date:domestic.performance_date,gross_cents:12550,vat_cents:2550,currency:'EUR',domestic:true,ordinary:true,fully_deductible:true,tax_code:'FI_STANDARD',vat_bps:2550},...review});
 s.ok('accounting.matchPurchaseIntakeBank',{intake_id:staged.intake.intake_id,bank:{source:'SYNTHETIC',external_account_key:'SYNTHETIC-BANK',external_transaction_id:'SYNTHETIC-MONTH-MATCH-UNPOSTED',amount_cents:5020,booking_date:'2027-02-16',value_date:'2027-02-16',reference:null,...evidence('MONTH-MATCH')},...review});
 assert.equal(s.ok('accounting.purchaseIntakeGet',{intake_id:staged.intake.intake_id}).intake.purchase_id,linked.purchase.purchase_id);
 assert.ok(report().blockers.some(x=>x.code==='INTAKE_BANK_MATCH_UNPOSTED'));assert.ok(report().blockers.some(x=>x.code==='UNPOSTED_ACCRUAL'));
 policy.statutory_turnover_registers['2027'].total_cents=50000001;put('accounting_cash_policy_v1',policy);
 assert.ok(report().blockers.some(x=>x.code==='STATUTORY_TURNOVER_LIMIT_EXCEEDED'));
 assert.ok(s.mutations.every(id=>id==='BILL-TEST'));assert.ok(!s.reads.includes('PROD-NEVER-OPEN'));
});

test('#232 production cash preflight is read-only and cannot activate posting even with declared evidence',()=>{
 const s=setup();s.api.setup();const target=clone(s.snapshot());target.title='SUPPILO BILLING PROD';
 const rows=target.sheets.find(x=>x.title==='Settings').rows,put=(key,v)=>{const r=rows.find(x=>x[0]===key);if(r)r[1]=JSON.stringify(v);else rows.push([key,JSON.stringify(v),1,'2027-01-31T10:00:00Z',owner]);};
 put('environment','PROD');put('manual_pdf_enabled',true);put('accounting_sales_v1',{basis:'CASH'});
 s.books.set('BILL-PROD-SYNTHETIC',target);s.books.set('CRM-PROD-SYNTHETIC',{title:'CUSTOM SYNTHETIC PROD CRM',sheets:clone(s.crmBefore)});
 Object.assign(s.props,{BILLING_ENVIRONMENT:'PROD',BILLING_PROD_MANUAL_ENABLED:'true',BILLING_PROD_TEST_VERIFIED:'true',
  BILLING_PROD_SHEET_ID:'BILL-PROD-SYNTHETIC',CRM_PRODUCTION_SHEET_ID:'CRM-PROD-SYNTHETIC',BILLING_PROD_OWNER:owner,
  BILLING_PROD_CRM_TITLE:'CUSTOM SYNTHETIC PROD CRM',BILLING_PROD_ARCHIVE_FOLDER_ID:'SYNTHETIC-PROD-ARCHIVE',BILLING_PROD_EARLIEST_ISSUE_DATE:'2027-01-01'});
 const writes=s.writes,preflight=()=>s.ok('accounting.cashVatProductionPreflight',{});
 let p=preflight();assert.equal(p.activation_ready,false);assert.equal(p.evidence_ready,false);assert.equal(p.production_posting_enabled,false);assert.ok(p.blockers.includes('STATUTORY_TURNOVER_VERIFICATION'));
 const checked=k=>({verified:true,evidence_id:'SYNTHETIC-'+k,evidence_sha256:crypto.createHash('sha256').update(k).digest('hex'),reviewed_on:day});
 const keys=['verified_chart','opening_receivables','opening_payables','verified_bank_mapping','unsupported_cases_review','cash_vat_election','monthly_packet_review','owner_approval'];
 put('accounting_cash_preflight_v1',Object.fromEntries(keys.map(k=>[k,checked(k)])));
 put('accounting_cash_policy_v1',{statutory_turnover_registers:{'2027':{...checked('TURNOVER'),calendar_year:'2027',method:'STATUTORY_CALENDAR_YEAR',includes_outside_suppilo:true,total_cents:50000000,reviewed_through:day}}});
 p=preflight();assert.equal(p.evidence_ready,false);assert.equal(p.declared_evidence_ready,true);assert.equal(p.actual_records_verified,false);assert.equal(p.activation_ready,false);assert.equal(p.production_posting_enabled,false);assert.deepEqual(p.blockers,['ACTUAL_PRODUCTION_EVIDENCE_NOT_VALIDATED','PRODUCTION_RUNTIME_DISABLED']);assert.equal(p.statutory_turnover.status,'NEAR_LIMIT_REVIEW');
 assert.equal(s.rpc('accounting.cashVatMonthlyReconciliation',{period_id:'2027-01'}).ok,false);
 assert.equal(s.rpc('accounting.reviewCashVatMonth',{period_id:'2027-01'}).ok,false);
 s.props.BILLING_TEST_CASH_MONTH_SETUP_ENABLED='true';assert.throws(()=>s.api.cashMonthSetup());
 assert.equal(s.writes,writes);
});

test('#232 TEST opening trial balance reconciles partial prior-reported AR/AP and exact bank/tax controls; settlements never re-report VAT',()=>{
 const s=setup();s.api.setup();
 for(const [key,fn] of [['BILLING_TEST_JOURNAL_SETUP_ENABLED','journalSetup'],['BILLING_TEST_CASH_VAT_SETUP_ENABLED','cashVatSetup'],
  ['BILLING_TEST_CASH_BANK_SETUP_ENABLED','cashBankSetup'],['BILLING_TEST_CASH_EXCEPTION_SETUP_ENABLED','cashExceptionSetup'],['BILLING_TEST_CASH_PURCHASE_SETUP_ENABLED','cashPurchaseSetup'],
  ['BILLING_TEST_PURCHASE_INTAKE_SETUP_ENABLED','purchaseIntakeSetup'],['BILLING_TEST_CASH_MONTH_SETUP_ENABLED','cashMonthSetup']]){
   s.props[key]='true';s.api[fn]();
 }
 assert.throws(()=>s.api.cashOpeningSetup(),/omistajan/);
 s.props.BILLING_TEST_CASH_OPENING_SETUP_ENABLED='true';s.api.cashOpeningSetup();assert.equal(s.props.BILLING_TEST_CASH_OPENING_SETUP_ENABLED,'false');
 const prior=s.snapshot();s.props.BILLING_TEST_CASH_OPENING_SETUP_ENABLED='true';s.api.cashOpeningSetup();assert.deepEqual(s.snapshot(),prior);
 const put=(key,v)=>{const rs=s.books.get('BILL-TEST').sheets.find(x=>x.title==='Settings').rows,old=rs.find(x=>x[0]===key);if(old)old[1]=JSON.stringify(v);else rs.push([key,JSON.stringify(v),1,'2027-01-31T10:00:00Z',owner]);};
 s.day('2026-12-15');const d=s.ok('invoices.createDraft',{account_id:account,currency:'EUR',rows:[{...line,unit_net_cents:10000}]});
 const u=s.ok('invoices.updateDraft',{invoice_id:d.invoice.invoice_id,expected_version:d.version,patch:{service_from:'2026-12-15'}});
 const i=s.ok('invoices.issue',{invoice_id:d.invoice.invoice_id,expected_version:u.version}).invoice;
 s.day('2026-12-20');
 s.ok('payments.import',{source:'SYNTHETIC',batch_id:'SYNTHETIC-OLD-PARTIAL',transactions:[{external_account_key:'SYNTHETIC-BANK',external_transaction_id:'SYNTHETIC-OLD-PARTIAL',amount_cents:5020,booking_date:'2026-12-20',reference:i.reference}]});
 const roles=['receivables','sales_income','deferred_output_vat','output_vat','bank_clearing'],journal_accounts=Object.fromEntries(roles.map(r=>[r,'TEST-'+r]));
 const purchase_accounts=Object.fromEntries(['expense','payables','deferred_input_vat','deductible_input_vat'].map(r=>[r,'TEST-'+r]));
 const policy={basis:'CASH',preview_enabled:true,eligibility_verified:true,consistent_sales_and_purchases:true,statutory_calendar_turnover_cents:10000000,eligibility_year:'2027',transition_date:'2027-01-01',
   journal_test_enabled:true,journal_bank_test_enabled:true,journal_bank_required:true,journal_exception_test_enabled:true,purchase_journal_test_enabled:true,monthly_reconciliation_test_enabled:true,
   opening_register_test_enabled:true,opening_register_required:true,opening_fiscal_year_start:'2027-01-01',journal_chart_verified:true,journal_chart_id:'SYNTHETIC-OPENING-CHART',journal_accounts,purchase_accounts,
   journal_chart_accounts:[...Object.values(journal_accounts),...Object.values(purchase_accounts),'TEST-BANK','TEST-EQUITY'].map(code=>({code})),journal_bank_accounts:{'SYNTHETIC-BANK':'TEST-BANK'},
   opening_balance_sheet_accounts:{[journal_accounts.receivables]:'ASSET',[purchase_accounts.payables]:'LIABILITY',[journal_accounts.deferred_output_vat]:'LIABILITY',[purchase_accounts.deferred_input_vat]:'ASSET',
     [journal_accounts.output_vat]:'LIABILITY',[purchase_accounts.deductible_input_vat]:'ASSET',[journal_accounts.bank_clearing]:'ASSET','TEST-BANK':'ASSET','TEST-EQUITY':'EQUITY'},
   journal_periods:[{period_id:'2027-01',status:'OPEN'},{period_id:'2027-02',status:'OPEN'}]};
 put('accounting_sales_v1',{basis:'CASH'});put('accounting_cash_policy_v1',policy);put('purchase_intake_v1',{test_enabled:true});
 s.day('2027-01-01');assert.equal(s.ok('accounting.journalConfig',{}).cash_opening_test_only,true);
 const H=k=>crypto.createHash('sha256').update('synthetic-'+k).digest('hex');
 const proof=k=>({evidence_id:'SYNTHETIC-'+k,evidence_sha256:H(k)});
 const balanceLine=(account_code,debit_cents,credit_cents)=>({account_code,debit_cents,credit_cents});
 const source={cutover_date:'2027-01-01',previous_close_date:'2026-12-31',closing_evidence_id:'SYNTHETIC-CLOSE',closing_evidence_sha256:H('CLOSE'),
   coverage:{prior_close_complete:true,tax_classification_complete:true,all_open_items_complete:true,bank_statement_complete:true,profit_loss_closed:true},
   trial_balance:[balanceLine(journal_accounts.receivables,7530,0),balanceLine(purchase_accounts.payables,0,7530),balanceLine('TEST-BANK',20000,0),balanceLine(journal_accounts.output_vat,0,2550),balanceLine(purchase_accounts.deductible_input_vat,1000,0),balanceLine('TEST-EQUITY',0,18450)],
   open_items:[
     {item_key:'SYNTHETIC-AR-OPEN',kind:'AR',counterparty_key:i.account_id,document_number:i.invoice_number,document_date:'2026-12-15',performance_date:'2026-12-15',source_sha256:i.immutable_hash,source_invoice_id:i.invoice_id,original_gross_cents:12550,original_vat_cents:2550,open_gross_cents:7530,open_vat_cents:1530,prior_tax_period:'2026-12',prior_tax_treatment:'ALREADY_REPORTED',tax_evidence_id:'SYNTHETIC-AR-VAT',tax_evidence_sha256:H('AR-VAT'),currency:'EUR',domestic:true,ordinary:true,tax_code:'FI_STANDARD',vat_bps:2550},
     {item_key:'SYNTHETIC-AP-OPEN',kind:'AP',counterparty_key:'SYNTHETIC-OLD-SUPPLIER',document_number:'SYNTHETIC-OLD-AP',document_date:'2026-12-18',performance_date:'2026-12-18',source_sha256:H('OLD-AP'),original_gross_cents:12550,original_vat_cents:2550,open_gross_cents:7530,open_vat_cents:1530,prior_tax_period:'2026-12',prior_tax_treatment:'ALREADY_DEDUCTED',tax_evidence_id:'SYNTHETIC-AP-VAT',tax_evidence_sha256:H('AP-VAT'),currency:'EUR',domestic:true,ordinary:true,tax_code:'FI_STANDARD',vat_bps:2550,fully_deductible:true}
   ],bank_balances:[{external_account_key:'SYNTHETIC-BANK',statement_balance_cents:20000,...proof('OPEN-BANK')}],
   tax_opening_balances:{output_vat_net_credit_cents:2550,deductible_input_vat_net_debit_cents:1000,deferred_output_vat_net_credit_cents:0,deferred_input_vat_net_debit_cents:0,bank_clearing_net_debit_cents:0,...proof('OPEN-TAX')}};
 const review={confirm_review:true,review_reason:'Synthetic reviewed prior close'};
 const record=source=>s.ok('accounting.recordCashVatOpening',{source,...review});
 const invalid=clone(source);invalid.open_items[0].open_gross_cents=7000;
 assert.equal(s.rpc('accounting.recordCashVatOpening',{source:invalid,...review}).ok,false);
 const omitted=clone(source);omitted.open_items=omitted.open_items.filter(x=>x.kind!=='AR');omitted.trial_balance=omitted.trial_balance.filter(x=>x.account_code!==journal_accounts.receivables);omitted.trial_balance.find(x=>x.account_code==='TEST-EQUITY').credit_cents-=7530;
 assert.equal(s.rpc('accounting.recordCashVatOpening',{source:omitted,...review}).ok,false);
 assert.equal(s.rpc('accounting.recordCashVatOpening',{source:{...source,bank_balances:[]},...review}).ok,false);
 assert.equal(s.rpc('accounting.recordCashVatOpening',{source:{...source,tax_opening_balances:undefined},...review}).ok,false);
 assert.equal(s.rpc('accounting.recordCashVatOpening',{source:{...source,open_items:source.open_items.map(x=>({...x,prior_tax_treatment:'UNKNOWN'}))},...review}).ok,false);
 assert.equal(s.tables().CashVatOpeningRegisters.length,0);
 const created=record(source);assert.equal(created.duplicate,false);assert.equal(record(source).duplicate,true);
 assert.equal(s.rpc('accounting.recordCashVatOpening',{source:{...source,closing_evidence_sha256:H('CHANGED')},...review}).error.code,'CONFLICT');
 let q=s.ok('accounting.cashVatOpeningProposal',{});assert.equal(q.vat_effect_cents,0);assert.equal(q.total_debit_cents,28530);assert.equal(q.total_credit_cents,28530);assert.ok(q.lines.every(x=>x.role==='opening_balance'));
 // A current receipt can be staged, but bank posting is blocked until opening.
 s.day('2027-01-02');
 const receipt={external_account_key:'SYNTHETIC-BANK',external_transaction_id:'SYNTHETIC-OPEN-AR-PAY',amount_cents:2510,booking_date:'2027-01-02',reference:i.reference};
 const pm=s.ok('payments.import',{source:'SYNTHETIC',batch_id:'SYNTHETIC-OPEN-AR-PAY',transactions:[receipt]}).accepted[0];
 const bankProposal=payment_id=>s.ok('accounting.cashVatBankProposal',{payment_id});
 const bankApprove=p=>s.ok('accounting.approveCashVatBank',{payment_id:p.payment_id,fingerprint:p.fingerprint,confirm_post:true,review_reason:'Synthetic bank'});
 assert.equal(bankProposal(pm).can_approve,false);
 const args={fingerprint:q.fingerprint,confirm_post:true,review_reason:'Synthetic opening approval'},rid=crypto.randomUUID();
 s.fail(1,true);assert.equal(s.rpc('accounting.approveCashVatOpening',args,rid).error.code,'UNKNOWN_OUTCOME');
 assert.equal(s.ok('accounting.approveCashVatOpening',args,rid).duplicate,false);assert.equal(s.ok('accounting.approveCashVatOpening',args).duplicate,true);assert.equal(s.tables().CashVatOpeningEntries.length,1);
 bankApprove(bankProposal(pm));
 const allocation_id=s.tables().PaymentAllocations.find(x=>x.payment_id===pm).allocation_id;
 const a=s.ok('accounting.recordCashVatOpeningAllocation',{item_key:'SYNTHETIC-AR-OPEN',allocation_id,...review});
 assert.equal(s.ok('accounting.recordCashVatOpeningAllocation',{item_key:'SYNTHETIC-AR-OPEN',allocation_id,...review}).duplicate,true);
 const proposals=()=>s.ok('accounting.cashVatOpeningSettlementProposals',{}).proposals;
 const approve=q=>s.ok('accounting.approveCashVatOpeningSettlement',{source_key:q.source_key,fingerprint:q.fingerprint,confirm_post:true,review_reason:'Synthetic legacy settlement'});
 q=proposals().at(-1);assert.equal(q.vat_effect_cents,0);assert.equal(q.lines.find(x=>x.role==='bank_clearing').debit_cents,2510);approve(q);
 const status=()=>s.ok('accounting.cashVatOpeningStatus',{});
 assert.equal(status().items.find(x=>x.kind==='AR').posted_remaining_cents,5020);
 const outgoing=(name,amount,date,extra={})=>({source:'SYNTHETIC',external_account_key:'SYNTHETIC-BANK',external_transaction_id:'SYNTHETIC-'+name,amount_cents:amount,booking_date:date,value_date:date,...proof(name),...extra});
 s.day('2027-01-03');const apPay=outgoing('OPEN-AP-PAY',2510,'2027-01-03');
 const ap=s.ok('accounting.recordCashVatOpeningSettlement',{item_key:'SYNTHETIC-AP-OPEN',settlement:apPay,...review});
 q=proposals().at(-1);assert.equal(q.lines.find(x=>x.role==='bank').credit_cents,2510);assert.equal(q.vat_effect_cents,0);approve(q);
 assert.equal(status().items.find(x=>x.kind==='AP').posted_remaining_cents,5020);
 assert.equal(s.rpc('payments.import',{source:'BANK_TEST',batch_id:'SYNTHETIC-OPEN-DUP',transactions:[{external_account_key:apPay.external_account_key.toLowerCase(),external_transaction_id:apPay.external_transaction_id.toLowerCase(),amount_cents:2510,booking_date:'2027-01-03'}]}).error.code,'CONFLICT');
 s.day('2027-01-04');
 s.ok('accounting.recordCashVatOpeningSettlement',{item_key:'SYNTHETIC-AP-OPEN',settlement:outgoing('OPEN-AP-REV',-2510,'2027-01-04',{reverses_settlement_id:ap.settlement.settlement_id}),...review});
 approve(proposals().at(-1));assert.equal(status().items.find(x=>x.kind==='AP').posted_remaining_cents,7530);
 s.day('2027-01-05');const reversal=s.ok('payments.import',{source:'SYNTHETIC',batch_id:'SYNTHETIC-OPEN-AR-REV',transactions:[{...receipt,external_transaction_id:'SYNTHETIC-OPEN-AR-REV',booking_date:'2027-01-05',amount_cents:-2510,reverses_payment_id:pm}]}).accepted[0];
 bankApprove(bankProposal(reversal));const ra=s.tables().PaymentAllocations.find(x=>x.payment_id===reversal).allocation_id;
 s.ok('accounting.recordCashVatOpeningAllocation',{item_key:'SYNTHETIC-AR-OPEN',allocation_id:ra,...review});approve(proposals().at(-1));
 assert.equal(status().items.find(x=>x.kind==='AR').posted_remaining_cents,7530);
 assert.equal(status().vat_effect_cents,0);assert.equal(s.tables().CashVatOpeningSettlementEntries.length,4);
 const month=s.ok('accounting.cashVatMonthlyReconciliation',{period_id:'2027-01'}).packet;
 assert.equal(month.output_vat_cents,0);assert.equal(month.deductible_input_vat_cents,0);assert.equal(month.prior_reported_opening_vat_cents,1530);assert.equal(month.prior_deducted_opening_vat_cents,1530);
 assert.equal(month.opening_trial_balance.bank_opening_cents,20000);assert.equal(month.opening_trial_balance.prior_tax_control_balances.output_vat_net_credit_cents,2550);assert.equal(month.opening_trial_balance.prior_tax_control_balances.deductible_input_vat_net_debit_cents,1000);
 assert.equal(month.posted_counts.opening_settlements,4);assert.equal(month.bank_clearing_net_credit_cents,0);assert.equal(month.bank_movement_cents,0);
 assert.ok(!month.blockers.some(x=>['LEGACY_OPENING_JOURNAL_NOT_IMPLEMENTED','LEGACY_SETTLEMENT_UNPOSTED','ALLOCATION_NOT_APPROVED','OPENING_SOURCE_VERIFICATION_FAILED'].includes(x.code)),JSON.stringify(month.blockers));
 s.day('2027-02-01');policy.journal_periods[0].status='LOCKED';
 const checked=name=>({verified:true,...proof(name),reviewed_on:'2027-02-01'});
 policy.monthly_review_registers={'2027-01':{bank_statement:{...checked('OPENING-JAN-BANK'),accounts:[{account_code:'TEST-BANK',opening_cents:20000,closing_cents:20000,net_movement_cents:0}]},receipt_register:checked('OPENING-JAN-RECEIPTS'),opening_register:checked('OPENING-JAN-OPEN'),unsupported_cases:checked('OPENING-JAN-CASES')}};
 policy.statutory_turnover_registers={'2027':{...checked('OPENING-JAN-TURNOVER'),calendar_year:'2027',method:'STATUTORY_CALENDAR_YEAR',includes_outside_suppilo:true,total_cents:10000,reviewed_through:'2027-01-31'}};
 put('accounting_cash_policy_v1',policy);
 const closed=s.ok('accounting.cashVatMonthlyReconciliation',{period_id:'2027-01'}).packet;
 assert.equal(closed.review_status,'READY_FOR_OWNER_REVIEW',JSON.stringify(closed.blockers));assert.equal(closed.net_vat_cents,0);assert.equal(closed.opening_trial_balance.bank_opening_cents,20000);
 const reviewed=s.ok('accounting.reviewCashVatMonth',{period_id:'2027-01',fingerprint:closed.fingerprint,confirm_review:true,review_reason:'Synthetic opening month'});
 assert.equal(reviewed.packet.status,'REVIEWED_TEST');assert.equal(reviewed.packet.packet_json.net_vat_cents,0);
 policy.monthly_review_registers['2027-01'].bank_statement.accounts[0].opening_cents=20001;
 policy.monthly_review_registers['2027-01'].bank_statement.accounts[0].closing_cents=20001;put('accounting_cash_policy_v1',policy);
 const mismatch=s.ok('accounting.cashVatMonthlyReconciliation',{period_id:'2027-01'});
 assert.ok(mismatch.packet.blockers.some(x=>x.code==='BANK_OPENING_BALANCE_MISMATCH'));assert.equal(mismatch.reviewed_packet.review_matches_current,false);
 assert.ok(s.mutations.every(id=>id==='BILL-TEST'));assert.ok(!s.reads.includes('PROD-NEVER-OPEN'));
});

test('#232 all opening and settlement APIs and migration denied in synthetic PROD before any write',()=>{
 const s=setup();s.api.setup();const initial=s.snapshot(),target=clone(initial);target.title='SUPPILO BILLING PROD';s.books.set('BILL-PROD-SYNTHETIC',target);
 s.books.set('CRM-PROD-SYNTHETIC',{title:'CUSTOM SYNTHETIC PROD CRM',sheets:clone(s.crmBefore)});
 Object.assign(s.props,{BILLING_ENVIRONMENT:'PROD',BILLING_PROD_MANUAL_ENABLED:'true',BILLING_PROD_TEST_VERIFIED:'true',BILLING_PROD_SHEET_ID:'BILL-PROD-SYNTHETIC',CRM_PRODUCTION_SHEET_ID:'CRM-PROD-SYNTHETIC',BILLING_PROD_OWNER:owner,BILLING_PROD_CRM_TITLE:'CUSTOM SYNTHETIC PROD CRM',BILLING_PROD_ARCHIVE_FOLDER_ID:'SYNTHETIC-PROD-ARCHIVE',BILLING_PROD_EARLIEST_ISSUE_DATE:'2027-01-01',BILLING_TEST_CASH_OPENING_SETUP_ENABLED:'true'});
 const writes=s.writes;assert.throws(()=>s.api.cashOpeningSetup());
 for(const method of ['accounting.recordCashVatOpening','accounting.cashVatOpeningProposal','accounting.approveCashVatOpening','accounting.cashVatOpeningStatus','accounting.recordCashVatOpeningSettlement','accounting.recordCashVatOpeningAllocation','accounting.cashVatOpeningSettlementProposals','accounting.approveCashVatOpeningSettlement'])assert.equal(s.rpc(method,{}).ok,false);
 assert.equal(s.writes,writes);assert.deepEqual(s.books.get('BILL-PROD-SYNTHETIC'),target);
});

test('#232 source-independent opening JSON/CSV dry-run and canonical/CAMT bank previews are read-only and catch duplicates/mismatches',()=>{
 const s=setup();s.api.setup();
 for(const [key,fn] of [['BILLING_TEST_CASH_VAT_SETUP_ENABLED','cashVatSetup'],['BILLING_TEST_CASH_BANK_SETUP_ENABLED','cashBankSetup'],['BILLING_TEST_CASH_EXCEPTION_SETUP_ENABLED','cashExceptionSetup'],
  ['BILLING_TEST_CASH_PURCHASE_SETUP_ENABLED','cashPurchaseSetup'],['BILLING_TEST_PURCHASE_INTAKE_SETUP_ENABLED','purchaseIntakeSetup'],['BILLING_TEST_CASH_OPENING_SETUP_ENABLED','cashOpeningSetup']]){
   s.props[key]='true';s.api[fn]();
 }
 const put=(key,v)=>{const rs=s.books.get('BILL-TEST').sheets.find(x=>x.title==='Settings').rows,old=rs.find(x=>x[0]===key);if(old)old[1]=JSON.stringify(v);else rs.push([key,JSON.stringify(v),1,'2027-01-31T10:00:00Z',owner]);};
 const journal_accounts=Object.fromEntries(['receivables','sales_income','deferred_output_vat','output_vat','bank_clearing'].map(r=>[r,'TEST-'+r]));
 const purchase_accounts=Object.fromEntries(['expense','payables','deferred_input_vat','deductible_input_vat'].map(r=>[r,'TEST-'+r]));
 const policy={basis:'CASH',preview_enabled:true,eligibility_verified:true,consistent_sales_and_purchases:true,statutory_calendar_turnover_cents:10000,eligibility_year:'2027',transition_date:'2027-01-01',
   journal_test_enabled:true,journal_bank_test_enabled:true,journal_exception_test_enabled:true,purchase_journal_test_enabled:true,opening_register_test_enabled:true,opening_fiscal_year_start:'2027-01-01',
   opening_import_preview_test_enabled:true,bank_import_preview_test_enabled:true,journal_chart_verified:true,journal_chart_id:'SYNTHETIC-PREVIEW-CHART',journal_accounts,purchase_accounts,
   journal_chart_accounts:[...Object.values(journal_accounts),...Object.values(purchase_accounts),'TEST-BANK','TEST-EQUITY'].map(code=>({code})),journal_bank_accounts:{'SYNTHETIC-BANK':'TEST-BANK'},
   opening_balance_sheet_accounts:{[journal_accounts.receivables]:'ASSET',[purchase_accounts.payables]:'LIABILITY',[journal_accounts.deferred_output_vat]:'LIABILITY',[purchase_accounts.deferred_input_vat]:'ASSET',[journal_accounts.output_vat]:'LIABILITY',[purchase_accounts.deductible_input_vat]:'ASSET',[journal_accounts.bank_clearing]:'ASSET','TEST-BANK':'ASSET','TEST-EQUITY':'EQUITY'},
   journal_periods:[{period_id:'2027-01',status:'OPEN'}]};
 put('accounting_sales_v1',{basis:'CASH'});put('accounting_cash_policy_v1',policy);put('purchase_intake_v1',{test_enabled:true});
 const config=s.ok('accounting.journalConfig',{});assert.equal(config.cash_opening_import_preview_test_only,true);assert.equal(config.cash_bank_import_preview_test_only,true);
 const fixtureText=name=>fs.readFileSync(path.join(__dirname,'fixtures/billing/import-preview',name),'utf8'),digest=x=>crypto.createHash('sha256').update(x).digest('hex');
 const openingText=fixtureText('opening-source.json'),json={format:'JSON',text:openingText,expected_sha256:{opening_json:digest(openingText)}};
 const csvText={metadata_json:fixtureText('opening-metadata.json'),trial_csv:fixtureText('opening-trial.csv'),open_items_csv:fixtureText('opening-items.csv'),bank_balances_csv:fixtureText('opening-banks.csv')};
 const csv={format:'CSV_BUNDLE',delimiter:';',...csvText,expected_sha256:Object.fromEntries(Object.entries(csvText).map(([k,v])=>[k,digest(v)]))};
 const writes=s.writes,snapshot=s.snapshot(),a=s.ok('accounting.previewCashVatOpeningImport',json),b=s.ok('accounting.previewCashVatOpeningImport',csv);
 assert.equal(a.source_hash,b.source_hash);assert.deepEqual(a.source,b.source);assert.equal(a.summary.trial_debit_cents,28530);assert.equal(a.summary.open_receivables_cents,7530);assert.equal(a.summary.open_payables_cents,7530);assert.equal(a.summary.bank_opening_cents,20000);
 assert.equal(a.can_record,true);assert.equal(a.can_apply,false);assert.equal(a.production_posting,false);assert.equal(s.writes,writes);assert.deepEqual(s.snapshot(),snapshot);
 assert.equal(s.rpc('accounting.previewCashVatOpeningImport',{...json,expected_sha256:{opening_json:'0'.repeat(64)}}).ok,false);
 assert.equal(s.rpc('accounting.previewCashVatOpeningImport',{format:'JSON',text:openingText.replace('"cutover_date": "2027-01-01"','"cutover_date":"2027-01-01","cutover_date":"2027-01-02"')}).ok,false);
 assert.equal(s.rpc('accounting.previewCashVatOpeningImport',{...csv,trial_csv:csv.trial_csv.replace('debit_cents;credit_cents','debit_cents;debit_cents'),expected_sha256:undefined}).ok,false);
 assert.equal(s.rpc('accounting.previewCashVatOpeningImport',{...csv,trial_csv:csv.trial_csv.replace('7530','75,30'),expected_sha256:undefined}).ok,false);
 assert.equal(s.rpc('accounting.previewCashVatOpeningImport',{...csv,expected_sha256:{trial_csv:digest(csv.trial_csv)}}).ok,false);
 assert.equal(s.writes,writes);
 const review={confirm_review:true,review_reason:'Synthetic dry-run review'};
 assert.equal(s.rpc('accounting.recordCashVatOpening',{source:a.source,expected_source_hash:'0'.repeat(64),...review}).error.code,'CONFLICT');
 s.ok('accounting.recordCashVatOpening',{source:a.source,expected_source_hash:a.source_hash,...review});
 const duplicate=s.ok('accounting.previewCashVatOpeningImport',csv);assert.equal(duplicate.duplicate,true);
 const changed=clone(a.source);changed.closing_evidence_sha256=digest('synthetic changed close');
 const changedPreview=s.ok('accounting.previewCashVatOpeningImport',{format:'JSON',text:JSON.stringify(changed)});
 assert.equal(changedPreview.can_record,false);assert.ok(changedPreview.blockers.includes('EXISTING_OPENING_DIFFERENT_SOURCE'));
 // Existing synthetic sale import and linked intake/AP payment prove exact
 // duplicate identities across lanes without importing any preview rows.
 s.ok('payments.import',{source:'SYNTHETIC',batch_id:'SYNTHETIC-PREVIEW-IN',transactions:[{external_account_key:'SYNTHETIC-BANK',external_transaction_id:'SYNTHETIC-BANK-IN',amount_cents:5020,booking_date:'2027-01-02',reference:'12345'}]});
 const proof=id=>({evidence_id:'SYNTHETIC-'+id,evidence_sha256:digest('synthetic '+id)});
 const supplier={supplier_legal_key:'SYNTHETIC-PREVIEW-SUPPLIER',supplier_country:'FI',supplier_identity_verified:true,document_number:'SYNTHETIC-PREVIEW-AP-DOC',document_kind:'INVOICE',document_date:'2027-01-03',performance_date:'2027-01-03',currency:'EUR',gross_cents:12550,supplier_vat_cents:2550,reverse_charge:false,deduction:'FULL',ordinary:true,tax_lines:[{gross_cents:12550,supplier_vat_cents:2550,vat_bps:2550}]};
 const docProof=proof('PREVIEW-ORIGINAL'),stage=s.ok('accounting.recordPurchaseIntake',{source:supplier,evidence:{channel:'ORIGINAL',...docProof},...review});
 const payment={source:'SYNTHETIC',external_account_key:'SYNTHETIC-BANK',external_transaction_id:'SYNTHETIC-BANK-OUT',amount_cents:2510,booking_date:'2027-01-03',value_date:'2027-01-03',reference:'SYNTHETIC-AP-REF',...proof('PREVIEW-AP-BANK')};
 s.ok('accounting.matchPurchaseIntakeBank',{intake_id:stage.intake.intake_id,bank:payment,...review});
 const ap=s.ok('accounting.recordCashVatPurchase',{source:{document_kind:'INVOICE',supplier_key:supplier.supplier_legal_key,document_number:supplier.document_number,...docProof,invoice_date:supplier.document_date,performance_date:supplier.performance_date,gross_cents:12550,vat_cents:2550,currency:'EUR',domestic:true,ordinary:true,fully_deductible:true,tax_code:'FI_STANDARD',vat_bps:2550},...review});
 s.ok('accounting.recordCashVatPurchasePayment',{purchase_id:ap.purchase.purchase_id,payment,...review});
 const bankText=fixtureText('bank-statement.csv'),xmlText=fixtureText('bank-statement.camt053.xml'),statement=JSON.parse(fixtureText('bank-statement-metadata.json'));
 const bankArgs={format:'CSV',text:bankText,delimiter:';',statement,expected_sha256:digest(bankText)},xmlArgs={format:'CAMT053',text:xmlText,expected_sha256:digest(xmlText)};
 const before=s.snapshot(),beforeWrites=s.writes,x=s.ok('accounting.previewCashVatBankStatement',bankArgs),y=s.ok('accounting.previewCashVatBankStatement',xmlArgs);
 assert.equal(x.statement_hash,y.statement_hash);assert.equal(x.balance_reconciled,true);assert.equal(x.movement_cents,3510);assert.equal(x.duplicate_count,2);assert.equal(x.new_count,1);assert.equal(x.conflict_count,0);
 assert.equal(x.transactions[1].matches.length,2);assert.ok(x.transactions.slice(0,2).every(t=>t.review_reasons.includes('EXISTING_SOURCE_POSTING_REVIEW')&&t.matches.every(m=>m.posting_entry_present===false)));assert.ok(x.transactions[2].review_reasons.includes('BOOKING_VALUE_DATE_REVIEW'));assert.ok(x.transactions[2].review_reasons.includes('UNMATCHED_REFERENCE_REVIEW'));assert.equal(x.can_apply,false);
 const mismatch=s.ok('accounting.previewCashVatBankStatement',{...bankArgs,statement:{...statement,closing_balance_cents:23511}});
 assert.equal(mismatch.balance_difference_cents,1);assert.ok(mismatch.blockers.includes('STATEMENT_BALANCE_MISMATCH'));assert.equal(mismatch.ready_for_owner_review,false);
 const conflict=s.ok('accounting.previewCashVatBankStatement',{...bankArgs,text:bankText.replace(';5020;',';5021;'),expected_sha256:undefined,statement:{...statement,closing_balance_cents:23511}});
 assert.equal(conflict.balance_reconciled,true);assert.equal(conflict.conflict_count,1);assert.ok(conflict.blockers.includes('BANK_SOURCE_CONFLICT'));
 assert.equal(s.rpc('accounting.previewCashVatBankStatement',{...bankArgs,expected_sha256:'0'.repeat(64)}).ok,false);
 assert.equal(s.rpc('accounting.previewCashVatBankStatement',{format:'CAMT053',text:xmlText.replace('<Document','<!DOCTYPE x [<!ENTITY x SYSTEM "file:///test">]><Document')}).ok,false);
 assert.equal(s.rpc('accounting.previewCashVatBankStatement',{format:'CAMT053',text:xmlText.replace('<Othr><Id>SYNTHETIC-BANK</Id></Othr>','<IBAN>FI00000000000000</IBAN>')}).ok,false);
 assert.equal(s.rpc('accounting.previewCashVatBankStatement',{format:'CAMT053',text:xmlText.replace('</TxDtls>','</TxDtls><TxDtls/>')}).ok,false);
 assert.equal(s.rpc('accounting.previewCashVatBankStatement',{format:'CAMT053',text:xmlText.replace('SYNTHETIC-BANK-OUT','SYNTHETIC-BANK-IN')}).ok,false);
 assert.equal(s.writes,beforeWrites);assert.deepEqual(s.snapshot(),before);
 assert.ok(s.mutations.every(id=>id==='BILL-TEST'));assert.ok(!s.reads.includes('PROD-NEVER-OPEN'));
});

test('#232 dry-run opening and bank import previews denied in synthetic PROD before any write',()=>{
 const s=setup();s.api.setup();const initial=s.snapshot(),target=clone(initial);target.title='SUPPILO BILLING PROD';s.books.set('BILL-PROD-SYNTHETIC',target);
 s.books.set('CRM-PROD-SYNTHETIC',{title:'CUSTOM SYNTHETIC PROD CRM',sheets:clone(s.crmBefore)});
 Object.assign(s.props,{BILLING_ENVIRONMENT:'PROD',BILLING_PROD_MANUAL_ENABLED:'true',BILLING_PROD_TEST_VERIFIED:'true',BILLING_PROD_SHEET_ID:'BILL-PROD-SYNTHETIC',CRM_PRODUCTION_SHEET_ID:'CRM-PROD-SYNTHETIC',BILLING_PROD_OWNER:owner,BILLING_PROD_CRM_TITLE:'CUSTOM SYNTHETIC PROD CRM',BILLING_PROD_ARCHIVE_FOLDER_ID:'SYNTHETIC-PROD-ARCHIVE',BILLING_PROD_EARLIEST_ISSUE_DATE:'2027-01-01'});
 const writes=s.writes;for(const method of ['accounting.previewCashVatOpeningImport','accounting.previewCashVatBankStatement'])assert.equal(s.rpc(method,{}).ok,false);
 assert.equal(s.writes,writes);assert.deepEqual(s.books.get('BILL-PROD-SYNTHETIC'),target);
});
