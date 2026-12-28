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
  let actor=owner, now=day, held=false, writes=0, failAt=Infinity, failAfter=false, archives=0;
  let props={BILLING_ENVIRONMENT:'TEST',BILLING_DELIVERY_ENABLED:'false',BILLING_TEST_SHEET_ID:'BILL-TEST',BILLING_TEST_CRM_ID:'CRM-TEST',CRM_PRODUCTION_SHEET_ID:'PROD-NEVER-OPEN',BILLING_TEST_OWNER:owner,BILLING_TEST_ARCHIVE_FOLDER_ID:'TEST-ARCHIVE'};
  const originals=fakeCrm();
  const books=new Map([['BILL-TEST',{title:'SUPPILO BILLING TEST',sheets:[makeSheet('Sheet1',1)]}],['CRM-TEST',{title:'SUPPILO CRM SYNTHETIC TEST',sheets:originals}]]);
  const reads=[], mutations=[], files=new Map();
  function book(id){reads.push(id);assert.notEqual(id,'PROD-NEVER-OPEN','production ID must never be opened');assert.ok(books.has(id),'only synthetic workbooks exist');return books.get(id);}
  function metadata(id){const b=book(id);return {spreadsheetId:id,properties:{title:b.title},sheets:b.sheets.map(({rows,...properties})=>({properties:clone(properties)}))};}
  function values(id,query){const b=book(id),name=query.match(/^'([^']+)'/)?.[1]||query.split('!')[0];const s=b.sheets.find(x=>x.title===name);assert.ok(s,'missing sheet '+name);return {range:query,values:matrixRows(s.rows)};}
  function batch(data,id){
    assert.equal(id,'BILL-TEST','CRM and production are read-only');assert.ok(held,'every storage mutation must hold script lock');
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
    if(writes===failAt&&failAfter)throw Error('emulated response lost after atomic commit');
    return {replies:[]};
  }
  class FixedDate extends Date{constructor(...a){super(...(a.length?a:[now+'T10:00:00Z']));}static now(){return new Date(now+'T10:00:00Z').valueOf();}}
  const enumeration=list=>{let i=0;return {hasNext:()=>i<list.length,next:()=>list[i++]};};
  const digest=bytes=>Array.from(crypto.createHash('sha256').update(typeof bytes==='string'?bytes:Buffer.from(bytes)).digest());
  const mockFolder={getName:()=> 'SUPPILO BILLING ARCHIVE TEST',getFilesByName:name=>enumeration([...files.values()].filter(f=>f.name===name)),createFile:blob=>{
    assert.equal(held,false,'archive I/O must be outside script lock');
    assert.match(blob.name,/^suppilo-TEST-/);assert.match(blob.html,/TESTI/);
    const file={name:blob.name,html:blob.html,getId:()=>file.name,getBlob:()=>({getBytes:()=>Buffer.from(blob.html)})};
    files.set(blob.name,file);archives++;return file;
  }};
  const blob=html=>({html,name:'',getAs(type){assert.equal(type,'application/pdf');return this;},setName(n){this.name=n;return this;}});
  const context=vm.createContext({
    Date:FixedDate,
    Session:{getActiveUser:()=>({getEmail:()=>actor}),getEffectiveUser:()=>({getEmail:()=>actor})},
    PropertiesService:{getScriptProperties:()=>({getProperties:()=>clone(props),getProperty:k=>props[k]??null,setProperty:(k,v)=>props[k]=v})},
    LockService:{getScriptLock:()=>({tryLock:()=>{if(held)return false;held=true;return true;},releaseLock:()=>{assert.equal(held,true);held=false;}})},
    Sheets:{Spreadsheets:{get:(id)=>metadata(id),Values:{batchGet:(id,p)=>({valueRanges:p.ranges.map(q=>values(id,q))})},batchUpdate:batch}},
    Utilities:{getUuid:crypto.randomUUID,computeDigest:(_algorithm,s)=>digest(s),DigestAlgorithm:{SHA_256:'SHA_256'},Charset:{UTF_8:'UTF-8'},formatDate:()=>now,newBlob:html=>blob(html)},
    DriveApp:{getFolderById:id=>{assert.equal(id,'TEST-ARCHIVE');return mockFolder;}},
    GmailApp:{sendEmail:()=>assert.fail('no real mail')},MailApp:{sendEmail:()=>assert.fail('no real mail')}
  });
  const api=vm.runInContext(script+'\n;({rpc:billingRpc,setup:setupBillingTest_,read:billingReadTables_})',context);
  function rpc(method,params,request_id=crypto.randomUUID()){return clone(api.rpc({method,params,request_id,api_version:1}));}
  function ok(...args){const r=rpc(...args);assert.equal(r.ok,true,JSON.stringify(r));return r.data;}
  function tables(){return clone(api.read('BILL-TEST',metadata('BILL-TEST').sheets.map(s=>s.properties)));}
  function snapshot(){return clone(book('BILL-TEST'));}
  function restore(s){books.set('BILL-TEST',clone(s));}
  return {api,rpc,ok,tables,snapshot,restore,books,reads,mutations,get writes(){return writes;},get archives(){return archives;},files,actor:v=>actor=v,day:v=>now=v,props,hold:()=>held=true,release:()=>held=false,fail:(offset,after)=>{failAt=writes+offset;failAfter=after;},crmBefore:clone(originals)};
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
