// Editor-only, resumable owner TEST rehearsal. No triggers, real bank, email,
// production IDs or production deployment. Each phase has a separate one-shot
// permit; all mutating RPC request IDs are saved before first use.
const BILLING_CASH_SMOKE_KEY_='BILLING_TEST_CASH_SMOKE_PLAN';
const BILLING_CASH_SMOKE_STEPS_=['saleDraft','salePrepare','saleIssue','saleAccrual','salePayment','saleBank','saleAllocation','salePartialVerify',
  'lossEvidence','lossPost','recoveryEvidence','recoveryPost','saleFinalVerify','creditInvoiceDraft','creditInvoicePrepare','creditInvoiceIssue',
  'creditAccrual','creditDraft','creditIssue','creditPost','creditVerify','purchaseRecord','purchaseAccrual','purchasePayment','purchasePaymentPost',
  'purchasePartialVerify','purchaseReversal','purchaseReversalPost','purchaseVerify','duplicateSale','duplicatePurchase','finalVerify'];
const BILLING_CASH_SMOKE_TABLES_=['Invoices','InvoiceRows','CreditNotes','Payments','PaymentAllocations','Operations','AuditLog','Dispatches','ExportBatches',
  'JournalEntries','CashVatEntries','CashVatBankEntries','CashVatExceptionEvidence','CashVatPurchases','CashVatPurchaseEvents','CashVatPurchaseEntries'];
