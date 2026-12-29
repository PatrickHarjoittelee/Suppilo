// Manual owner-only integration rehearsal in the predeclared isolated TEST
// workbooks. Never installed as a trigger or called from google.script.run.
function runBillingSmokeTest_(){
  const cfg=billingConfig_(),actor=Session.getActiveUser().getEmail().toLowerCase();
  if(cfg.mode!=='TEST'||actor!==cfg.owner)billingFail_('FORBIDDEN','Vain testinomistaja');
  setupBillingTest_();
  const env=billingEnvironment_(cfg,actor),props=PropertiesService.getScriptProperties(),key='BILLING_TEST_SMOKE_PLAN';
  const account='ID99990001',names=['product','contract','generate','prepare','issue','archive','simulate','payment','credit','creditIssue','export'];
  const check=(c,label)=>{if(!c)billingFail_('CONFIG_MISMATCH','Testin tarkistus epäonnistui: '+label);};
  const plan=env.lock(()=>{
    const a=env.crm.getCrmAccount(account);
    check(a?.yritys_nimi==='Synteettinen Asiakas Oy'&&a.y_tunnus==='TEST-ONLY','synteettinen asiakas');
    const stored=props.getProperty(key);
    if(stored){
      const p=JSON.parse(stored);
      check(p.schema_version===1&&names.every(k=>/^[0-9a-f-]{36}$/i.test(p.ids?.[k]||'')),'testisuunnitelman tunnukset');
      return p;
    }
    const t=env.load();
    check(['Invoices','Products','Contracts','Payments','ExportBatches'].every(n=>t[n].length===0),'tyhjä runtime ennen ensimmäistä ajoa');
    const p={schema_version:1,day:env.today(),ids:Object.fromEntries(names.map(k=>[k,env.uuid()]))};
    props.setProperty(key,JSON.stringify(p));
    return p;
  });
  const call=(method,params,step)=>{
    const r=billingRpc({api_version:1,method,params,request_id:step?plan.ids[step]:env.uuid()});
    // Error message contains no customer or provider content.
    if(!r.ok)billingFail_(r.error.code,'Testi keskeytyi: '+method+' ('+r.error.code+')');
    return r.data;
  };
  const date=new Date(plan.day+'T00:00:00Z'),next=new Date(date);next.setUTCDate(date.getUTCDate()+1);
  const product=call('products.save',{product:{sku:'TEST-SMOKE',name:'Synteettinen kuukausipalvelu',unit:'kk',unit_net_cents:7968,vat_bps:2550,tax_code:'FI_STANDARD'}},'product').product;
  call('contracts.save',{contract:{account_id:account,agreement_ref:'SYNTHETIC-SMOKE',status:'ACTIVE',start_on:plan.day},
    subscriptions:[{product_id:product.product_id,quantity_milli:1000,unit_net_cents:7968,discount_bps:0,vat_bps:2550,tax_code:'FI_STANDARD',cadence:'MONTHLY',
      anchor_day:date.getUTCDate(),anchor_eom:next.getUTCDate()===1,start_on:plan.day,status:'ACTIVE'}]},'contract');
  const generated=call('subscriptions.generateDue',{as_of:plan.day},'generate');
  check(generated.drafts.length===1,'yksi kausiluonnos');
  const draftId=generated.drafts[0].invoice_id;
  // Initial draft version is 1. Replay the exact expected_version, not current version.
  const prepared=call('invoices.updateDraft',{invoice_id:draftId,expected_version:1,patch:{recipient_snapshot_json:{email:'test@example.invalid'}}},'prepare');
  const issued=call('invoices.issue',{invoice_id:draftId,expected_version:prepared.version},'issue');
  check(issued.invoice.state==='ISSUED'&&issued.invoice.gross_cents===10000&&issued.invoice.invoice_number.startsWith('TEST-'),'vahvistettu 100 € testilasku');
  const pdf=call('pdf.archive',{invoice_id:draftId},'archive');
  const dir=DriveApp.getFolderById(props.getProperty('BILLING_TEST_ARCHIVE_FOLDER_ID'));
  check(dir.getName()==='SUPPILO BILLING ARCHIVE TEST','arkiston nimi');
  const iterator=dir.getFilesByName('suppilo-TEST-'+plan.ids.archive+'.pdf');
  check(iterator.hasNext(),'PDF arkistossa');
  const file=iterator.next(),bytes=file.getBlob().getBytes();
  check(!iterator.hasNext()&&file.getId()===pdf.archive_id&&String.fromCharCode(...bytes.slice(0,5))==='%PDF-','PDF tiedosto');
  const pdfHash=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes).map(x=>(x&255).toString(16).padStart(2,'0')).join('');
  check(pdfHash===pdf.archive_hash,'PDF-tiiviste');
  const dispatch=call('dispatches.send',{invoice_id:draftId,expected_version:issued.version,channel:'EMAIL',recipient:{email:'test@example.invalid'},archive_hash:pdf.archive_hash,confirm_send:true},'simulate');
  check(dispatch.state==='SIMULATED'&&dispatch.sent_at==null,'vain simuloitu toimitus');
  const bank={external_account_key:'TEST-SMOKE',external_transaction_id:'TEST-SMOKE-40',amount_cents:4000,booking_date:plan.day,reference:issued.invoice.reference};
  const batch={source:'SYNTHETIC',batch_id:'TEST-SMOKE-BANK',transactions:[bank]};
  const payment=call('payments.import',batch,'payment');
  check(payment.accepted.length===1,'40 € suoritus');
  const repeated=call('payments.import',batch);
  check(repeated.accepted.length===0&&repeated.duplicates[0]===payment.accepted[0],'uusintatuonnin esto');
  const credit=call('invoices.creditDraft',{original_invoice_id:draftId,rows:[{original_row_id:issued.rows[0].row_id,quantity_milli:1000,unit_net_cents:797}],reason:'Synthetic smoke credit'},'credit');
  const credited=call('invoices.issue',{invoice_id:credit.invoice.invoice_id,expected_version:credit.version},'creditIssue');
  check(credited.invoice.gross_cents===-1000,'10 € hyvitys');
  const invoice=call('invoices.get',{invoice_id:draftId}),customer=call('account.summary',{account_id:account}),receivables=call('reskontra.summary',{});
  check(invoice.balance===5000&&customer.totals.open_cents===5000&&receivables.open_cents===5000,'50 € saldo koko ketjussa');
  const end=new Date(date);end.setUTCDate(date.getUTCDate()+7);
  const exported=call('exports.create',{period_start:plan.day,period_end_exclusive:end.toISOString().slice(0,10),format:'csv'},'export');
  check(exported.invoice_gross_cents===9000&&exported.allocated_cents===4000&&exported.invoice_gross_cents-exported.allocated_cents===invoice.balance,'CSV täsmäytys');
  const summary={test_only:true,invoice_cents:10000,payment_cents:4000,credit_cents:1000,balance_cents:5000,pdf_verified:true,dispatch_state:'SIMULATED',duplicate_import_blocked:true,export_verified:true};
  // This is the only value logged in the editor: no customer data or IDs.
  console.log(JSON.stringify(summary));
  return summary;
}

