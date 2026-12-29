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

const html=fs.readFileSync(path.join(__dirname,'../billing/server/SalesConsole.html'),'utf8');
const script=html.slice(html.lastIndexOf('<script>')+8,html.lastIndexOf('</script>'));
const checks=script.slice(script.indexOf('const monthlyAllowed='),script.indexOf('function monthlyClear(){'));
test('owner monthly UI accepts exact real backend packet and distinguishes incomplete/stale/PROD scope',()=>{
 const {t,p,args}=fixture();const q=copy(api.build(args));
 const els={cashMonth:{value:'2027-02'}},$=id=>els[id];
 const ctx=vm.createContext({$,monthReviewPeriod:'2027-02',monthReviewConfig:{basis:'CASH',cash_monthly_review_test_only:true},monthReviewData:{packet:q,reviewed_packet:null}});
 const f=vm.runInContext(checks+'\n;({monthlyAllowed,preflightAllowed,monthlyMatches,monthlyCanReview})',ctx);
 assert.equal(f.monthlyMatches(ctx.monthReviewData,'2027-02'),true);assert.equal(f.monthlyCanReview(),true);
 assert.equal(f.monthlyMatches({packet:{...q,net_vat_cents:q.net_vat_cents+1}},'2027-02'),false);
 assert.equal(f.monthlyMatches(ctx.monthReviewData,'2027-01'),false);
 ctx.monthReviewData.reviewed_packet={packet_id:'SYNTHETIC-OLD',fingerprint:'a'.repeat(64),reviewed_at:'2027-03-01',review_matches_current:false};assert.equal(f.monthlyCanReview(),false);
 ctx.monthReviewData.reviewed_packet={packet_id:'SYNTHETIC-CURRENT',fingerprint:q.fingerprint,reviewed_at:'2027-03-01',review_matches_current:true};assert.equal(f.monthlyCanReview(),false);
 t.CashPurchaseIntake.push({intake_id:'SYNTHETIC-INTAKE',document_date:'2027-02-15',review_status:'QUARANTINED',tax_review_reason_codes_json:['REVERSE_CHARGE_REVIEW'],source_hash:hash('receipt')});
 const blocked=copy(api.build(args));assert.equal(blocked.amounts_complete,false);ctx.monthReviewData={packet:blocked,reviewed_packet:null};assert.equal(f.monthlyMatches(ctx.monthReviewData,'2027-02'),true);assert.equal(f.monthlyCanReview(),false);
 ctx.monthReviewData={packet:q,reviewed_packet:null};ctx.monthReviewConfig={basis:'CASH',cash_production_preflight_read_only:true};assert.equal(f.monthlyCanReview(),false);assert.equal(f.preflightAllowed(ctx.monthReviewConfig),true);
 assert.equal(f.monthlyAllowed({basis:'CASH',cash_production_preflight_read_only:true,cash_monthly_review_test_only:true}),false);
 assert.match(html,/Tuotannossa näytetään vain tarkistettava valmius, ei TESTI-lukuja/);assert.match(script,/KESKENERÄINEN/);assert.match(script,/ei vastaa nykyistä pakettia/);assert.doesNotThrow(()=>new vm.Script(script));
});
test('review sends exact month fingerprint and explicit reason, never an ALV filing or locking mutation',async()=>{
 const q=copy(api.build(fixture().args)),calls=[],els={cashMonthReason:{value:'Omistajan TESTI-tarkastus'}};
 const ctx=vm.createContext({$:id=>els[id]??(els[id]={}),job:f=>f,monthlyCanReview:()=>true,monthReviewPeriod:q.period_id,monthReviewData:{packet:q},purchaseReason:id=>{const x=els[id].value;if(!x)throw Error('Perustelu puuttuu');return x;},confirm:()=>true,monthlyClear(){},call:async(m,p)=>{calls.push([m,copy(p)]);return {packet:{status:'REVIEWED_TEST',period_id:q.period_id,fingerprint:q.fingerprint}}},loadCashMonth:async()=>{},tell(){}});
 const source=script.slice(script.indexOf("$('reviewCashMonth').onclick=job"),script.indexOf('let intakeCfg='));
 vm.runInContext(source,ctx);ctx.monthlyCanReview=()=>false;await assert.rejects(els.reviewCashMonth.onclick(),/ei ole tarkastettavissa/);ctx.monthlyCanReview=()=>true;
 els.cashMonthReason.value='';await assert.rejects(els.reviewCashMonth.onclick(),/Perustelu/);assert.equal(calls.length,0);
 els.cashMonthReason.value='Omistajan TESTI-tarkastus';await els.reviewCashMonth.onclick();
 assert.deepEqual(calls,[['accounting.reviewCashVatMonth',{period_id:q.period_id,fingerprint:q.fingerprint,confirm_review:true,review_reason:'Omistajan TESTI-tarkastus'}]]);
});
