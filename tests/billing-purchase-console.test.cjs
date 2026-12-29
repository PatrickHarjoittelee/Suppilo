const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../billing/server/SalesConsole.html'),'utf8');
const script=html.slice(html.lastIndexOf('<script>')+8,html.lastIndexOf('</script>'));
const plain=x=>JSON.parse(JSON.stringify(x));
const source=script.slice(script.indexOf('const purchaseTestAllowed='),script.indexOf("$('archive').onclick=job"));
function setup(){
 const values={purchaseSelect:'purchase-uuid',purchaseAsOf:'2027-01-03',purchaseApproveReason:'Synteettinen tarkastus',purchaseKind:'RECEIPT',purchaseSupplier:'SYNTHETIC-SUPPLIER',purchaseDocument:'SYNTHETIC-DOC',purchaseEvidence:'SYNTHETIC-EVIDENCE',purchaseDigest:'a'.repeat(64),purchaseDate:'2027-01-03',purchaseGross:'125,50',purchaseVat:'25,50',purchaseSourceReason:'Synteettinen lähdetosite',purchasePaymentType:'PAYMENT',purchaseBank:'SYNTHETIC-BANK',purchaseTransaction:'SYNTHETIC-PAYMENT',purchasePayEvidence:'SYNTHETIC-PAY-EVIDENCE',purchasePayDigest:'b'.repeat(64),purchasePayDate:'2027-01-03',purchasePayGross:'50,20',purchasePayReason:'Synteettinen maksutarkastus',purchaseCreditDocument:'SYNTHETIC-CREDIT',purchaseCreditEvidence:'SYNTHETIC-CREDIT-EVIDENCE',purchaseCreditDigest:'c'.repeat(64),purchaseCreditDate:'2027-01-03',purchaseCreditGross:'75,30',purchaseCreditVat:'15,30',purchaseCreditAllocation:'split',purchasePendingGross:'75,30',purchasePendingVat:'15,30',purchasePaidGross:'0',purchasePaidVat:'0',purchaseCreditReason:'Synteettinen hyvitystarkastus'};
 const els={},calls=[];const $=id=>els[id]??(els[id]={value:values[id]||'',checked:id==='purchaseConfirmSource',hidden:true,textContent:'',options:[],addEventListener(){},replaceChildren(...args){this.options=args;}});
 const p={purchase_id:'purchase-uuid',test_only:true,source_key:'SYNTHETIC-SOURCE',fingerprint:'SYNTHETIC-FINGERPRINT',status:'PROPOSED',can_approve:true,lines:[{account_code:'SYNTHETIC-A',debit_cents:10000,credit_cents:0},{account_code:'SYNTHETIC-B',debit_cents:2550,credit_cents:0},{account_code:'SYNTHETIC-C',debit_cents:0,credit_cents:12550}],total_debit_cents:12550,total_credit_cents:12550};
 const ctx=vm.createContext({$,job:f=>f,ui:()=>{},tell:()=>{},money:String,confirm:()=>true,Option:function(t,v){this.value=v;},purchaseConfig:{basis:'CASH',cash_purchase_test_only:true},purchaseRows:[],purchaseCursor:null,purchaseEvents:[p],purchaseProposal:{proposal:p,id:p.purchase_id,date:'2027-01-03'},call:async(m,q)=>{calls.push([m,plain(q)]);return m==='accounting.journalConfig'?{basis:'CASH',cash_purchase_test_only:false}:m==='accounting.recordCashVatPurchase'?{purchase:{purchase_id:'purchase-uuid'}}:{test_only:true,purchases:[]};}});
 vm.runInContext(source+'\n;globalThis.testFns={purchaseBalanced,purchaseTestAllowed};',ctx);
 // Source event mutation handlers are the actual console code; the post-write refresh is independently tested by the engine.
 vm.runInContext('purchaseLoadProposals=async()=>{};loadPurchases=async()=>{};',ctx);
 return {ctx,calls,$,p};
}
test('AP console refuses production mutation and hides TEST inputs on server readiness check',async()=>{
 const x=setup();await x.$('openPurchases').onclick();assert.equal(x.$('purchaseTest').hidden,true);assert.match(x.$('purchaseStatus').textContent,/lukittuina/);
 for(const id of ['purchaseRecord','purchasePayment','purchaseCredit','purchaseApprove'])await assert.rejects(x.$(id).onclick(),/ei ole käytössä/);
 assert.deepEqual(x.calls,[['accounting.journalConfig',{}]]);
 assert.equal(x.ctx.testFns.purchaseTestAllowed({basis:'CASH',enabled:true,cash_activation_ready:true}),false);
 assert.equal(x.ctx.testFns.purchaseTestAllowed({basis:'CASH',cash_purchase_test_only:true}),true);
});
test('AP console validates amounts, balanced proposal, current date, review and ordering',async()=>{
 const x=setup();assert.equal(x.ctx.testFns.purchaseBalanced(x.p),true);
 assert.equal(x.ctx.testFns.purchaseBalanced({...x.p,total_credit_cents:1}),false);
 x.$('purchaseAsOf').value='2027-02-01';await assert.rejects(x.$('purchaseApprove').onclick(),/vanhentunut/);x.$('purchaseAsOf').value='2027-01-03';
 x.p.can_approve=false;await assert.rejects(x.$('purchaseApprove').onclick(),/vanhentunut/);x.p.can_approve=true;
 x.$('purchaseApproveReason').value='';await assert.rejects(x.$('purchaseApprove').onclick(),/perustelu/);x.$('purchaseApproveReason').value='Synteettinen tarkastus';
 assert.equal(x.calls.length,0);await x.$('purchaseApprove').onclick();
 assert.deepEqual(x.calls,[['accounting.approveCashVatPurchaseEvent',{purchase_id:'purchase-uuid',as_of:'2027-01-03',source_key:'SYNTHETIC-SOURCE',fingerprint:'SYNTHETIC-FINGERPRINT',confirm_post:true,review_reason:'Synteettinen tarkastus'}]]);
});
test('AP synthetic evidence forms use explicit cents, source identifiers and linked reversal',async()=>{
 const x=setup();x.$('purchaseSupplier').value='real-supplier';await assert.rejects(x.$('purchaseRecord').onclick(),/SYNTHETIC/);x.$('purchaseSupplier').value='SYNTHETIC-SUPPLIER';
 x.$('purchaseConfirmSource').checked=false;await assert.rejects(x.$('purchaseRecord').onclick(),/Vahvista/);x.$('purchaseConfirmSource').checked=true;
 await x.$('purchaseRecord').onclick();const [m,q]=x.calls[0];assert.equal(m,'accounting.recordCashVatPurchase');assert.equal(q.confirm_review,true);assert.equal(q.source.document_kind,'RECEIPT');assert.equal(q.source.gross_cents,12550);assert.equal(q.source.vat_cents,2550);assert.equal(q.source.invoice_date,q.source.performance_date);assert.equal(q.source.fully_deductible,true);
 await x.$('purchasePayment').onclick();assert.equal(x.calls[1][1].payment.amount_cents,5020);
 x.$('purchasePaymentType').value='REVERSAL';await assert.rejects(x.$('purchasePayment').onclick(),/aiempi tapahtuma/);x.$('purchasePayLink').value='synthetic-event';await x.$('purchasePayment').onclick();
 assert.equal(x.calls[2][1].payment.amount_cents,-5020);assert.equal(x.calls[2][1].payment.reverses_payment_id,'synthetic-event');
 await x.$('purchaseCredit').onclick();assert.deepEqual(x.calls[3][1].credit.allocation,{pending:{gross_cents:7530,vat_cents:1530},paid:{gross_cents:0,vat_cents:0}});
 assert.match(html,/Ostolaskut ja kuitit/);assert.match(html,/Oikeiden tositteiden tuonti ja tuotantokirjanpito eivät ole tässä vaiheessa käytettävissä/);
 assert.match(html,/Ei oikeita kuitteja/);assert.doesNotThrow(()=>new vm.Script(script));
});