// The Apps Script editor hides names ending in underscore. This deliberately
// visible wrapper is usable only with the explicit one-shot owner TEST flag.
// A web view is disabled while armed; no trigger or public deployment.
function runBillingSmokeTest(){
  const props=PropertiesService.getScriptProperties(),owner=props.getProperty('BILLING_TEST_OWNER');
  const actor=Session.getActiveUser().getEmail();
  if(!actor||!owner||actor.toLowerCase()!==owner.toLowerCase())billingFail_('FORBIDDEN','Vain testinomistaja');
  if(props.getProperty('BILLING_TEST_SMOKE_ENABLED')!=='true')billingFail_('CONFIG_MISMATCH','Manuaalista testiajoa ei ole sallittu');
  try{return runBillingSmokeTest_();}finally{props.setProperty('BILLING_TEST_SMOKE_ENABLED','false');}
}


// Separate journal rehearsal. Creates its own synthetic ordinary sales invoice
// and two credits, never edits the earlier billing/payment/PDF smoke chain.
function runBillingJournalSmokeTest_(){
  const cfg=billingConfig_(),actor=Session.getActiveUser().getEmail().toLowerCase();
  if(cfg.mode!=='TEST'||actor!==cfg.owner)billingFail_('FORBIDDEN','Vain testinomistaja');
  const env=billingEnvironment_(cfg,actor),props=PropertiesService.getScriptProperties(),key='BILLING_TEST_JOURNAL_SMOKE_PLAN';
  const account='ID99990001',names=['draft','prepare','issue','partialDraft','partialIssue','fullDraft','fullIssue','originalPost','partialPost','fullPost','duplicatePost'];
  const check=(c,label)=>{if(!c)billingFail_('CONFIG_MISMATCH','Kirjanpitotestin tarkistus epäonnistui: '+label);};
  const canonical=BillingCore_.canonical;
  const plan=env.lock(()=>{
    const a=env.crm.getCrmAccount(account);
    check(a?.yritys_nimi==='Synteettinen Asiakas Oy'&&a.y_tunnus==='TEST-ONLY','synteettinen asiakas');
    const t=env.load();check(Array.isArray(t.JournalEntries),'TEST JournalEntries puuttuu; suorita erillinen TEST-siirtymä');
    const stored=props.getProperty(key);
    if(stored){
      const p=JSON.parse(stored);
      check(p.schema_version===1&&/^\d{4}-\d{2}-\d{2}$/.test(p.day)&&names.every(k=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(p.ids?.[k]||''))&&new Set(names.map(k=>p.ids[k])).size===names.length,'testisuunnitelman tunnukset');
      check(p.day===env.today(),'Jatka keskeytynyttä testiä samana testipäivänä; älä nollaa suunnitelmaa');
      return p;
    }
    const p={schema_version:1,day:env.today(),ids:Object.fromEntries(names.map(k=>[k,env.uuid()]))};
    props.setProperty(key,JSON.stringify(p));return p;
  });
  const start=plan.day.slice(0,7)+'-01',end=new Date(start+'T00:00:00Z');end.setUTCMonth(end.getUTCMonth()+1);
  const chart={enabled:true,mapping_verified:true,chart_id:'TEST-JOURNAL-SMOKE',fiscal_year_id:'TEST-'+plan.day.slice(0,4),
    accounts:{receivables:'TEST-AR',sales_income:'TEST-SALES',output_vat:'TEST-VAT'},
    periods:[{period_id:'TEST-SMOKE-PERIOD',starts_on:start,ends_before:end.toISOString().slice(0,10),status:'OPEN'}]};
  const setGate=enabled=>env.lock(()=>{
    const t=env.load();check(Array.isArray(t.JournalEntries),'TEST JournalEntries');
    const old=t.Settings.find(r=>r.key==='accounting_sales_v1');
    // Never override a configured chart. All test settings are synthetic and exact.
    if(old)check(canonical(old.value_json)===canonical(chart),'eri tilikartta on jo käytössä');
    else if(enabled)t.Settings.push({key:'accounting_sales_v1',value_json:chart,version:1,updated_at:env.now(),updated_by:actor});
    let gate=t.Settings.find(r=>r.key==='accounting_journal_test_enabled');
    if(!gate&&enabled){gate={key:'accounting_journal_test_enabled',value_json:true,version:1,updated_at:env.now(),updated_by:actor};t.Settings.push(gate);}
    else if(gate&&gate.value_json!==enabled){gate.value_json=enabled;gate.version++;gate.updated_at=env.now();gate.updated_by=actor;}
    env.commit(t);
  });
  const call=(method,params,step)=>{
    const r=billingRpc({api_version:1,method,params,request_id:step?plan.ids[step]:env.uuid()});
    if(!r.ok)billingFail_(r.error.code,'Kirjanpitotesti keskeytyi: '+method+' ('+r.error.code+')');
    return r.data;
  };
  const unrelated=()=>env.lock(()=>{
    const t=env.load(),ours=new Set(t.Operations.filter(o=>['draft','partialDraft','fullDraft'].some(k=>o.request_id===plan.ids[k])).map(o=>o.entity_id));
    return env.hash(canonical({invoices:t.Invoices.filter(i=>!ours.has(i.invoice_id)),rows:t.InvoiceRows.filter(r=>!ours.has(r.invoice_id)),
      credits:t.CreditNotes.filter(c=>!ours.has(c.credit_invoice_id)),payments:t.Payments,allocations:t.PaymentAllocations,dispatches:t.Dispatches,exportBatches:t.ExportBatches,
      journals:t.JournalEntries.filter(j=>!ours.has(j.source_invoice_id))}));
  });
  const before=unrelated();
  let configured=false;
  try{
    // Mark before committing so a lost response still triggers disarming.
    configured=true;setGate(true);
    const line={description:'Synteettinen kirjanpitotesti',unit:'kpl',quantity_milli:1000,unit_net_cents:10000,discount_bps:0,vat_bps:2550,tax_code:'FI_STANDARD'};
    const d=call('invoices.createDraft',{account_id:account,currency:'EUR',rows:[line]},'draft');
    const prepared=call('invoices.updateDraft',{invoice_id:d.invoice.invoice_id,expected_version:d.version,patch:{service_from:plan.day}},'prepare');
    const issued=call('invoices.issue',{invoice_id:d.invoice.invoice_id,expected_version:prepared.version},'issue');
    check(issued.invoice.state==='ISSUED'&&issued.invoice.gross_cents===12550&&issued.invoice.invoice_number.startsWith('TEST-'),'125,50 € myyntilasku');
    const credit=(amount,draftStep,issueStep)=>{
      const draft=call('invoices.creditDraft',{original_invoice_id:issued.invoice.invoice_id,rows:[{original_row_id:issued.rows[0].row_id,quantity_milli:1000,unit_net_cents:amount}],reason:'Synthetic journal smoke credit'},draftStep);
      return call('invoices.issue',{invoice_id:draft.invoice.invoice_id,expected_version:draft.version},issueStep);
    };
    const preparePost=i=>{
      const params={invoice_id:i.invoice.invoice_id,accounting_date:plan.day,period_id:'TEST-SMOKE-PERIOD'};
      const p=call('accounting.salesProposal',params);
      check(p.ledger_posted===false&&p.approval_required&&p.total_credit_cents===p.total_debit_cents,'tasapainoinen TEST-ehdotus');
      return {...params,fingerprint:p.fingerprint,confirm_post:true,review_reason:'Synthetic journal smoke accountant approval'};
    };
    const post=(p,step)=>call('accounting.approveSalesProposal',p,step);
    const persisted=(ids,expectedSales,expectedVat)=>env.lock(()=>{
      const t=env.load(),journals=t.JournalEntries.filter(j=>ids.includes(j.source_invoice_id));
      check(journals.length===ids.length&&new Set(journals.map(j=>j.source_key)).size===ids.length&&journals.every(j=>j.status==='POSTED_TEST'&&j.total_debit_cents===j.total_credit_cents),'pääkirjan rivit ja yksilöllisyys');
      const balance=role=>journals.flatMap(j=>j.proposal_json.lines).filter(l=>l.role===role).reduce((n,l)=>n+l.credit_cents-l.debit_cents,0);
      check(balance('sales_income')===expectedSales&&balance('output_vat')===expectedVat,'myynti ja ALV');
    });
    const first=preparePost(issued),original=post(first,'originalPost');
    persisted([issued.invoice.invoice_id],10000,2550);
    const partial=credit(4000,'partialDraft','partialIssue');
    check(partial.invoice.gross_cents===-5020,'40 % osahyvitys');
    post(preparePost(partial),'partialPost');
    persisted([issued.invoice.invoice_id,partial.invoice.invoice_id],6000,1530);
    const full=credit(6000,'fullDraft','fullIssue');
    check(full.invoice.gross_cents===-7530,'loput 60 % hyvityksestä');
    post(preparePost(full),'fullPost');
    const repeated=post(first,'duplicatePost');
    check(repeated.duplicate===true&&repeated.journal.journal_id===original.journal.journal_id,'toinen pyyntötunniste ei tuplakirjaa');
    persisted([issued.invoice.invoice_id,partial.invoice.invoice_id,full.invoice.invoice_id],0,0);
    check(call('invoices.get',{invoice_id:issued.invoice.invoice_id}).balance===0,'täysin hyvitetyn laskun saldo');
    check(unrelated()===before,'aiempi testiketju säilyi muuttumattomana');
    const result={test_only:true,journal_entries:3,net_sales_cents:[10000,6000,0],output_vat_cents:[2550,1530,0],duplicate_post_blocked:true,unrelated_chain_unchanged:true};
    console.log(JSON.stringify(result));return result;
  }finally{if(configured)setGate(false);}
}

