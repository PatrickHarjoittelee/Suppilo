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
    // Each RPC may perform multiple Sheet reads. Space the manual synthetic
    // calls (outside locks) to avoid a 60/minute/user burst. Fifteen calls
    // spend ~128s waiting; other users' traffic may still require recovery.
    if(typeof Utilities.sleep==='function')Utilities.sleep(8500);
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


// A narrow recovery/verification for a completed journal chain whose final
// reads or duplicate check were interrupted, e.g. by Sheets rate limits.
// It never calls createDraft, issue, creditDraft or generates a UUID.
function recoverBillingJournalSmokeTest_(){
  const cfg=billingConfig_(),actor=Session.getActiveUser().getEmail().toLowerCase();
  if(cfg.mode!=='TEST'||actor!==cfg.owner)billingFail_('FORBIDDEN','Vain testinomistaja');
  const env=billingEnvironment_(cfg,actor),props=PropertiesService.getScriptProperties();
  const check=(c,label)=>{if(!c)billingFail_('CONFIG_MISMATCH','Kirjanpitotestin palautus keskeytyi: '+label);};
  const canonical=BillingCore_.canonical;
  let closed=false;
  const gate=(t,enabled)=>{
    const g=t.Settings.find(r=>r.key==='accounting_journal_test_enabled');
    if(!g){check(!enabled,'TEST-kirjauslippu puuttuu');return;}
    if(g.value_json!==enabled){g.value_json=enabled;g.version++;g.updated_at=env.now();g.updated_by=actor;env.commit(t);}
  };
  try{
    const plan=JSON.parse(props.getProperty('BILLING_TEST_JOURNAL_SMOKE_PLAN')||'null');
    const names=['draft','prepare','issue','partialDraft','partialIssue','fullDraft','fullIssue','originalPost','partialPost','fullPost','duplicatePost'];
    check(plan?.schema_version===1&&/^\d{4}-\d{2}-\d{2}$/.test(plan.day)&&names.every(k=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(plan.ids?.[k]||''))&&new Set(names.map(k=>plan.ids[k])).size===names.length,'tallennettu suunnitelma');
    const steps={draft:'invoices.createDraft',prepare:'invoices.updateDraft',issue:'invoices.issue',
      partialDraft:'invoices.creditDraft',partialIssue:'invoices.issue',fullDraft:'invoices.creditDraft',fullIssue:'invoices.issue',
      originalPost:'accounting.approveSalesProposal',partialPost:'accounting.approveSalesProposal',fullPost:'accounting.approveSalesProposal'};
    const verify=(t)=>{
      check(Array.isArray(t.JournalEntries),'testipääkirja');
      const o=Object.fromEntries(Object.keys(steps).map(k=>[k,t.Operations.find(x=>x.request_id===plan.ids[k])]));
      check(Object.keys(steps).every(k=>o[k]?.method===steps[k]&&o[k].state==='COMMITTED'&&o[k].actor_id===actor),'kaikki alkuperäiset testiaskeleet on kirjattu');
      const ids=['issue','partialIssue','fullIssue'].map(k=>o[k].entity_id);
      check(new Set(ids).size===3&&o.draft.entity_id===ids[0]&&o.prepare.entity_id===ids[0]&&o.partialDraft.entity_id===ids[1]&&o.fullDraft.entity_id===ids[2],'testilaskujen lähdetunnisteet');
      const inv=ids.map(id=>t.Invoices.find(i=>i.invoice_id===id));
      const money=[[10000,2550,12550],[-4000,-1020,-5020],[-6000,-1530,-7530]];
      check(inv.every((i,n)=>i?.state==='ISSUED'&&i.kind===(n?'CREDIT':'INVOICE')&&i.invoice_number.startsWith('TEST-')&&i.account_id==='ID99990001'&&i.issue_date===plan.day&&[i.net_cents,i.vat_cents,i.gross_cents].every((v,k)=>v===money[n][k])),'testilaskut ja hyvitykset');
      check(ids.slice(1).every(id=>t.CreditNotes.some(c=>c.credit_invoice_id===id&&c.original_invoice_id===ids[0])),'hyvitysten alkuperä');
      const journal=ids.map(id=>t.JournalEntries.filter(j=>j.source_invoice_id===id));
      check(journal.every(a=>a.length===1),'täsmälleen yksi kirjaus per lasku');
      const j=journal.map(a=>a[0]);
      const checkLine=(entry,role,amount)=>entry.proposal_json.lines.filter(l=>l.role===role).reduce((n,l)=>n+l.credit_cents-l.debit_cents,0)===amount;
      check(j.every((entry,n)=>entry.status==='POSTED_TEST'&&entry.source_hash===inv[n].immutable_hash&&entry.source_key==='sales_invoice:'+ids[n]&&entry.total_debit_cents===entry.total_credit_cents&&entry.total_debit_cents===Math.abs(money[n][2])&&
        entry.proposal_json.period_id==='TEST-SMOKE-PERIOD'&&entry.accounting_date===plan.day&&checkLine(entry,'sales_income',money[n][0])&&checkLine(entry,'output_vat',money[n][1])&&checkLine(entry,'receivables',-money[n][2])&&
        o[['originalPost','partialPost','fullPost'][n]].entity_id===ids[n]&&o[['originalPost','partialPost','fullPost'][n]].result_json?.journal?.journal_id===entry.journal_id),'testipääkirjan lähteet ja ALV');
      check(!t.PaymentAllocations.some(a=>ids.includes(a.invoice_id)),'testilaskun saldo');
      const dup=t.Operations.find(x=>x.request_id===plan.ids.duplicatePost);
      if(dup)check(dup.state==='COMMITTED'&&dup.method==='accounting.approveSalesProposal'&&dup.entity_id===ids[0]&&dup.actor_id===actor&&dup.result_json?.duplicate===true&&dup.result_json?.journal?.journal_id===j[0].journal_id,'aiemman uusinnan tulos');
      return {ids,j,duplicate:dup};
    };
    // Verify earlier 100/40/10 test chain without replaying it or altering it.
    const prior=(t)=>{
      const raw=props.getProperty('BILLING_TEST_SMOKE_PLAN');if(!raw)return false;
      const p=JSON.parse(raw),op=k=>t.Operations.find(o=>o.request_id===p.ids?.[k]&&o.state==='COMMITTED');
      const orig=t.Invoices.find(i=>i.invoice_id===op('issue')?.entity_id),credit=t.Invoices.find(i=>i.invoice_id===op('creditIssue')?.entity_id);
      const pm=t.Payments.find(x=>x.payment_id===op('payment')?.result_json?.accepted?.[0]);
      check(orig?.state==='ISSUED'&&credit?.state==='ISSUED'&&orig.gross_cents===10000&&credit.gross_cents===-1000&&pm?.amount_cents===4000&&
        t.CreditNotes.some(c=>c.original_invoice_id===orig.invoice_id&&c.credit_invoice_id===credit.invoice_id)&&
        t.PaymentAllocations.filter(a=>a.invoice_id===orig.invoice_id).reduce((n,a)=>n+a.amount_cents,0)===4000&&
        op('export')?.result_json?.invoice_gross_cents===9000&&op('simulate')?.result_json?.state==='SIMULATED','aiempi 100/40/10 testiketju');
      return true;
    };
    const unchanged=t=>env.hash(canonical({
      ...Object.fromEntries(['Invoices','InvoiceRows','CreditNotes','Payments','PaymentAllocations','Dispatches','ExportBatches','JournalEntries','AuditLog'].map(n=>[n,t[n]])),
      operations:t.Operations.filter(o=>o.request_id!==plan.ids.duplicatePost),settings:t.Settings.filter(s=>s.key!=='accounting_journal_test_enabled')
    }));
    const first=env.lock(()=>{
      const a=env.crm.getCrmAccount('ID99990001');check(a?.yritys_nimi==='Synteettinen Asiakas Oy'&&a.y_tunnus==='TEST-ONLY','synteettinen asiakas');
      const t=env.load(),v=verify(t),oldChain=prior(t),snapshot=unchanged(t);
      if(!v.duplicate)gate(t,true);
      return {already:v.duplicate!=null,source:v.j[0],snapshot,oldChain};
    });
    if(!first.already){
      const params={invoice_id:first.source.source_invoice_id,accounting_date:plan.day,period_id:'TEST-SMOKE-PERIOD',
        fingerprint:first.source.proposal_fingerprint,confirm_post:true,review_reason:'Synthetic journal smoke accountant approval'};
      const response=billingRpc({api_version:1,method:'accounting.approveSalesProposal',params,request_id:plan.ids.duplicatePost});
      if(!response.ok)billingFail_(response.error.code,'Kirjanpitotestin uusinta keskeytyi ('+response.error.code+')');
      check(response.data.duplicate===true&&response.data.journal.journal_id===first.source.journal_id,'uusinta ei tuplakirjaa');
    }
    const result=env.lock(()=>{
      const t=env.load(),v=verify(t);check(v.duplicate&&unchanged(t)===first.snapshot,'vain uusintaoperaatio saa muuttua');
      check(prior(t)===first.oldChain,'aiempi testiketju säilyi');
      gate(t,false);closed=true;
      return {test_only:true,recovered:true,journal_entries:3,net_sales_cents:[10000,6000,0],output_vat_cents:[2550,1530,0],duplicate_post_blocked:true,unrelated_chain_unchanged:true,prior_smoke_verified:first.oldChain,journal_gate_disabled:true};
    });
    console.log(JSON.stringify(result));return result;
  }finally{
    // On a quota denial this may also fail. Wrapper still disarms; the same
    // recovery can be re-armed after the quota window without any new invoice.
    if(!closed)env.lock(()=>gate(env.load(),false));
  }
}
function recoverBillingJournalSmokeTest(){
  const props=PropertiesService.getScriptProperties(),actor=Session.getActiveUser().getEmail(),owner=props.getProperty('BILLING_TEST_OWNER');
  if(!actor||!owner||actor.toLowerCase()!==owner.toLowerCase()||props.getProperty('BILLING_ENVIRONMENT')!=='TEST')billingFail_('FORBIDDEN','Vain testinomistaja');
  if(props.getProperty('BILLING_TEST_JOURNAL_RECOVERY_ENABLED')!=='true')billingFail_('CONFIG_MISMATCH','Manuaalista palautusta ei ole sallittu');
  try{return recoverBillingJournalSmokeTest_();}finally{props.setProperty('BILLING_TEST_JOURNAL_RECOVERY_ENABLED','false');}
}

