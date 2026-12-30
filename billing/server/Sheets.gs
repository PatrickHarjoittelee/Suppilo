// Apps Script V8 + Advanced Sheets service. Isolated TEST and owner-only PROD projects.
// Optional additive journal table: existing v1 worksheets remain valid and no
// journal write is possible until an isolated TEST migration has created it.
const BILLING_JOURNAL_DEF_={primary_key:'journal_id',columns:['journal_id','source_key','source_invoice_id','source_hash','original_invoice_id','accounting_date','period_id','fiscal_year_id','proposal_fingerprint','proposal_json','status','approved_by','approved_at','review_reason','total_debit_cents','total_credit_cents'],unique:[['source_key'],['source_invoice_id']],foreign_keys:{source_invoice_id:'Invoices.invoice_id',original_invoice_id:'Invoices.invoice_id'},enums:{status:['POSTED_TEST','POSTED']}};
const BILLING_CASH_VAT_DEF_={primary_key:'entry_id',columns:['entry_id','source_key','source_invoice_id','source_hash','event_id','entry_type','accounting_date','vat_period_id','status','fingerprint','proposal_json','approved_by','approved_at','review_reason','total_debit_cents','total_credit_cents'],unique:[['source_key'],['source_invoice_id','event_id']],foreign_keys:{source_invoice_id:'Invoices.invoice_id'},enums:{status:['POSTED_TEST'],entry_type:['ACCRUAL','PAYMENT','REVERSAL','CREDIT','BACKSTOP','BAD_DEBT','RECOVERY','REFUND']}};
const BILLING_CASH_BANK_DEF_={primary_key:'entry_id',columns:['entry_id','payment_id','reverses_payment_id','source_key','source_hash','accounting_date','period_id','status','fingerprint','proposal_json','approved_by','approved_at','review_reason','total_debit_cents','total_credit_cents'],unique:[['source_key'],['payment_id']],foreign_keys:{payment_id:'Payments.payment_id',reverses_payment_id:'Payments.payment_id'},enums:{status:['POSTED_TEST']}};
const BILLING_CASH_EXCEPTION_DEF_={primary_key:'evidence_id',columns:['evidence_id','invoice_id','source_hash','evidence_kind','event_date','document_ref','document_hash','source','external_account_key','external_transaction_id','payload_json','fingerprint','recorded_by','recorded_at','review_reason'],unique:[['document_ref'],['document_hash'],['source','external_account_key','external_transaction_id']],foreign_keys:{invoice_id:'Invoices.invoice_id'},enums:{evidence_kind:['BAD_DEBT','RECOVERY','REFUND','CUTOVER']}};
const BILLING_CASH_PURCHASE_DEFS_={
  CashVatPurchases:{primary_key:'purchase_id',columns:['purchase_id','supplier_key','document_number','evidence_id','evidence_sha256','invoice_date','performance_date','gross_cents','vat_cents','source_hash','source_json','status','approved_by','approved_at','review_reason'],unique:[['supplier_key','document_number'],['evidence_id'],['evidence_sha256']],foreign_keys:{},enums:{status:['APPROVED_TEST']}},
  CashVatPurchaseEvents:{primary_key:'event_id',columns:['event_id','purchase_id','event_type','event_date','sequence_no','gross_cents','source','external_account_key','external_transaction_id','evidence_id','evidence_sha256','reverses_event_id','refunds_credit_id','source_hash','source_json','status','approved_by','approved_at','review_reason'],unique:[['purchase_id','sequence_no'],['source','external_account_key','external_transaction_id'],['reverses_event_id']],foreign_keys:{purchase_id:'CashVatPurchases.purchase_id',reverses_event_id:'CashVatPurchaseEvents.event_id',refunds_credit_id:'CashVatPurchaseEvents.event_id'},enums:{status:['APPROVED_TEST'],event_type:['PAYMENT','REVERSAL','CREDIT','REFUND']}},
  CashVatPurchaseEntries:{primary_key:'entry_id',columns:['entry_id','source_key','purchase_id','event_id','source_hash','entry_type','accounting_date','vat_period_id','status','fingerprint','proposal_json','approved_by','approved_at','review_reason','total_debit_cents','total_credit_cents'],unique:[['source_key'],['purchase_id','event_id']],foreign_keys:{purchase_id:'CashVatPurchases.purchase_id'},enums:{status:['POSTED_TEST'],entry_type:['ACCRUAL','PAYMENT','REVERSAL','CREDIT','REFUND']}}
};
const BILLING_PURCHASE_INTAKE_DEFS_={
 CashPurchaseIntake:{primary_key:'intake_id',columns:['intake_id','supplier_legal_key','document_number','document_date','document_kind','source_hash','source_json','review_status','tax_review_reason_codes_json','purchase_id','recorded_by','recorded_at','review_reason'],unique:[['supplier_legal_key','document_number'],['purchase_id']],foreign_keys:{purchase_id:'CashVatPurchases.purchase_id'},enums:{review_status:['DOMESTIC_REVIEW','QUARANTINED','READY_FOR_AP_TEST','LINKED_AP_TEST'],document_kind:['INVOICE','RECEIPT','CREDIT']}},
 CashPurchaseIntakeEvidence:{primary_key:'evidence_row_id',columns:['evidence_row_id','intake_id','channel','evidence_id','evidence_sha256','source_hash','evidence_json','recorded_by','recorded_at','review_reason'],unique:[['evidence_id']],foreign_keys:{intake_id:'CashPurchaseIntake.intake_id'},enums:{channel:['ORIGINAL','FORWARDED','REVIEWED_OVERRIDE']}},
 CashPurchaseIntakeBank:{primary_key:'bank_match_id',columns:['bank_match_id','intake_id','source','external_account_key','external_transaction_id','amount_cents','booking_date','evidence_id','evidence_sha256','source_hash','evidence_json','recorded_by','recorded_at','review_reason'],unique:[['external_account_key','external_transaction_id'],['evidence_id'],['evidence_sha256']],foreign_keys:{intake_id:'CashPurchaseIntake.intake_id'},enums:{source:['SYNTHETIC','BANK_TEST']}}
};
const BILLING_CASH_MONTH_DEF_={primary_key:'packet_id',columns:['packet_id','period_id','fingerprint','packet_json','status','reviewed_by','reviewed_at','review_reason'],unique:[['period_id']],foreign_keys:{},enums:{status:['REVIEWED_TEST']}};
const BILLING_CASH_OPENING_DEFS_={
 CashVatOpeningRegisters:{primary_key:'opening_id',columns:['opening_id','cutover_date','chart_id','chart_hash','source_hash','review_fingerprint','source_json','status','reviewed_by','reviewed_at','review_reason'],unique:[['cutover_date']],foreign_keys:{},enums:{status:['REVIEWED_TEST']}},
 CashVatOpeningEntries:{primary_key:'entry_id',columns:['entry_id','opening_id','source_key','source_hash','accounting_date','period_id','status','fingerprint','proposal_json','approved_by','approved_at','review_reason','total_debit_cents','total_credit_cents'],unique:[['opening_id'],['source_key']],foreign_keys:{opening_id:'CashVatOpeningRegisters.opening_id'},enums:{status:['POSTED_TEST']}},
 CashVatOpeningSettlements:{primary_key:'settlement_id',columns:['settlement_id','opening_id','item_key','source_type','source','external_account_key','external_transaction_id','allocation_id','payment_id','event_date','amount_cents','reverses_settlement_id','evidence_json','source_hash','recorded_by','recorded_at','review_reason'],unique:[['source','external_account_key','external_transaction_id'],['allocation_id'],['reverses_settlement_id']],foreign_keys:{opening_id:'CashVatOpeningRegisters.opening_id',allocation_id:'PaymentAllocations.allocation_id',payment_id:'Payments.payment_id',reverses_settlement_id:'CashVatOpeningSettlements.settlement_id'},enums:{source_type:['DIRECT_BANK','ALLOCATION']}},
 CashVatOpeningSettlementEntries:{primary_key:'entry_id',columns:['entry_id','opening_id','settlement_id','item_key','source_key','source_hash','accounting_date','period_id','status','fingerprint','proposal_json','approved_by','approved_at','review_reason','total_debit_cents','total_credit_cents'],unique:[['settlement_id'],['source_key']],foreign_keys:{opening_id:'CashVatOpeningRegisters.opening_id',settlement_id:'CashVatOpeningSettlements.settlement_id'},enums:{status:['POSTED_TEST']}}
};
function billingTableDefs_(tables){return {...BILLING_SCHEMA_.tables,...(tables.JournalEntries!==undefined?{JournalEntries:BILLING_JOURNAL_DEF_}:{}),...(tables.CashVatEntries!==undefined?{CashVatEntries:BILLING_CASH_VAT_DEF_}:{}),...(tables.CashVatBankEntries!==undefined?{CashVatBankEntries:BILLING_CASH_BANK_DEF_}:{}),...(tables.CashVatExceptionEvidence!==undefined?{CashVatExceptionEvidence:BILLING_CASH_EXCEPTION_DEF_}:{}),...Object.fromEntries(Object.entries(BILLING_CASH_PURCHASE_DEFS_).filter(([name])=>tables[name]!==undefined)),...Object.fromEntries(Object.entries(BILLING_PURCHASE_INTAKE_DEFS_).filter(([name])=>tables[name]!==undefined)),...(tables.CashVatReviewPackets!==undefined?{CashVatReviewPackets:BILLING_CASH_MONTH_DEF_}:{}),...Object.fromEntries(Object.entries(BILLING_CASH_OPENING_DEFS_).filter(([name])=>tables[name]!==undefined))};}
function billingRpc(request) {
  try {
    const actor=Session.getActiveUser().getEmail();
    if(!actor)return billingError_('AUTH_REQUIRED','Kirjaudu Google-tilillä',request);
    const config=billingConfig_();
    if(config.mode==='PROD'&&actor.toLowerCase()!==config.owner)return billingError_('FORBIDDEN','Vain omistaja',request);
    const env=billingEnvironment_(config,actor);
    if(typeof BillingPurchaseIntake_!=='undefined'&&BillingPurchaseIntake_.routes.includes(request?.method))return BillingPurchaseIntake_.serve(request,env);
    if(typeof BillingCashVatPurchases_!=='undefined'&&BillingCashVatPurchases_.routes.includes(request?.method))return BillingCashVatPurchases_.serve(request,env);
    if(BillingDelivery_.routes.includes(request?.method)){
      if(request.method==='pdf.archive')env.archive={find:id=>billingArchiveAdapter_().find(id),create:(id,html)=>billingArchiveAdapter_().create(id,html)};
      if(request.method==='pdf.templateSample')env.previewPdf=html=>{
        const blob=Utilities.newBlob(html,'text/html','laskupohja-testi.html').getAs('application/pdf'),bytes=blob.getBytes();
        if(bytes.length<5||bytes.length>1500000||bytes[0]!==37||bytes[1]!==80||bytes[2]!==68||bytes[3]!==70)billingFail_('INTERNAL','Testi-PDF:n muodostusta ei voitu varmistaa');
        return Utilities.base64Encode(bytes);
      };
      return BillingDelivery_.serve(request,env);
    }
    if(BillingSubscriptions_.routes.includes(request?.method))return config.mode==='PROD'?billingError_('NOT_READY','Tuotannon automaatio ei ole käytössä',request):BillingSubscriptions_.serve(request,env);
    if(typeof BillingCashVatOpening_!=='undefined'&&BillingCashVatOpening_.routes.includes(request?.method))return BillingCashVatOpening_.serve(request,env);
    if(typeof BillingCashVatImportPreview_!=='undefined'&&BillingCashVatImportPreview_.routes.includes(request?.method))return BillingCashVatImportPreview_.serve(request,env);
    return BillingCore_.serve(request,env);
  }catch(e){return billingError_(e.billingCode||'INTERNAL',e.billingCode?e.message:'Laskutuspalvelun virhe',request);}
}
function billingError_(code,message,request){
  return {ok:false,error:{code,message,field_errors:[],retryable:false},request_id:request?.request_id??null,api_version:1};
}
function billingFail_(code,message,retryable=false){throw Object.assign(new Error(message),{billingCode:code,retryable});}
function billingRequirePrivate_(file,owner){
  if(file.getOwner()?.getEmail().toLowerCase()!==owner||file.getSharingAccess()!==DriveApp.Access.PRIVATE||file.getEditors().some(u=>u.getEmail().toLowerCase()!==owner)||file.getViewers().some(u=>u.getEmail().toLowerCase()!==owner))billingFail_('CONFIG_MISMATCH','Tuotannon laskutusarkiston ja työkirjan on oltava omistajan yksityisiä');
}
function billingProductionConfig_(p){
  const billing=p.BILLING_PROD_SHEET_ID,crm=p.CRM_PRODUCTION_SHEET_ID,owner=(p.BILLING_PROD_OWNER||'').toLowerCase();
  if(p.BILLING_PROD_MANUAL_ENABLED!=='true'||p.BILLING_PROD_TEST_VERIFIED!=='true'||p.BILLING_DELIVERY_ENABLED!=='false'||!billing||!crm||!owner||billing===crm||[billing,crm].some(id=>[p.BILLING_TEST_SHEET_ID,p.BILLING_TEST_CRM_ID].includes(id)))billingFail_('CONFIG_MISMATCH','Tuotannon erilliset tiedostot ja varmennettu testiketju vaaditaan');
  if(Session.getActiveUser().getEmail().toLowerCase()!==owner)billingFail_('FORBIDDEN','Vain tuotannon omistaja');
  const bm=Sheets.Spreadsheets.get(billing,{fields:'spreadsheetId,properties(title),sheets(properties(sheetId,title,gridProperties))'}),cm=Sheets.Spreadsheets.get(crm,{fields:'spreadsheetId,properties(title)'});
  if(bm.properties.title!=='SUPPILO BILLING PROD'||!p.BILLING_PROD_CRM_TITLE||cm.properties.title!==p.BILLING_PROD_CRM_TITLE||cm.properties.title==='SUPPILO CRM SYNTHETIC TEST')billingFail_('CONFIG_MISMATCH','Tuotannon tiedostojen nimi ei täsmää');
  billingRequirePrivate_(DriveApp.getFileById(billing),owner);
  if(!p.BILLING_PROD_ARCHIVE_FOLDER_ID||p.BILLING_PROD_ARCHIVE_FOLDER_ID===p.BILLING_TEST_ARCHIVE_FOLDER_ID)billingFail_('CONFIG_MISMATCH','Erillinen tuotantoarkisto vaaditaan');
  const folder=DriveApp.getFolderById(p.BILLING_PROD_ARCHIVE_FOLDER_ID);
  if(folder.getName()!=='SUPPILO BILLING ARCHIVE PROD')billingFail_('CONFIG_MISMATCH','Arkiston nimi ei täsmää');
  billingRequirePrivate_(folder,owner);
  return {billing,crm,bm,owner,mode:'PROD',earliestIssueDate:p.BILLING_PROD_EARLIEST_ISSUE_DATE};
}
function billingConfig_(){
  const p=PropertiesService.getScriptProperties().getProperties();
  if(p.BILLING_ENVIRONMENT==='PROD')return billingProductionConfig_(p);
  const billing=p.BILLING_TEST_SHEET_ID, crm=p.BILLING_TEST_CRM_ID, prod=p.CRM_PRODUCTION_SHEET_ID;
  if(p.BILLING_ENVIRONMENT!=='TEST'||p.BILLING_DELIVERY_ENABLED!=='false'||!billing||!crm||!prod||new Set([billing,crm,prod]).size!==3||!p.BILLING_TEST_OWNER)
    billingFail_('CONFIG_MISMATCH','Testin työkirjat, omistaja ja tuotantovertailu on määriteltävä erikseen');
  const get=id=>Sheets.Spreadsheets.get(id,{fields:'spreadsheetId,properties(title),sheets(properties(sheetId,title,gridProperties))'});
  const bm=get(billing),cm=get(crm);
  if(bm.properties.title!=='SUPPILO BILLING TEST'||cm.properties.title!=='SUPPILO CRM SYNTHETIC TEST')billingFail_('CONFIG_MISMATCH','Testitiedostojen nimet eivät täsmää');
  return {billing,crm,bm,owner:p.BILLING_TEST_OWNER.toLowerCase(),mode:'TEST'};
}
function billingHash_(s){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(x=>(x&255).toString(16).padStart(2,'0')).join('');}
function billingLock_(work){
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(15000))billingFail_('LOCK_TIMEOUT','Yritä myöhemmin samalla pyyntötunnisteella',true);
  try{return work();}finally{lock.releaseLock();}
}
function billingEnvironment_(cfg,actor){
  let loaded=null,meta=null,crm=null;
  function load(){
    meta=Sheets.Spreadsheets.get(cfg.billing,{fields:'sheets(properties(sheetId,title,gridProperties))'}).sheets.map(s=>s.properties);
    loaded=billingReadTables_(cfg.billing,meta);return JSON.parse(JSON.stringify(loaded));
  }
  function commit(tables){
    billingValidateTables_(tables);
    const requests=[];
    for(const [name,def] of Object.entries(billingTableDefs_(loaded))){
      const before=loaded[name],after=tables[name];
      if(BillingCore_.canonical(before)===BillingCore_.canonical(after))continue;
      const sheet=meta.find(x=>x.title===name);
      const n=Math.max(before.length,after.length);
      if(n+1>sheet.gridProperties.rowCount)requests.push({appendDimension:{sheetId:sheet.sheetId,dimension:'ROWS',length:n+1-sheet.gridProperties.rowCount}});
      if(n)requests.push({updateCells:{range:{sheetId:sheet.sheetId,startRowIndex:1,endRowIndex:n+1,startColumnIndex:0,endColumnIndex:def.columns.length},rows:after.map(r=>({values:def.columns.map(k=>billingCell_(k,r[k]))})),fields:'userEnteredValue'}});
    }
    if(!requests.length)return;
    try{Sheets.Spreadsheets.batchUpdate({requests},cfg.billing);}
    catch(e){billingFail_('UNKNOWN_OUTCOME','Tarkista operaation tila ja käytä samaa pyyntötunnistetta');}
    // API applies requests atomically. Re-read before proceeding to next phase.
    try{
      const meta2=Sheets.Spreadsheets.get(cfg.billing,{fields:'sheets(properties(sheetId,title,gridProperties))'}).sheets.map(s=>s.properties);
      loaded=billingReadTables_(cfg.billing,meta2);meta=meta2;
      for(const [name,def] of Object.entries(billingTableDefs_(loaded))){
        const normalized=tables[name].map(r=>Object.fromEntries(def.columns.map(k=>[k,r[k]??null])));
        if(BillingCore_.canonical(loaded[name])!==BillingCore_.canonical(normalized))billingFail_('UNKNOWN_OUTCOME','Tallennusta ei voitu varmistaa');
      }
    }catch(e){billingFail_('UNKNOWN_OUTCOME','Tallennusta ei voitu varmistaa');}
  }
  const lookup=()=>crm||(crm=billingCrmRead_(cfg.crm));
  return {actor,mode:cfg.mode,owner:cfg.owner,earliestIssueDate:cfg.earliestIssueDate,lock:billingLock_,load,commit,uuid:()=>Utilities.getUuid(),hash:billingHash_,now:()=>new Date().toISOString(),today:()=>Utilities.formatDate(new Date(),'Europe/Helsinki','yyyy-MM-dd'),
    crm:{searchAccounts:q=>lookup().searchAccounts(q),getCrmAccount:id=>lookup().getCrmAccount(id),getCrmContact:(a,c)=>lookup().getCrmContact(a,c),getCrmDeal:(a,d)=>lookup().getCrmDeal(a,d)}};
}
function billingCell_(k,value){
  if(value==null)return {};
  if(k.endsWith('_json')){const json=JSON.stringify(value);if(json.length>49000)billingFail_('VALIDATION','JSON-kenttä liian suuri');return {userEnteredValue:{stringValue:json}};}
  if(typeof value==='string')return {userEnteredValue:{stringValue:value}};
  if(typeof value==='number'&&Number.isSafeInteger(value))return {userEnteredValue:{numberValue:value}};
  if(typeof value==='boolean')return {userEnteredValue:{boolValue:value}};
  billingFail_('CONFIG_MISMATCH','Virheellinen tallennusmuoto');
}
function billingReadTables_(id,meta){
  const defs={...BILLING_SCHEMA_.tables,...(meta.some(s=>s.title==='JournalEntries')?{JournalEntries:BILLING_JOURNAL_DEF_}:{}),...(meta.some(s=>s.title==='CashVatEntries')?{CashVatEntries:BILLING_CASH_VAT_DEF_}:{}),...(meta.some(s=>s.title==='CashVatBankEntries')?{CashVatBankEntries:BILLING_CASH_BANK_DEF_}:{}),...(meta.some(s=>s.title==='CashVatExceptionEvidence')?{CashVatExceptionEvidence:BILLING_CASH_EXCEPTION_DEF_}:{}),...Object.fromEntries(Object.entries(BILLING_CASH_PURCHASE_DEFS_).filter(([name])=>meta.some(s=>s.title===name))),...Object.fromEntries(Object.entries(BILLING_PURCHASE_INTAKE_DEFS_).filter(([name])=>meta.some(s=>s.title===name))),...(meta.some(s=>s.title==='CashVatReviewPackets')?{CashVatReviewPackets:BILLING_CASH_MONTH_DEF_}:{}),...Object.fromEntries(Object.entries(BILLING_CASH_OPENING_DEFS_).filter(([name])=>meta.some(s=>s.title===name)))},names=Object.keys(defs);
  if(names.some(n=>!meta.some(s=>s.title===n)))billingFail_('CONFIG_MISMATCH','Laskutuksen testitaulut puuttuvat');
  const values=Sheets.Spreadsheets.Values.batchGet(id,{ranges:names.map(n=>"'"+n+"'"),valueRenderOption:'UNFORMATTED_VALUE'}).valueRanges;
  const tables={};
  const openingNames=Object.keys(BILLING_CASH_OPENING_DEFS_);if(openingNames.some(n=>names.includes(n))&&!openingNames.every(n=>names.includes(n)))billingFail_('CONFIG_MISMATCH','TEST-avaussiirtymä on kesken');
  const intakeNames=Object.keys(BILLING_PURCHASE_INTAKE_DEFS_);if(intakeNames.some(n=>names.includes(n))&&!intakeNames.every(n=>names.includes(n)))billingFail_('CONFIG_MISMATCH','TEST-ostotositesiirtymä on kesken');
  const apNames=Object.keys(BILLING_CASH_PURCHASE_DEFS_);if(apNames.some(n=>names.includes(n))&&!apNames.every(n=>names.includes(n)))billingFail_('CONFIG_MISMATCH','TEST-ostotaulujen siirtymä on kesken');
  names.forEach((name,i)=>{
    const def=defs[name],v=values[i].values||[];
    if(!v.length||JSON.stringify(v[0])!==JSON.stringify(def.columns))billingFail_('CONFIG_MISMATCH','Taulun otsikot eivät vastaa v1-skeemaa: '+name);
    tables[name]=v.slice(1).filter(r=>r.some(x=>x!==''&&x!=null)).map(r=>{
      if(r.length>def.columns.length)billingFail_('CONFIG_MISMATCH','Ylimääräisiä sarakkeita: '+name);
      return Object.fromEntries(def.columns.map((k,j)=>{
        let x=r[j];if(x===''||x==null)x=null;
        if(x!==null&&k.endsWith('_json')){try{x=JSON.parse(x);}catch(e){billingFail_('CONFIG_MISMATCH','Virheellinen JSON-kenttä');}}
        return [k,x];
      }));
    });
  });
  billingValidateTables_(tables);return tables;
}
function billingValidateTables_(tables){
  const fail=()=>billingFail_('CONFIG_MISMATCH','Taulujen avain, tyyppi tai viite ei täsmää');
  for(const [name,def] of Object.entries(billingTableDefs_(tables))){
    const rs=tables[name];if(!Array.isArray(rs))fail();
    for(const r of rs){
      if(typeof r[def.primary_key]!=='string'||!r[def.primary_key]||Object.keys(r).some(k=>!def.columns.includes(k)))fail();
      for(const [k,v] of Object.entries(r)){
        if(v==null)continue;
        if(/_(cents|bps)$/.test(k)||['quantity_milli','version','row_no','sequence_no','anchor_day','attempt_no','schema_version','previous_version','next_version'].includes(k)){if(!Number.isSafeInteger(v))fail();}
        else if(k.endsWith('_json')){}else if(['active','anchor_eom'].includes(k)){if(typeof v!=='boolean')fail();}else if(typeof v!=='string')fail();
        if(def.enums?.[k]&&!def.enums[k].includes(v))fail();
        const fk=def.foreign_keys?.[k];if(fk&&!fk.startsWith('CRM.')){const [target,key]=fk.split('.');if(!tables[target].some(row=>row[key]===v))fail();}
      }
    }
    for(const keys of [[def.primary_key],...def.unique]){
      const seen=new Set();for(const r of rs){if(keys.some(k=>r[k]==null))continue;const key=JSON.stringify(keys.map(k=>r[k]));if(seen.has(key))fail();seen.add(key);}
    }
  }
  for(const r of tables.CashPurchaseIntake||[]){
    const s=r.source_json,codes=r.tax_review_reason_codes_json,evidence=(tables.CashPurchaseIntakeEvidence||[]).filter(x=>x.intake_id===r.intake_id);
    if(!s||!Array.isArray(codes)||!evidence.length||!r.source_hash||!r.review_reason||!r.recorded_by||!r.recorded_at||s.supplier_legal_key!==r.supplier_legal_key||s.document_number!==r.document_number||s.document_date!==r.document_date||s.document_kind!==r.document_kind)fail();
    const expected=codes.length?'QUARANTINED':!evidence.some(x=>x.channel==='ORIGINAL')?'DOMESTIC_REVIEW':r.purchase_id?'LINKED_AP_TEST':'READY_FOR_AP_TEST';
    if(r.review_status!==expected||r.purchase_id&&r.review_status!=='LINKED_AP_TEST')fail();
  }
  for(const r of tables.CashPurchaseIntakeEvidence||[]){const e=r.evidence_json;if(!e||!r.source_hash||!r.review_reason||e.evidence_id!==r.evidence_id||e.channel!==r.channel||e.evidence_sha256!==r.evidence_sha256)fail();if(r.evidence_sha256&&(tables.CashPurchaseIntakeEvidence||[]).some(x=>x.intake_id!==r.intake_id&&x.evidence_sha256===r.evidence_sha256))fail();}
  for(const r of tables.CashPurchaseIntakeBank||[]){const e=r.evidence_json;if(!e||!r.source_hash||!r.review_reason||e.evidence_id!==r.evidence_id||e.evidence_sha256!==r.evidence_sha256||e.amount_cents!==r.amount_cents||e.booking_date!==r.booking_date||e.external_account_key!==r.external_account_key||e.external_transaction_id!==r.external_transaction_id||e.source!==r.source)fail();}
  for(const r of tables.CashVatOpeningRegisters||[]){if(r.status!=='REVIEWED_TEST'||r.source_json?.cutover_date!==r.cutover_date||!r.chart_hash||!r.source_hash||!r.review_fingerprint||!r.reviewed_by||!r.reviewed_at||!r.review_reason)fail();}
  for(const r of tables.CashVatOpeningSettlements||[]){const q=r.evidence_json;if(!q||r.source_type!==q.source_type||r.event_date!==q.event_date||r.amount_cents!==q.amount_cents||r.reverses_settlement_id!==q.reverses_settlement_id||r.source!==(q.source??null)||r.external_account_key!==(q.external_account_key??null)||r.external_transaction_id!==(q.external_transaction_id??null)||r.allocation_id!==(q.allocation_id??null)||r.payment_id!==(q.payment_id??null)||!r.source_hash||!r.review_reason)fail();}
  const openingBankKeys=new Set();
  for(const r of tables.CashVatOpeningSettlements||[]){
    if(r.source_type!=='DIRECT_BANK')continue;
    const k=x=>x.external_account_key&&x.external_transaction_id?JSON.stringify([String(x.external_account_key).toUpperCase(),String(x.external_transaction_id).toUpperCase()]):null,id=k(r);
    if(!id||openingBankKeys.has(id)||[...tables.Payments,...(tables.CashVatPurchaseEvents||[]),...(tables.CashVatExceptionEvidence||[]),...(tables.CashPurchaseIntakeBank||[])].some(x=>k(x)===id))fail();
    openingBankKeys.add(id);
  }
  for(const r of [...(tables.CashVatOpeningEntries||[]),...(tables.CashVatOpeningSettlementEntries||[])]){
    const q=r.proposal_json,ls=q?.lines,opening=tables.CashVatOpeningRegisters.find(x=>x.opening_id===r.opening_id);
    if(!opening||r.status!=='POSTED_TEST'||q?.test_only!==true||q.status!=='PROPOSED'||q.vat_effect_cents!==0||!['source_key','source_hash','opening_id','accounting_date','period_id','fingerprint','total_debit_cents','total_credit_cents'].every(k=>r[k]===q[k])||
      !Array.isArray(ls)||!ls.length||!ls.every(l=>Number.isSafeInteger(l.debit_cents)&&Number.isSafeInteger(l.credit_cents)&&l.debit_cents>=0&&l.credit_cents>=0&&(l.debit_cents===0)!==(l.credit_cents===0)))fail();
    const d=ls.reduce((n,l)=>n+l.debit_cents,0),c=ls.reduce((n,l)=>n+l.credit_cents,0);if(!Number.isSafeInteger(d)||d<=0||d!==c||d!==r.total_debit_cents||c!==r.total_credit_cents)fail();
    if(r.settlement_id){if(q.entry_type!=='PRIOR_TAX_SETTLEMENT'||q.settlement_id!==r.settlement_id||q.item_key!==r.item_key||ls.some(l=>!['receivables','payables','bank','bank_clearing'].includes(l.role)))fail();}
    else if(q.entry_type!=='OPENING'||r.source_hash!==opening.source_hash||ls.some(l=>l.role!=='opening_balance'))fail();
  }
  for(const r of tables.CashVatReviewPackets||[]){const q=r.packet_json;if(!q||q.test_only!==true||q.official_vat_return!==false||q.production_posting!==false||q.review_status!=='READY_FOR_OWNER_REVIEW'||q.blocker_count!==0||r.status!=='REVIEWED_TEST'||r.period_id!==q.period_id||r.fingerprint!==q.fingerprint||!r.reviewed_by||!r.reviewed_at||!r.review_reason)fail();}
  const cutovers=new Set();
  for(const r of tables.CashVatExceptionEvidence||[]){
    const q=r.payload_json,inv=tables.Invoices.find(i=>i.invoice_id===r.invoice_id);
    if(!inv||inv.kind!=='INVOICE'||inv.state!=='ISSUED'||r.source_hash!==inv.immutable_hash||!q||r.evidence_kind!==q.kind||r.event_date!==q.date||r.document_ref!==q.document_ref||r.document_hash!==q.document_hash||
      r.source!==(q.source??null)||r.external_account_key!==(q.external_account_key??null)||r.external_transaction_id!==(q.external_transaction_id??null)||
      !r.fingerprint||!r.review_reason||!r.recorded_by||!r.recorded_at)fail();
    if(r.evidence_kind==='CUTOVER'){if(cutovers.has(r.invoice_id))fail();cutovers.add(r.invoice_id);}
    if(r.external_transaction_id&&[...tables.Payments,...(tables.CashVatPurchaseEvents||[])].some(x=>x.source===r.source&&x.external_account_key===r.external_account_key&&x.external_transaction_id===r.external_transaction_id))fail();
  }
  for(const entry of tables.CashVatPurchaseEntries||[]){
    const q=entry.proposal_json,p=tables.CashVatPurchases.find(x=>x.purchase_id===entry.purchase_id),ls=q?.lines,ev=entry.entry_type==='ACCRUAL'?null:tables.CashVatPurchaseEvents.find(x=>x.event_id===entry.event_id);
    if(!p||entry.source_hash!==p.source_hash||(!ev&&entry.entry_type!=='ACCRUAL')||(ev&&(ev.purchase_id!==p.purchase_id||ev.event_type!==entry.entry_type||ev.source_hash!==q?.source_event_hash))||
      q?.test_only!==true||q.status!=='PROPOSED'||entry.status!=='POSTED_TEST'||entry.source_key!=='cash-purchase:'+p.purchase_id+':'+entry.event_id||
      !['purchase_id','source_key','source_hash','event_id','entry_type','accounting_date','vat_period_id','fingerprint','total_debit_cents','total_credit_cents'].every(k=>q[k]===entry[k])||
      entry.accounting_date!==(ev?.event_date??p.invoice_date)||entry.vat_period_id!==entry.accounting_date.slice(0,7)||!Array.isArray(ls)||!ls.length||
      !ls.every(l=>Number.isSafeInteger(l.debit_cents)&&Number.isSafeInteger(l.credit_cents)&&l.debit_cents>=0&&l.credit_cents>=0&&(l.debit_cents===0)!==(l.credit_cents===0)))fail();
    const d=ls.reduce((n,l)=>n+l.debit_cents,0),c=ls.reduce((n,l)=>n+l.credit_cents,0);
    if(!Number.isSafeInteger(d)||d<=0||d!==c||d!==entry.total_debit_cents||c!==entry.total_credit_cents)fail();
  }
  for(const entry of tables.CashVatBankEntries||[]){
    const q=entry.proposal_json,pm=tables.Payments.find(p=>p.payment_id===entry.payment_id),ls=q?.lines;
    if(!pm||q?.test_only!==true||q.status!=='PROPOSED'||entry.status!=='POSTED_TEST'||entry.source_key!=='cash-bank:'+pm.payment_id||
      !['payment_id','reverses_payment_id','source_key','source_hash','accounting_date','period_id','fingerprint','total_debit_cents','total_credit_cents'].every(k=>q[k]===entry[k])||
      entry.accounting_date!==pm.booking_date||entry.period_id!==entry.accounting_date.slice(0,7)||!Array.isArray(ls)||ls.length!==2||
      !ls.every(l=>Number.isSafeInteger(l.debit_cents)&&Number.isSafeInteger(l.credit_cents)&&l.debit_cents>=0&&l.credit_cents>=0&&(l.debit_cents===0)!==(l.credit_cents===0)))fail();
    const d=ls.reduce((n,l)=>n+l.debit_cents,0),c=ls.reduce((n,l)=>n+l.credit_cents,0);
    if(!Number.isSafeInteger(d)||d!==c||d!==entry.total_debit_cents||c!==entry.total_credit_cents||d!==Math.abs(pm.amount_cents)||
      ls.find(x=>x.role==='bank')?.debit_cents-ls.find(x=>x.role==='bank')?.credit_cents!==pm.amount_cents||
      ls.find(x=>x.role==='bank_clearing')?.credit_cents-ls.find(x=>x.role==='bank_clearing')?.debit_cents!==pm.amount_cents)fail();
  }
  for(const entry of tables.CashVatEntries||[]){
    const q=entry.proposal_json,inv=tables.Invoices.find(i=>i.invoice_id===entry.source_invoice_id),lines=q?.lines;
    if(!inv||inv.kind!=='INVOICE'||inv.state!=='ISSUED'||entry.source_hash!==inv.immutable_hash||entry.status!=='POSTED_TEST'||q?.status!=='PROPOSED'||q.test_only!==true||
      entry.source_key!=='cash-vat:'+inv.invoice_id+':'+entry.event_id||!['source_key','source_invoice_id','source_hash','event_id','entry_type','accounting_date','vat_period_id','fingerprint','total_debit_cents','total_credit_cents'].every(k=>q[k]===entry[k])||
      entry.vat_period_id!==entry.accounting_date.slice(0,7)||!Array.isArray(lines)||!lines.every(l=>Number.isSafeInteger(l.debit_cents)&&Number.isSafeInteger(l.credit_cents)&&l.debit_cents>=0&&l.credit_cents>=0&&(l.debit_cents===0)!==(l.credit_cents===0)))fail();
    const d=lines.reduce((n,l)=>n+l.debit_cents,0),c=lines.reduce((n,l)=>n+l.credit_cents,0);
    if(!Number.isSafeInteger(d)||d!==c||d!==entry.total_debit_cents||c!==entry.total_credit_cents||(!d&&entry.entry_type!=='BACKSTOP'))fail();
  }
  for(const entry of tables.JournalEntries||[]){
    const proposal=entry.proposal_json,inv=tables.Invoices.find(i=>i.invoice_id===entry.source_invoice_id);
    const lines=proposal?.lines;
    if(!inv||inv.state!=='ISSUED'||entry.source_hash!==inv.immutable_hash||entry.source_key!=='sales_invoice:'+inv.invoice_id||
      !proposal||proposal.source?.invoice_id!==inv.invoice_id||proposal.source?.immutable_hash!==entry.source_hash||
      proposal.source?.original_invoice?.invoice_id!==(entry.original_invoice_id??undefined)||
      proposal.source_key!==entry.source_key||proposal.fingerprint!==entry.proposal_fingerprint||
      proposal.accounting_date!==entry.accounting_date||proposal.period_id!==entry.period_id||proposal.fiscal_year_id!==entry.fiscal_year_id||
      !Array.isArray(lines)||!lines.length||!lines.every(l=>Number.isSafeInteger(l.debit_cents)&&Number.isSafeInteger(l.credit_cents)&&l.debit_cents>=0&&l.credit_cents>=0&&(l.debit_cents===0)!==(l.credit_cents===0)))fail();
    const debit=lines.reduce((a,l)=>a+l.debit_cents,0),credit=lines.reduce((a,l)=>a+l.credit_cents,0);
    if(!Number.isSafeInteger(debit)||debit<=0||debit!==credit||debit!==entry.total_debit_cents||credit!==entry.total_credit_cents)fail();
    if(entry.status==='POSTED'&&(!/^\d{4}-\d{2}-\d{2}$/.test(proposal.vat_date||'')||proposal.vat_period_id!==proposal.vat_date.slice(0,7)||proposal.vat_date<'2027-01-01'||entry.accounting_date<'2027-01-01'))fail();
  }
}
// Explicit owner-only additive migration, never automatic and never a reset.
function setupBillingJournal_(mode,flag,name='JournalEntries',def=BILLING_JOURNAL_DEF_){
  const props=PropertiesService.getScriptProperties(),actor=(Session.getActiveUser().getEmail()||'').toLowerCase();
  const owner=(props.getProperty(mode==='PROD'?'BILLING_PROD_OWNER':'BILLING_TEST_OWNER')||'').toLowerCase();
  if(!actor||!owner||actor!==owner||props.getProperty('BILLING_ENVIRONMENT')!==mode||props.getProperty(flag)!=='true')billingFail_('FORBIDDEN','Vain omistajan luvitettu siirtymä');
  try{
    const cfg=billingConfig_();if(cfg.mode!==mode||cfg.owner!==actor)billingFail_('FORBIDDEN','Vain omistajan luvitettu siirtymä');
    return billingLock_(()=>{
    const meta=Sheets.Spreadsheets.get(cfg.billing,{fields:'sheets(properties(sheetId,title,gridProperties))'}).sheets.map(s=>s.properties);
    const tables=billingReadTables_(cfg.billing,meta);if(tables[name]!==undefined)return;
    const sheetId=Math.max(0,...meta.map(s=>s.sheetId))+1,columns=def.columns;
    Sheets.Spreadsheets.batchUpdate({requests:[
      {addSheet:{properties:{sheetId,title:name,gridProperties:{rowCount:1000,columnCount:columns.length,frozenRowCount:1}}}},
      {updateCells:{start:{sheetId,rowIndex:0,columnIndex:0},rows:[{values:columns.map(k=>billingCell_('',k))}],fields:'userEnteredValue'}}
    ]},cfg.billing);
    const fresh=Sheets.Spreadsheets.get(cfg.billing,{fields:'sheets(properties(sheetId,title,gridProperties))'}).sheets.map(s=>s.properties);
    if(!Array.isArray(billingReadTables_(cfg.billing,fresh)[name]))billingFail_('UNKNOWN_OUTCOME','Siirtymää ei voitu varmistaa');
  });}finally{props.setProperty(flag,'false');}
}
function setupBillingCashVatOpeningTest(){
  const props=PropertiesService.getScriptProperties(),flag='BILLING_TEST_CASH_OPENING_SETUP_ENABLED',actor=(Session.getActiveUser().getEmail()||'').toLowerCase(),owner=(props.getProperty('BILLING_TEST_OWNER')||'').toLowerCase();
  if(!actor||!owner||actor!==owner||props.getProperty('BILLING_ENVIRONMENT')!=='TEST'||props.getProperty(flag)!=='true')billingFail_('FORBIDDEN','Vain omistajan luvitettu TEST-siirtymä');
  try{const cfg=billingConfig_();if(cfg.mode!=='TEST'||cfg.owner!==actor)billingFail_('FORBIDDEN','Vain omistajan TEST-siirtymä');
    return billingLock_(()=>{
      const meta=Sheets.Spreadsheets.get(cfg.billing,{fields:'sheets(properties(sheetId,title,gridProperties))'}).sheets.map(s=>s.properties),tables=billingReadTables_(cfg.billing,meta);
      const names=Object.keys(BILLING_CASH_OPENING_DEFS_);if(names.every(n=>Array.isArray(tables[n])))return;
      if(names.some(n=>tables[n]!==undefined))billingFail_('CONFIG_MISMATCH','TEST-avaussiirtymä on kesken');
      let sheetId=Math.max(0,...meta.map(s=>s.sheetId));const requests=[];
      for(const name of names){const columns=BILLING_CASH_OPENING_DEFS_[name].columns;++sheetId;requests.push({addSheet:{properties:{sheetId,title:name,gridProperties:{rowCount:1000,columnCount:columns.length,frozenRowCount:1}}}},{updateCells:{start:{sheetId,rowIndex:0,columnIndex:0},rows:[{values:columns.map(k=>billingCell_('',k))}],fields:'userEnteredValue'}});}
      Sheets.Spreadsheets.batchUpdate({requests},cfg.billing);
      const fresh=Sheets.Spreadsheets.get(cfg.billing,{fields:'sheets(properties(sheetId,title,gridProperties))'}).sheets.map(s=>s.properties),after=billingReadTables_(cfg.billing,fresh);
      if(!names.every(n=>Array.isArray(after[n])))billingFail_('UNKNOWN_OUTCOME','TEST-avaussiirtymää ei voitu varmistaa');
    });
  }finally{props.setProperty(flag,'false');}
}
function setupBillingCashVatMonthTest(){return setupBillingJournal_('TEST','BILLING_TEST_CASH_MONTH_SETUP_ENABLED','CashVatReviewPackets',BILLING_CASH_MONTH_DEF_);}
function setupBillingCashVatExceptionTest(){return setupBillingJournal_('TEST','BILLING_TEST_CASH_EXCEPTION_SETUP_ENABLED','CashVatExceptionEvidence',BILLING_CASH_EXCEPTION_DEF_);}
function setupBillingCashVatPurchasesTest(){
 const flag='BILLING_TEST_CASH_PURCHASE_SETUP_ENABLED',props=PropertiesService.getScriptProperties(),actor=(Session.getActiveUser().getEmail()||'').toLowerCase(),owner=(props.getProperty('BILLING_TEST_OWNER')||'').toLowerCase();
 if(!actor||!owner||actor!==owner||props.getProperty('BILLING_ENVIRONMENT')!=='TEST'||props.getProperty(flag)!=='true')billingFail_('FORBIDDEN','Vain omistajan luvitettu TEST-ostosiirtymä');
 try{const cfg=billingConfig_();if(cfg.mode!=='TEST'||cfg.owner!==actor)billingFail_('FORBIDDEN','Vain omistajan luvitettu TEST-ostosiirtymä');
 return billingLock_(()=>{
  const meta=Sheets.Spreadsheets.get(cfg.billing,{fields:'sheets(properties(sheetId,title,gridProperties))'}).sheets.map(s=>s.properties),tables=billingReadTables_(cfg.billing,meta);
  const defs=Object.entries(BILLING_CASH_PURCHASE_DEFS_);if(defs.every(([n])=>Array.isArray(tables[n])))return;
  if(defs.some(([n])=>tables[n]!==undefined))billingFail_('CONFIG_MISMATCH','TEST-ostosiirtymä on kesken');
  let sheetId=Math.max(0,...meta.map(s=>s.sheetId));const requests=[];
  for(const [title,def] of defs){sheetId++;requests.push({addSheet:{properties:{sheetId,title,gridProperties:{rowCount:1000,columnCount:def.columns.length,frozenRowCount:1}}}},{updateCells:{start:{sheetId,rowIndex:0,columnIndex:0},rows:[{values:def.columns.map(k=>billingCell_('',k))}],fields:'userEnteredValue'}});}
  Sheets.Spreadsheets.batchUpdate({requests},cfg.billing);
  const fresh=Sheets.Spreadsheets.get(cfg.billing,{fields:'sheets(properties(sheetId,title,gridProperties))'}).sheets.map(s=>s.properties),after=billingReadTables_(cfg.billing,fresh);
  if(!defs.every(([n])=>Array.isArray(after[n])))billingFail_('UNKNOWN_OUTCOME','TEST-ostosiirtymää ei voitu varmistaa');
 });}finally{props.setProperty(flag,'false');}
}
function setupBillingPurchaseIntakeTest(){
 const flag='BILLING_TEST_PURCHASE_INTAKE_SETUP_ENABLED',props=PropertiesService.getScriptProperties(),actor=(Session.getActiveUser().getEmail()||'').toLowerCase(),owner=(props.getProperty('BILLING_TEST_OWNER')||'').toLowerCase();
 if(!actor||!owner||actor!==owner||props.getProperty('BILLING_ENVIRONMENT')!=='TEST'||props.getProperty(flag)!=='true')billingFail_('FORBIDDEN','Vain omistajan luvitettu TEST-ostotositesiirtymä');
 try{const cfg=billingConfig_();if(cfg.mode!=='TEST'||cfg.owner!==actor)billingFail_('FORBIDDEN','Vain omistajan luvitettu TEST-ostotositesiirtymä');
 return billingLock_(()=>{
  const meta=Sheets.Spreadsheets.get(cfg.billing,{fields:'sheets(properties(sheetId,title,gridProperties))'}).sheets.map(s=>s.properties),tables=billingReadTables_(cfg.billing,meta);
  const defs=Object.entries(BILLING_PURCHASE_INTAKE_DEFS_);if(defs.every(([n])=>Array.isArray(tables[n])))return;
  if(defs.some(([n])=>tables[n]!==undefined))billingFail_('CONFIG_MISMATCH','TEST-ostotositesiirtymä on kesken');
  let sheetId=Math.max(0,...meta.map(s=>s.sheetId));const requests=[];
  for(const [title,def] of defs){sheetId++;requests.push({addSheet:{properties:{sheetId,title,gridProperties:{rowCount:1000,columnCount:def.columns.length,frozenRowCount:1}}}},{updateCells:{start:{sheetId,rowIndex:0,columnIndex:0},rows:[{values:def.columns.map(k=>billingCell_('',k))}],fields:'userEnteredValue'}});}
  Sheets.Spreadsheets.batchUpdate({requests},cfg.billing);
  const fresh=Sheets.Spreadsheets.get(cfg.billing,{fields:'sheets(properties(sheetId,title,gridProperties))'}).sheets.map(s=>s.properties),after=billingReadTables_(cfg.billing,fresh);
  if(!defs.every(([n])=>Array.isArray(after[n])))billingFail_('UNKNOWN_OUTCOME','TEST-ostotositesiirtymää ei voitu varmistaa');
 });}finally{props.setProperty(flag,'false');}
}
function setupBillingCashVatBankTest(){return setupBillingJournal_('TEST','BILLING_TEST_CASH_BANK_SETUP_ENABLED','CashVatBankEntries',BILLING_CASH_BANK_DEF_);}
function setupBillingCashVatTest(){return setupBillingJournal_('TEST','BILLING_TEST_CASH_VAT_SETUP_ENABLED','CashVatEntries',BILLING_CASH_VAT_DEF_);}
function setupBillingJournalTest(){return setupBillingJournal_('TEST','BILLING_TEST_JOURNAL_SETUP_ENABLED');}
function setupBillingJournalProduction(){return setupBillingJournal_('PROD','BILLING_PROD_JOURNAL_SETUP_ENABLED');}
function billingCrmRead_(id){
  const ranges=["'Tilit'!A:AB","'CRM-tila'!A:M","'Yhteyshenkilöt'!A:H"];
  const v=Sheets.Spreadsheets.Values.batchGet(id,{ranges,valueRenderOption:'FORMATTED_VALUE'}).valueRanges.map(x=>(x.values||[]).slice(1));
  const one=rs=>{if(rs.length>1)billingFail_('VALIDATION','CRM-tunniste on moniselitteinen');return rs[0]||null;};
  const pos=(r,k)=>String(r[k]??'').trim();
  const state=id=>one(v[1].filter(r=>pos(r,0)===id));
  const parse=(s,fallback)=>{try{return s?JSON.parse(s):fallback;}catch(e){billingFail_('VALIDATION','CRM-tilan tiedot eivät ole kelvollisia');}};
  return {
    searchAccounts(query){
      const q=query.toLowerCase();
      return v[0].filter(r=>[pos(r,0),pos(r,1),pos(r,4),pos(r,5),pos(r,8)].some(x=>x.toLowerCase().includes(q))).slice(0,20).map(r=>this.getCrmAccount(pos(r,0))).filter(Boolean).map(a=>({account_id:a.spara_id,name:a.juridinen_yhtio||a.yritys_nimi,tax_id:a.y_tunnus}));
    },
    getCrmAccount(id){
      if(!/^ID.+$|^T\d+$/.test(id))return null;
      const r=one(v[0].filter(x=>pos(x,0)===id));if(!r)return null;
      const old=/^T\d+$/.test(id);
      const a={spara_id:id,yritys_nimi:pos(r,old?1:4),juridinen_yhtio:pos(r,old?4:5),y_tunnus:pos(r,old?2:8),osoite:pos(r,old?5:6),postinumero:old?pos(r,6):'',kaupunki:pos(r,7)};
      const o=parse(state(id)?.[9],{});for(const k of [...Object.keys(a).filter(k=>k!=='spara_id'),'parent_tili_id'])if(o[k]!=null)a[k]=String(o[k]);return a;
    },
    getCrmContact(a,c){const r=one(v[2].filter(x=>pos(x,0)===c));return r&&pos(r,1)===a?{id:c,tili_id:a,nimi:pos(r,2),sahkoposti:pos(r,5)}:null;},
    getCrmDeal(a,d){const ds=parse(state(a)?.[6],[]);if(!Array.isArray(ds))billingFail_('VALIDATION','Kauppatieto on virheellinen');return one(ds.filter(x=>x.tyyppi==='kauppa'&&x.id===d));}
  };
}
// Run manually as the configured TEST owner. Never callable from google.script.run.
function setupBillingTest_(){
  const cfg=billingConfig_(),actor=Session.getActiveUser().getEmail().toLowerCase();
  if(cfg.mode!=='TEST'||actor!==cfg.owner)billingFail_('FORBIDDEN','Vain testinomistaja voi alustaa');
  const settings={environment:'TEST',delivery_enabled:false,next_invoice_number:900001,invoice_prefix:'TEST-',payment_term_days:14,allowed_tax_rates:{FI_STANDARD:2550,FI_TEST_REDUCED:1350},seller:{name:'Synteettinen Myyjä Oy',tax_id:'TEST-ONLY',address:'Testikatu 2',postal_code:'00000',city:'Testikaupunki',country:'FI'}};
  return setupBillingWorkbook_(cfg,actor,settings);
}
// Run once in a separate owner-only project, after the real TEST smoke check.
// Existing settings/sequence are never reset by rerunning setup.
function setupBillingProduction_(){
  const cfg=billingConfig_(),actor=Session.getActiveUser().getEmail().toLowerCase();
  if(cfg.mode!=='PROD'||actor!==cfg.owner)billingFail_('FORBIDDEN','Vain tuotannon omistaja voi alustaa');
  const p=PropertiesService.getScriptProperties().getProperties();
  const next=Number(p.BILLING_PROD_NEXT_INVOICE_NUMBER),prefix=p.BILLING_PROD_INVOICE_PREFIX;
  if(p.BILLING_PROD_SERIES_CONFIRMED!=='true'||!Number.isSafeInteger(next)||next<100||next>999999999999999||!/^SP-[A-Z0-9]{0,8}$/.test(prefix||''))billingFail_('CONFIG_MISMATCH','Omistajan vahvistama uusi numerosarja vaaditaan');
  let seller;try{seller=JSON.parse(p.BILLING_PROD_SELLER_JSON);}catch(e){billingFail_('CONFIG_MISMATCH','Myyjän tiedot puuttuvat');}
  const keys=['name','tax_id','vat_id','address','postal_code','city','country','iban','bic'];
  if(!seller||keys.some(k=>typeof seller[k]!=='string'||!seller[k].trim())||seller.country!=='FI')billingFail_('CONFIG_MISMATCH','Myyjän tiedot puutteelliset');
  const settings={environment:'PROD',manual_pdf_enabled:true,delivery_enabled:false,next_invoice_number:next,invoice_prefix:prefix,payment_term_days:14,allowed_tax_rates:{FI_STANDARD:2550},seller};
  return setupBillingWorkbook_(cfg,actor,settings);
}
function setupBillingWorkbook_(cfg,actor,settings){
  billingLock_(()=>{
    const metadata=Sheets.Spreadsheets.get(cfg.billing,{fields:'sheets(properties(sheetId,title,gridProperties))'}).sheets.map(s=>s.properties);
    const names=Object.keys(BILLING_SCHEMA_.tables),existing=names.filter(name=>metadata.some(s=>s.title===name));
    if(existing.length===names.length){const tables=billingReadTables_(cfg.billing,metadata);if(tables.Settings.find(x=>x.key==='environment')?.value_json!==settings.environment)billingFail_('CONFIG_MISMATCH','Työkirjan ympäristö ei täsmää');return;}
    if(existing.length)billingFail_('CONFIG_MISMATCH','Osittainen skeema: tarkista manuaalisesti');
    let next=Math.max(0,...metadata.map(s=>s.sheetId))+1;const requests=[];

    const stamp=new Date().toISOString(),seed={Settings:Object.entries(settings).map(([key,value_json])=>({key,value_json,version:1,updated_at:stamp,updated_by:actor})),BillingAccess:['viewer','editor','approver','accountant','admin'].map(role=>({access_id:Utilities.getUuid(),identity:actor,role,scope_json:{all_accounts:true},status:'ACTIVE',version:1,updated_at:stamp,updated_by:actor}))};
    for(const name of names){
      const def=BILLING_SCHEMA_.tables[name],sheetId=next++;
      requests.push({addSheet:{properties:{sheetId,title:name,gridProperties:{rowCount:1000,columnCount:def.columns.length,frozenRowCount:1}}}});
      requests.push({updateCells:{start:{sheetId,rowIndex:0,columnIndex:0},rows:[{values:def.columns.map(k=>billingCell_('',k))},...(seed[name]||[]).map(r=>({values:def.columns.map(k=>billingCell_(k,r[k]))}))],fields:'userEnteredValue'}});
    }
    Sheets.Spreadsheets.batchUpdate({requests},cfg.billing);
  });
}

