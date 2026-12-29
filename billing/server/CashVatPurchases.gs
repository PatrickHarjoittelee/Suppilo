// Isolated owner-approved TEST cash-basis purchases. No real documents,
// provider calls, production routes, direct bank movements or VAT filing.
const BillingCashVatPurchases_=(()=>{
 const routes=['accounting.cashVatPurchaseList','accounting.recordCashVatPurchase','accounting.recordCashVatPurchasePayment','accounting.recordCashVatPurchaseCredit','accounting.cashVatPurchaseProposals','accounting.approveCashVatPurchaseEvent','accounting.cashVatPurchaseJournal'];
 const writes=['accounting.recordCashVatPurchase','accounting.recordCashVatPurchasePayment','accounting.recordCashVatPurchaseCredit','accounting.approveCashVatPurchaseEvent'];
 const fail=(message,code='VALIDATION')=>{throw Object.assign(Error(message),{billingCode:code});};
 const need=(c,m='Virheellinen TEST-ostotapahtuma')=>{if(!c)fail(m);};
 const copy=x=>JSON.parse(JSON.stringify(x));
 const canonical=x=>BillingCore_.canonical(x);
 const date=x=>{need(typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x),'Virheellinen päivä');const d=new Date(x+'T00:00:00Z');need(!isNaN(d)&&d.toISOString().slice(0,10)===x,'Virheellinen päivä');return x;};
 const int=(v,min=0,max=1000000000)=>{need(Number.isSafeInteger(v)&&v>=min&&v<=max,'Virheellinen senttimäärä');return v;};
 const safe=v=>{need(Number.isSafeInteger(v),'Rahamäärä ylittää rajan');return v;};
 const str=(v,max=160)=>{need(typeof v==='string'&&v.trim().length>0&&v.length<=max,'TEST-lähdetunniste tai perustelu puuttuu');return v.trim();};
 const synthetic=v=>{v=str(v);need(/^(?:SYNTHETIC|TEST|BANK_TEST)[-_][A-Z0-9._:-]+$/i.test(v),'Vain synteettinen TEST-lähdetunniste sallitaan');return v;};
 const digest=v=>{need(typeof v==='string'&&/^[a-f0-9]{64}$/.test(v),'Synteettisen todisteen SHA-256 puuttuu');return v;};
 const keys=(v,allowed)=>{need(v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>allowed.includes(k)),'Tuntematon TEST-kenttä');};
 const settings=(t,k)=>t.Settings.find(x=>x.key===k)?.value_json;
 const roles=['expense','payables','deferred_input_vat','deductible_input_vat'];
 const active=(policy)=>{
   need(policy?.basis==='CASH'&&policy.preview_enabled===true&&policy.purchase_journal_test_enabled===true&&policy.journal_chart_verified===true&&policy.eligibility_verified===true&&policy.consistent_sales_and_purchases===true,'TEST-ostojen valmius, tilikartta tai maksuperusteen edellytykset puuttuvat');
   need(int(policy.statutory_calendar_turnover_cents)<=50000000&&String(policy.eligibility_year)===date(policy.transition_date).slice(0,4),'Maksuperusteen liikevaihto tai aloitus ei täsmää');
   const chart_id=str(policy.journal_chart_id,120),accounts=Object.fromEntries(roles.map(r=>[r,str(policy.purchase_accounts?.[r],120)]));
   const known=policy.journal_chart_accounts;
   need(Array.isArray(known)&&known.length>0&&known.length<=500,'Vahvistettu TEST-tilikartta puuttuu');
   const codes=known.map(x=>str(x.code,120)),valid=code=>known.some(x=>x.code===code&&x.active!==false);
   need(new Set(codes).size===codes.length&&new Set(Object.values(accounts)).size===roles.length&&Object.values(accounts).every(valid),'TEST-tilikartan roolit eivät täsmää');
   const bankMap=policy.journal_bank_accounts;
   need(bankMap&&typeof bankMap==='object'&&!Array.isArray(bankMap)&&Object.keys(bankMap).length>0,'TEST-pankkitilikartta puuttuu');
   for(const [key,code] of Object.entries(bankMap)){synthetic(key);str(code,120);need(valid(code)&&!Object.values(accounts).includes(code),'Pankkitili ei kuulu erilliseen TEST-tilikarttaan');}
   const periods=policy.journal_periods;
   need(Array.isArray(periods)&&periods.length&&periods.length<=60&&new Set(periods.map(x=>x.period_id)).size===periods.length&&periods.every(x=>/^\d{4}-(0[1-9]|1[0-2])$/.test(x.period_id)&&['OPEN','LOCKED'].includes(x.status)),'TEST-kaudet puuttuvat');
   return {chart_id,accounts,bankMap,periods};
 };
 function enabled(t,mode,owner,actor){
   try{return mode==='TEST'&&!!owner&&owner===actor&&settings(t,'environment')==='TEST'&&settings(t,'delivery_enabled')===false&&settings(t,'accounting_sales_v1')?.basis==='CASH'&&['CashVatPurchases','CashVatPurchaseEvents','CashVatPurchaseEntries'].every(k=>Array.isArray(t[k]))&&!!active(settings(t,'accounting_cash_policy_v1'));}catch(_){return false;}
 }
 function purchaseSource(raw,day,policy){
   keys(raw,['document_kind','supplier_key','document_number','evidence_id','evidence_sha256','invoice_date','performance_date','gross_cents','vat_cents','currency','domestic','ordinary','fully_deductible','tax_code','vat_bps']);
   need(['INVOICE','RECEIPT'].includes(raw.document_kind),'Vain synteettinen lasku tai kuitti');
   const gross=int(raw.gross_cents,1),vat=int(raw.vat_cents),invoice=date(raw.invoice_date),performance=date(raw.performance_date),rate=raw.vat_bps,code=BillingCashVat_.practiceTaxCode(policy,rate);
   need(code&&(rate===0?vat===0:vat>0)&&vat<gross&&Math.floor(((gross-vat)*rate+5000)/10000)===vat,'ALV ei vastaa hyväksyttyä verokantaa');
   need(invoice===performance&&invoice>=date(policy.transition_date)&&invoice<=day,'Eri suorituspäivä, tuleva tai vanha erä vaatii erilliskäsittelyn');
   need(raw.currency==='EUR'&&raw.domestic===true&&raw.ordinary===true&&raw.fully_deductible===true&&raw.tax_code===code,'Vain tavallinen kotimaan TEST-osto, jonka ALV-käsittely on hyväksytty');
   return {document_kind:raw.document_kind,supplier_key:synthetic(raw.supplier_key),document_number:synthetic(raw.document_number),evidence_id:synthetic(raw.evidence_id),evidence_sha256:digest(raw.evidence_sha256),invoice_date:invoice,performance_date:performance,gross_cents:gross,vat_cents:vat,currency:'EUR',domestic:true,ordinary:true,fully_deductible:true,tax_code:code,vat_bps:rate};
 }
 function paymentSource(raw,day,policy,chart){
   keys(raw,['source','external_account_key','external_transaction_id','amount_cents','booking_date','value_date','reference','evidence_id','evidence_sha256','reverses_payment_id','refunds_credit_id']);
   const amount=int(raw.amount_cents,-1000000000,1000000000);need(amount!==0,'Nollamaksu ei ole sallittu');
   const booking=date(raw.booking_date),value=date(raw.value_date);need(booking===value&&booking<=day&&booking>=date(policy.transition_date),'Kirjaus- ja arvopäivä tai vanha/tuleva tapahtuma vaatii erilliskäsittelyn');
   const source=raw.source??'SYNTHETIC';need(['SYNTHETIC','BANK_TEST'].includes(source),'Vain synteettinen pankkitapahtuma sallitaan');
   const account=synthetic(raw.external_account_key);need(!!chart.bankMap[account]&&Object.prototype.hasOwnProperty.call(chart.bankMap,account),'Pankkitili on vahvistettava TEST-tilikartalta');
   const rev=raw.reverses_payment_id==null?null:str(raw.reverses_payment_id),refund=raw.refunds_credit_id==null?null:str(raw.refunds_credit_id);
   need(amount>0?!rev&&!refund:!!rev!==!!refund,'Negatiivinen tapahtuma vaatii täsmällisen peruutus- tai palautuslähteen');
   return {source,external_account_key:account,external_transaction_id:synthetic(raw.external_transaction_id),amount_cents:amount,booking_date:booking,value_date:value,reference:raw.reference==null||raw.reference===''?null:synthetic(raw.reference),evidence_id:synthetic(raw.evidence_id),evidence_sha256:digest(raw.evidence_sha256),reverses_payment_id:rev,refunds_credit_id:refund};
 }
 function creditSource(raw,day,policy,rate=2550){
   keys(raw,['document_number','evidence_id','evidence_sha256','issue_date','gross_cents','vat_cents','allocation']);
   const gross=int(raw.gross_cents,1),vat=int(raw.vat_cents),issue=date(raw.issue_date);need((rate===0?vat===0:vat>0)&&vat<gross&&Math.floor(((gross-vat)*rate+5000)/10000)===vat,'Hyvityksen ALV ei vastaa alkuperäistä verokantaa');
   need(issue>=date(policy.transition_date)&&issue<=day,'Hyvityspäivä ei ole hyväksytty TEST-ajalla');
   let allocation=null;if(raw.allocation!=null){keys(raw.allocation,['pending','paid']);allocation={};for(const [k,v] of Object.entries(raw.allocation)){keys(v,['gross_cents','vat_cents']);allocation[k]={gross_cents:int(v.gross_cents),vat_cents:int(v.vat_cents)};}}
   return {document_number:synthetic(raw.document_number),evidence_id:synthetic(raw.evidence_id),evidence_sha256:digest(raw.evidence_sha256),issue_date:issue,gross_cents:gross,vat_cents:vat,allocation};
 }
 const lookup=(t,id)=>{const a=t.CashVatPurchases.find(x=>x.purchase_id===id);if(!a)fail('TEST-osto puuttuu','NOT_FOUND');return a;};
 const naturalBank=(a,b)=>a.source===b.source&&a.external_account_key===b.external_account_key&&a.external_transaction_id===b.external_transaction_id;
 function validateSource(e,row,policy,day){
   const source=purchaseSource(row.source_json,day,policy);
   need(row.source_hash===e.hash(canonical(source))&&row.status==='APPROVED_TEST'&&['supplier_key','document_number','evidence_id','evidence_sha256','invoice_date','performance_date','gross_cents','vat_cents'].every(k=>row[k]===source[k]),'Ostotositteen muuttumaton lähde ei täsmää');
   str(row.review_reason,500);str(row.approved_by);str(row.approved_at);return source;
 }
 function validateEvent(e,row,policy,day,chart,purchase){
   const s=row.event_type==='CREDIT'?creditSource(row.source_json,day,policy,purchase.source_json.vat_bps):paymentSource(row.source_json,day,policy,chart);
   const fields=row.event_type==='CREDIT'?['evidence_id','evidence_sha256']:['source','external_account_key','external_transaction_id','evidence_id','evidence_sha256'];
   need(row.source_hash===e.hash(canonical(s))&&row.status==='APPROVED_TEST'&&fields.every(k=>row[k]===s[k]),'Oston tapahtumalähteen tarkiste ei täsmää');
   const eventType=row.event_type==='CREDIT'?'CREDIT':s.amount_cents>0?'PAYMENT':s.reverses_payment_id?'REVERSAL':'REFUND';
   need(row.event_type===eventType&&row.event_date===(s.issue_date||s.booking_date)&&row.gross_cents===(s.gross_cents??Math.abs(s.amount_cents))&&
     (row.reverses_event_id??null)===(s.reverses_payment_id??null)&&(row.refunds_credit_id??null)===(s.refunds_credit_id??null),'Ostotapahtuman lähde ja päivä eivät täsmää');
   str(row.review_reason,500);str(row.approved_by);str(row.approved_at);return s;
 }
 function project(t,e,purchase,policy,chart,asOf,day){
   const s=validateSource(e,purchase,policy,day);
   const entries=t.CashVatPurchaseEvents.filter(x=>x.purchase_id===purchase.purchase_id).sort((a,b)=>a.sequence_no-b.sequence_no);
   need(entries.every((r,n)=>r.sequence_no===n&&(!n||r.event_date>=entries[n-1].event_date)),'Ostotapahtumien järjestys ei täsmää');
   const events=entries.map(r=>{
     const x=validateEvent(e,r,policy,day,chart,purchase);return {event_id:r.event_id,type:r.event_type,date:r.event_date,sequence:r.sequence_no,gross_cents:r.gross_cents,
       evidence_id:r.evidence_id,approved:true,reason:r.review_reason,...(r.event_type==='CREDIT'?{vat_cents:x.vat_cents,...(x.allocation?{allocation:x.allocation}:{})}:{payment_id:r.event_id,reference:x.reference??null}),
       ...(r.reverses_event_id?{reverses_event_id:r.reverses_event_id}:{}),...(r.refunds_credit_id?{credit_event_id:r.refunds_credit_id}:{})};
   });
   const projection=BillingCashVat_.preview(policy,{source_id:purchase.purchase_id,kind:'PURCHASE',currency:s.currency,domestic:s.domestic,ordinary:s.ordinary,fully_deductible:s.fully_deductible,tax_code:s.tax_code,vat_bps:s.vat_bps,performance_date:s.performance_date,gross_cents:s.gross_cents,vat_cents:s.vat_cents,transition:'POST_CUTOVER'},events,asOf);
   return {projection,entries};
 }
 function proposals(t,e,purchase,policy,chart,asOf,day){
   const {projection,entries}=project(t,e,purchase,policy,chart,asOf,day);
   // The disposable browser practice chart can select a distinct expense account
   // per purchase. Never modify the original document or a posted fingerprint.
   let expense=chart.accounts.expense;
   if(policy.journal_chart_id==='TEST-PRACTICE'&&policy.practice_expense_by_purchase?.[purchase.purchase_id]){
     expense=policy.practice_expense_by_purchase[purchase.purchase_id];
     need(/^TEST-KULU-(?:[A-Z]+|OMA-[0-9]{3})$/.test(expense)&&policy.journal_chart_accounts.some(a=>a.code===expense&&a.active!==false)&&
       ![...Object.values(chart.accounts),...Object.values(chart.bankMap),...Object.values(policy.journal_accounts||{})].includes(expense),'Virheellinen harjoituksen kulutili');
   }
   const line=(role,d,c,account_code=role==='expense'?expense:chart.accounts[role])=>{int(d);int(c);need(typeof account_code==='string'&&((d===0)!==(c===0)),'Virheellinen TEST-ostovienti');return {role,account_code,debit_cents:d,credit_cents:c};};
   const transfer=delta=>delta>0?[line('deductible_input_vat',delta,0),line('deferred_input_vat',0,delta)]:delta<0?[line('deferred_input_vat',-delta,0),line('deductible_input_vat',0,-delta)]:[];
   const build=(id,type,dt,hash,lines,state)=>{
     const d=lines.reduce((n,l)=>safe(n+l.debit_cents),0),c=lines.reduce((n,l)=>safe(n+l.credit_cents),0);need(d===c&&d>0,'TEST-ostovienti ei täsmää');
     const p={schema_version:1,test_only:true,status:'PROPOSED',approval_required:true,source_key:'cash-purchase:'+purchase.purchase_id+':'+id,purchase_id:purchase.purchase_id,
       source_hash:purchase.source_hash,event_id:id,entry_type:type,source_event_hash:hash,chart_id:chart.chart_id,accounting_date:dt,vat_period_id:dt.slice(0,7),
       recognized_vat_delta_cents:state.recognized_vat_delta_cents,deferred_vat_after_cents:state.deferred_vat_after_cents,reportable_vat_after_cents:state.reportable_vat_after_cents,
       lines,total_debit_cents:d,total_credit_cents:c};return {...p,fingerprint:e.hash(canonical(p))};
   };
   const out=[build('ACCRUAL','ACCRUAL',purchase.invoice_date,purchase.source_hash,projection.accrual_proposal.map(l=>line(l.role,l.debit_cents,l.credit_cents)),{recognized_vat_delta_cents:0,deferred_vat_after_cents:purchase.vat_cents,reportable_vat_after_cents:0})];
   for(const ev of projection.events){
     const r=entries.find(x=>x.event_id===ev.event_id),d=ev.recognized_vat_delta_cents,g=ev.gross_cents;
     need(!!r,'Ostotapahtuman lähde puuttuu');let lines;
     if(ev.type==='PAYMENT')lines=[line('payables',g,0),line('bank',0,g,chart.bankMap[r.external_account_key]),...transfer(d)];
     else if(ev.type==='REVERSAL')lines=[line('bank',g,0,chart.bankMap[r.external_account_key]),line('payables',0,g),...transfer(d)];
     else if(ev.type==='CREDIT'){const deferred=ev.deferred_credit_vat_cents||0,reported=-d,net=g-deferred-reported;need(reported>=0&&net>=0,'Hyvityksen erittely ei täsmää');lines=[line('payables',g,0),...(net?[line('expense',0,net)]:[]),...(deferred?[line('deferred_input_vat',0,deferred)]:[]),...(reported?[line('deductible_input_vat',0,reported)]:[])];}
     else if(ev.type==='REFUND')lines=[line('bank',g,0,chart.bankMap[r.external_account_key]),line('payables',0,g)];
     else fail('Oston poikkeustapahtuma vaatii erilliskäsittelyn');
     out.push(build(r.event_id,r.event_type,r.event_date,r.source_hash,lines,ev));
   }
   return {projection,proposals:out};
 }
 const balance=(rows,role)=>rows.flatMap(r=>r.proposal_json.lines).filter(l=>l.role===role).reduce((n,l)=>safe(n+l.debit_cents-l.credit_cents),0);
 function postedRows(t,purchase,proposals){
   const rows=t.CashVatPurchaseEntries.filter(r=>r.purchase_id===purchase.purchase_id);
   need(rows.length<=proposals.length,'Aiempi TEST-kirjaus puuttuu esikatselusta');
   for(let n=0;n<rows.length;n++){const q=proposals[n],r=rows[n];if(r.status!=='POSTED_TEST'||r.source_key!==q.source_key||r.fingerprint!==q.fingerprint||canonical(r.proposal_json)!==canonical(q))fail('Aiemman TEST-ostokirjauksen lähde tai järjestys on muuttunut','CONFLICT');}
   if(rows.length){const last=rows.at(-1).proposal_json;need(balance(rows,'deductible_input_vat')===last.reportable_vat_after_cents&&balance(rows,'deferred_input_vat')===last.deferred_vat_after_cents,'Kirjatut osto-ALV-saldot eivät täsmää');}
   return rows;
 }
 function serve(req,e){
   const rid=req?.request_id??null;
   try{
     need(req?.api_version===1&&routes.includes(req.method)&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rid)&&req.params&&JSON.stringify(req).length<=250000);
     if(!e.actor)fail('Kirjaudu Google-tilillä','AUTH_REQUIRED');
     const m=req.method,p=req.params,actor=e.actor.toLowerCase();if(e.mode!=='TEST'||actor!==e.owner)fail('Vain omistajan luvitettu TEST-osto','NOT_READY');
     const now=e.now(),day=e.today(),hash=e.hash(canonical(p));
     const data=e.lock(()=>{
       const t=e.load();if(!enabled(t,e.mode,e.owner,actor))fail('Vain omistajan luvitettu TEST-osto','NOT_READY');
       if(!t.BillingAccess.some(g=>g.identity.toLowerCase()===actor&&g.status==='ACTIVE'&&g.role==='accountant'&&g.scope_json?.all_accounts===true))fail('Ei kirjanpito-oikeutta','FORBIDDEN');
       const policy=settings(t,'accounting_cash_policy_v1'),chart=active(policy),old=t.Operations.find(x=>x.request_id===rid);
       if(old){if(old.method!==m||old.actor_id!==actor||old.payload_hash!==hash)fail('Pyyntötunniste on jo käytössä','CONFLICT');if(old.state==='COMMITTED')return copy(old.result_json);fail('Tarkista operaation tila','UNKNOWN_OUTCOME');}
       const commit=(entity,result,action)=>{need(writes.includes(m)&&JSON.stringify(result).length<=48000,'TEST-operaation tulos liian suuri');
         t.Operations.push({request_id:rid,actor_id:actor,method:m,payload_hash:hash,state:'COMMITTED',entity_id:entity,reserved_number:null,result_json:copy(result),created_at:now,updated_at:now});
         t.AuditLog.push({event_id:e.uuid(),occurred_at:now,actor_id:actor,request_id:rid,entity_type:'purchase_test',entity_id:entity,action,previous_version:null,next_version:null,reason_code:'OWNER_REVIEWED_TEST',payload_hash:hash});
         e.commit(t);return copy(result);};
       const review=()=>{need(p.confirm_review===true,'Omistajan TEST-tarkastus puuttuu');return str(p.review_reason,500);};
       if(m==='accounting.cashVatPurchaseList'){
         keys(p,['limit','cursor']);const limit=int(p.limit??30,1,100),sorted=[...t.CashVatPurchases].sort((a,b)=>a.invoice_date.localeCompare(b.invoice_date)||a.purchase_id.localeCompare(b.purchase_id));let start=0;
         if(p.cursor!=null){start=sorted.findIndex(x=>x.purchase_id===p.cursor)+1;need(start>0,'TEST-ostosivun tunniste ei täsmää');}
         const rows=sorted.slice(start,start+limit);for(const r of rows)validateSource(e,r,policy,day);
         return {test_only:true,purchases:copy(rows),next_cursor:start+limit<sorted.length?rows.at(-1).purchase_id:null};
       }
       if(m==='accounting.recordCashVatPurchase'){
         keys(p,['source','confirm_review','review_reason']);const reason=review(),source=purchaseSource(p.source,day,policy),source_hash=e.hash(canonical(source));
         const dup=t.CashVatPurchases.find(x=>x.supplier_key===source.supplier_key&&x.document_number===source.document_number);
         if(dup){validateSource(e,dup,policy,day);if(dup.source_hash!==source_hash)fail('Sama ostolasku, eri sisältö','CONFLICT');if(typeof BillingPurchaseIntake_!=='undefined')BillingPurchaseIntake_.linkPurchase(t,e,source,dup,day);return commit(dup.purchase_id,{purchase:dup,duplicate:true},'DUPLICATE_PURCHASE');}
         need(!t.CashVatPurchases.some(x=>x.evidence_id===source.evidence_id||x.evidence_sha256===source.evidence_sha256)&&!t.CashVatPurchaseEvents.some(x=>x.event_type==='CREDIT'&&(x.evidence_id===source.evidence_id||x.evidence_sha256===source.evidence_sha256)),'Sama ostotosite on jo tallennettu');
         const purchase={purchase_id:e.uuid(),supplier_key:source.supplier_key,document_number:source.document_number,evidence_id:source.evidence_id,evidence_sha256:source.evidence_sha256,invoice_date:source.invoice_date,performance_date:source.performance_date,gross_cents:source.gross_cents,vat_cents:source.vat_cents,source_hash,source_json:source,status:'APPROVED_TEST',approved_by:actor,approved_at:now,review_reason:reason};
         t.CashVatPurchases.push(purchase);if(typeof BillingPurchaseIntake_!=='undefined')BillingPurchaseIntake_.linkPurchase(t,e,source,purchase,day);return commit(purchase.purchase_id,{purchase,duplicate:false},'RECORD_PURCHASE');
       }
       const purchase=lookup(t,str(p.purchase_id));validateSource(e,purchase,policy,day);
       if(m==='accounting.recordCashVatPurchasePayment'||m==='accounting.recordCashVatPurchaseCredit'){
         const credit=m==='accounting.recordCashVatPurchaseCredit';keys(p,['purchase_id',credit?'credit':'payment','confirm_review','review_reason']);
         const reason=review(),s=credit?creditSource(p.credit,day,policy,purchase.source_json.vat_bps):paymentSource(p.payment,day,policy,chart),source_hash=e.hash(canonical(s));
         const evs=t.CashVatPurchaseEvents.filter(x=>x.purchase_id===purchase.purchase_id),type=credit?'CREDIT':s.amount_cents>0?'PAYMENT':s.reverses_payment_id?'REVERSAL':'REFUND',event_date=s.issue_date||s.booking_date;
         const dup=credit?evs.find(x=>x.event_type==='CREDIT'&&x.source_json.document_number===s.document_number):t.CashVatPurchaseEvents.find(x=>naturalBank(x,s));
         if(dup){validateEvent(e,dup,policy,day,chart,lookup(t,dup.purchase_id));if(dup.purchase_id!==purchase.purchase_id||dup.source_hash!==source_hash)fail('Sama tapahtumatunnus, eri sisältö tai ostolasku','CONFLICT');return commit(purchase.purchase_id,{event:dup,duplicate:true},'DUPLICATE_PURCHASE_EVENT');}
         if(credit){
           need(!t.CashVatPurchases.some(x=>x.evidence_id===s.evidence_id||x.evidence_sha256===s.evidence_sha256||x.supplier_key===purchase.supplier_key&&x.document_number===s.document_number)&&
             !t.CashVatPurchaseEvents.some(x=>x.event_type==='CREDIT'&&(x.evidence_id===s.evidence_id||x.evidence_sha256===s.evidence_sha256||lookup(t,x.purchase_id).supplier_key===purchase.supplier_key&&x.source_json.document_number===s.document_number)),'Sama hyvitystositteeseen liittyvä lähde on jo tallennettu');
         }else{
           if(typeof BillingPurchaseIntake_!=='undefined')BillingPurchaseIntake_.guardPayment(t,purchase,s);
           need(!(t.CashVatOpeningSettlements||[]).some(x=>typeof BillingCashVatOpening_!=='undefined'&&BillingCashVatOpening_.bankKey(x,s))&&!t.Payments.some(x=>naturalBank(x,s))&&!(t.CashVatExceptionEvidence||[]).some(x=>naturalBank(x,s)),'Pankkitapahtuma on jo käytetty toiseen kirjaukseen');
         }
         if(s.reverses_payment_id){const orig=evs.find(x=>x.event_id===s.reverses_payment_id);need(orig?.event_type==='PAYMENT'&&orig.gross_cents===-s.amount_cents&&orig.external_account_key===s.external_account_key&&!evs.some(x=>x.reverses_event_id===orig.event_id),'Peruutuksen on vastattava alkuperäistä ostomaksua täsmälleen');}
         if(s.refunds_credit_id){const orig=evs.find(x=>x.event_id===s.refunds_credit_id);need(orig?.event_type==='CREDIT','Palautus vaatii alkuperäisen hyvityslähteen');}
         need(evs.every(x=>x.event_date<=event_date),'Aiemman päivän tapahtuma vaatii erillisen tarkistuksen');
         const r={event_id:e.uuid(),purchase_id:purchase.purchase_id,event_type:type,event_date,sequence_no:evs.length,gross_cents:s.gross_cents??Math.abs(s.amount_cents),source:s.source??null,
           external_account_key:s.external_account_key??null,external_transaction_id:s.external_transaction_id??null,evidence_id:s.evidence_id,evidence_sha256:s.evidence_sha256,reverses_event_id:s.reverses_payment_id??null,refunds_credit_id:s.refunds_credit_id??null,
           source_hash,source_json:s,status:'APPROVED_TEST',approved_by:actor,approved_at:now,review_reason:reason};
         t.CashVatPurchaseEvents.push(r);const q=proposals(t,e,purchase,policy,chart,day,day);postedRows(t,purchase,q.proposals);
         return commit(purchase.purchase_id,{event:r,duplicate:false},'RECORD_PURCHASE_EVENT');
       }
       const approve=m==='accounting.approveCashVatPurchaseEvent';keys(p,['purchase_id','as_of',...(approve?['source_key','fingerprint','confirm_post','review_reason']:[])]);
       const asOf=date(p.as_of??day);need(asOf<=day,'Tulevaa tapahtumaa ei voi kirjata');
       const result=proposals(t,e,purchase,policy,chart,asOf,day),qs=result.proposals,rows=postedRows(t,purchase,qs);
       const openingPosted=()=>policy.opening_register_required!==true||(typeof BillingCashVatOpening_!=='undefined'&&BillingCashVatOpening_.enabled(t,e.mode,e.owner,actor)&&BillingCashVatOpening_.hasVerifiedOpening(t,e,policy,day));
       const open=q=>openingPosted()&&chart.periods.some(x=>x.period_id===q.vat_period_id&&x.status==='OPEN')&&(q.accounting_date.slice(0,4)===String(policy.eligibility_year)||policy.journal_cross_year_reviewed?.includes(q.accounting_date.slice(0,4))===true);
       if(m==='accounting.cashVatPurchaseProposals')return {test_only:true,purchase_id:purchase.purchase_id,as_of:asOf,projection:result.projection,proposals:qs.map((q,n)=>({...q,status:n<rows.length?'POSTED_TEST':'PROPOSED',review_required:n>=rows.length,can_approve:n===rows.length&&open(q)}))};
       if(m==='accounting.cashVatPurchaseJournal'){
         const ids=[...new Set(rows.map(r=>r.vat_period_id))].sort();
         return {test_only:true,scope:'POSTED_TEST_CASH_PURCHASES_ONLY',official_vat_return:false,purchase_id:purchase.purchase_id,as_of:asOf,entries:copy(rows),
           deductible_input_vat_cents:balance(rows,'deductible_input_vat'),deferred_input_vat_cents:balance(rows,'deferred_input_vat'),expense_net_debit_cents:balance(rows,'expense'),payables_net_credit_cents:-balance(rows,'payables'),bank_net_debit_cents:balance(rows,'bank'),
           periods:ids.map(period_id=>({period_id,deductible_input_vat_cents:balance(rows.filter(r=>r.vat_period_id===period_id),'deductible_input_vat')}))};
       }
       need(approve&&p.confirm_post===true,'Kirjanpitäjän TEST-hyväksyntä puuttuu');
       const reason=str(p.review_reason,500),q=qs.find(x=>x.source_key===p.source_key);if(!q||q.fingerprint!==p.fingerprint)fail('Tiliöintiehdotus on muuttunut','CONFLICT');
       const existing=rows.find(x=>x.source_key===q.source_key);if(existing)return commit(purchase.purchase_id,{journal:existing,duplicate:true},'DUPLICATE_PURCHASE_ENTRY');
       need(qs[rows.length]===q&&open(q),'Kirjaa ensin aiemmat tapahtumat avoimelle TEST-kaudelle');
       const row={entry_id:e.uuid(),source_key:q.source_key,purchase_id:purchase.purchase_id,event_id:q.event_id,source_hash:q.source_hash,entry_type:q.entry_type,accounting_date:q.accounting_date,vat_period_id:q.vat_period_id,status:'POSTED_TEST',fingerprint:q.fingerprint,proposal_json:q,approved_by:actor,approved_at:now,review_reason:reason,total_debit_cents:q.total_debit_cents,total_credit_cents:q.total_credit_cents};
       t.CashVatPurchaseEntries.push(row);postedRows(t,purchase,qs);
       return commit(purchase.purchase_id,{journal:row,duplicate:false},'POST_PURCHASE_TEST');
     });
     return {ok:true,data,request_id:rid,api_version:1};
   }catch(e){return {ok:false,error:{code:e.billingCode||'INTERNAL',message:e.billingCode?e.message:'TEST-ostopalvelun virhe',field_errors:[],retryable:!!e.retryable},request_id:rid,api_version:1};}
 }
 return {routes,writes,enabled,serve,monthlyProposals:(t,e,purchase,policy,asOf,day)=>proposals(t,e,purchase,policy,active(policy),asOf,day).proposals};
})();