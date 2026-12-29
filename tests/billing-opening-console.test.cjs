const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../billing/server/SalesConsole.html'),'utf8');
const script=html.slice(html.lastIndexOf('<script>')+8,html.lastIndexOf('</script>'));
const plain=x=>JSON.parse(JSON.stringify(x));
const opening={opening_id:'SYNTHETIC-OPEN',status:'REVIEWED_TEST'};
const p={test_only:true,opening_id:opening.opening_id,source_key:'SYNTHETIC-SOURCE',fingerprint:'a'.repeat(64),entry_type:'OPENING',vat_effect_cents:0,lines:[{account_code:'TEST-A',debit_cents:10000,credit_cents:0},{account_code:'TEST-B',debit_cents:0,credit_cents:10000}],total_debit_cents:10000,total_credit_cents:10000,status:'PROPOSED',can_approve:true};
test('only explicit TEST availability permits balanced zero-current-VAT opening voucher or settlement',()=>{
 const source=script.slice(script.indexOf('const openingAllowed='),script.indexOf('function clearOpeningDetails(){'));
 const settlement={...p,entry_type:'PRIOR_TAX_SETTLEMENT',source_key:'SYNTHETIC-SETTLEMENT'};
 const ctx=vm.createContext({openingCfg:{basis:'CASH',cash_opening_test_only:true},openingRecord:{opening,entry:null},openingProposal:p,openingSettlements:[settlement],openingSelected:settlement});
 const api=vm.runInContext(source+'\n;({openingAllowed,openingBalanced,openingCanApprove,openingCanApproveSettlement})',ctx);
 assert.equal(api.openingCanApprove(),true);assert.equal(api.openingCanApproveSettlement(),false);assert.equal(api.openingBalanced({...p,vat_effect_cents:1}),false);assert.equal(api.openingBalanced({...p,total_credit_cents:1}),false);
 ctx.openingRecord.entry={status:'POSTED_TEST'};assert.equal(api.openingCanApprove(),false);assert.equal(api.openingCanApproveSettlement(),true);
 ctx.openingCfg.cash_production_preflight_read_only=true;assert.equal(api.openingCanApproveSettlement(),false);
});
test('dry-run schema binds exact source fingerprint, validates SHA map, no automatic apply',()=>{
 const source=script.slice(script.indexOf('let openingImportPreview='),script.indexOf('function renderOpeningImport(r){'));
 const elements={},$=id=>elements[id]??(elements[id]={value:'',replaceChildren(){}}),ctx=vm.createContext({$,openingCfg:{basis:'CASH',cash_opening_test_only:true,cash_opening_import_preview_test_only:true},openingAllowed:c=>c?.cash_opening_test_only===true});
 const f=vm.runInContext(source+'\n;({openingImportParams,openingImportCanRecord,openingImportMatches,currentOpeningImportRequest})',ctx);
 $('openingImportFormat').value='JSON';$('openingImportJson').value='{"synthetic":true}';$('openingJsonHash').value='b'.repeat(64);
 assert.deepEqual(plain(f.openingImportParams()),{format:'JSON',text:'{"synthetic":true}',expected_sha256:{opening_json:'b'.repeat(64)}});
 const preview={test_only:true,format:'JSON',source_hash:'c'.repeat(64),input_hashes:{opening_json:'b'.repeat(64)},summary:{trial_debit_cents:10000,trial_credit_cents:10000,open_receivables_cents:0,open_payables_cents:0,bank_opening_cents:10000,prior_reported_open_vat_cents:0,prior_deducted_open_vat_cents:0},source:{trial_balance:[],open_items:[],bank_balances:[]},duplicate:false,can_record:true,blockers:[],can_apply:false,production_posting:false};
 assert.equal(f.openingImportMatches(preview),true);assert.equal(f.openingImportMatches({...preview,can_apply:true}),false);
 ctx.preview=preview;vm.runInContext('openingImportPreview=preview;openingImportRequest=currentOpeningImportRequest()',ctx);assert.equal(f.openingImportCanRecord(),true);$('openingImportJson').value='changed';assert.equal(f.openingImportCanRecord(),false);
 $('openingImportFormat').value='CSV_BUNDLE';for(const id of ['openingMetadataJson','openingTrialCsv','openingItemsCsv','openingBanksCsv'])$(id).value='SYNTHETIC';
 $('openingCsvHashes').value=JSON.stringify({metadata_json:'a'.repeat(64)});assert.throws(()=>f.openingImportParams(),/tiivisteet/);
 $('openingCsvHashes').value=JSON.stringify(Object.fromEntries(['metadata_json','trial_csv','open_items_csv','bank_balances_csv'].map(k=>[k,'a'.repeat(64)])));assert.equal(f.openingImportParams().format,'CSV_BUNDLE');
 assert.match(html,/Esikatselu ei tallenna eikä kirjaa mitään/);assert.match(html,/Ei pankkiyhteyttä/);assert.doesNotThrow(()=>new vm.Script(script));
});
test('opening review and bank dry-run use explicit separate routes; preview never posts or records',()=>{
 assert.match(script,/accounting.previewCashVatOpeningImport/);assert.match(script,/accounting.recordCashVatOpening/);assert.match(script,/expected_source_hash:source_hash/);assert.match(script,/accounting.approveCashVatOpening/);assert.match(script,/accounting.approveCashVatOpeningSettlement/);assert.match(script,/accounting.previewCashVatBankStatement/);
 const bank=script.slice(script.indexOf("$('previewBankImport').onclick=job"),script.indexOf('let monthReviewConfig='));
 assert.doesNotMatch(bank,/recordCashVat|approveCashVat/);
});

