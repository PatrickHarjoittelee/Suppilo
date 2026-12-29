const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),exec=require('node:child_process');
const root=__dirname+'/..';
function fixture(map=new Map()){
 const ctx=vm.createContext({TextEncoder});
 vm.runInContext(fs.readFileSync(root+'/billing/practice/engine.generated.js','utf8'),ctx);
 const P=ctx.Practice,storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 return {P,a:P.create(storage,crypto.randomUUID,{request:async(k,f)=>f()}),map};
}
const row={description:'TEST-Harjoituspalvelu',unit:'kpl',quantity_milli:1000,unit_net_cents:10000,discount_bps:0,vat_bps:2550,tax_code:'FI_STANDARD'};
async function issue(a,P){const d=await a.rpc('invoices.createDraft',{account_id:P.account,currency:'EUR',rows:[row]});
 const x=await a.rpc('invoices.updateDraft',{invoice_id:d.invoice.invoice_id,expected_version:d.version,patch:{service_from:(await a.read()).date}});
 const p=await a.rpc('invoices.preview',{invoice_id:x.invoice.invoice_id,expected_version:x.version});assert.equal(p.validation.length,0);
 return a.rpc('invoices.issue',{invoice_id:x.invoice.invoice_id,expected_version:x.version});}
async function post(a,i,type){const as_of=(await a.read()).date,x=await a.rpc('accounting.cashVatEventProposals',{invoice_id:i,as_of}),p=x.proposals.find(p=>p.entry_type===type);assert.equal(p.can_approve,true);return a.rpc('accounting.approveCashVatEvent',{invoice_id:i,as_of,source_key:p.source_key,fingerprint:p.fingerprint,confirm_post:true,review_reason:'TEST'});}
async function postBuy(a,i,type){const as_of=(await a.read()).date,x=await a.rpc('accounting.cashVatPurchaseProposals',{purchase_id:i,as_of}),p=x.proposals.find(p=>p.entry_type===type);assert.equal(p.can_approve,true);return a.rpc('accounting.approveCashVatPurchaseEvent',{purchase_id:i,as_of,source_key:p.source_key,fingerprint:p.fingerprint,confirm_post:true,review_reason:'TEST'});}
test('bundled practice engine exact and browser SHA-256 verified',()=>{exec.execFileSync(process.execPath,[root+'/tools/build-billing-practice.cjs','--check']);const {P}=fixture();for(const s of ['','abc','ääkköset','x'.repeat(10000)])assert.equal(P.hash(s),crypto.createHash('sha256').update(s).digest('hex'));});
test('disposable practice with real cash VAT engine: new invoice, later payment, full credit, purchase, journal and isolated reset',async()=>{
 const realKey='crm-real-token-placeholder',map=new Map([[realKey,'never-access-this']]),{P,a}=fixture(map);
 assert.equal((await a.read()).tables.Invoices.length,0);
 for(const m of ['pdf.archive','dispatches.send','accounting.cashVatProductionPreflight','exports.create'])await assert.rejects(a.rpc(m,{}),/harjoitukseen/);
 await assert.rejects(a.rpc('accounts.get',{account_id:'REAL'}),/harjoitusasiakas/);
 const sale=await issue(a,P),id=sale.invoice.invoice_id;assert.equal(sale.invoice.invoice_number,'TEST-900001');assert.equal(sale.invoice.gross_cents,12550);
 await post(a,id,'ACCRUAL');let j=await a.rpc('accounting.cashVatTestJournal',{invoice_id:id,as_of:'2027-01-01'});assert.equal(j.deferred_output_vat_cents,2550);assert.equal(j.output_vat_cents,0);
 await a.setDate('2027-02-01');const pm=await a.rpc('payments.import',{source:'SYNTHETIC',batch_id:'TEST-1',transactions:[{external_account_key:P.bank,external_transaction_id:'TEST-1',amount_cents:5020,booking_date:'2027-02-01',reference:sale.invoice.reference}]});
 const bp=await a.rpc('accounting.cashVatBankProposal',{payment_id:pm.accepted[0]});await a.rpc('accounting.approveCashVatBank',{payment_id:pm.accepted[0],fingerprint:bp.fingerprint,confirm_post:true,review_reason:'TEST'});
 await post(a,id,'PAYMENT');j=await a.rpc('accounting.cashVatTestJournal',{invoice_id:id,as_of:'2027-02-01'});assert.equal(j.output_vat_cents,1020);assert.equal(j.deferred_output_vat_cents,1530);
 const sale2=await issue(a,P);await post(a,sale2.invoice.invoice_id,'ACCRUAL');
 const c=await a.rpc('invoices.creditDraft',{original_invoice_id:sale2.invoice.invoice_id,rows:[{original_row_id:sale2.rows[0].row_id,quantity_milli:1000,unit_net_cents:10000}],reason:'TEST-hyvitys'});await a.rpc('invoices.issue',{invoice_id:c.invoice.invoice_id,expected_version:c.version});
 await post(a,sale2.invoice.invoice_id,'CREDIT');const cj=await a.rpc('accounting.cashVatTestJournal',{invoice_id:sale2.invoice.invoice_id,as_of:'2027-02-01'});assert.equal(cj.net_sales_cents,0);assert.equal(cj.output_vat_cents,0);assert.equal(cj.deferred_output_vat_cents,0);
 const buy=await a.rpc('accounting.recordCashVatPurchase',{source:{document_kind:'INVOICE',supplier_key:'TEST-TOIMITTAJA',document_number:'TEST-2',evidence_id:'TEST-2',evidence_sha256:P.hash('TEST-2'),invoice_date:'2027-02-01',performance_date:'2027-02-01',gross_cents:12550,vat_cents:2550,currency:'EUR',domestic:true,ordinary:true,fully_deductible:true,tax_code:'FI_STANDARD',vat_bps:2550},confirm_review:true,review_reason:'TEST'});
 await postBuy(a,buy.purchase.purchase_id,'ACCRUAL');
 await a.rpc('accounting.recordCashVatPurchasePayment',{purchase_id:buy.purchase.purchase_id,payment:{source:'SYNTHETIC',external_account_key:P.bank,external_transaction_id:'TEST-3',amount_cents:5020,booking_date:'2027-02-01',value_date:'2027-02-01',reference:null,evidence_id:'TEST-3',evidence_sha256:P.hash('TEST-3')},confirm_review:true,review_reason:'TEST'});
 await postBuy(a,buy.purchase.purchase_id,'PAYMENT');
 const report=await a.rpc('accounting.cashVatMonthlyReconciliation',{period_id:'2027-02'});assert.equal(report.packet.output_vat_cents,1020);assert.equal(report.packet.deductible_input_vat_cents,1020);assert.equal(report.packet.net_vat_cents,0);assert.equal(report.packet.official_vat_return,false);
 const reload=fixture(map).a;assert.equal((await reload.read()).tables.Invoices.length,3);await reload.reset();assert.equal((await reload.read()).tables.Invoices.length,0);assert.equal(map.get(realKey),'never-access-this');assert.equal(map.has(P.key),false);
});
