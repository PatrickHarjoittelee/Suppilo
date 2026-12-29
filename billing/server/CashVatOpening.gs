// Isolated TEST opening trial balance and prior-tax open-item settlements.
// No production journal, actual private balance, tax filing or bank payment.
const BillingCashVatOpening_=(()=>{
 const routes=['accounting.recordCashVatOpening','accounting.cashVatOpeningProposal','accounting.approveCashVatOpening','accounting.cashVatOpeningStatus','accounting.recordCashVatOpeningSettlement','accounting.recordCashVatOpeningAllocation','accounting.cashVatOpeningSettlementProposals','accounting.approveCashVatOpeningSettlement'];
 const writes=['accounting.recordCashVatOpening','accounting.approveCashVatOpening','accounting.recordCashVatOpeningSettlement','accounting.recordCashVatOpeningAllocation','accounting.approveCashVatOpeningSettlement'];
 const fail=(m,code='VALIDATION')=>{throw Object.assign(Error(m),{billingCode:code});};
 const need=(c,m)=>{if(!c)fail(m);},canonical=x=>BillingCore_.canonical(x),copy=x=>JSON.parse(JSON.stringify(x));
 const safe=n=>{need(Number.isSafeInteger(n),'Avaustaseen senttiraja ylittyy');return n;};
 const int=(n,min=0,max=1000000000)=>{need(Number.isSafeInteger(n)&&n>=min&&n<=max,'Virheellinen avaussumma');return n;};
 const str=(v,max=160)=>{need(typeof v==='string'&&v.trim()===v&&v.length&&v.length<=max,'Avaustositetunniste puuttuu');return v;};
 const synth=v=>{v=str(v);need(/^SYNTHETIC-[A-Za-z0-9._:-]+$/.test(v),'Vain synteettinen avaustosite');return v;};
 const digest=v=>{need(typeof v==='string'&&/^[a-f0-9]{64}$/.test(v),'Avaustositetarkiste puuttuu');return v;};
 const date=v=>{need(typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v),'Virheellinen avauspäivä');const d=new Date(v+'T00:00:00Z');need(!isNaN(d)&&d.toISOString().slice(0,10)===v,'Virheellinen avauspäivä');return v;};
 const keys=(v,allowed)=>need(v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>allowed.includes(k)),'Tuntematon avaustietokenttä');
 const setting=(t,k)=>t.Settings.find(x=>x.key===k)?.value_json;
 const bankKey=(a,b)=>a.external_account_key&&b.external_account_key&&String(a.external_account_key).toUpperCase()===String(b.external_account_key).toUpperCase()&&String(a.external_transaction_id).toUpperCase()===String(b.external_transaction_id).toUpperCase();
 function active(policy){
   need(policy?.basis==='CASH'&&policy.opening_register_test_enabled===true&&policy.journal_chart_verified===true&&policy.eligibility_verified===true&&policy.consistent_sales_and_purchases===true,'TEST-avaus ei ole luvitettu');
   need(int(policy.statutory_calendar_turnover_cents)<=50000000&&String(policy.eligibility_year)===date(policy.transition_date).slice(0,4),'Maksuperusteen edellytykset puuttuvat');
   const cutoff=date(policy.transition_date);need(cutoff===date(policy.opening_fiscal_year_start)&&cutoff.endsWith('-01'),'Avaus vaatii vahvistetun tilikauden aloituspäivän');
   const chart=BillingCashVatJournal_.chart(policy),known=policy.journal_chart_accounts,classes=policy.opening_balance_sheet_accounts;
   need(classes&&typeof classes==='object'&&!Array.isArray(classes)&&Object.entries(classes).every(([code,kind])=>known.some(x=>x.code===code&&x.active!==false)&&['ASSET','LIABILITY','EQUITY'].includes(kind)),'Vahvistettu tasetilien luokittelu puuttuu');
   const ar=chart.accounts.receivables,ap=str(policy.purchase_accounts?.payables),dov=chart.accounts.deferred_output_vat,div=str(policy.purchase_accounts?.deferred_input_vat),ov=chart.accounts.output_vat,iv=str(policy.purchase_accounts?.deductible_input_vat),clearing=chart.accounts.bank_clearing;
   const bank=policy.journal_bank_accounts;
   need(bank&&typeof bank==='object'&&!Array.isArray(bank)&&Object.keys(bank).length>0,'Pankkitilien vahvistettu kartta puuttuu');
   for(const [k,v] of Object.entries(bank)){synth(k);str(v);need(classes[v]==='ASSET','Pankki tarvitsee erillisen vahvistetun tasetilin');}
   const required=[ar,ap,dov,div,ov,iv,clearing,...Object.values(bank)];
   need(new Set(required).size===required.length&&classes[ar]==='ASSET'&&classes[ap]==='LIABILITY'&&classes[dov]==='LIABILITY'&&classes[div]==='ASSET'&&classes[ov]==='LIABILITY'&&classes[iv]==='ASSET'&&classes[clearing]==='ASSET','Avaustilien roolit eivät täsmää');
   need(!classes[chart.accounts.sales_income]&&!classes[policy.purchase_accounts?.expense]&&!classes[policy.journal_bad_debt_expense_account],'Tuloslaskelmatilejä ei saa avata');
   const periods=policy.journal_periods;need(Array.isArray(periods)&&periods.length&&new Set(periods.map(x=>x.period_id)).size===periods.length&&periods.every(x=>/^\d{4}-(0[1-9]|1[0-2])$/.test(x.period_id)&&['OPEN','LOCKED'].includes(x.status)),'Avauskaudet puuttuvat');
   return {cutoff,chart_id:chart.chart_id,classes,ar,ap,dov,div,ov,iv,clearing,bank,periods};
 }
 function enabled(t,mode,owner,actor){
   try{return mode==='TEST'&&!!owner&&owner===actor&&setting(t,'environment')==='TEST'&&setting(t,'delivery_enabled')===false&&setting(t,'accounting_sales_v1')?.basis==='CASH'&&['CashVatOpeningRegisters','CashVatOpeningEntries','CashVatOpeningSettlements','CashVatOpeningSettlementEntries'].every(k=>Array.isArray(t[k]))&&!!active(setting(t,'accounting_cash_policy_v1'));}catch(_){return false;}
 }
 const paymentEvidence=pm=>Object.fromEntries(['payment_id','source','external_account_key','external_transaction_id','currency','amount_cents','booking_date','value_date','reference','reverses_payment_id'].map(k=>[k,pm[k]??null]));
 const sum=(rs,f)=>rs.reduce((n,x)=>safe(n+f(x)),0);
 function legacyOpenGross(t,invoice,cutoff){
   const credits=t.CreditNotes.filter(x=>x.original_invoice_id===invoice.invoice_id).map(x=>t.Invoices.find(i=>i.invoice_id===x.credit_invoice_id)).filter(x=>x?.state==='ISSUED'&&x.issue_date<cutoff);
   const prior=t.PaymentAllocations.filter(a=>a.invoice_id===invoice.invoice_id&&t.Payments.some(p=>p.payment_id===a.payment_id&&p.booking_date<cutoff));
   return safe(invoice.gross_cents+sum(credits,c=>c.gross_cents)-sum(prior,a=>a.amount_cents));
 }
 function linkedInvoice(t,e,item,cutoff){
   if(!item.source_invoice_id)return;
   need(item.kind==='AR','Vanha ostotosite tarvitsee ulkoisen avaussovituksen');
   const i=t.Invoices.find(x=>x.invoice_id===item.source_invoice_id);
   need(i&&i.kind==='INVOICE'&&i.state==='ISSUED'&&i.issue_date===item.document_date&&i.service_from===item.performance_date&&(i.service_through??i.service_from)===item.performance_date&&i.invoice_number===item.document_number&&i.account_id===item.counterparty_key&&i.issue_date<cutoff&&i.currency==='EUR'&&i.seller_snapshot_json?.country==='FI'&&i.buyer_snapshot_json?.country==='FI'&&i.gross_cents===item.original_gross_cents&&i.vat_cents===item.original_vat_cents&&i.immutable_hash===item.source_sha256,'Vanhan myyntilaskun lähde ei täsmää');
   const rows=t.InvoiceRows.filter(r=>r.invoice_id===i.invoice_id).sort((a,b)=>a.row_no-b.row_no);
   need(rows.length&&rows.every(r=>r.tax_code==='FI_STANDARD'&&r.vat_bps===2550&&!r.subscription_id&&!r.period_start&&!r.period_end_exclusive),'Vanhan laskun verokohtelu vaatii erillissovituksen');
   const row=(name,r,exclude=[])=>Object.fromEntries(BILLING_SCHEMA_.tables[name].columns.filter(k=>!exclude.includes(k)).map(k=>[k,r[k]??null]));
   const actual=e.hash(canonical({invoice:row('Invoices',i,['immutable_hash','state','dispute_state','version','updated_at']),rows:rows.map(r=>row('InvoiceRows',r)),credit:null}));
   need(actual===i.immutable_hash,'Vanhan laskun muuttumaton tarkiste ei täsmää');
   need(!t.CreditNotes.some(l=>l.original_invoice_id===i.invoice_id&&t.Invoices.some(c=>c.invoice_id===l.credit_invoice_id&&c.state==='ISSUED'&&c.issue_date<cutoff)),'Aiempi hyvitys vaatii erillissovituksen');
   const prior=t.PaymentAllocations.filter(a=>a.invoice_id===i.invoice_id&&t.Payments.some(p=>p.payment_id===a.payment_id&&p.booking_date<cutoff));
   need(i.gross_cents-sum(prior,a=>a.amount_cents)===item.open_gross_cents,'Avoin myyntisaaminen ei täsmää aiempiin maksuihin');
 }
 function normalize(t,e,raw,chart,today){
   keys(raw,['cutover_date','previous_close_date','closing_evidence_id','closing_evidence_sha256','coverage','trial_balance','open_items','bank_balances','tax_opening_balances']);
   const cutoff=date(raw.cutover_date),close=date(raw.previous_close_date),d=new Date(cutoff+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-1);
   need(cutoff===chart.cutoff&&cutoff<=today&&d.toISOString().slice(0,10)===close,'Edellinen tilinpäätöspäivä ei täsmää');
   const coverageKeys=['prior_close_complete','tax_classification_complete','all_open_items_complete','bank_statement_complete','profit_loss_closed'];
   keys(raw.coverage,coverageKeys);need(coverageKeys.every(k=>raw.coverage[k]===true),'Aiemman kauden täydellinen luokittelu puuttuu');
   need(Array.isArray(raw.trial_balance)&&raw.trial_balance.length>0&&raw.trial_balance.length<=120&&Array.isArray(raw.open_items)&&raw.open_items.length<=60&&Array.isArray(raw.bank_balances),'Avaustaseen lähdelistat puuttuvat');
   const trial=raw.trial_balance.map(v=>{keys(v,['account_code','debit_cents','credit_cents']);const account_code=str(v.account_code),debit_cents=int(v.debit_cents),credit_cents=int(v.credit_cents);
     need(chart.classes[account_code]&&((debit_cents===0)!==(credit_cents===0)),'Vain vahvistetun tasetilin yksipuolinen avaus');return {account_code,debit_cents,credit_cents};}).sort((a,b)=>a.account_code.localeCompare(b.account_code));
   need(new Set(trial.map(x=>x.account_code)).size===trial.length&&sum(trial,x=>x.debit_cents)===sum(trial,x=>x.credit_cents),'Avaustase ei täsmää');
   const bal=code=>sum(trial.filter(x=>x.account_code===code),x=>x.debit_cents-x.credit_cents);
   const items=raw.open_items.map(v=>{
     keys(v,['item_key','kind','counterparty_key','document_number','document_date','performance_date','source_sha256','source_invoice_id','original_gross_cents','original_vat_cents','open_gross_cents','open_vat_cents','prior_tax_period','prior_tax_treatment','tax_evidence_id','tax_evidence_sha256','currency','domestic','ordinary','tax_code','vat_bps','fully_deductible']);
     const kind=v.kind,document_date=date(v.document_date),performance_date=date(v.performance_date),original_gross_cents=int(v.original_gross_cents,1),original_vat_cents=int(v.original_vat_cents,1),open_gross_cents=int(v.open_gross_cents,1),open_vat_cents=int(v.open_vat_cents);
     need(['AR','AP'].includes(kind)&&v.currency==='EUR'&&v.domestic===true&&v.ordinary===true&&v.tax_code==='FI_STANDARD'&&v.vat_bps===2550&&(kind==='AR'?v.fully_deductible===undefined:v.fully_deductible===true)&&v.prior_tax_treatment===(kind==='AR'?'ALREADY_REPORTED':'ALREADY_DEDUCTED')&&document_date===performance_date&&document_date<=close&&typeof v.prior_tax_period==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(v.prior_tax_period)&&v.prior_tax_period>=document_date.slice(0,7)&&v.prior_tax_period<cutoff.slice(0,7),'Aiemman ALV:n luokittelu tai kausi puuttuu');
     const product=open_gross_cents*original_vat_cents;
     need(original_vat_cents<original_gross_cents&&open_gross_cents<=original_gross_cents&&open_vat_cents<=original_vat_cents&&Number.isSafeInteger(product)&&Math.abs(open_vat_cents-Math.round(product/original_gross_cents))<=1&&
       Math.abs(original_vat_cents*10000-(original_gross_cents-original_vat_cents)*2550)<=5000,'Vain tavallinen kotimaan 25,5 % aiemmin käsitelty avoin erä');
     const document_number=v.source_invoice_id?str(v.document_number):synth(v.document_number);if(v.source_invoice_id)need(document_number.startsWith('TEST-'),'Vain synteettinen linkitetty laskunumero');
     const counterparty_key=v.source_invoice_id?str(v.counterparty_key):synth(v.counterparty_key);
     const item={item_key:synth(v.item_key),kind,counterparty_key,document_number,document_date,performance_date,source_sha256:digest(v.source_sha256),
       source_invoice_id:v.source_invoice_id==null?null:str(v.source_invoice_id),original_gross_cents,original_vat_cents,open_gross_cents,open_vat_cents,prior_tax_period:v.prior_tax_period,
       currency:'EUR',domestic:true,ordinary:true,tax_code:'FI_STANDARD',vat_bps:2550,...(kind==='AP'?{fully_deductible:true}:{}),prior_tax_treatment:v.prior_tax_treatment,tax_evidence_id:synth(v.tax_evidence_id),tax_evidence_sha256:digest(v.tax_evidence_sha256)};
     linkedInvoice(t,e,item,cutoff);return item;
   }).sort((a,b)=>a.item_key.localeCompare(b.item_key));
   need(new Set(items.map(x=>x.item_key)).size===items.length&&new Set(items.map(x=>x.source_sha256)).size===items.length&&new Set(items.map(x=>canonical([x.kind,x.counterparty_key.toUpperCase(),x.document_number.toUpperCase()]))).size===items.length&&new Set(items.filter(x=>x.source_invoice_id).map(x=>x.source_invoice_id)).size===items.filter(x=>x.source_invoice_id).length,'Avoin erä on kahdesti rekisterissä');
   need(!t.Invoices.some(i=>i.state==='ISSUING'),'Keskeneräinen lasku estää avaussovituksen');
   for(const inv of t.Invoices.filter(i=>i.kind==='INVOICE'&&i.state==='ISSUED'&&i.issue_date<cutoff)){
     const remaining=legacyOpenGross(t,inv,cutoff),linked=items.find(x=>x.source_invoice_id===inv.invoice_id);
     need(remaining>=0,'Vanha asiakkaan hyvitys- tai liikamaksusaldo vaatii erillissovituksen');
     need(remaining===0?!linked:linked?.open_gross_cents===remaining,'Kaikki vanhat avoimet Suppilo-myyntilaskut on luokiteltava täsmällisesti');
   }
   need(bal(chart.ar)===sum(items.filter(x=>x.kind==='AR'),x=>x.open_gross_cents)&&bal(chart.ap)===-sum(items.filter(x=>x.kind==='AP'),x=>x.open_gross_cents),'Saamiset ja velat eivät täsmää avoimiin eriin');
   const tx=raw.tax_opening_balances;
   keys(tx,['output_vat_net_credit_cents','deductible_input_vat_net_debit_cents','deferred_output_vat_net_credit_cents','deferred_input_vat_net_debit_cents','bank_clearing_net_debit_cents','evidence_id','evidence_sha256']);
   const tax={output_vat_net_credit_cents:int(tx.output_vat_net_credit_cents,-1000000000),deductible_input_vat_net_debit_cents:int(tx.deductible_input_vat_net_debit_cents,-1000000000),
     deferred_output_vat_net_credit_cents:int(tx.deferred_output_vat_net_credit_cents,-1000000000),deferred_input_vat_net_debit_cents:int(tx.deferred_input_vat_net_debit_cents,-1000000000),
     bank_clearing_net_debit_cents:int(tx.bank_clearing_net_debit_cents,-1000000000),evidence_id:synth(tx.evidence_id),evidence_sha256:digest(tx.evidence_sha256)};
   need(tax.output_vat_net_credit_cents===-bal(chart.ov)&&tax.deductible_input_vat_net_debit_cents===bal(chart.iv)&&tax.deferred_output_vat_net_credit_cents===-bal(chart.dov)&&tax.deferred_input_vat_net_debit_cents===bal(chart.div)&&tax.bank_clearing_net_debit_cents===bal(chart.clearing),'Aiemman ALV:n tai selvittelytilin saldo ei täsmää');
   need(tax.deferred_output_vat_net_credit_cents===0&&tax.deferred_input_vat_net_debit_cents===0&&tax.bank_clearing_net_debit_cents===0,'Aiemman kauden siirtovelka tai selvittelytili vaatii erillissovituksen');
   const banks=raw.bank_balances.map(v=>{keys(v,['external_account_key','statement_balance_cents','evidence_id','evidence_sha256']);const external_account_key=synth(v.external_account_key),account_code=chart.bank[external_account_key],statement_balance_cents=int(v.statement_balance_cents);
     need(account_code&&bal(account_code)===statement_balance_cents,'Pankin avaussaldo ei täsmää tiliotteeseen');
     return {external_account_key,statement_balance_cents,evidence_id:synth(v.evidence_id),evidence_sha256:digest(v.evidence_sha256)};
   }).sort((a,b)=>a.external_account_key.localeCompare(b.external_account_key));
   need(banks.length===Object.keys(chart.bank).length&&new Set(banks.map(x=>x.external_account_key)).size===banks.length,'Jokainen vahvistettu pankkitili vaatii avaussaldon (myös nolla)');
   return {cutover_date:cutoff,previous_close_date:close,closing_evidence_id:synth(raw.closing_evidence_id),closing_evidence_sha256:digest(raw.closing_evidence_sha256),
     coverage:copy(raw.coverage),trial_balance:trial,open_items:items,bank_balances:banks,tax_opening_balances:tax};
 }
 const chartHash=(e,chart)=>e.hash(canonical({chart_id:chart.chart_id,classes:chart.classes,ar:chart.ar,ap:chart.ap,dov:chart.dov,div:chart.div,ov:chart.ov,iv:chart.iv,clearing:chart.clearing,bank:chart.bank}));
 function verifyRegister(t,e,r,chart,day){
   const source=normalize(t,e,r.source_json,chart,day);
   need(r.status==='REVIEWED_TEST'&&r.cutover_date===source.cutover_date&&r.chart_id===chart.chart_id&&r.chart_hash===chartHash(e,chart)&&r.source_hash===e.hash(canonical(source))&&r.review_fingerprint===e.hash(canonical({source_hash:r.source_hash,chart_hash:r.chart_hash,reviewed_by:r.reviewed_by,reviewed_at:r.reviewed_at,review_reason:r.review_reason}))&&canonical(source)===canonical(r.source_json),'Avausrekisterin lähde ei täsmää');
   return source;
 }
 function openingProposal(t,e,r,chart,day){
   const source=verifyRegister(t,e,r,chart,day),lines=source.trial_balance.map(l=>({...l,role:'opening_balance'}));
   const p={schema_version:1,test_only:true,status:'PROPOSED',source_key:'cash-opening:'+source.cutover_date,opening_id:r.opening_id,source_hash:r.source_hash,chart_id:chart.chart_id,chart_hash:r.chart_hash,review_fingerprint:r.review_fingerprint,entry_type:'OPENING',accounting_date:source.cutover_date,period_id:source.cutover_date.slice(0,7),vat_effect_cents:0,
     lines,total_debit_cents:sum(lines,l=>l.debit_cents),total_credit_cents:sum(lines,l=>l.credit_cents)};
   return {...p,fingerprint:e.hash(canonical(p))};
 }
 function verifiedOpening(t,e,r,chart,day){
   const q=openingProposal(t,e,r,chart,day),entry=t.CashVatOpeningEntries.find(x=>x.opening_id===r.opening_id);
   if(entry&&(entry.status!=='POSTED_TEST'||entry.fingerprint!==q.fingerprint||canonical(entry.proposal_json)!==canonical(q)))fail('Aiempi avaustositetarkiste ei täsmää','CONFLICT');
   return {q,entry};
 }
 function bankProof(t,e,a,chart,day){
   const pm=t.Payments.find(p=>p.payment_id===a.payment_id),row=t.CashVatBankEntries?.find(x=>x.payment_id===a.payment_id);
   need(pm&&row&&['POSTED','REVERSED'].includes(pm.status)&&pm.currency==='EUR'&&pm.booking_date===pm.value_date&&date(pm.booking_date)>=chart.cutoff&&pm.booking_date<=day,'Vanha kohdistus tarvitsee vahvistetun TEST-pankkikirjauksen');
   const q=row.proposal_json,{fingerprint,...body}=q;
   need(row.status==='POSTED_TEST'&&row.fingerprint===fingerprint&&e.hash(canonical(body))===fingerprint&&q.source_hash===e.hash(canonical(paymentEvidence(pm)))&&q.payment_id===pm.payment_id&&q.lines.some(l=>l.role==='bank_clearing'&&l.account_code===chart.clearing),'Pankkikirjauksen lähde ei täsmää');
   return pm;
 }
 function settlementPayload(t,e,r,chart,day,raw,item,allocation){
   if(allocation){
     need(item.kind==='AR'&&item.source_invoice_id===allocation.invoice_id&&Number.isSafeInteger(allocation.amount_cents)&&allocation.amount_cents!==0,'Kohdistus ei kuulu vanhaan myyntisaamiseen');
     const pm=bankProof(t,e,allocation,chart,day),prior=allocation.reverses_allocation_id?t.CashVatOpeningSettlements.find(x=>x.allocation_id===allocation.reverses_allocation_id):null;
     need((allocation.amount_cents<0)===!!prior&&(!prior||prior.opening_id===r.opening_id&&prior.item_key===item.item_key),'Vanhan kohdistuksen alkuperäinen kirjaus puuttuu');
     return {source_type:'ALLOCATION',allocation_id:allocation.allocation_id,payment_id:pm.payment_id,event_date:pm.booking_date,amount_cents:allocation.amount_cents,
       reverses_settlement_id:prior?.settlement_id??null,allocation_hash:e.hash(canonical({allocation,payment:paymentEvidence(pm)}))};
   }
   keys(raw,['source','external_account_key','external_transaction_id','amount_cents','booking_date','value_date','evidence_id','evidence_sha256','reverses_settlement_id']);
   need(!item.source_invoice_id,'Linkitetyn vanhan myyntilaskun maksu tarvitsee alkuperäisen pankkikohdistuksen');
   const source=raw.source,external_account_key=synth(raw.external_account_key),external_transaction_id=synth(raw.external_transaction_id),event_date=date(raw.booking_date),amount_cents=int(raw.amount_cents,-1000000000,1000000000);
   need(source==='SYNTHETIC'&&chart.bank[external_account_key]&&event_date===date(raw.value_date)&&event_date>=chart.cutoff&&event_date<=day&&amount_cents!==0,'Virheellinen synteettinen avausmaksu');
   const reverses_settlement_id=raw.reverses_settlement_id==null?null:str(raw.reverses_settlement_id);
   need((amount_cents<0)===!!reverses_settlement_id,'Avausmaksun oikaisulähde puuttuu');
   return {source_type:'DIRECT_BANK',source,external_account_key,external_transaction_id,event_date,amount_cents,reverses_settlement_id,
     evidence_id:synth(raw.evidence_id),evidence_sha256:digest(raw.evidence_sha256)};
 }
 function verifySettlement(t,e,r,source,chart,day,x){
   const item=source.open_items.find(i=>i.item_key===x.item_key);need(item&&x.opening_id===r.opening_id,'Avausmaksun erä puuttuu');
   const raw=x.evidence_json,allocation=x.allocation_id?t.PaymentAllocations.find(a=>a.allocation_id===x.allocation_id):null;
   const payload=allocation?settlementPayload(t,e,r,chart,day,null,item,allocation):settlementPayload(t,e,r,chart,day,{source:raw.source,external_account_key:raw.external_account_key,external_transaction_id:raw.external_transaction_id,amount_cents:raw.amount_cents,booking_date:raw.event_date,value_date:raw.event_date,evidence_id:raw.evidence_id,evidence_sha256:raw.evidence_sha256,reverses_settlement_id:raw.reverses_settlement_id},item,null);
   need(canonical(payload)===canonical(raw)&&x.source_hash===e.hash(canonical({opening_id:r.opening_id,item_key:item.item_key,payload,recorded_by:x.recorded_by,recorded_at:x.recorded_at,review_reason:x.review_reason}))&&x.event_date===payload.event_date&&x.amount_cents===payload.amount_cents&&x.source_type===payload.source_type&&x.reverses_settlement_id===payload.reverses_settlement_id&&x.source===(payload.source??null)&&x.external_account_key===(payload.external_account_key??null)&&x.external_transaction_id===(payload.external_transaction_id??null)&&x.allocation_id===(payload.allocation_id??null)&&x.payment_id===(payload.payment_id??null),'Avausmaksun muuttumaton lähde ei täsmää');
   return {item,payload};
 }
 function settlementProposals(t,e,r,chart,asOf,day){
   const source=verifyRegister(t,e,r,chart,day),events=t.CashVatOpeningSettlements.filter(x=>x.opening_id===r.opening_id&&x.event_date<=asOf),remaining=Object.fromEntries(source.open_items.map(i=>[i.item_key,i.open_gross_cents]));
   const seen=new Map(),reversed=new Set(),out=[];
   for(const x of events){
     const {item,payload}=verifySettlement(t,e,r,source,chart,day,x),prev=seen.get(x.reverses_settlement_id);
     if(x.amount_cents<0){need(prev&&prev.item_key===x.item_key&&prev.amount_cents===-x.amount_cents&&prev.event_date<=x.event_date&&prev.source_type===x.source_type&&(x.source_type==='ALLOCATION'||prev.external_account_key===x.external_account_key)&&!reversed.has(prev.settlement_id),'Avausmaksun täsmällinen peruutus puuttuu');reversed.add(prev.settlement_id);}
     else need(!x.reverses_settlement_id,'Positiivinen avausmaksu ei ole peruutus');
     remaining[x.item_key]=safe(remaining[x.item_key]-x.amount_cents);need(remaining[x.item_key]>=0&&remaining[x.item_key]<=item.open_gross_cents,'Avausmaksu ylittää avoimen erän');
     seen.set(x.settlement_id,x);
     const signed=item.kind==='AR'?x.amount_cents:-x.amount_cents,bankCode=payload.source_type==='ALLOCATION'?chart.clearing:chart.bank[payload.external_account_key];
     const line=(role,code,n)=>({role,account_code:code,debit_cents:Math.max(n,0),credit_cents:Math.max(-n,0)});
     const lines=[line(payload.source_type==='ALLOCATION'?'bank_clearing':'bank',bankCode,signed),line(item.kind==='AR'?'receivables':'payables',item.kind==='AR'?chart.ar:chart.ap,-signed)];
     const q={schema_version:1,test_only:true,status:'PROPOSED',source_key:'cash-opening-settlement:'+x.settlement_id,opening_id:r.opening_id,item_key:item.item_key,settlement_id:x.settlement_id,source_hash:x.source_hash,chart_id:chart.chart_id,entry_type:'PRIOR_TAX_SETTLEMENT',
       accounting_date:x.event_date,period_id:x.event_date.slice(0,7),vat_effect_cents:0,allocation_id:x.allocation_id??null,payment_id:x.payment_id??null,source_invoice_id:item.source_invoice_id,amount_cents:x.amount_cents,
       lines,total_debit_cents:Math.abs(signed),total_credit_cents:Math.abs(signed)};
     out.push({...q,fingerprint:e.hash(canonical(q))});
   }
   const posted=t.CashVatOpeningSettlementEntries.filter(x=>x.opening_id===r.opening_id&&x.accounting_date<=asOf);
   for(let n=0;n<posted.length;n++){const q=out[n],x=posted[n];if(!q||x.status!=='POSTED_TEST'||x.fingerprint!==q.fingerprint||canonical(x.proposal_json)!==canonical(q))fail('Aiempi avausmaksukirjaus on muuttunut','CONFLICT');}
   return {source,events,proposals:out,posted,remaining};
 }
 function monthlyOpening(t,e,policy,asOf,day){
   const chart=active(policy),r=t.CashVatOpeningRegisters.find(x=>x.cutover_date===chart.cutoff);
   if(!r)return null;
   const {q,entry}=verifiedOpening(t,e,r,chart,day),settlements=settlementProposals(t,e,r,chart,asOf,day);
   return {register:r,opening_proposal:q,opening_entry:entry??null,...settlements};
 }
 function serve(req,e){
   const rid=req?.request_id??null;
   try{
     need(req?.api_version===1&&routes.includes(req.method)&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rid)&&req.params&&JSON.stringify(req).length<=250000,'Virheellinen TEST-pyyntö');
     const actor=(e.actor||'').toLowerCase();if(e.mode!=='TEST'||actor!==e.owner)fail('Vain omistajan luvitettu TEST-avaus','NOT_READY');
     const m=req.method,p=req.params,day=e.today(),now=e.now(),hash=e.hash(canonical(p));
     const data=e.lock(()=>{
       const t=e.load();if(!enabled(t,e.mode,e.owner,actor))fail('Vain omistajan luvitettu TEST-avaus','NOT_READY');
       if(!t.BillingAccess.some(g=>g.identity.toLowerCase()===actor&&g.status==='ACTIVE'&&g.role==='accountant'&&g.scope_json?.all_accounts===true))fail('Ei kirjanpito-oikeutta','FORBIDDEN');
       const policy=setting(t,'accounting_cash_policy_v1'),chart=active(policy),old=t.Operations.find(x=>x.request_id===rid);
       if(old){if(old.method!==m||old.actor_id!==actor||old.payload_hash!==hash)fail('Pyyntötunniste on jo käytössä','CONFLICT');if(old.state==='COMMITTED')return copy(old.result_json);fail('Tarkista operaation tila','UNKNOWN_OUTCOME');}
       const commit=(entity,result,action)=>{need(writes.includes(m)&&JSON.stringify(result).length<=48000,'TEST-operaation tulos liian suuri');
         t.Operations.push({request_id:rid,actor_id:actor,method:m,payload_hash:hash,state:'COMMITTED',entity_id:entity,reserved_number:null,result_json:copy(result),created_at:now,updated_at:now});
         t.AuditLog.push({event_id:e.uuid(),occurred_at:now,actor_id:actor,request_id:rid,entity_type:'cash_opening_test',entity_id:entity,action,previous_version:null,next_version:null,reason_code:'OWNER_REVIEWED_TEST',payload_hash:hash});
         e.commit(t);return copy(result);};
       const review=()=>{need(p.confirm_review===true,'Omistajan TEST-tarkastus puuttuu');return str(p.review_reason,500);};
       const approve=()=>{need(p.confirm_post===true,'Omistajan TEST-kirjausvahvistus puuttuu');return str(p.review_reason,500);};
       const openingCanPost=()=>!['JournalEntries','CashVatEntries','CashVatPurchaseEntries','CashVatBankEntries'].some(k=>(t[k]||[]).some(x=>x.accounting_date>=chart.cutoff))&&!(t.CashVatReviewPackets||[]).some(x=>x.period_id>=chart.cutoff.slice(0,7));
       const open=q=>chart.periods.some(x=>x.period_id===q.period_id&&x.status==='OPEN')&&(q.accounting_date.slice(0,4)===String(policy.eligibility_year)||policy.journal_cross_year_reviewed?.includes(q.accounting_date.slice(0,4))===true);
       let r=t.CashVatOpeningRegisters.find(x=>x.cutover_date===chart.cutoff);
       if(m==='accounting.recordCashVatOpening'){
         keys(p,['source','expected_source_hash','confirm_review','review_reason']);const reason=review(),source=normalize(t,e,p.source,chart,day),source_hash=e.hash(canonical(source));
         if(p.expected_source_hash!==undefined&&digest(p.expected_source_hash)!==source_hash)fail('Avaustuonnin tarkiste muuttui','CONFLICT');
         if(r){verifyRegister(t,e,r,chart,day);if(r.source_hash!==source_hash)fail('Avausrekisteri on jo vahvistettu eri sisällöllä','CONFLICT');return commit(r.opening_id,{opening:copy(r),duplicate:true},'DUPLICATE_OPENING');}
         const chart_hash=chartHash(e,chart),review_fingerprint=e.hash(canonical({source_hash,chart_hash,reviewed_by:actor,reviewed_at:now,review_reason:reason}));
         r={opening_id:e.uuid(),cutover_date:chart.cutoff,chart_id:chart.chart_id,chart_hash,source_hash,review_fingerprint,source_json:source,status:'REVIEWED_TEST',reviewed_by:actor,reviewed_at:now,review_reason:reason};
         t.CashVatOpeningRegisters.push(r);return commit(r.opening_id,{opening:copy(r),duplicate:false},'REVIEW_OPENING');
       }
       if(m==='accounting.cashVatOpeningStatus'&&!r){keys(p,[]);return {test_only:true,opening:null,entry:null,production_posting:false};}
       need(r,'Avausrekisteri puuttuu');
       const {q,entry}=verifiedOpening(t,e,r,chart,day);
       if(m==='accounting.cashVatOpeningProposal'){keys(p,[]);return {...q,status:entry?'POSTED_TEST':'PROPOSED',can_approve:!entry&&open(q)&&openingCanPost()};}
       if(m==='accounting.approveCashVatOpening'){
         keys(p,['fingerprint','confirm_post','review_reason']);const reason=approve();if(p.fingerprint!==q.fingerprint)fail('Avaustositetarkiste muuttui','CONFLICT');
         if(entry)return commit(r.opening_id,{journal:copy(entry),duplicate:true},'DUPLICATE_OPENING_POST');
         need(open(q)&&openingCanPost(),'Avaus on kirjattava ennen uuden kauden tapahtumia avoimelle kaudelle');
         const row={entry_id:e.uuid(),opening_id:r.opening_id,source_key:q.source_key,source_hash:q.source_hash,accounting_date:q.accounting_date,period_id:q.period_id,status:'POSTED_TEST',fingerprint:q.fingerprint,proposal_json:q,approved_by:actor,approved_at:now,review_reason:reason,total_debit_cents:q.total_debit_cents,total_credit_cents:q.total_credit_cents};
         t.CashVatOpeningEntries.push(row);return commit(r.opening_id,{journal:copy(row),duplicate:false},'POST_OPENING');
       }
       if(m==='accounting.cashVatOpeningStatus'){
         keys(p,[]);const x=settlementProposals(t,e,r,chart,day,day);
         const balances=x.source.open_items.map(i=>({...i,recorded_remaining_cents:x.remaining[i.item_key],posted_remaining_cents:safe(i.open_gross_cents-sum(x.posted.filter(y=>y.item_key===i.item_key),y=>y.proposal_json.amount_cents))}));
         return {test_only:true,opening:copy(r),entry:entry?copy(entry):null,items:balances,posted_settlements:copy(x.posted),production_posting:false,vat_effect_cents:0};
       }
       need(entry,'Kirjaa avaustase ensin');
       if(['accounting.recordCashVatOpeningSettlement','accounting.recordCashVatOpeningAllocation'].includes(m)){
         const alloc=m==='accounting.recordCashVatOpeningAllocation';keys(p,['item_key',...(alloc?['allocation_id']:['settlement']),'confirm_review','review_reason']);
         const reason=review(),source=verifyRegister(t,e,r,chart,day),item=source.open_items.find(x=>x.item_key===p.item_key);need(item,'Avoin erä puuttuu');
         const a=alloc?t.PaymentAllocations.find(x=>x.allocation_id===p.allocation_id):null;need(!alloc||a,'Vanha kohdistus puuttuu');
         const payload=settlementPayload(t,e,r,chart,day,p.settlement,item,a),source_hash=e.hash(canonical({opening_id:r.opening_id,item_key:item.item_key,payload,recorded_by:actor,recorded_at:now,review_reason:reason}));
         const prior=t.CashVatOpeningSettlements.find(x=>alloc?x.allocation_id===a.allocation_id:bankKey(x,payload));
         if(prior){verifySettlement(t,e,r,source,chart,day,prior);if(prior.item_key!==item.item_key||canonical(prior.evidence_json)!==canonical(payload)||prior.review_reason!==reason)fail('Avausmaksu on jo eri tositteella','CONFLICT');return commit(r.opening_id,{settlement:copy(prior),duplicate:true},'DUPLICATE_SETTLEMENT');}
         if(!alloc){
           need(![...t.Payments,...(t.CashVatPurchaseEvents||[]),...(t.CashVatExceptionEvidence||[]),...(t.CashPurchaseIntakeBank||[])].some(x=>bankKey(x,payload)),'Pankkitapahtuma on jo toisessa tositelähteessä');
           need(!t.CashVatOpeningSettlements.some(x=>x.evidence_json?.evidence_id===payload.evidence_id||x.evidence_json?.evidence_sha256===payload.evidence_sha256),'Avausmaksutodiste on jo käytössä');
         }else need(!(t.CashVatEntries||[]).some(x=>x.event_id==='allocation:'+a.allocation_id),'Kohdistus on jo kirjattu');
         const last=t.CashVatOpeningSettlements.filter(x=>x.opening_id===r.opening_id).at(-1);need(!last||payload.event_date>=last.event_date,'Takautuva avausmaksu vaatii oikaisusovituksen');
         const row={settlement_id:e.uuid(),opening_id:r.opening_id,item_key:item.item_key,source_type:payload.source_type,source:payload.source??null,external_account_key:payload.external_account_key??null,external_transaction_id:payload.external_transaction_id??null,allocation_id:payload.allocation_id??null,payment_id:payload.payment_id??null,event_date:payload.event_date,amount_cents:payload.amount_cents,reverses_settlement_id:payload.reverses_settlement_id,evidence_json:payload,source_hash,recorded_by:actor,recorded_at:now,review_reason:reason};
         t.CashVatOpeningSettlements.push(row);settlementProposals(t,e,r,chart,day,day);
         return commit(r.opening_id,{settlement:copy(row),duplicate:false},'REVIEW_OPENING_SETTLEMENT');
       }
       const posting=m==='accounting.approveCashVatOpeningSettlement';keys(p,posting?['source_key','fingerprint','confirm_post','review_reason']:[]);
       const x=settlementProposals(t,e,r,chart,day,day),ps=x.proposals,rows=x.posted;
       if(m==='accounting.cashVatOpeningSettlementProposals')return {test_only:true,proposals:ps.map((v,n)=>({...v,status:n<rows.length?'POSTED_TEST':'PROPOSED',can_approve:n===rows.length&&open(v)}))};
       const reason=approve(),proposal=ps.find(v=>v.source_key===p.source_key);if(!proposal||p.fingerprint!==proposal.fingerprint)fail('Avausmaksuehdotus muuttui','CONFLICT');
       const existing=rows.find(v=>v.source_key===proposal.source_key);if(existing)return commit(r.opening_id,{journal:copy(existing),duplicate:true},'DUPLICATE_SETTLEMENT_POST');
       need(ps[rows.length]===proposal&&open(proposal),'Kirjaa ensin aiemmat avausmaksut avoimelle kaudelle');
       const row={entry_id:e.uuid(),opening_id:r.opening_id,settlement_id:proposal.settlement_id,item_key:proposal.item_key,source_key:proposal.source_key,source_hash:proposal.source_hash,accounting_date:proposal.accounting_date,period_id:proposal.period_id,status:'POSTED_TEST',fingerprint:proposal.fingerprint,proposal_json:proposal,approved_by:actor,approved_at:now,review_reason:reason,total_debit_cents:proposal.total_debit_cents,total_credit_cents:proposal.total_credit_cents};
       t.CashVatOpeningSettlementEntries.push(row);return commit(r.opening_id,{journal:copy(row),duplicate:false},'POST_OPENING_SETTLEMENT');
     });
     return {ok:true,data,request_id:rid,api_version:1};
   }catch(e){return {ok:false,error:{code:e.billingCode||'INTERNAL',message:e.billingCode?e.message:'TEST-avauspalvelun virhe',field_errors:[],retryable:!!e.retryable},request_id:rid,api_version:1};}
 }
 function previewImport(t,e,raw,policy,day){
   const chart=active(policy),source=normalize(t,e,raw,chart,day),source_hash=e.hash(canonical(source)),existing=t.CashVatOpeningRegisters.find(x=>x.cutover_date===chart.cutoff);
   if(existing)verifyRegister(t,e,existing,chart,day);
   const duplicate=!!existing&&existing.source_hash===source_hash,blockers=existing&&!duplicate?['EXISTING_OPENING_DIFFERENT_SOURCE']:[];
   return {source,source_hash,summary:{trial_debit_cents:sum(source.trial_balance,x=>x.debit_cents),trial_credit_cents:sum(source.trial_balance,x=>x.credit_cents),
     open_receivables_cents:sum(source.open_items.filter(x=>x.kind==='AR'),x=>x.open_gross_cents),open_payables_cents:sum(source.open_items.filter(x=>x.kind==='AP'),x=>x.open_gross_cents),
     bank_opening_cents:sum(source.bank_balances,x=>x.statement_balance_cents),prior_reported_open_vat_cents:sum(source.open_items.filter(x=>x.kind==='AR'),x=>x.open_vat_cents),
     prior_deducted_open_vat_cents:sum(source.open_items.filter(x=>x.kind==='AP'),x=>x.open_vat_cents)},
     duplicate,existing_opening_id:existing?.opening_id??null,can_record:blockers.length===0,blockers};
 }
 return {routes,writes,enabled,serve,monthlyOpening,bankKey,legacyOpenGross,previewImport,hasVerifiedOpening:(t,e,policy,day)=>{const chart=active(policy),r=t.CashVatOpeningRegisters?.find(x=>x.cutover_date===chart.cutoff);return !!r&&!!verifiedOpening(t,e,r,chart,day).entry;}};
})();