// Explicit independent one-shot guard. This is never installed as a trigger.
function runBillingJournalSmokeTest(){
  const props=PropertiesService.getScriptProperties(),actor=Session.getActiveUser().getEmail(),owner=props.getProperty('BILLING_TEST_OWNER');
  if(!actor||!owner||actor.toLowerCase()!==owner.toLowerCase()||props.getProperty('BILLING_ENVIRONMENT')!=='TEST')billingFail_('FORBIDDEN','Vain testinomistaja');
  if(props.getProperty('BILLING_TEST_JOURNAL_SMOKE_ENABLED')!=='true')billingFail_('CONFIG_MISMATCH','Manuaalista kirjanpitotestiä ei ole sallittu');
  try{return runBillingJournalSmokeTest_();}finally{props.setProperty('BILLING_TEST_JOURNAL_SMOKE_ENABLED','false');}
}

// A read-only private HtmlService check page for this TEST project. Do not
// deploy publicly; identity comes from the authenticated Google session.
function doGet(){
  const cfg=billingConfig_(),actor=Session.getActiveUser().getEmail().toLowerCase();
  if(!actor||actor!==cfg.owner)billingFail_('FORBIDDEN','Vain omistaja');
  if(cfg.mode==='PROD'){
    if(PropertiesService.getScriptProperties().getProperty('BILLING_PROD_SETUP_ENABLED')==='true')billingFail_('CONFIG_MISMATCH','Tuotannon alustus käynnissä');
    return HtmlService.createTemplateFromFile('SalesConsole').evaluate().setTitle('Suppilo – Myyntilaskut');
  }
  if(['BILLING_TEST_SMOKE_ENABLED','BILLING_TEST_JOURNAL_SMOKE_ENABLED'].some(k=>PropertiesService.getScriptProperties().getProperty(k)==='true'))billingFail_('CONFIG_MISMATCH','Manuaalinen testiajo käynnissä');
  return HtmlService.createTemplateFromFile('SmokeConsole').evaluate().setTitle('Suppilo – TEST-laskutus');
}
function includeBillingClient_(){
  return HtmlService.createHtmlOutputFromFile('BillingClient').getContent();
}

// Editor-only one-shot permit, disabled before web deployment.
function setupBillingProduction(){
  const props=PropertiesService.getScriptProperties(),actor=Session.getActiveUser().getEmail(),owner=props.getProperty('BILLING_PROD_OWNER');
  if(!actor||!owner||actor.toLowerCase()!==owner.toLowerCase()||props.getProperty('BILLING_ENVIRONMENT')!=='PROD')billingFail_('FORBIDDEN','Vain tuotannon omistaja');
  if(props.getProperty('BILLING_PROD_SETUP_ENABLED')!=='true')billingFail_('CONFIG_MISMATCH','Manuaalista alustusta ei ole sallittu');
  try{return setupBillingProduction_();}finally{props.setProperty('BILLING_PROD_SETUP_ENABLED','false');}
}