function billingCashSmokeCheck_(c,label){if(!c)billingFail_('CONFIG_MISMATCH','Cash TEST: '+label);}
function billingCashSmokeContext_(flag,work){
  const props=PropertiesService.getScriptProperties(),actor=(Session.getActiveUser().getEmail()||'').toLowerCase(),owner=(props.getProperty('BILLING_TEST_OWNER')||'').toLowerCase();
  if(!actor||!owner||actor!==owner||props.getProperty('BILLING_ENVIRONMENT')!=='TEST'||props.getProperty('BILLING_DELIVERY_ENABLED')!=='false')billingFail_('FORBIDDEN','Vain eristetyn TESTin omistaja');
  const leaseKey='BILLING_TEST_CASH_SMOKE_LEASE';
  const lease=billingLock_(()=>{
    if(props.getProperty(flag)!=='true')billingFail_('CONFIG_MISMATCH','Cash TEST -ajoa ei ole sallittu');
    props.setProperty(flag,'false');
    billingCashSmokeCheck_(!['BILLING_TEST_SMOKE_ENABLED','BILLING_TEST_JOURNAL_SMOKE_ENABLED','BILLING_TEST_JOURNAL_RECOVERY_ENABLED'].some(k=>props.getProperty(k)==='true'),'toinen manuaalinen TEST-ajo on sallittu');
    const prior=Number(props.getProperty(leaseKey)||0),now=Date.now();
    if(prior&&now-prior<420000)billingFail_('LOCK_TIMEOUT','Cash TEST -ajo on jo käynnissä; älä nollaa suunnitelmaa',true);
    props.setProperty(leaseKey,String(now));return String(now);
  });
  try{
    const cfg=billingConfig_();billingCashSmokeCheck_(cfg.mode==='TEST'&&cfg.owner===actor,'ympäristö');
    return work(props,billingEnvironment_(cfg,actor),actor);
  }finally{billingLock_(()=>{if(props.getProperty(leaseKey)===lease)props.setProperty(leaseKey,'false');});}
}
function billingCashSmokeSave_(props,plan){
  const raw=JSON.stringify(plan);billingCashSmokeCheck_(raw.length<8500,'suunnitelman koko');
  props.setProperty(BILLING_CASH_SMOKE_KEY_,raw);
}
function billingCashSmokePlan_(props,env,actor,create){
  const check=billingCashSmokeCheck_,canonical=BillingCore_.canonical;
  const raw=props.getProperty(BILLING_CASH_SMOKE_KEY_);
  if(raw){
    let p;try{p=JSON.parse(raw);}catch(_){check(false,'testisuunnitelman JSON');}
    check(p.schema_version===1&&/^\d{4}-\d{2}-\d{2}$/.test(p.day)&&Number.isSafeInteger(p.index)&&p.index>=0&&p.index<=BILLING_CASH_SMOKE_STEPS_.length&&
      BILLING_CASH_SMOKE_STEPS_.every(k=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(p.ids?.[k]||''))&&
      new Set(Object.values(p.ids)).size===BILLING_CASH_SMOKE_STEPS_.length&&['ACTIVE','COMPLETE','ABORTED'].includes(p.status)&&p.data&&p.baseline&&p.original&&p.active,'testisuunnitelma');
    return p;
  }
  check(create,'testisuunnitelma puuttuu');
  return env.lock(()=>{
    const a=env.crm.getCrmAccount('ID99990001');
    check(a?.yritys_nimi==='Synteettinen Asiakas Oy'&&a.y_tunnus==='TEST-ONLY','synteettinen asiakas');
    const t=env.load();check(BILLING_CASH_SMOKE_TABLES_.every(k=>Array.isArray(t[k])),'suorita kaikki erilliset TEST-siirtymät ensin');
    const keys=['accounting_sales_v1','accounting_cash_policy_v1'],original=Object.fromEntries(keys.map(k=>[k,t.Settings.find(r=>r.key===k)??null]));
    const old=original.accounting_sales_v1?.value_json;
    // The existing archived TEST invoice-basis smoke chart is the only
    // prior configuration this isolated rehearsal may temporarily override.
    check(!old||old.chart_id==='TEST-JOURNAL-SMOKE','toinen tilikartta on jo käytössä');
    check(!original.accounting_cash_policy_v1&&t.Settings.find(r=>r.key==='accounting_journal_test_enabled')?.value_json!==true,'toinen kirjanpitotesti on käynnissä');
    const day=env.today(),roles=['receivables','sales_income','deferred_output_vat','output_vat','bank_clearing'],
      apRoles=['expense','payables','deferred_input_vat','deductible_input_vat'];
    const journal_accounts=Object.fromEntries(roles.map(r=>[r,'TEST-CASH-'+r])),purchase_accounts=Object.fromEntries(apRoles.map(r=>[r,'TEST-CASH-'+r]));
    const chart=[...Object.values(journal_accounts),...Object.values(purchase_accounts),'TEST-CASH-BANK','TEST-CASH-LOSS'].map(code=>({code,active:true}));
    const policy={basis:'CASH',preview_enabled:true,eligibility_verified:true,consistent_sales_and_purchases:true,statutory_calendar_turnover_cents:10000000,
      eligibility_year:day.slice(0,4),transition_date:day,journal_test_enabled:true,journal_bank_test_enabled:true,journal_bank_required:true,
      journal_exception_test_enabled:true,purchase_journal_test_enabled:true,journal_chart_verified:true,journal_chart_id:'TEST-CASH-COMBINED-SMOKE',
      journal_accounts,purchase_accounts,journal_chart_accounts:chart,journal_bank_accounts:{'SYNTHETIC-CASH-SMOKE-BANK':'TEST-CASH-BANK'},
      journal_bad_debt_expense_account:'TEST-CASH-LOSS',journal_periods:[{period_id:day.slice(0,7),status:'OPEN'}]};
    const now=env.now(),values={accounting_sales_v1:{basis:'CASH'},accounting_cash_policy_v1:policy};
    const active=Object.fromEntries(keys.map(k=>[k,{key:k,value_json:values[k],version:(original[k]?.version??0)+1,updated_at:now,updated_by:actor}]));
    const baseline=Object.fromEntries(BILLING_CASH_SMOKE_TABLES_.map(k=>[k,{count:t[k].length,hash:env.hash(canonical(t[k]))}]));
    const settingsHash=env.hash(canonical(t.Settings.filter(r=>!keys.includes(r.key)&&r.key!=='next_invoice_number'))),initialNumber=t.Settings.find(r=>r.key==='next_invoice_number')?.value_json;
    check(Number.isSafeInteger(initialNumber),'TEST-laskunumerosarja');
    const p={schema_version:1,status:'ACTIVE',day,index:0,settingsHash,initialNumber,ids:Object.fromEntries(BILLING_CASH_SMOKE_STEPS_.map(k=>[k,env.uuid()])),data:{},original,active,baseline};
    billingCashSmokeSave_(props,p);return p;
  });
}
function billingCashSmokeConfig_(env,plan,restore){
  const canonical=BillingCore_.canonical,keys=Object.keys(plan.original),wanted=restore?plan.original:plan.active;
  return env.lock(()=>{
    const t=env.load(),current=Object.fromEntries(keys.map(k=>[k,t.Settings.find(r=>r.key===k)??null]));
    if(canonical(current)===canonical(wanted))return;
    billingCashSmokeCheck_(canonical(current)===canonical(restore?plan.active:plan.original),'asetukset muuttuivat; älä korvaa toisen työn asetuksia');
    for(const k of keys){
      const n=t.Settings.findIndex(r=>r.key===k),row=wanted[k];
      if(row&&n>=0)t.Settings[n]=row;else if(row)t.Settings.push(row);else if(n>=0)t.Settings.splice(n,1);
    }
    env.commit(t);
  });
}
function billingCashSmokeVerify_(env,plan){
  const check=billingCashSmokeCheck_,canonical=BillingCore_.canonical,d=plan.data;
  return env.lock(()=>{
    const t=env.load();for(const [k,b] of Object.entries(plan.baseline))check(t[k].length>=b.count&&env.hash(canonical(t[k].slice(0,b.count)))===b.hash,'aiempi TEST-ketju muuttui: '+k);
    check(env.hash(canonical(t.Settings.filter(r=>!Object.keys(plan.original).includes(r.key)&&r.key!=='next_invoice_number')))===plan.settingsHash&&t.Settings.find(r=>r.key==='next_invoice_number')?.value_json===plan.initialNumber+3,'muut asetukset ja laskunumerosarja');
    const delta=(k,n)=>check(t[k].length===plan.baseline[k].count+n,'uusi riviluku: '+k);
    delta('Invoices',3);delta('CashVatEntries',6);delta('CashVatBankEntries',1);delta('CashVatExceptionEvidence',2);
    delta('CashVatPurchases',1);delta('CashVatPurchaseEvents',2);delta('CashVatPurchaseEntries',3);delta('JournalEntries',0);delta('Dispatches',0);
    const sales=t.CashVatEntries.filter(x=>x.source_invoice_id===d.saleId),credit=t.CashVatEntries.filter(x=>x.source_invoice_id===d.creditId),
      purchase=t.CashVatPurchaseEntries.filter(x=>x.purchase_id===d.purchaseId),bank=t.CashVatBankEntries.filter(x=>x.payment_id===d.paymentId);
    check(sales.length===4&&credit.length===2&&purchase.length===3&&bank.length===1,'lähteiden kirjaukset');
    const rows=[...sales,...credit,...purchase,...bank];
    check(rows.every(x=>x.status==='POSTED_TEST'&&x.total_debit_cents===x.total_credit_cents)&&new Set(rows.map(x=>x.source_key)).size===rows.length,'tasapainoiset yksilölliset TEST-kirjaukset');
    const balance=(rs,role)=>rs.flatMap(x=>x.proposal_json.lines).filter(l=>l.role===role).reduce((n,l)=>n+l.credit_cents-l.debit_cents,0);
    check(balance(sales,'output_vat')===1530&&balance(sales,'deferred_output_vat')===0&&balance(sales,'receivables')===0,'myynnin loppusaldot');
    check(balance(credit,'output_vat')===0&&balance(credit,'deferred_output_vat')===0&&balance(credit,'sales_income')===0&&balance(credit,'receivables')===0,'täysin hyvitetyn maksamattoman laskun saldot');
    check(balance(purchase,'deductible_input_vat')===0&&balance(purchase,'deferred_input_vat')===-2550&&balance(purchase,'payables')===12550,'oston peruutuksen saldot');
    check(balance(bank,'bank_clearing')===5020&&balance(sales,'bank_clearing')===-5020,'pankin kohdistuksen täsmäytys');
    return {test_only:true,official_vat_return:false,sales_entries:6,bank_entries:1,exception_evidence:2,purchase_entries:3,
      sales_output_vat_cents:1530,fully_credited_output_vat_cents:0,purchase_deductible_vat_cents:0,purchase_deferred_vat_cents:2550,
      prior_chain_unchanged:true,duplicate_post_blocked:d.saleDuplicate===true&&d.purchaseDuplicate===true};
  });
}
function billingCashSmokeStep_(env,plan,step){
  const d=plan.data,day=plan.day,check=billingCashSmokeCheck_,account='ID99990001';
  const call=(method,params,write=false)=>{
    // Deliberately spaced outside the lock. A phase makes at most ten RPCs,
    // giving Google Sheets quota room and preserving exact replay after loss.
    if(typeof Utilities.sleep==='function')Utilities.sleep(12000);
    const r=billingRpc({api_version:1,method,params,request_id:write?plan.ids[step]:env.uuid()});
    if(!r.ok)billingFail_(r.error.code,'Cash TEST vaihe '+step+' ('+r.error.code+')');
    return r.data;
  };
  const draft=()=>call('invoices.createDraft',{account_id:account,currency:'EUR',rows:[{description:'Synteettinen cash ALV smoke',unit:'kpl',quantity_milli:1000,unit_net_cents:10000,discount_bps:0,vat_bps:2550,tax_code:'FI_STANDARD'}]},true);
  const prepare=(invoice_id,expected_version)=>call('invoices.updateDraft',{invoice_id,expected_version,patch:{service_from:day}},true);
  const issue=(invoice_id,expected_version)=>{check(env.today()===day,'jatka laskujen vahvistuksia samana päivänä');return call('invoices.issue',{invoice_id,expected_version},true);};
  const approve=(invoice_id,type,duplicate=false)=>{
    const x=call('accounting.cashVatEventProposals',{invoice_id,as_of:day}),p=x.proposals.find(q=>q.entry_type===type);
    check(p&&p.total_debit_cents===p.total_credit_cents,'myynnin tasapainoinen ehdotus '+type);
    const posted=call('accounting.approveCashVatEvent',{invoice_id,as_of:day,source_key:p.source_key,fingerprint:p.fingerprint,confirm_post:true,review_reason:'Synthetic combined smoke accountant approval'},true);
    check(posted.journal.status==='POSTED_TEST'&&(!duplicate||posted.duplicate===true),'myynnin kirjauksen vahvistus');return posted;
  };
  const purchaseApprove=(type,duplicate=false)=>{
    const x=call('accounting.cashVatPurchaseProposals',{purchase_id:d.purchaseId,as_of:day}),p=x.proposals.find(q=>q.entry_type===type);
    check(p&&p.total_debit_cents===p.total_credit_cents,'oston tasapainoinen ehdotus '+type);
    const posted=call('accounting.approveCashVatPurchaseEvent',{purchase_id:d.purchaseId,as_of:day,source_key:p.source_key,fingerprint:p.fingerprint,confirm_post:true,review_reason:'Synthetic combined smoke accountant approval'},true);
    check(posted.journal.status==='POSTED_TEST'&&(!duplicate||posted.duplicate===true),'oston kirjauksen vahvistus');return posted;
  };
  const proof=(name,kind,extras)=>({kind,date:day,document_ref:'SYNTHETIC-CASH-SMOKE-'+name,document_hash:env.hash('SYNTHETIC CASH SMOKE '+name),...extras});
  const evidence=e=>call('accounting.recordCashVatException',{invoice_id:d.saleId,evidence:e,confirm_review:true,review_reason:'Synthetic smoke reviewed evidence'},true);
  const purchasePayment=(name,amount,related={})=>call('accounting.recordCashVatPurchasePayment',{purchase_id:d.purchaseId,payment:{source:'SYNTHETIC',external_account_key:'SYNTHETIC-CASH-SMOKE-BANK',external_transaction_id:'SYNTHETIC-CASH-SMOKE-'+name,
    amount_cents:amount,booking_date:day,value_date:day,reference:null,evidence_id:'SYNTHETIC-CASH-SMOKE-EVIDENCE-'+name,evidence_sha256:env.hash('SYNTHETIC AP SMOKE '+name),...related},confirm_review:true,review_reason:'Synthetic smoke reviewed payment'},true);
  switch(step){
    case 'saleDraft':{const x=draft();d.saleId=x.invoice.invoice_id;d.saleVersion=x.version;break;}
    case 'salePrepare':d.saleVersion=prepare(d.saleId,d.saleVersion).version;break;
    case 'saleIssue':{const x=issue(d.saleId,d.saleVersion);check(x.invoice.gross_cents===12550&&x.invoice.invoice_number.startsWith('TEST-'),'myyntilasku');d.reference=x.invoice.reference;break;}
    case 'saleAccrual':approve(d.saleId,'ACCRUAL');break;
    case 'salePayment':{const x=call('payments.import',{source:'SYNTHETIC',batch_id:'SYNTHETIC-CASH-SMOKE-SALE',transactions:[{external_account_key:'SYNTHETIC-CASH-SMOKE-BANK',external_transaction_id:'SYNTHETIC-CASH-SMOKE-SALE',amount_cents:5020,booking_date:day,reference:d.reference}]},true);check(x.accepted.length===1,'maksutuonti');d.paymentId=x.accepted[0];break;}
    case 'saleBank':{const q=call('accounting.cashVatBankProposal',{payment_id:d.paymentId});const x=call('accounting.approveCashVatBank',{payment_id:d.paymentId,fingerprint:q.fingerprint,confirm_post:true,review_reason:'Synthetic smoke bank approval'},true);check(x.journal.status==='POSTED_TEST','pankkikirjaus');break;}
    case 'saleAllocation':approve(d.saleId,'PAYMENT');break;
    case 'salePartialVerify':{const j=call('accounting.cashVatTestJournal',{invoice_id:d.saleId,as_of:day}),b=call('accounting.cashVatBankReconciliation',{payment_id:d.paymentId});check(j.output_vat_cents===1020&&j.deferred_output_vat_cents===1530&&j.receivables_net_debit_cents===7530&&b.reconciled&&b.clearing_net_credit_cents===0,'osasuoritus ja pankki');break;}
    case 'lossEvidence':{const x=evidence(proof('LOSS','BAD_DEBT',{gross_cents:7530,vat_cents:1530}));d.lossId=x.evidence.evidence_id;break;}
    case 'lossPost':approve(d.saleId,'BAD_DEBT');break;
    case 'recoveryEvidence':evidence(proof('RECOVERY','RECOVERY',{gross_cents:2510,related_event_id:'exception:'+d.lossId,source:'SYNTHETIC',external_account_key:'SYNTHETIC-CASH-SMOKE-BANK',external_transaction_id:'SYNTHETIC-CASH-SMOKE-RECOVERY',value_date:day}));break;
    case 'recoveryPost':approve(d.saleId,'RECOVERY');break;
    case 'saleFinalVerify':{const j=call('accounting.cashVatTestJournal',{invoice_id:d.saleId,as_of:day});check(j.output_vat_cents===1530&&j.deferred_output_vat_cents===0&&j.bad_debt_expense_net_debit_cents===4000&&j.exception_bank_net_debit_cents===2510,'luottotappio ja palautus');break;}
    case 'creditInvoiceDraft':{const x=draft();d.creditId=x.invoice.invoice_id;d.creditVersion=x.version;break;}
    case 'creditInvoicePrepare':d.creditVersion=prepare(d.creditId,d.creditVersion).version;break;
    case 'creditInvoiceIssue':{const x=issue(d.creditId,d.creditVersion);d.creditRow=x.rows[0].row_id;break;}
    case 'creditAccrual':approve(d.creditId,'ACCRUAL');break;
    case 'creditDraft':{const x=call('invoices.creditDraft',{original_invoice_id:d.creditId,rows:[{original_row_id:d.creditRow,quantity_milli:1000,unit_net_cents:10000}],reason:'Synthetic smoke full unpaid credit'},true);d.creditNote=x.invoice.invoice_id;d.creditNoteVersion=x.version;break;}
    case 'creditIssue':issue(d.creditNote,d.creditNoteVersion);break;
    case 'creditPost':approve(d.creditId,'CREDIT');break;
    case 'creditVerify':{const j=call('accounting.cashVatTestJournal',{invoice_id:d.creditId,as_of:day});check(j.output_vat_cents===0&&j.deferred_output_vat_cents===0&&j.net_sales_cents===0&&j.receivables_net_debit_cents===0,'maksamaton täysi hyvitys');break;}
    case 'purchaseRecord':{const x=call('accounting.recordCashVatPurchase',{source:{document_kind:'INVOICE',supplier_key:'SYNTHETIC-CASH-SMOKE-SUPPLIER',document_number:'SYNTHETIC-CASH-SMOKE-PURCHASE',evidence_id:'SYNTHETIC-CASH-SMOKE-AP-DOC',evidence_sha256:env.hash('SYNTHETIC AP SMOKE DOCUMENT'),invoice_date:day,performance_date:day,gross_cents:12550,vat_cents:2550,currency:'EUR',domestic:true,ordinary:true,fully_deductible:true,tax_code:'FI_STANDARD',vat_bps:2550},confirm_review:true,review_reason:'Synthetic smoke reviewed purchase'},true);d.purchaseId=x.purchase.purchase_id;break;}
    case 'purchaseAccrual':purchaseApprove('ACCRUAL');break;
    case 'purchasePayment':{const x=purchasePayment('AP-PAYMENT',5020);d.purchasePaymentId=x.event.event_id;break;}
    case 'purchasePaymentPost':purchaseApprove('PAYMENT');break;
    case 'purchasePartialVerify':{const j=call('accounting.cashVatPurchaseJournal',{purchase_id:d.purchaseId,as_of:day});check(j.deductible_input_vat_cents===1020&&j.deferred_input_vat_cents===1530&&j.payables_net_credit_cents===7530,'oston osamaksu');break;}
    case 'purchaseReversal':purchasePayment('AP-REVERSAL',-5020,{reverses_payment_id:d.purchasePaymentId});break;
    case 'purchaseReversalPost':purchaseApprove('REVERSAL');break;
    case 'purchaseVerify':{const j=call('accounting.cashVatPurchaseJournal',{purchase_id:d.purchaseId,as_of:day});check(j.deductible_input_vat_cents===0&&j.deferred_input_vat_cents===2550&&j.payables_net_credit_cents===12550&&j.bank_net_debit_cents===0,'oston maksun peruutus');break;}
    case 'duplicateSale':d.saleDuplicate=approve(d.saleId,'ACCRUAL',true).duplicate;break;
    case 'duplicatePurchase':d.purchaseDuplicate=purchaseApprove('ACCRUAL',true).duplicate;break;
    case 'finalVerify':plan.result=billingCashSmokeVerify_(env,plan);check(plan.result.duplicate_post_blocked,'duplikaattien esto');break;
    default:check(false,'tuntematon vaihe');
  }
}
function runBillingCashVatSmokeTest(){
  return billingCashSmokeContext_('BILLING_TEST_CASH_SMOKE_STEP_ENABLED',(props,env,actor)=>{
    const plan=billingCashSmokePlan_(props,env,actor,true);
    if(plan.status==='COMPLETE'){billingCashSmokeConfig_(env,plan,true);return billingCashSmokeVerify_(env,plan);}
    billingCashSmokeCheck_(plan.status==='ACTIVE','keskeytettyä suunnitelmaa ei voi nollata');
    let progress=null;
    try{
      billingCashSmokeConfig_(env,plan,false);
      for(let n=0;n<5&&plan.index<BILLING_CASH_SMOKE_STEPS_.length;n++){
        const step=BILLING_CASH_SMOKE_STEPS_[plan.index];
        billingCashSmokeStep_(env,plan,step);
        plan.index++;billingCashSmokeSave_(props,plan);
      }
      if(plan.index===BILLING_CASH_SMOKE_STEPS_.length){
        if(typeof Utilities.sleep==='function')Utilities.sleep(12000);
        billingCashSmokeConfig_(env,plan,true);
        plan.status='COMPLETE';billingCashSmokeSave_(props,plan);
        console.log(JSON.stringify(plan.result));return plan.result;
      }
      progress={test_only:true,status:'ACTIVE',completed_steps:plan.index,total_steps:BILLING_CASH_SMOKE_STEPS_.length,next_step:BILLING_CASH_SMOKE_STEPS_[plan.index]};
      return progress;
    }finally{
      // Leave the original configuration restored between editor invocations
      // whenever the Sheets quota permits. A separate close operation can
      // restore it after a quota failure without rerunning any mutation.
      if(plan.status!=='COMPLETE'){
        try{if(typeof Utilities.sleep==='function')Utilities.sleep(12000);billingCashSmokeConfig_(env,plan,true);if(progress)progress.configuration_restored=true;}
        catch(_){if(progress)progress.configuration_restored=false;console.log('Cash TEST configuration restore pending; use exact same plan or explicit close.');}
        if(progress)console.log(JSON.stringify(progress));
      }
    }
  });
}
function closeBillingCashVatSmokeTest(){
  return billingCashSmokeContext_('BILLING_TEST_CASH_SMOKE_CLOSE_ENABLED',(props,env,actor)=>{
    const p=billingCashSmokePlan_(props,env,actor,false);billingCashSmokeConfig_(env,p,true);
    if(p.status!=='COMPLETE'){p.status='ABORTED';billingCashSmokeSave_(props,p);}
    return {test_only:true,status:p.status,restored:true,completed_steps:p.index};
  });
}
function verifyBillingCashVatSmokeTest(){
  return billingCashSmokeContext_('BILLING_TEST_CASH_SMOKE_VERIFY_ENABLED',(props,env,actor)=>{
    const p=billingCashSmokePlan_(props,env,actor,false);billingCashSmokeCheck_(p.status==='COMPLETE','testi ei ole valmis');
    billingCashSmokeConfig_(env,p,true);return billingCashSmokeVerify_(env,p);
  });
}
