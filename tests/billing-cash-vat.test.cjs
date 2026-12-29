const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../billing/server/CashVat.gs'),'utf8');
const api=vm.runInNewContext(src+'\n;BillingCashVat_');
const clone=x=>JSON.parse(JSON.stringify(x));
const policy={basis:'CASH',eligibility_verified:true,consistent_sales_and_purchases:true,statutory_calendar_turnover_cents:50000000,eligibility_year:'2027',transition_date:'2027-01-01',preview_enabled:true};
const source={kind:'SALE',source_id:'SYNTHETIC-SALE',currency:'EUR',domestic:true,ordinary:true,tax_code:'FI_STANDARD',vat_bps:2550,performance_date:'2027-01-15',gross_cents:12550,vat_cents:2550,transition:'POST_CUTOVER'};
const e=(type,event_id,date,gross_cents,more={})=>({type,event_id,date,gross_cents,sequence:0,approved:true,evidence_id:'SYNTHETIC-'+event_id,reason:'Synthetic approved source event',...more});
const run=(events,asOf='2027-12-31',s=source,p=policy)=>clone(api.preview(p,s,events,asOf));
test('cash VAT partial receipt recognizes proportion only, annual backstop then later receipt does not duplicate',()=>{
 const first=e('PAYMENT','P1','2027-02-01',5020);
 const p=run([first,first]);assert.equal(p.reportable_vat_cents,1020);assert.equal(p.deferred_vat_cents,1530);assert.equal(p.open_gross_cents,7530);
 assert.equal(p.events.length,1);assert.deepEqual(p.accrual_proposal,[{role:'receivables',debit_cents:12550,credit_cents:0},{role:'sales_income',debit_cents:0,credit_cents:10000},{role:'deferred_output_vat',debit_cents:0,credit_cents:2550}]);
 const back=run([first],'2028-01-15');assert.equal(back.reportable_vat_cents,2550);assert.equal(back.deferred_vat_cents,0);assert.equal(back.events.at(-1).type,'BACKSTOP');assert.equal(back.events.at(-1).recognized_vat_delta_cents,1530);
 const late=run([first,e('PAYMENT','P2','2028-02-01',7530)],'2028-02-01');
 assert.equal(late.reportable_vat_cents,2550);assert.equal(late.open_gross_cents,0);assert.equal(late.events.at(-1).recognized_vat_delta_cents,0);
 assert.ok(late.warnings.includes('CROSS_YEAR_ELIGIBILITY_REVIEW'));
});
test('full credit before any receipt has no negative reported VAT or anniversary tax',()=>{
 const p=run([e('CREDIT','C1','2027-03-01',12550,{vat_cents:2550})],'2028-02-01');
 assert.equal(p.reportable_vat_cents,0);assert.equal(p.deferred_vat_cents,0);assert.equal(p.open_gross_cents,0);
 assert.equal(p.events[0].recognized_vat_delta_cents,0);assert.equal(p.events[0].deferred_credit_vat_cents,2550);assert.equal(p.events.at(-1).recognized_vat_delta_cents,0);
});
test('partially paid credit requires explicit reviewed split; unpaid credit does not reduce filed VAT',()=>{
 const pay=e('PAYMENT','P1','2027-02-01',5020),credit=e('CREDIT','C1','2027-03-01',7530,{vat_cents:1530});
 assert.throws(()=>run([pay,credit]),/ALV-jako on vahvistettava/);
 const p=run([pay,{...credit,allocation:{pending:{gross_cents:7530,vat_cents:1530}}}]);
 assert.equal(p.reportable_vat_cents,1020);assert.equal(p.deferred_vat_cents,0);assert.equal(p.open_gross_cents,0);
 const refundCredit=e('CREDIT','C2','2027-04-01',5020,{vat_cents:1020}),refund=e('REFUND','R1','2027-04-02',5020,{credit_event_id:'C2'});
 const r=run([pay,{...credit,allocation:{pending:{gross_cents:7530,vat_cents:1530}}},refundCredit,refund]);
 assert.equal(r.reportable_vat_cents,0);assert.equal(r.events.at(-2).recognized_vat_delta_cents,-1020);assert.equal(r.events.at(-1).recognized_vat_delta_cents,0);assert.equal(r.refund_due_gross_cents,0);
});
test('exact bank reversal before deadline restores pending; after deadline remains recognized; conflicting replay blocked',()=>{
 const pay=e('PAYMENT','P1','2027-02-01',5020),reverse=e('REVERSAL','R1','2027-03-01',5020,{reverses_event_id:'P1'});
 const p=run([pay,reverse]);assert.equal(p.reportable_vat_cents,0);assert.equal(p.deferred_vat_cents,2550);assert.equal(p.events.at(-1).recognized_vat_delta_cents,-1020);
 const late=run([pay,{...reverse,date:'2028-02-01'}],'2028-02-01');
 assert.equal(late.reportable_vat_cents,2550);assert.equal(late.open_gross_cents,12550);assert.equal(late.events.at(-1).recognized_vat_delta_cents,0);
 assert.throws(()=>run([pay,{...pay,gross_cents:1}]),/Sama tapahtumatunniste/);
 assert.throws(()=>run([pay,{...reverse,gross_cents:100}]),/Peruutus vaatii/);
});
test('approved bad debt before recognition creates no negative VAT, later recovery recognizes once',()=>{
 const loss=e('BAD_DEBT','L1','2027-12-01',7530,{vat_cents:1530}),pay=e('PAYMENT','P1','2027-02-01',5020);
 const p=run([pay,loss],'2028-01-15');assert.equal(p.reportable_vat_cents,1020);assert.equal(p.events.at(-1).recognized_vat_delta_cents,0);assert.equal(p.deferred_vat_cents,0);
 const recovery=e('RECOVERY','R1','2028-02-01',2510,{loss_event_id:'L1'});
 const r=run([pay,loss,recovery,recovery],'2028-02-02');assert.equal(r.reportable_vat_cents,1530);assert.equal(r.events.at(-1).recognized_vat_delta_cents,510);
 const postLoss=run([{...loss,date:'2028-02-01'}],'2028-02-01');assert.equal(postLoss.reportable_vat_cents,1020);assert.equal(postLoss.events.at(-1).recognized_vat_delta_cents,-1530);
 assert.throws(()=>run([{...loss,approved:false}]),/vaatii hyväksynnän/);
});
test('purchase recognizes deductible VAT only on payment, not a sales backstop',()=>{
 const purchase={...source,kind:'PURCHASE',source_id:'SYNTHETIC-PURCHASE',fully_deductible:true};
 const p=run([], '2028-02-01',purchase);assert.equal(p.reportable_vat_cents,0);assert.equal(p.deferred_vat_cents,2550);assert.equal(p.backstop_date,null);
 const q=run([e('PAYMENT','AP1','2027-02-01',5020)],'2028-02-01',purchase);
 assert.equal(q.reportable_vat_cents,1020);assert.equal(q.deferred_vat_cents,1530);
 assert.equal(q.accrual_proposal[1].role,'deferred_input_vat');
 assert.throws(()=>run([],'2027-12-31',{...purchase,fully_deductible:false}),/vähennysoikeus/);
 assert.throws(()=>run([e('BAD_DEBT','L','2027-02-01',5020,{vat_cents:1020})],'2027-12-31',purchase),/Oston luottotappio/);
});
test('legacy already-declared open item pays in new period without re-reporting, other cutover or foreign cases fail closed',()=>{
 const legacy={...source,performance_date:'2026-12-01',transition:'LEGACY_ALREADY_REPORTED',
   cutover_review:{approved:true,evidence_id:'SYNTHETIC-OPENING',prior_period:'2026-12',reported_gross_cents:12550,reported_vat_cents:2550}};
 const r=run([e('PAYMENT','P1','2027-01-15',12550)],'2027-01-15',legacy);
 assert.equal(r.reportable_vat_cents,0);assert.equal(r.opening_reported_vat_cents,2550);assert.equal(r.accrual_proposal,null);
 assert.throws(()=>run([],'2027-02-01',{...legacy,cutover_review:null}),/Vanhan avoimen erän/);
 assert.throws(()=>run([],'2027-02-01',{...legacy,transition:'POST_CUTOVER'}),/Ennen siirtymää/);
 assert.throws(()=>run([],'2027-02-01',{...source,domestic:false}),/kotimaan/);
 assert.throws(()=>run([e('PAYMENT','ADV','2027-01-01',12550)]),/Ennakkomaksu/);
 assert.throws(()=>run([],'2027-12-31',source,{...policy,statutory_calendar_turnover_cents:50000001}),/liikevaihtoraja/);
 assert.throws(()=>run([],'2027-12-31',source,{...policy,consistent_sales_and_purchases:false}),/edellytyksiä/);
});
test('leap-day service backstop stays February and final partial rounding reconciles exactly',()=>{
 const p=run([],'2029-02-28',{...source,performance_date:'2028-02-29'});
 assert.equal(p.backstop_date,'2029-02-28');assert.equal(p.reportable_vat_cents,2550);
 const rows=[e('PAYMENT','P1','2027-02-01',1),e('PAYMENT','P2','2027-02-02',1),e('PAYMENT','P3','2027-02-03',12548)];
 const r=run(rows);assert.equal(r.reportable_vat_cents,2550);assert.equal(r.deferred_vat_cents,0);
});
