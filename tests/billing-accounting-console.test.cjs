const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../billing/server/SalesConsole.html'),'utf8');
const script=html.slice(html.lastIndexOf('<script>')+8,html.lastIndexOf('</script>'));
const handlers=script.slice(script.indexOf('function selectedProposal(){'),script.indexOf('function renderJournal(){'));
const plain=x=>JSON.parse(JSON.stringify(x));
function setup(){
 const values={accountingDate:'2027-01-03',accountingPeriod:'SYNTHETIC',vatDate:'2027-02-02',vatPeriod:'2027-02',reviewReason:'Tarkistettu'};
 const elements={},calls=[];const $=id=>elements[id]??(elements[id]={value:values[id]||'',hidden:true,textContent:''});
 const proposal=q=>({...q,source:{invoice_id:'synthetic-invoice',invoice_number:'SYNTHETIC'},
  fingerprint:'synthetic-fingerprint',total_debit_cents:12550,total_credit_cents:12550,
  lines:[{role:'receivables',debit_cents:12550,credit_cents:0},{role:'sales_income',debit_cents:0,credit_cents:10000},{role:'output_vat',debit_cents:0,credit_cents:2550}]});
 const ctx=vm.createContext({$,current:{invoice:{invoice_id:'synthetic-invoice'}},accountingConfig:{enabled:true,basis:'INVOICE'},salesProposal:null,journalQuery:null,
  job:f=>f,ui:()=>{},tell:()=>{},money:x=>String(x),confirm:()=>true,
  invalidateProposal(){ctx.salesProposal=null;},proposalTable:()=>{},
  call:async(method,params)=>{calls.push([method,plain(params)]);return method==='accounting.salesProposal'?proposal(params):{journal:{status:'POSTED_TEST'},duplicate:false};}});
 vm.runInContext(handlers,ctx);
 return {ctx,calls,$,proposal};
}
test('owner account proposal submits distinct accounting and VAT dates and explicit approval',async()=>{
 const x=setup();await x.$('salesProposal').onclick();
 assert.deepEqual(x.calls[0],['accounting.salesProposal',{invoice_id:'synthetic-invoice',accounting_date:'2027-01-03',period_id:'SYNTHETIC',vat_date:'2027-02-02',vat_period_id:'2027-02'}]);
 await x.$('approveSales').onclick();
 assert.deepEqual(x.calls[1],['accounting.approveSalesProposal',{...x.calls[0][1],fingerprint:'synthetic-fingerprint',confirm_post:true,review_reason:'Tarkistettu'}]);
 assert.equal(x.ctx.salesProposal,null);
});
test('stale dates, missing review and disabled posting prevent approval',async()=>{
 const x=setup();await x.$('salesProposal').onclick();
 x.$('vatDate').value='2027-02-03';await assert.rejects(x.$('approveSales').onclick(),/vanhentunut/);
 assert.equal(x.calls.length,1);x.$('vatDate').value='2027-02-02';
 x.$('reviewReason').value='';await assert.rejects(x.$('approveSales').onclick(),/perustelu/);
 x.$('reviewReason').value='Tarkistettu';x.ctx.accountingConfig.enabled=false;
 await assert.rejects(x.$('approveSales').onclick(),/ei ole käytössä/);assert.equal(x.calls.length,1);
});
test('invalid proposal cannot be approved and accounting display is explicitly scoped',async()=>{
 const x=setup();x.ctx.call=async(_m,q)=>({...x.proposal(q),total_credit_cents:1});
 await assert.rejects(x.$('salesProposal').onclick(),/tasapaino/);assert.equal(x.ctx.salesProposal,null);
 assert.match(html,/Myynnin kirjaukset/);assert.match(html,/Ei yrityksen koko pääkirja, liikevaihto eikä virallinen ALV-ilmoitus/);
 assert.match(script,/accounting.journalList/);assert.match(script,/accounting.salesJournalSummary/);
 assert.doesNotThrow(()=>new vm.Script(script));
});
test('cash and unspecified ALV basis cannot submit arbitrary invoice VAT date or approval',async()=>{
 const x=setup();await x.$('salesProposal').onclick();x.ctx.accountingConfig.basis='CASH';
 await assert.rejects(x.$('approveSales').onclick(),/ei ole käytössä/);
 await assert.rejects(x.$('salesProposal').onclick(),/Laskuperusteinen ALV-päivän valinta ei ole käytössä/);
 x.ctx.accountingConfig.basis=null;await assert.rejects(x.$('salesProposal').onclick(),/Laskuperusteinen/);
 assert.equal(x.calls.length,1);
});
test('cash preview gate requires explicit synthetic-only server flag and matching verified response',()=>{
 const source=script.slice(script.indexOf('function cashTestPreviewAllowed'),script.indexOf("$('cashVatAsOf').addEventListener"));
 const ctx=vm.createContext({});const api=vm.runInContext(source+'\n;({cashTestPreviewAllowed,cashTestPreviewMatches})',ctx);
 // Basis alone is insufficient even if other settings are ready.
 assert.equal(api.cashTestPreviewAllowed({basis:'CASH',enabled:true,cash_activation_ready:true}),false);
 assert.equal(api.cashTestPreviewAllowed({basis:'CASH',cash_preview_test_only:true}),true);
 assert.equal(api.cashTestPreviewAllowed({basis:'INVOICE',cash_preview_test_only:true}),false);
 const p={test_only:true,source_id:'synthetic-invoice',as_of:'2027-01-03',deferred_vat_cents:2550,reportable_vat_cents:0,opening_reported_vat_cents:0,events:[]};
 assert.equal(api.cashTestPreviewMatches(p,'synthetic-invoice','2027-01-03'),true);
 assert.equal(api.cashTestPreviewMatches({...p,test_only:false},'synthetic-invoice','2027-01-03'),false);
 assert.equal(api.cashTestPreviewMatches(p,'wrong-invoice','2027-01-03'),false);
 assert.equal(api.cashTestPreviewMatches({...p,reportable_vat_cents:null},'synthetic-invoice','2027-01-03'),false);
});