test('actual final bank preview never equates exact duplicate source with a posted ledger entry',()=>{
 const crypto=require('node:crypto'),hash=x=>crypto.createHash('sha256').update(x).digest('hex');
 const backend=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../billing/server/Core.gs'),'utf8')+'\n'+fs.readFileSync(path.join(__dirname,'../billing/server/CashVatImportPreview.gs'),'utf8')+'\n;BillingCashVatImportPreview_');
 const t={Payments:[{payment_id:'SYNTHETIC-PAYMENT',external_account_key:'SYNTHETIC-BANK',external_transaction_id:'SYNTHETIC-DUPLICATE',amount_cents:5020,booking_date:'2027-01-02',value_date:'2027-01-02',reference:'12345'}],PaymentAllocations:[],CashVatBankEntries:[]};
 const policy={transition_date:'2027-01-01',journal_chart_verified:true,journal_chart_accounts:[{code:'TEST-BANK'}],journal_bank_accounts:{'SYNTHETIC-BANK':'TEST-BANK'}};
 const statement={statement_id:'SYNTHETIC-STATEMENT',external_account_key:'SYNTHETIC-BANK',currency:'EUR',period_start:'2027-01-01',period_end:'2027-01-31',opening_balance_cents:10000,closing_balance_cents:15020};
 const params={format:'CSV',delimiter:';',statement,text:'external_transaction_id;booking_date;value_date;amount_cents;reference;booking_status;reversal_indicator\nSYNTHETIC-DUPLICATE;2027-01-02;2027-01-02;5020;12345;BOOK;false\n'};
 const r=plain(backend.bankPreview(t,{hash},policy,params,'2027-02-01'));assert.equal(r.transactions[0].status,'EXACT_DUPLICATE');assert.equal(r.transactions[0].matches[0].posting_entry_present,false);assert.ok(r.transactions[0].review_reasons.includes('EXISTING_SOURCE_POSTING_REVIEW'));
 const tables=[],out={replaceChildren(...args){this.children=args;}},doc={createElement(){return {textContent:'',className:''};}};
 const source=script.slice(script.indexOf('const bankImportReviewLabel='),script.indexOf("$('openingImportFormat').onchange="));
 const ctx=vm.createContext({document:doc,$:()=>out,money:String,importHex:v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v),table(el,headers,rows){tables.push(plain(rows));}});
 const ui=vm.runInContext(source+'\n;({renderBankImport,bankImportMatchText,bankImportReviewLabel})',ctx);
 ui.renderBankImport(r);const cells=tables.flat(2).join(' ');
 assert.match(cells,/Sama lähde, ei uusi \(ei todiste kirjauksesta\)/);assert.match(cells,/TESTI-kirjausriviä ei löytynyt/);assert.match(cells,/kirjaus tai kohdistus on tarkistettava/);
 t.CashVatBankEntries=[{payment_id:'SYNTHETIC-PAYMENT',status:'POSTED_TEST'}];const withEntry=plain(backend.bankPreview(t,{hash},policy,params,'2027-02-01'));
 assert.equal(withEntry.transactions[0].matches[0].posting_entry_present,true);assert.ok(withEntry.transactions[0].matches[0].allocation_review_pending);assert.match(ui.bankImportMatchText(withEntry.transactions[0].matches[0]),/ei varmennettu kirjaus/);assert.match(ui.bankImportMatchText(withEntry.transactions[0].matches[0]),/maksukohdistus tarkistettava/);
});