// Disabled by default. Only the TEST owner may install the time-based trigger.
function runBillingDueTest_(){
  const cfg=billingConfig_(),actor=Session.getEffectiveUser().getEmail();
  if(cfg.mode!=='TEST'||!actor||actor.toLowerCase()!==cfg.owner)billingFail_('FORBIDDEN','Vain testinomistaja');
  const props=PropertiesService.getScriptProperties();
  if(props.getProperty('BILLING_TEST_RECURRING_ENABLED')!=='true')billingFail_('CONFIG_MISMATCH','Testiajo ei ole käytössä');
  const lock=LockService.getUserLock();if(!lock.tryLock(15000))billingFail_('LOCK_TIMEOUT','Testiajo on jo kesken',true);
  try{
  const env=billingEnvironment_(cfg,actor),day=env.today();
  // Persist the job cursor and request ID so timeouts can be replayed safely.
  const key='BILLING_TEST_DUE_JOB',raw=props.getProperty(key);
  let job=raw?JSON.parse(raw):null;
  if(job&&job.day!==day&&!job.complete)billingFail_('UNKNOWN_OUTCOME','Edellisen päivän ajon tila tarkistettava');
  if(!job||job.day!==day){job={day,cursor:null,request_id:Utilities.getUuid(),complete:false};props.setProperty(key,JSON.stringify(job));}
  if(job.complete)return {ok:true,complete:true};
  const r=BillingSubscriptions_.serve({api_version:1,method:'subscriptions.generateDue',request_id:job.request_id,params:{as_of:day,batch_cursor:job.cursor,limit:25}},env);
  if(r.ok){job={day,cursor:r.data.next_cursor,request_id:Utilities.getUuid(),complete:r.data.next_cursor===null};props.setProperty(key,JSON.stringify(job));}
  return r;
  }finally{lock.releaseLock();}
}
function installBillingTestDueTrigger_(){
  const cfg=billingConfig_(),actor=Session.getActiveUser().getEmail();
  if(cfg.mode!=='TEST'||!actor||actor.toLowerCase()!==cfg.owner)billingFail_('FORBIDDEN','Vain testinomistaja');
  if(PropertiesService.getScriptProperties().getProperty('BILLING_TEST_RECURRING_ENABLED')!=='true')billingFail_('CONFIG_MISMATCH','Testiajo ei ole käytössä');
  billingLock_(()=>{
    if(!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='runBillingDueTest_'))
      ScriptApp.newTrigger('runBillingDueTest_').timeBased().everyMinutes(15).create();
  });
}
function removeBillingTestDueTrigger_(){
  const cfg=billingConfig_(),actor=Session.getActiveUser().getEmail();
  if(cfg.mode!=='TEST'||!actor||actor.toLowerCase()!==cfg.owner)billingFail_('FORBIDDEN','Vain testinomistaja');
  billingLock_(()=>{for(const t of ScriptApp.getProjectTriggers())if(t.getHandlerFunction()==='runBillingDueTest_')ScriptApp.deleteTrigger(t);});
}
