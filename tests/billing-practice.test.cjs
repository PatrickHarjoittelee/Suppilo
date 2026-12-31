const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),exec=require('node:child_process');
const root=__dirname+'/..';
function fixture(map=new Map()){
 const ctx=vm.createContext({TextEncoder});
 vm.runInContext(fs.readFileSync(root+'/billing/practice/engine.generated.js','utf8'),ctx);
 const P=ctx.Practice,storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 return {P,a:P.create(storage,crypto.randomUUID,{request:async(k,f)=>f()}),map};
}
const row={description:'TEST-Harjoituspalvelu',unit:'kpl',quantity_milli:1000,unit_net_cents:10000,discount_bps:0,vat_bps:2550,tax_code:'FI_STANDARD'};
async function issue(a,P,account=P.account){const d=await a.rpc('invoices.createDraft',{account_id:account,currency:'EUR',rows:[row]});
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

test('Spara TEST Oy has two distinct synthetic customers and incoming counterparties; review links original once',async()=>{
 const {P,a,map}=fixture(),[kiinteisto,tekniikka]=P.companies;
 assert.equal(P.seller.name,'Spara TEST Oy');assert.notEqual(kiinteisto.account_id,tekniikka.account_id);assert.notEqual(kiinteisto.supplier_key,tekniikka.supplier_key);
 const search=await a.rpc('accounts.search',{query:'TEST'});assert.equal(search.items.length,2);
 const first=await issue(a,P,kiinteisto.account_id),second=await issue(a,P,tekniikka.account_id);
 assert.equal(first.invoice.buyer_snapshot_json.name,'TEST Kiinteistö Oy');assert.equal(second.invoice.buyer_snapshot_json.name,'TEST Tekniikka Oy');assert.equal(first.invoice.seller_snapshot_json.name,'Spara TEST Oy');
 await assert.rejects(a.rpc('accounts.get',{account_id:'REAL-ID'}),/harjoitusasiakas/);
 await assert.rejects(a.receive('REAL-ID',10000),/harjoitustoimittaja/);
 const r1=await a.receive(kiinteisto.account_id,10000),r2=await a.receive(tekniikka.account_id,18000);
 assert.equal(r1.intake.supplier_legal_key,kiinteisto.supplier_key);assert.equal(r2.intake.supplier_legal_key,tekniikka.supplier_key);
 assert.equal(r1.intake.review_status,'READY_FOR_AP_TEST');assert.equal(r2.intake.review_status,'READY_FOR_AP_TEST');
 assert.equal((await a.read()).tables.CashVatPurchases.length,0);assert.equal((await a.read()).tables.CashVatPurchaseEntries.length,0);
 const accepted=await a.accept(r1.intake.intake_id),duplicate=await a.accept(r1.intake.intake_id);
 assert.equal(duplicate.duplicate,true);assert.equal(duplicate.purchase.purchase_id,accepted.purchase.purchase_id);
 const r3=await a.receive(kiinteisto.account_id,5000);assert.notEqual(r3.intake.document_number,r1.intake.document_number);
 await a.accept(r2.intake.intake_id);const x=await a.read();
 assert.equal(x.tables.CashVatPurchases.length,2);assert.equal(x.tables.CashVatPurchaseEntries.length,0);
 assert.equal(x.tables.CashPurchaseIntakeEvidence.length,3);assert.equal(x.tables.CashPurchaseIntake.find(i=>i.intake_id===r1.intake.intake_id).review_status,'LINKED_AP_TEST');
 await postBuy(a,accepted.purchase.purchase_id,'ACCRUAL');assert.equal((await a.read()).tables.CashVatPurchaseEntries.length,1);
 const reload=fixture(map).a;assert.equal((await reload.read()).tables.CashPurchaseIntake.length,3);
 map.set('real-crm','unchanged');await reload.reset();assert.equal((await reload.read()).tables.CashPurchaseIntake.length,0);assert.equal(map.get('real-crm'),'unchanged');
});
test('existing version-one practice records remain intact when naming the test company',async()=>{
 const {P,a,map}=fixture();const s=await issue(a,P);await post(a,s.invoice.invoice_id,'ACCRUAL');
 const previous=JSON.parse(map.get(P.key));previous.version=1;previous.tables.Settings.find(r=>r.key==='seller').value_json={name:'Synteettinen Myyjä Oy',tax_id:'TEST-ONLY',address:'Testikatu 2',postal_code:'00000',city:'Testikaupunki',country:'FI'};map.set(P.key,JSON.stringify(previous));
 const x=await a.read();assert.equal(x.version,2);assert.equal(x.tables.Settings.find(r=>r.key==='seller').value_json.name,'Spara TEST Oy');
 assert.deepEqual(JSON.parse(JSON.stringify(x.tables.Invoices)),previous.tables.Invoices);
 assert.deepEqual(JSON.parse(JSON.stringify(x.tables.CashVatEntries)),previous.tables.CashVatEntries);
 const next=await issue(a,P,P.companies[1].account_id);assert.equal(next.invoice.invoice_number,'TEST-900002');assert.equal(next.invoice.seller_snapshot_json.name,'Spara TEST Oy');
 assert.equal((await a.rpc('accounting.cashVatTestJournal',{invoice_id:s.invoice.invoice_id,as_of:'2027-01-01'})).deferred_output_vat_cents,2550);
});

test('practice expense selection is per purchase and immutable after posting; all domestic practice rates and matching',async()=>{
 const {P,a,map}=fixture(),[c]=P.companies,expenses=P.expenseAccounts;
 const originals=[];
 for(const [rate,vat,code] of [[2550,2550,expenses[1].code],[1350,1350,expenses[2].code],[1000,1000,expenses[3].code],[0,0,expenses[4].code]]){
  const r=await a.receive(c.account_id,10000,'RECEIPT',rate);
  assert.equal(r.intake.review_status,'READY_FOR_AP_TEST');assert.equal(r.intake.source_json.supplier_vat_cents,vat);
  const p=await a.accept(r.intake.intake_id,code),id=p.purchase.purchase_id;
  assert.equal(p.purchase.source_json.vat_bps,rate);
  const q=await a.rpc('accounting.cashVatPurchaseProposals',{purchase_id:id,as_of:'2027-01-01'});
  assert.equal(q.proposals[0].lines.find(l=>l.role==='expense').account_code,code);
  assert.equal(q.proposals[0].lines.find(l=>l.role==='expense').debit_cents,10000);
  await postBuy(a,id,'ACCRUAL');await assert.rejects(a.chooseExpense(id,expenses[5].code),/Kirjattua/);
  const wrong=await a.simulateBank(10000+vat-1);
  await assert.rejects(a.matchBank(r.intake.intake_id,wrong.external_transaction_id),/ei täsmää/);
  const b=await a.simulateBank(10000+vat);const m=await a.matchBank(r.intake.intake_id,b.external_transaction_id);
  assert.equal(m.event.gross_cents,10000+vat);assert.equal(m.match.external_transaction_id,b.external_transaction_id);
  assert.equal((await a.matchBank(r.intake.intake_id,b.external_transaction_id)).duplicate,true);
  await postBuy(a,id,'PAYMENT');
  const j=await a.rpc('accounting.cashVatPurchaseJournal',{purchase_id:id,as_of:'2027-01-01'});
  assert.equal(j.deductible_input_vat_cents,vat);assert.equal(j.deferred_input_vat_cents,0);assert.equal(j.expense_net_debit_cents,10000);
  originals.push({id,intake:r.intake.intake_id,b});
 }
 const state=await a.read();assert.equal(state.tables.CashPurchaseIntakeBank.length,4);assert.equal(state.tables.CashVatPurchaseEvents.length,4);
 await assert.rejects(a.matchBank(originals[1].intake,originals[0].b.external_transaction_id),/jo täsmäytetty/);
 const j=await a.rpc('accounting.cashVatMonthlyReconciliation',{period_id:'2027-01'});assert.equal(j.packet.deductible_input_vat_cents,4900);
 const reload=fixture(map).a;assert.equal((await reload.read()).practiceBank.length,8);
 for(const {id} of originals)assert.equal((await reload.rpc('accounting.cashVatPurchaseJournal',{purchase_id:id,as_of:'2027-01-01'})).expense_net_debit_cents,10000);
 const r=await reload.receive(c.account_id,10000),p=await reload.accept(r.intake.intake_id);const id=p.purchase.purchase_id;await reload.chooseExpense(id,expenses[5].code);await postBuy(reload,id,'ACCRUAL');
 assert.equal((await reload.rpc('accounting.cashVatPurchaseJournal',{purchase_id:id,as_of:'2027-01-01'})).entries[0].proposal_json.lines[0].account_code,expenses[5].code);
});

test('reduced-rate invoice partial payment recognizes only paid VAT in the payment month',async()=>{
 const {P,a}=fixture(),r=await a.receive(P.account,10000,'INVOICE',1350),p=await a.accept(r.intake.intake_id,P.expenseAccounts[3].code),id=p.purchase.purchase_id;
 await postBuy(a,id,'ACCRUAL');assert.equal((await a.rpc('accounting.cashVatMonthlyReconciliation',{period_id:'2027-01'})).packet.deductible_input_vat_cents,0);
 await a.setDate('2027-02-01');const b=await a.simulateBank(5675);await a.matchBank(r.intake.intake_id,b.external_transaction_id);await postBuy(a,id,'PAYMENT');
 const j=await a.rpc('accounting.cashVatPurchaseJournal',{purchase_id:id,as_of:'2027-02-01'});assert.equal(j.deductible_input_vat_cents,675);assert.equal(j.deferred_input_vat_cents,675);assert.equal(j.expense_net_debit_cents,10000);
 assert.equal((await a.rpc('accounting.cashVatMonthlyReconciliation',{period_id:'2027-02'})).packet.deductible_input_vat_cents,675);
});

test('new named expense account survives reload and appears on the actual journal without modifying previous entries',async()=>{
 const {P,a,map}=fixture();const x=await a.read(),names=P.getExpenseAccounts(x).map(a=>a.name);
 for(const name of ['Ohjelmistot ja lisenssit','Infrakulut','Matkakulut','Palaverikulut','Markkinointikulut','Vuokrat ja toimitilat'])assert.ok(names.includes(name),name);
 const r=await a.receive(P.account,10000),p=await a.accept(r.intake.intake_id,P.expenseAccounts[1].code);await postBuy(a,p.purchase.purchase_id,'ACCRUAL');const previous=JSON.stringify((await a.read()).tables.CashVatPurchaseEntries);
 const account=await a.addExpense('  Vakuutus  kulut  ');assert.equal(account.code,'TEST-KULU-OMA-001');assert.equal(account.name,'Vakuutus kulut');await assert.rejects(a.addExpense('vakuutus kulut'),/jo olemassa/);
 const second=await a.addExpense('Testin oma kulutili');assert.equal(second.code,'TEST-KULU-OMA-002');
 const reload=fixture(map).a,s=await reload.read();assert.equal(P.expenseName(account.code,s),'Vakuutus kulut');assert.equal(JSON.stringify(s.tables.CashVatPurchaseEntries),previous);
 const next=await reload.receive(P.account,10000,'INVOICE',1350),accepted=await reload.accept(next.intake.intake_id,account.code),id=accepted.purchase.purchase_id;
 await postBuy(reload,id,'ACCRUAL');const j=await reload.rpc('accounting.cashVatPurchaseJournal',{purchase_id:id,as_of:'2027-01-01'});assert.equal(j.entries[0].proposal_json.lines.find(l=>l.role==='expense').account_code,account.code);assert.equal(j.expense_net_debit_cents,10000);
 await assert.rejects(reload.chooseExpense(id,second.code),/Kirjattua/);
 const report=await reload.rpc('accounting.cashVatMonthlyReconciliation',{period_id:'2027-01'});assert.equal(report.packet.deductible_input_vat_cents,0);await reload.reset();assert.equal((await reload.read()).practiceExpenseAccounts.length,0);
});

test('monthly manual TEST statement reconciles integer cents, persists and links exact synthetic documents only with explicit review',async()=>{
 const {P,a,map}=fixture(),sale=(await issue(a,P)).invoice;
 const intake=(await a.receive(P.account,10000,'RECEIPT',1350)).intake;
 const buy=(await a.accept(intake.intake_id)).purchase;
 await a.setDate('2027-01-31');
 const meta={month:'2027-01',end:'2027-01-31',opening_cents:100000,closing_cents:100700};
 const rows=[
  {external_transaction_id:'SYNTHETIC-SALE-1',booking_date:'2027-01-01',value_date:'2027-01-01',amount_cents:12550,reference:sale.reference,description:'TEST-myynnin suoritus'},
  {external_transaction_id:'SYNTHETIC-PURCHASE-1',booking_date:'2027-01-02',value_date:'2027-01-02',amount_cents:-11350,reference:'',description:'TEST-osto'},
  {external_transaction_id:'SYNTHETIC-BANK-FEE-1',booking_date:'2027-01-30',value_date:'2027-01-30',amount_cents:-500,reference:'',description:'TEST-pankkikulu'}
 ];
 const before=JSON.stringify((await a.read()).tables);
 const p=await a.previewStatement(meta,rows);
 assert.equal(p.calculated_closing_cents,100700);assert.equal(p.balance_difference_cents,0);assert.equal(p.reviewReady,true);assert.equal(p.review_required_count,3);assert.equal(p.can_apply,false);
 assert.equal(JSON.stringify((await a.read()).tables),before);
 await assert.rejects(a.matchStatement(meta.month,rows[0].external_transaction_id,{invoice_id:sale.invoice_id}),/Tallenna/);
 const invalid=await a.saveStatement({...meta,closing_cents:100701},rows);assert.equal(invalid.reviewReady,false);
 await assert.rejects(a.matchStatement(meta.month,rows[0].external_transaction_id,{invoice_id:sale.invoice_id}),/ei ole valmis/);
 await a.saveStatement(meta,rows);assert.equal((await a.statementStatus(meta.month)).saved.reconciled,true);
 assert.equal(JSON.stringify((await a.read()).tables),before);
 await a.matchStatement(meta.month,rows[0].external_transaction_id,{invoice_id:sale.invoice_id});
 await a.matchStatement(meta.month,rows[1].external_transaction_id,{intake_id:intake.intake_id});
 const state=await a.read();assert.equal(state.tables.PaymentAllocations.length,1);assert.equal(state.tables.CashPurchaseIntakeBank.length,1);assert.equal(state.tables.CashVatPurchaseEvents.length,1);
 assert.equal(state.tables.CashVatEntries.length,0);assert.equal(state.tables.CashVatBankEntries.length,0);assert.equal(state.tables.CashVatPurchaseEntries.length,0);
 const updated=await a.statementStatus(meta.month);assert.equal(updated.preview.duplicate_count,2);assert.equal(updated.preview.new_count,1);assert.equal(updated.preview.locked,true);
 await assert.rejects(a.matchStatement(meta.month,rows[1].external_transaction_id,{intake_id:intake.intake_id}),/ei ole valmis/);
 await assert.rejects(a.saveStatement({...meta,closing_cents:100701},rows),/lukittu/);
 const reloaded=fixture(map).a;await reloaded.setDate('2027-02-28');assert.equal((await reloaded.statementStatus('2027-02')).previousClosing,100700);
 const next={month:'2027-02',end:'2027-02-28',opening_cents:100700,closing_cents:100700};
 const mismatch=await reloaded.previewStatement({...next,opening_cents:100000},[]);assert.equal(mismatch.openingMatches,false);assert.equal(mismatch.reviewReady,false);
 await assert.rejects(reloaded.saveStatement({...next,opening_cents:100000},[]),/Alkusaldo/);
 await assert.rejects(reloaded.previewStatement(next,[{...rows[2],booking_date:'2027-02-01',value_date:'2027-02-01'}]),/toisen kuukauden/);
 await reloaded.saveStatement(next,[]);assert.equal((await reloaded.statementStatus('2027-02')).preview.balance_reconciled,true);
 await reloaded.reset();assert.equal((await reloaded.read()).practiceStatements.length,0);
});

test('canonical synthetic CSV preview validates exact format, duplicates, booking dates, balance and does not persist',async()=>{
 const {a}=fixture();await a.setDate('2027-01-31');
 const meta={month:'2027-01',end:'2027-01-31',opening_cents:1000,closing_cents:999};
 const header='external_transaction_id;booking_date;value_date;amount_cents;reference;booking_status;reversal_indicator\n';
 const row='SYNTHETIC-ONE;2027-01-03;2027-01-03;-1;;BOOK;false';
 const {rows,preview}=await a.importStatement(meta,header+row,';');
 assert.equal(rows[0].amount_cents,-1);assert.equal(preview.calculated_closing_cents,999);assert.equal(preview.reviewReady,true);assert.equal((await a.read()).practiceStatements.length,0);
 await assert.rejects(a.importStatement(meta,header+row+'\n'+row,';'),/kahdesti/);
 await assert.rejects(a.importStatement(meta,header+row.replace('SYNTHETIC-ONE','REAL-ONE'),';'),/synteettinen/);
 await assert.rejects(a.importStatement(meta,header+row.replace('-1','-0.01'),';'),/sentti/);
 await assert.rejects(a.importStatement(meta,header+row.replace('2027-01-03','2027-02-03'),';'),/kauden/);
 await assert.rejects(a.importStatement(meta,header+row.replace('BOOK','PENDING'),';'),/kauden/);
 await a.saveStatement(meta,rows);
 assert.equal((await a.statementStatus(meta.month)).saved.rows[0].external_transaction_id,'SYNTHETIC-ONE');
});

test('expanded TEST cost labels keep original accounts and exclude special tax/financing categories',async()=>{
 const {P,a}=fixture(),state=await a.read(),accounts=P.getExpenseAccounts(state);
 assert.equal(new Set(accounts.map(x=>x.code)).size,accounts.length);
 for(const label of ['Alihankinta','ATK-laitteiden pienhankinnat','Ajoneuvokulut','Hallintopalvelut','Tutkimus- ja kehityskulut','Puhelin- ja tietoliikennekulut','Varastovuokrat'])assert.ok(accounts.some(x=>x.name===label),label);
 assert.ok(P.reviewLabels.some(x=>x.includes('lain')));
 assert.ok(!accounts.some(x=>/Laina|Ennakkovero|Ennakonpidätysvelka|Edustuskulut/.test(x.name)));
 let p=state.tables.Settings.find(x=>x.key==='accounting_cash_policy_v1').value_json;
 assert.ok(accounts.every(a=>p.journal_chart_accounts.some(c=>c.code===a.code&&c.active)));
});

test('missing TEST receipt is created from exact saved negative event once and never accepted or booked automatically',async()=>{
 const {P,a}=fixture(); await a.setDate('2027-01-31');
 const meta={month:'2027-01',end:'2027-01-31',opening_cents:10000,closing_cents:0};
 const row={external_transaction_id:'SYNTHETIC-DEMO-MISSING',booking_date:'2027-01-20',value_date:'2027-01-20',amount_cents:-10000,reference:'',description:'TEST-palvelu'};
 await assert.rejects(a.receiveStatementReceipt(meta.month,row.external_transaction_id,P.account,0),/Tallenna/);
 await a.saveStatement(meta,[row]);await a.setDate('2027-02-01');
 const r=await a.receiveStatementReceipt(meta.month,row.external_transaction_id,P.account,0);
 assert.equal(r.intake.document_date,'2027-01-20');assert.equal(r.intake.source_json.gross_cents,10000);assert.equal(r.intake.review_status,'READY_FOR_AP_TEST');
 const retry=await a.receiveStatementReceipt(meta.month,row.external_transaction_id,P.account,0);
 assert.equal(retry.intake.intake_id,r.intake.intake_id);assert.equal(retry.duplicate,true);
 await assert.rejects(a.receiveStatementReceipt(meta.month,row.external_transaction_id,P.companies[1].account_id,0),/erilainen/);
 let state=await a.read();assert.equal(state.tables.CashPurchaseIntake.length,1);assert.equal(state.tables.CashVatPurchases.length,0);assert.equal(state.tables.CashVatPurchaseEntries.length,0);
 const accepted=await a.accept(r.intake.intake_id,'TEST-KULU-HALLINTO');await a.matchStatement(meta.month,row.external_transaction_id,{intake_id:r.intake.intake_id});
 state=await a.read();assert.equal(state.tables.CashVatPurchaseEvents.length,1);assert.equal(state.tables.CashVatPurchaseEntries.length,0);assert.equal(P.selectedExpense(state,accepted.purchase.purchase_id),'TEST-KULU-HALLINTO');
 await assert.rejects(a.receiveStatementReceipt(meta.month,row.external_transaction_id,P.account,0),/ei kelpaa/);
});
