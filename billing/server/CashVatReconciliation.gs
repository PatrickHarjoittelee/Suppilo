// Reviewed monthly TEST packet only. No official VAT return, payment,
// production posting or inference of statutory turnover from ledger receipts.
const BillingCashVatReconciliation_=(()=>{
 const LIMIT=50000000,WARN=45000000,canonical=x=>BillingCore_.canonical(x);
 const need=(c,m)=>{if(!c)throw Object.assign(Error(m),{billingCode:'VALIDATION'});};
 const safe=n=>{need(Number.isSafeInteger(n),'ALV-täsmäytyksen senttiraja ylittyy');return n;};
 const validDate=s=>{if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return !isNaN(d)&&d.toISOString().slice(0,10)===s;};
 const period=s=>typeof s==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(s);
 const digest=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
 const evidence=x=>x?.verified===true&&typeof x.evidence_id==='string'&&x.evidence_id.length>0&&x.evidence_id.length<=200&&digest(x.evidence_sha256)&&validDate(x.reviewed_on);
 function selectTurnover(policy,year,asOf,today){
   const raw=policy?.statutory_turnover_registers?.[year],all=Array.isArray(raw)?raw:raw?[raw]:[];
   const eligible=all.filter(r=>evidence(r)&&r.calendar_year===year&&r.method==='STATUTORY_CALENDAR_YEAR'&&r.includes_outside_suppilo===true&&
     Number.isSafeInteger(r.total_cents)&&r.total_cents>=0&&validDate(r.reviewed_through)&&r.reviewed_through.slice(0,4)===year&&r.reviewed_through>=asOf&&r.reviewed_on>=r.reviewed_through&&r.reviewed_on<=today)
     .sort((a,b)=>a.reviewed_through.localeCompare(b.reviewed_through)||a.reviewed_on.localeCompare(b.reviewed_on));
   if(!eligible.length)return null;
   // Historical packets retain their earliest sufficient reviewed snapshot.
   // Competing declarations for the same coverage date require resolution.
   const first=eligible[0],same=eligible.filter(x=>x.reviewed_through===first.reviewed_through);
   return same.every(x=>canonical(x)===canonical(first))?first:null;
 }
 function turnover(policy,year,asOf,today=asOf){
   const r=selectTurnover(policy,year,asOf,today),verified=!!r,amount=verified?r.total_cents:null;
   return {calendar_year:year,verified,reviewed_through:verified?r.reviewed_through:null,statutory_turnover_cents:amount,threshold_cents:LIMIT,warning_threshold_cents:WARN,
     remaining_to_threshold_cents:verified?safe(LIMIT-amount):null,status:!verified?'UNVERIFIED':amount>LIMIT?'LIMIT_EXCEEDED_REVIEW':amount>=WARN?'NEAR_LIMIT_REVIEW':'BELOW_WARNING',
     evidence_hash:verified?r.evidence_sha256:null,method:'VERIFIED_EXTERNAL_CALENDAR_REGISTER_NOT_BANK_OR_REVENUE_LEDGER'};
 }
 function months(from,to){
   need(period(from)&&period(to)&&from<=to,'Virheellinen ALV-kausi');const out=[],d=new Date(from+'-01T00:00:00Z');
   while(d.toISOString().slice(0,7)<=to){out.push(d.toISOString().slice(0,7));need(out.length<=60,'Liian monta ALV-kautta');d.setUTCMonth(d.getUTCMonth()+1);}return out;
 }
 function bounds(id,today){
   need(period(id)&&validDate(today),'Virheellinen ALV-kausi');const start=id+'-01',d=new Date(start+'T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+1);
   const end=d.toISOString().slice(0,10);d.setUTCDate(d.getUTCDate()-1);const last=d.toISOString().slice(0,10);
   need(start<=today,'Tuleva ALV-kausi');return {start,end,last,as_of:today<last?today:last,ended:today>=end};
 }
 function build({t,policy,period_id,today,hash,verifySale,verifyPurchase,verifyBank,verifyCutover,verifyIntake,verifyOpening}){
   const b=bounds(period_id,today),asOf=b.as_of,cutoff=policy.transition_date;
   need(validDate(cutoff)&&period_id>=cutoff.slice(0,7),'ALV-kausi edeltää siirtymää');
   const blockers=[],warnings=[],manifest=[],sales=[],ap=[],bank=[],priorOpenings=[],openingSettlements=[];let opening=null;
   const add=(code,id=null,detail_codes=undefined)=>blockers.push({code,source_id:id,...(detail_codes?{detail_codes}:{})});
   const note=(lane,rows)=>{for(const r of rows)manifest.push([lane,r.source_key,r.fingerprint]);};
   const existing=(rows,idKey,id)=>rows.filter(r=>r[idKey]===id&&r.accounting_date<=asOf);
   const verifyPrefix=(rows,qs,id)=>{
     if(rows.some((r,n)=>!qs[n]||r.status!=='POSTED_TEST'||r.source_key!==qs[n].source_key||r.fingerprint!==qs[n].fingerprint||canonical(r.proposal_json)!==canonical(qs[n])))throw Error('posted prefix');
     if(rows.length<qs.length)for(const q of qs.slice(rows.length)){add('UNPOSTED_'+q.entry_type,q.source_key);manifest.push(['unposted',q.source_key,q.fingerprint]);}
     return rows;
   };
   const configured=policy.journal_periods||[];
   const mapped=[...Object.values(policy.journal_accounts||{}),...Object.values(policy.purchase_accounts||{}),...Object.values(policy.journal_bank_accounts||{})];
   if(mapped.length<10||new Set(mapped).size!==mapped.length)add('CHART_MAPPING_OVERLAP',period_id);
   manifest.push(['chart',hash(canonical({id:policy.journal_chart_id,accounts:policy.journal_accounts,purchase:policy.purchase_accounts,bank:policy.journal_bank_accounts}))]);
   const locks=months(cutoff.slice(0,7),period_id).map(id=>({period_id:id,status:configured.find(x=>x.period_id===id)?.status??'MISSING'}));
   if(!b.ended)add('MONTH_NOT_ENDED',period_id);
   for(const p of locks)if(p.status!=='LOCKED')add('PERIOD_NOT_LOCKED',p.period_id);
   const register=policy.monthly_review_registers?.[period_id];
   for(const [key,code] of [['bank_statement','BANK_STATEMENT_COVERAGE_UNVERIFIED'],['receipt_register','RECEIPT_REGISTER_COVERAGE_UNVERIFIED'],['opening_register','OPENING_REGISTER_UNVERIFIED'],['unsupported_cases','UNSUPPORTED_CASE_REGISTER_UNVERIFIED']]){
     const r=register?.[key];if(!evidence(r)||r.reviewed_on<b.last||r.reviewed_on>today)add(code,period_id);else manifest.push(['review-register',key,hash(canonical(r))]);
   }
   const tr=turnover(policy,period_id.slice(0,4),asOf,today);
   if(tr.verified)manifest.push(['turnover-register',hash(canonical(selectTurnover(policy,period_id.slice(0,4),asOf,today)))]);
   if(!tr.verified)add('STATUTORY_TURNOVER_UNVERIFIED',period_id.slice(0,4));
   if(tr.status==='LIMIT_EXCEEDED_REVIEW')add('STATUTORY_TURNOVER_LIMIT_EXCEEDED',period_id.slice(0,4));
   if(tr.status==='NEAR_LIMIT_REVIEW')warnings.push('STATUTORY_TURNOVER_NEAR_LIMIT');
   if(verifyOpening){
     try{
       const candidate=verifyOpening(asOf);
       if(candidate){
         if(!candidate.opening_entry)add('OPENING_VOUCHER_UNPOSTED',candidate.register.opening_id);
         else{
           opening=candidate;manifest.push(['opening',opening.register.source_hash,opening.opening_entry.fingerprint]);
           openingSettlements.push(...opening.posted);note('opening-settlement',opening.posted);
           for(const q of opening.proposals.slice(opening.posted.length)){add('OPENING_SETTLEMENT_UNPOSTED',q.source_key);manifest.push(['unposted-opening-settlement',q.source_key,q.fingerprint]);}
           for(const i of opening.source.open_items.filter(x=>x.kind==='AR'))priorOpenings.push({invoice_id:i.source_invoice_id,prior_period:i.prior_tax_period,reported_vat_cents:i.open_vat_cents,open_gross_cents:i.open_gross_cents});
         }
       }
     }catch(_){add('OPENING_SOURCE_VERIFICATION_FAILED',period_id);}
   }
   if(policy.opening_register_required===true&&!opening)add('VERIFIED_OPENING_REQUIRED',period_id);
   if(!verifyOpening&&(t.CashVatOpeningRegisters||[]).some(x=>x.cutover_date<=asOf))add('OPENING_GATE_DISABLED',period_id);
   for(const i of t.Invoices.filter(x=>x.kind==='INVOICE'&&x.state==='ISSUED'&&x.issue_date<=asOf)){
     const rows=existing(t.CashVatEntries,'source_invoice_id',i.invoice_id);
     if((i.service_through??i.service_from)<cutoff){
       const linked=opening?.source.open_items.find(x=>x.source_invoice_id===i.invoice_id);
       if(opening&&!linked&&typeof BillingCashVatOpening_!=='undefined'&&BillingCashVatOpening_.legacyOpenGross(t,i,cutoff)===0&&
         !t.PaymentAllocations.some(a=>a.invoice_id===i.invoice_id&&t.Payments.some(pm=>pm.payment_id===a.payment_id&&pm.booking_date>=cutoff&&pm.booking_date<=asOf))&&
         !t.CreditNotes.some(l=>l.original_invoice_id===i.invoice_id&&t.Invoices.some(c=>c.invoice_id===l.credit_invoice_id&&c.state==='ISSUED'&&c.issue_date>=cutoff&&c.issue_date<=asOf)))continue;

       if(linked){
         if(t.CreditNotes.some(l=>l.original_invoice_id===i.invoice_id&&t.Invoices.some(c=>c.invoice_id===l.credit_invoice_id&&c.state==='ISSUED'&&c.issue_date>=cutoff&&c.issue_date<=asOf)))add('LEGACY_CREDIT_REVIEW',i.invoice_id);
         const pending=t.PaymentAllocations.filter(a=>a.invoice_id===i.invoice_id&&t.Payments.some(pm=>pm.payment_id===a.payment_id&&pm.booking_date>=cutoff&&pm.booking_date<=asOf));
         if(pending.some(a=>!openingSettlements.some(x=>x.proposal_json.allocation_id===a.allocation_id)))add('LEGACY_SETTLEMENT_UNPOSTED',i.invoice_id);
         continue;
       }
       const cut=(t.CashVatExceptionEvidence||[]).find(x=>x.invoice_id===i.invoice_id&&x.evidence_kind==='CUTOVER');
       if(!cut){add('LEGACY_OPENING_UNVERIFIED',i.invoice_id);continue;}
       try{const r=verifyCutover(cut,i);priorOpenings.push({invoice_id:i.invoice_id,prior_period:r.payload_json.prior_period,reported_vat_cents:r.payload_json.reported_vat_cents,open_gross_cents:r.payload_json.open_gross_cents});manifest.push(['cutover',r.evidence_id,r.fingerprint]);}
       catch(_){add('LEGACY_OPENING_SOURCE_CONFLICT',i.invoice_id);continue;}
       // The current legacy adapter never creates opening journals. Do not
       // mark this packet ready merely because prior VAT was reviewed.
       add('LEGACY_OPENING_JOURNAL_NOT_IMPLEMENTED',i.invoice_id);continue;
     }
     if((t.JournalEntries||[]).some(j=>j.source_invoice_id===i.invoice_id||j.original_invoice_id===i.invoice_id)){add('INVOICE_BASIS_SOURCE_REVIEW',i.invoice_id);continue;}
     try{const qs=verifySale(i,asOf),verified=verifyPrefix(rows,qs,i.invoice_id);sales.push(...verified);note('sales',verified);}
     catch(_){add('SALES_SOURCE_VERIFICATION_FAILED',i.invoice_id);}
   }
   for(const i of t.Invoices.filter(x=>x.state==='ISSUING'))add('ISSUING_INVOICE_REVIEW',i.invoice_id);
   for(const c of t.Invoices.filter(x=>x.kind==='CREDIT'&&x.state==='ISSUED'&&x.issue_date<=asOf)){
     if(!t.CreditNotes.some(l=>l.credit_invoice_id===c.invoice_id&&t.Invoices.some(i=>i.invoice_id===l.original_invoice_id&&i.kind==='INVOICE'&&i.state==='ISSUED')))add('CREDIT_LINEAGE_MISSING',c.invoice_id);
   }
   for(const p of t.CashVatPurchases.filter(x=>x.invoice_date<=asOf)){
     const rows=existing(t.CashVatPurchaseEntries,'purchase_id',p.purchase_id);
     try{const qs=verifyPurchase(p,asOf),verified=verifyPrefix(rows,qs,p.purchase_id);ap.push(...verified);note('purchase',verified);}
     catch(_){add('PURCHASE_SOURCE_VERIFICATION_FAILED',p.purchase_id);}
   }
   for(const pm of t.Payments.filter(x=>x.booking_date<=asOf&&x.booking_date>=cutoff)){
     try{
       const allocations=t.PaymentAllocations.filter(x=>x.payment_id===pm.payment_id);
       const allocated=allocations.reduce((n,a)=>safe(n+a.amount_cents),0);
       const posted=allocations.filter(a=>(sales.some(r=>r.event_id==='allocation:'+a.allocation_id&&r.source_invoice_id===a.invoice_id)||openingSettlements.some(r=>r.proposal_json.allocation_id===a.allocation_id&&r.proposal_json.source_invoice_id===a.invoice_id))).reduce((n,a)=>safe(n+a.amount_cents),0);
       if(allocated!==pm.amount_cents)add('UNMATCHED_BANK_AMOUNT',pm.payment_id);
       if(posted!==allocated)add('ALLOCATION_NOT_APPROVED',pm.payment_id);
       const row=verifyBank(pm);if(!row)add('BANK_ENTRY_UNPOSTED',pm.payment_id);else{bank.push(row);note('bank',[row]);}
     }catch(_){add('BANK_SOURCE_VERIFICATION_FAILED',pm.payment_id);}
   }
   if(!Array.isArray(t.CashPurchaseIntake)||t.Settings?.find(x=>x.key==='purchase_intake_v1')?.value_json?.test_enabled!==true)add('RECEIPT_INTAKE_NOT_CONFIGURED',period_id);
   for(const r of t.CashPurchaseIntake||[]){
     if(r.document_date<=asOf){
       try{if(!verifyIntake)throw Error('validator missing');verifyIntake(r);}catch(_){add('RECEIPT_SOURCE_VERIFICATION_FAILED',r.intake_id);}
       if(r.review_status!=='LINKED_AP_TEST'||!r.purchase_id||!t.CashVatPurchases.some(p=>p.purchase_id===r.purchase_id))add('RECEIPT_REVIEW_PENDING',r.intake_id,Array.isArray(r.tax_review_reason_codes_json)?r.tax_review_reason_codes_json.slice(0,20):[]);
       manifest.push(['intake',r.intake_id,r.source_hash,r.review_status,r.purchase_id??null,r.tax_review_reason_codes_json??[]]);
     }
   }
   for(const r of t.CashPurchaseIntakeEvidence||[]){
     if((t.CashPurchaseIntake||[]).some(x=>x.intake_id===r.intake_id&&x.document_date<=asOf))manifest.push(['intake-evidence',r.evidence_row_id,r.source_hash]);
   }
   for(const r of t.CashPurchaseIntakeBank||[]){
     if(r.booking_date>asOf)continue;
     const stage=(t.CashPurchaseIntake||[]).find(x=>x.intake_id===r.intake_id),event=(t.CashVatPurchaseEvents||[]).find(x=>x.source===r.source&&x.external_account_key?.toUpperCase()===r.external_account_key?.toUpperCase()&&x.external_transaction_id?.toUpperCase()===r.external_transaction_id?.toUpperCase());
     manifest.push(['intake-bank',r.bank_match_id,r.source_hash,event?.event_id??null]);
     if(!stage?.purchase_id||!event||event.purchase_id!==stage.purchase_id||event.event_type!=='PAYMENT'||event.gross_cents!==r.amount_cents||event.event_date!==r.booking_date||event.evidence_sha256!==r.evidence_sha256||
       !ap.some(x=>x.purchase_id===event.purchase_id&&x.event_id===event.event_id))add('INTAKE_BANK_MATCH_UNPOSTED',r.bank_match_id);
   }
   // Any persisted row not included in its verified source group cannot
   // disappear from the packet silently. Excluded amounts are not summed.
   for(const [name,rows,accepted] of [['sales',t.CashVatEntries,sales],['purchase',t.CashVatPurchaseEntries,ap],['bank',t.CashVatBankEntries,bank]]){
     for(const r of rows.filter(x=>x.accounting_date<=asOf))if(!accepted.some(x=>x.entry_id===r.entry_id))add('UNVERIFIED_POSTED_'+name.toUpperCase(),r.entry_id);
   }
   const balance=(rs,role,sign)=>rs.flatMap(r=>r.proposal_json.lines).filter(l=>l.role===role).reduce((n,l)=>safe(n+sign*(l.credit_cents-l.debit_cents)),0);
   const current=rs=>rs.filter(r=>r.accounting_date>=b.start&&r.accounting_date<b.end);
   const beforePeriod=rs=>rs.filter(r=>r.accounting_date<b.start),deltas=(rs,role,sign)=>({opening_cents:balance(beforePeriod(rs),role,sign),movement_cents:balance(current(rs),role,sign),closing_cents:balance(rs,role,sign)});
   const output=balance(current(sales),'output_vat',1),input=balance(current(ap),'deductible_input_vat',-1),deferredOutput=deltas(sales,'deferred_output_vat',1),deferredInput=deltas(ap,'deferred_input_vat',-1);
   const bankMovement=Object.fromEntries([...new Set(Object.values(policy.journal_bank_accounts||{}))].sort().map(code=>[code,
     current([...sales,...ap,...bank,...openingSettlements]).flatMap(r=>r.proposal_json.lines).filter(l=>l.role==='bank'&&l.account_code===code).reduce((n,l)=>safe(n+l.debit_cents-l.credit_cents),0)]));
   const statement=register?.bank_statement?.accounts;
   if(!Array.isArray(statement)||statement.length!==Object.keys(bankMovement).length||new Set(statement.map(x=>x.account_code)).size!==statement.length||
     statement.some(x=>!Object.prototype.hasOwnProperty.call(bankMovement,x.account_code)||![x.opening_cents,x.closing_cents,x.net_movement_cents].every(Number.isSafeInteger)||
       x.closing_cents-x.opening_cents!==x.net_movement_cents||x.net_movement_cents!==bankMovement[x.account_code]))add('BANK_STATEMENT_MOVEMENT_MISMATCH',period_id);
   else{
     manifest.push(['bank-statement-accounts',hash(canonical(statement))]);
     if(opening){
       const prior=openingRows=>openingRows.filter(x=>x.accounting_date<b.start),all=[...sales,...ap,...bank,...openingSettlements];
       for(const st of statement){
         const bankKey=Object.keys(policy.journal_bank_accounts).find(k=>policy.journal_bank_accounts[k]===st.account_code),initial=opening.source.bank_balances.find(x=>x.external_account_key===bankKey);
         const before=prior(all).flatMap(r=>r.proposal_json.lines).filter(l=>l.role==='bank'&&l.account_code===st.account_code).reduce((n,l)=>safe(n+l.debit_cents-l.credit_cents),0);
         if(!initial||st.opening_cents!==safe(initial.statement_balance_cents+before))add('BANK_OPENING_BALANCE_MISMATCH',st.account_code);
       }
     }
   }
   const clearing=safe(balance(bank,'bank_clearing',1)+balance(sales,'bank_clearing',1)+balance(openingSettlements,'bank_clearing',1));
   if(clearing!==0)add('BANK_CLEARING_BALANCE_NONZERO',period_id);
   if(deferredOutput.closing_cents<0||deferredInput.closing_cents<0)add('DEFERRED_VAT_NEGATIVE',period_id);
   blockers.sort((a,b)=>a.code.localeCompare(b.code)||String(a.source_id).localeCompare(String(b.source_id)));
   manifest.sort((a,b)=>canonical(a).localeCompare(canonical(b)));
   const body={schema_version:1,test_only:true,scope:'POSTED_TEST_CASH_VAT_RECONCILIATION',official_vat_return:false,production_posting:false,
     period_id,period_start:b.start,period_end_exclusive:b.end,as_of:asOf,period_locks:locks,
     output_vat_cents:output,deductible_input_vat_cents:input,net_vat_cents:safe(output-input),deferred_output_vat:deferredOutput,deferred_input_vat:deferredInput,
     prior_reported_opening_vat_cents:priorOpenings.reduce((n,r)=>safe(n+r.reported_vat_cents),0),prior_reported_opening_count:priorOpenings.length,
     ...(opening||policy.opening_register_required===true?{
       prior_deducted_opening_vat_cents:opening?opening.source.open_items.filter(x=>x.kind==='AP').reduce((n,x)=>safe(n+x.open_vat_cents),0):0,
       prior_deducted_opening_count:opening?opening.source.open_items.filter(x=>x.kind==='AP').length:0,
       opening_trial_balance:opening?{opening_id:opening.register.opening_id,total_debit_cents:opening.opening_entry.total_debit_cents,total_credit_cents:opening.opening_entry.total_credit_cents,
         receivables_opening_cents:opening.source.open_items.filter(x=>x.kind==='AR').reduce((n,x)=>safe(n+x.open_gross_cents),0),payables_opening_cents:opening.source.open_items.filter(x=>x.kind==='AP').reduce((n,x)=>safe(n+x.open_gross_cents),0),
         legacy_receivables_remaining_cents:opening.source.open_items.filter(x=>x.kind==='AR').reduce((n,x)=>safe(n+x.open_gross_cents-openingSettlements.filter(s=>s.item_key===x.item_key).reduce((a,s)=>safe(a+s.proposal_json.amount_cents),0)),0),
         legacy_payables_remaining_cents:opening.source.open_items.filter(x=>x.kind==='AP').reduce((n,x)=>safe(n+x.open_gross_cents-openingSettlements.filter(s=>s.item_key===x.item_key).reduce((a,s)=>safe(a+s.proposal_json.amount_cents),0)),0),
         bank_opening_cents:opening.source.bank_balances.reduce((n,x)=>safe(n+x.statement_balance_cents),0),
         prior_tax_control_balances:opening.source.tax_opening_balances,prior_tax_control_net_credit_cents:safe(opening.source.tax_opening_balances.output_vat_net_credit_cents-opening.source.tax_opening_balances.deductible_input_vat_net_debit_cents),vat_effect_cents:0}:null}:{}),
     bank_clearing_net_credit_cents:clearing,bank_movement_cents:Object.values(bankMovement).reduce((n,v)=>safe(n+v),0),posted_counts:{sales:current(sales).length,purchases:current(ap).length,bank:current(bank).length,...(opening||policy.opening_register_required===true?{opening_settlements:current(openingSettlements).length}:{})},
     statutory_turnover:tr,amounts_complete:blockers.length===0,review_status:blockers.length?'BLOCKED':'READY_FOR_OWNER_REVIEW',blocker_count:blockers.length,blockers:blockers.slice(0,100),warnings,
     source_manifest_hash:hash(canonical(manifest)),blocker_manifest_hash:hash(canonical(blockers))};
   return {...body,fingerprint:hash(canonical(body))};
 }
 function productionPreflight(policy,register,today){
   const gates=['verified_chart','opening_receivables','opening_payables','verified_bank_mapping','unsupported_cases_review','cash_vat_election','monthly_packet_review','owner_approval'];
   const statuses=gates.map(key=>({key,verified:evidence(register?.[key])&&register[key].reviewed_on<=today}));
   const tr=turnover(policy,today.slice(0,4),today),blockers=statuses.filter(x=>!x.verified).map(x=>x.key.toUpperCase());
   if(!tr.verified||tr.status==='LIMIT_EXCEEDED_REVIEW')blockers.push('STATUTORY_TURNOVER_VERIFICATION');
   // Evidence declarations are not a production posting implementation.
   return {basis:'CASH',production_posting_enabled:false,activation_ready:false,evidence_ready:false,declared_evidence_ready:blockers.length===0,actual_records_verified:false,evidence_gates:statuses,statutory_turnover:tr,
     blockers:[...blockers,'ACTUAL_PRODUCTION_EVIDENCE_NOT_VALIDATED','PRODUCTION_RUNTIME_DISABLED'],official_vat_return:false};
 }
 return {build,turnover,productionPreflight};
})();