// A private owner HtmlService check page and synthetic layout editor for TEST. Do not
// deploy publicly; identity comes from the authenticated Google session.
function doGet(){
  const cfg=billingConfig_(),actor=Session.getActiveUser().getEmail().toLowerCase();
  if(!actor||actor!==cfg.owner)billingFail_('FORBIDDEN','Vain omistaja');
  if(cfg.mode==='PROD'){
    if(PropertiesService.getScriptProperties().getProperty('BILLING_PROD_SETUP_ENABLED')==='true')billingFail_('CONFIG_MISMATCH','Tuotannon alustus käynnissä');
    return HtmlService.createTemplateFromFile('SalesConsole').evaluate().setTitle('Suppilo – Myyntilaskut');
  }
  if(['BILLING_TEST_SMOKE_ENABLED','BILLING_TEST_JOURNAL_SMOKE_ENABLED','BILLING_TEST_JOURNAL_RECOVERY_ENABLED'].some(k=>PropertiesService.getScriptProperties().getProperty(k)==='true'))billingFail_('CONFIG_MISMATCH','Manuaalinen testiajo käynnissä');
  const cashPlan=PropertiesService.getScriptProperties().getProperty('BILLING_TEST_CASH_SMOKE_PLAN');
  if(cashPlan&&JSON.parse(cashPlan).status==='ACTIVE')billingFail_('CONFIG_MISMATCH','Cash ALV -testisuunnitelma on kesken');
  return HtmlService.createTemplateFromFile('SmokeConsole').evaluate().setTitle('Suppilo – TEST-laskutus');
}
function includeInvoiceTemplateEditor_(){
  return HtmlService.createHtmlOutputFromFile('InvoiceTemplateEditor').getContent();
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
