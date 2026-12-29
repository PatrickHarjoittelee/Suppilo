const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const src=fs.readFileSync(path.join(__dirname,'../billing/server/Core.gs'),'utf8')+'\n'+fs.readFileSync(path.join(__dirname,'../billing/server/CashVatReconciliation.gs'),'utf8');
const api=vm.runInNewContext(src+'\n;BillingCashVatReconciliation_');
const copy=x=>JSON.parse(JSON.stringify(x)),hash=x=>crypto.createHash('sha256').update(x).digest('hex');
const checked=k=>({verified:true,evidence_id:'SYNTHETIC-'+k,evidence_sha256:hash(k),reviewed_on:'2027-03-01'});
function fixture(){
 const p={transition_date:'2027-02-01',journal_chart_id:'TEST-CHART',journal_accounts:{receivables:'AR',sales_income:'SALES',deferred_output_vat:'DOV',output_vat:'OV',bank_clearing:'CLEAR'},
   purchase_accounts:{expense:'EXP',payables:'AP',deferred_input_vat:'DIV',deductible_input_vat:'IV'},journal_bank_accounts:{'SYNTHETIC-BANK':'BANK'},
   journal_periods:[{period_id:'2027-02',status:'LOCKED'}],
   monthly_review_registers:{'2027-02':{bank_statement:{...checked('BANK'),accounts:[{account_code:'BANK',opening_cents:10000,closing_cents:10000,net_movement_cents:0}]},receipt_register:checked('RECEIPTS'),opening_register:checked('OPENING'),unsupported_cases:checked('UNSUPPORTED')}},
   statutory_turnover_registers:{'2027':{...checked('TURNOVER'),calendar_year:'2027',method:'STATUTORY_CALENDAR_YEAR',includes_outside_suppilo:true,total_cents:45000000,reviewed_through:'2027-02-28'}}};
 const t={Settings:[{key:'purchase_intake_v1',value_json:{test_enabled:true}}],Invoices:[],CreditNotes:[],JournalEntries:[],CashVatExceptionEvidence:[],CashVatEntries:[],CashVatPurchases:[],CashVatPurchaseEntries:[],CashVatBankEntries:[],Payments:[],PaymentAllocations:[],CashPurchaseIntake:[]};
 const args={t,policy:p,period_id:'2027-02',today:'2027-03-01',hash,verifySale:()=>[],verifyPurchase:()=>[],verifyBank:()=>null,verifyCutover:(x)=>x,verifyIntake:x=>x};
 return {t,p,args};
}
test('monthly packet ready only on ended locked month and verified external registers; no official filing',()=>{
 const {t,p,args}=fixture();const q=copy(api.build(args));
 assert.equal(q.review_status,'READY_FOR_OWNER_REVIEW');assert.equal(q.official_vat_return,false);assert.equal(q.net_vat_cents,0);assert.equal(q.statutory_turnover.status,'NEAR_LIMIT_REVIEW');
 const historical=p.statutory_turnover_registers['2027'];
 p.statutory_turnover_registers['2027']=[historical,{...checked('LATER'),calendar_year:'2027',method:'STATUTORY_CALENDAR_YEAR',includes_outside_suppilo:true,total_cents:49000000,reviewed_through:'2027-03-31',reviewed_on:'2027-04-01'}];
 assert.equal(copy(api.build({...args,today:'2027-04-01'})).fingerprint,q.fingerprint);
 p.statutory_turnover_registers['2027']=historical;
 p.statutory_turnover_registers['2027'].total_cents=50000001;
 const blocked=copy(api.build(args));assert.ok(blocked.blockers.some(x=>x.code==='STATUTORY_TURNOVER_LIMIT_EXCEEDED'));assert.notEqual(blocked.fingerprint,q.fingerprint);
 p.statutory_turnover_registers['2027'].total_cents=45000000;
 t.CashPurchaseIntake.push({intake_id:'SYNTHETIC-INTAKE',document_date:'2027-02-15',review_status:'QUARANTINED',tax_review_reason_codes_json:['FOREIGN_REVERSE_CHARGE'],source_hash:hash('receipt')});
 const receipt=copy(api.build(args));assert.ok(receipt.blockers.some(x=>x.code==='RECEIPT_REVIEW_PENDING'&&x.detail_codes.includes('FOREIGN_REVERSE_CHARGE')));assert.equal(receipt.net_vat_cents,0);
 t.CashPurchaseIntake=[];p.monthly_review_registers['2027-02'].bank_statement.accounts[0].closing_cents=10001;
 assert.ok(copy(api.build(args)).blockers.some(x=>x.code==='BANK_STATEMENT_MOVEMENT_MISMATCH'));
});
test('prior reported opening VAT remains separate and unresolved legacy journal blocks review',()=>{
 const {t,args}=fixture();
 t.Invoices.push({invoice_id:'SYNTHETIC-LEGACY',kind:'INVOICE',state:'ISSUED',issue_date:'2027-01-31',service_from:'2027-01-31'});
 t.CashVatExceptionEvidence.push({evidence_id:'SYNTHETIC-OPEN',invoice_id:'SYNTHETIC-LEGACY',evidence_kind:'CUTOVER',fingerprint:hash('cutover'),payload_json:{prior_period:'2027-01',reported_vat_cents:2550,open_gross_cents:12550}});
 const r=copy(api.build(args));assert.equal(r.prior_reported_opening_vat_cents,2550);assert.equal(r.output_vat_cents,0);assert.ok(r.blockers.some(x=>x.code==='LEGACY_OPENING_JOURNAL_NOT_IMPLEMENTED'));
});