test('cash UI matches actual backend TEST projection and verified eligibility status',()=>{
 const source=script.slice(script.indexOf('function cashTestPreviewAllowed'),script.indexOf("$('cashVatAsOf').addEventListener"));
 const ctx=vm.createContext({});const api=vm.runInContext(source+'\n;({cashTestPreviewAllowed,cashTestPreviewMatches})',ctx);
 const server=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../billing/server/CashVat.gs'),'utf8')+'\n;BillingCashVat_');
 const policy={basis:'CASH',eligibility_verified:true,consistent_sales_and_purchases:true,statutory_calendar_turnover_cents:10000,eligibility_year:'2027',transition_date:'2027-01-01',preview_enabled:true};
 const sale={kind:'SALE',source_id:'synthetic-invoice',currency:'EUR',domestic:true,ordinary:true,tax_code:'FI_STANDARD',vat_bps:2550,performance_date:'2027-01-03',gross_cents:12550,vat_cents:2550,transition:'POST_CUTOVER'};
 const event={type:'PAYMENT',event_id:'synthetic-event',date:'2027-01-04',gross_cents:5020,sequence:0,approved:true,evidence_id:'SYNTHETIC-EVIDENCE',reason:'Synthetic',reference:'SYNTHETIC-REF'};
 const p=server.preview(policy,sale,[event],'2027-01-04');
 assert.equal(api.cashTestPreviewMatches(p,sale.source_id,'2027-01-04'),true);
 assert.equal(p.deferred_vat_cents,1530);assert.equal(p.reportable_vat_cents,1020);
 const eligibilityFn=script.slice(script.indexOf('function cashEligibilityText'),script.indexOf('async function renderCashVat'));
 const eligibility=vm.runInNewContext(eligibilityFn+'\n;cashEligibilityText',{money:x=>String(x)});
 assert.match(eligibility({verified:false,statutory_calendar_turnover_cents:123}),/tarkistamatta/);
 assert.doesNotMatch(eligibility({verified:false,statutory_calendar_turnover_cents:123}),/123/);
 assert.match(eligibility({calendar_year:'2027',verified:true,status:'NEAR_LIMIT_REVIEW',statutory_calendar_turnover_cents:45000000,warning_threshold_cents:45000000,threshold_cents:50000000}),/Lähestyy rajaa/);
 assert.match(eligibility({calendar_year:'2027',verified:true,status:'LIMIT_EXCEEDED_REVIEW',statutory_calendar_turnover_cents:50000001}),/Raja ylittynyt/);
});
