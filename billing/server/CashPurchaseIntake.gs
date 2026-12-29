// Synthetic TEST intake is separate from VAT posting. Immutable documents and evidence
// converge on reviewed legal supplier identity + document number; no actual uploads.
const BillingPurchaseIntake_=(()=>{
 const routes=['accounting.purchaseIntakeList','accounting.purchaseIntakeGet','accounting.recordPurchaseIntake','accounting.matchPurchaseIntakeBank'];
 const writes=routes.slice(2);
 const fail=(m,code='VALIDATION')=>{throw Object.assign(Error(m),{billingCode:code});};
 const need=(c,m='Virheellinen TEST-ostotosite')=>{if(!c)fail(m);};
 const copy=x=>JSON.parse(JSON.stringify(x)),canonical=x=>BillingCore_.canonical(x);
 const obj=(p,keys)=>need(p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).every(k=>keys.includes(k)),'Tuntematon TEST-kenttä');
 const str=(v,max=160)=>{need(typeof v==='string'&&v.trim().length>0&&v.length<=max,'TEST-tunniste tai perustelu puuttuu');return v.trim();};
 const synthetic=v=>{v=str(v);need(/^SYNTHETIC-[A-Z0-9._:-]+$/i.test(v),'Vain synteettinen TEST-lähdetunniste sallitaan');return v.toUpperCase();};
 const hashValue=v=>{need(typeof v==='string'&&/^[a-f0-9]{64}$/.test(v),'TEST-todisteen SHA-256 puuttuu');return v;};
 const int=(v,min=0,max=1000000000)=>{need(Number.isSafeInteger(v)&&v>=min&&v<=max,'Virheellinen senttimäärä');return v;};
 const date=v=>{need(typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v),'Virheellinen päivä');const d=new Date(v+'T00:00:00Z');need(!isNaN(d)&&d.toISOString().slice(0,10)===v,'Virheellinen päivä');return v;};
 const getSetting=(t,k)=>t.Settings.find(x=>x.key===k)?.value_json;
 const enabled=(t,mode,owner,actor)=>mode==='TEST'&&!!owner&&owner===actor&&getSetting(t,'environment')==='TEST'&&getSetting(t,'delivery_enabled')===false&&getSetting(t,'purchase_intake_v1')?.test_enabled===true&&['CashPurchaseIntake','CashPurchaseIntakeEvidence','CashPurchaseIntakeBank'].every(k=>Array.isArray(t[k]));
 const profile=(raw,day)=>{
   obj(raw,['supplier_legal_key','supplier_country','supplier_identity_verified','document_number','document_kind','document_date','performance_date','currency','gross_cents','supplier_vat_cents','reverse_charge','deduction','ordinary','tax_lines']);
   need(raw.supplier_identity_verified===true,'Toimittajan oikeushenkilön tunnistus tarkistettava');
   const country=str(raw.supplier_country,2).toUpperCase(),currency=str(raw.currency,3).toUpperCase();need(/^[A-Z]{2}$/.test(country)&&/^[A-Z]{3}$/.test(currency),'Maa tai valuutta virheellinen');
   need(['INVOICE','RECEIPT','CREDIT'].includes(raw.document_kind)&&['FULL','PARTIAL','NONE','UNKNOWN'].includes(raw.deduction)&&typeof raw.reverse_charge==='boolean'&&typeof raw.ordinary==='boolean','Tarkista tositelaji ja verokäsittely');
   const document_date=date(raw.document_date),performance_date=raw.performance_date==null?null:date(raw.performance_date);need(document_date<=day&&(!performance_date||performance_date<=day),'Tuleva TEST-tosite ei ole sallittu');
   const gross=int(raw.gross_cents,1),vat=int(raw.supplier_vat_cents);need(vat<=gross,'Toimittajan ALV ei täsmää');
   need(Array.isArray(raw.tax_lines)&&raw.tax_lines.length>0&&raw.tax_lines.length<=30,'Tarvitaan toimittajan tositteen erittely');
   const lines=raw.tax_lines.map(x=>{obj(x,['gross_cents','supplier_vat_cents','vat_bps']);const g=int(x.gross_cents,1),v=int(x.supplier_vat_cents),bps=x.vat_bps==null?null:int(x.vat_bps,0,10000);need(v<=g,'Tositteen erittely ei täsmää');return {gross_cents:g,supplier_vat_cents:v,vat_bps:bps};}).sort((a,b)=>a.gross_cents-b.gross_cents||a.supplier_vat_cents-b.supplier_vat_cents||(a.vat_bps??-1)-(b.vat_bps??-1));
   need(lines.reduce((n,x)=>n+x.gross_cents,0)===gross&&lines.reduce((n,x)=>n+x.supplier_vat_cents,0)===vat,'Tositteen erittelyn summat eivät täsmää');
   return {supplier_legal_key:synthetic(raw.supplier_legal_key),supplier_country:country,supplier_identity_verified:true,document_number:synthetic(raw.document_number),document_kind:raw.document_kind,document_date,performance_date,currency,gross_cents:gross,supplier_vat_cents:vat,reverse_charge:raw.reverse_charge,deduction:raw.deduction,ordinary:raw.ordinary,tax_lines:lines};
 };
 const reasons=(s,policy)=>{
   const codes=[];
   if(s.supplier_country!=='FI')codes.push('FOREIGN_SUPPLIER');
   if(s.reverse_charge)codes.push('REVERSE_CHARGE_REVIEW');
   if(s.currency!=='EUR')codes.push('FOREIGN_CURRENCY_REVIEW');
   if(s.deduction!=='FULL')codes.push('DEDUCTION_REVIEW');
   if(!s.ordinary)codes.push('NON_ORDINARY_TAX_REVIEW');
   if(s.document_kind==='CREDIT')codes.push('CREDIT_LINK_REVIEW');
   if(new Set(s.tax_lines.map(x=>x.vat_bps)).size>1)codes.push('MULTI_RATE_REVIEW');
   if(policy?.journal_chart_id==='TEST-PRACTICE'){
     const rate=s.tax_lines[0].vat_bps;
     if(s.tax_lines.some(x=>!BillingCashVat_.practiceTaxCode(policy,x.vat_bps)||(x.vat_bps===0?x.supplier_vat_cents!==0:x.supplier_vat_cents===0)))codes.push('SUPPLIER_VAT_REVIEW');
     if(s.tax_lines.some(x=>Math.floor(((x.gross_cents-x.supplier_vat_cents)*x.vat_bps+5000)/10000)!==x.supplier_vat_cents)||Math.floor(((s.gross_cents-s.supplier_vat_cents)*rate+5000)/10000)!==s.supplier_vat_cents)codes.push('VAT_ARITHMETIC_REVIEW');
   }else{
     if(s.supplier_vat_cents===0||s.tax_lines.some(x=>x.vat_bps!==2550||x.supplier_vat_cents===0))codes.push('SUPPLIER_VAT_REVIEW');
     if(s.tax_lines.some(x=>x.vat_bps===2550&&Math.floor(((x.gross_cents-x.supplier_vat_cents)*2550+5000)/10000)!==x.supplier_vat_cents)||Math.floor(((s.gross_cents-s.supplier_vat_cents)*2550+5000)/10000)!==s.supplier_vat_cents)codes.push('VAT_ARITHMETIC_REVIEW');
   }
   if(!s.performance_date||s.performance_date!==s.document_date)codes.push('PERFORMANCE_DATE_REVIEW');
   return codes;
 };
 const evidence=raw=>{
   obj(raw,['channel','evidence_id','evidence_sha256','override_reason']);need(['ORIGINAL','FORWARDED','REVIEWED_OVERRIDE'].includes(raw.channel),'Tarkista lähdekanava');
   const id=synthetic(raw.evidence_id),sha=raw.evidence_sha256==null?null:hashValue(raw.evidence_sha256);
   const override=raw.channel==='REVIEWED_OVERRIDE'?str(raw.override_reason,500):null;
   need(raw.channel==='REVIEWED_OVERRIDE'?!sha:!!sha,'Alkuperäinen tai välitetty liite vaatii SHA-256:n; poikkeus on perusteltava');
   need(raw.channel==='REVIEWED_OVERRIDE'||raw.override_reason==null,'Perusteltu poikkeus käyttää omaa kanavaa');
   return {channel:raw.channel,evidence_id:id,evidence_sha256:sha,override_reason:override};
 };
 const bankEvidence=(raw,day)=>{
   obj(raw,['source','external_account_key','external_transaction_id','amount_cents','booking_date','value_date','reference','evidence_id','evidence_sha256']);
   need(['SYNTHETIC','BANK_TEST'].includes(raw.source),'Vain synteettinen pankkitapahtuma');
   const booking=date(raw.booking_date),value=date(raw.value_date);need(booking===value&&booking<=day,'Pankkipäivä vaatii erilliskäsittelyn');
   return {source:raw.source,external_account_key:synthetic(raw.external_account_key),external_transaction_id:synthetic(raw.external_transaction_id),amount_cents:int(raw.amount_cents,1),booking_date:booking,value_date:value,reference:raw.reference==null?null:synthetic(raw.reference),evidence_id:synthetic(raw.evidence_id),evidence_sha256:hashValue(raw.evidence_sha256)};
 };
 const bankKey=(a,b)=>a.external_account_key?.toUpperCase()===b.external_account_key?.toUpperCase()&&a.external_transaction_id?.toUpperCase()===b.external_transaction_id?.toUpperCase();
 const sameDoc=(a,b)=>a.supplier_legal_key?.toUpperCase()===(b.supplier_key??b.supplier_legal_key)?.toUpperCase()&&a.document_number?.toUpperCase()===b.document_number?.toUpperCase();
 const sameAP=(s,p)=>sameDoc(s,p)&&s.document_kind===p.document_kind&&s.document_date===p.invoice_date&&s.performance_date===p.performance_date&&s.currency===p.currency&&s.gross_cents===p.gross_cents&&s.supplier_vat_cents===p.vat_cents&&s.tax_lines.every(l=>l.vat_bps===p.vat_bps);
 const status=(t,r)=>{if(r.tax_review_reason_codes_json.length)return 'QUARANTINED';if(!t.CashPurchaseIntakeEvidence.some(x=>x.intake_id===r.intake_id&&x.channel==='ORIGINAL'))return 'DOMESTIC_REVIEW';return r.purchase_id?'LINKED_AP_TEST':'READY_FOR_AP_TEST';};
 const lookup=(t,id)=>{const r=t.CashPurchaseIntake.find(x=>x.intake_id===id);if(!r)fail('TEST-ostotosite puuttuu','NOT_FOUND');return r;};
 function validate(t,e,r,day){
   const s=profile(r.source_json,day);need(e.hash(canonical(s))===r.source_hash&&sameDoc(r,s)&&r.document_date===s.document_date&&r.document_kind===s.document_kind,'TEST-ostotositteen muuttumaton lähde ei täsmää');
   const codes=reasons(s,getSetting(t,'accounting_cash_policy_v1'));need(canonical(codes)===canonical(r.tax_review_reason_codes_json)&&r.review_status===status(t,r),'TEST-ostotositteen verotarkistus ei täsmää');
   if(r.purchase_id){const p=(t.CashVatPurchases||[]).find(x=>x.purchase_id===r.purchase_id);need(r.review_status==='LINKED_AP_TEST'&&p&&sameAP(s,p.source_json),'TEST-ostokirjauksen linkki ei täsmää');}
   for(const v of t.CashPurchaseIntakeEvidence.filter(x=>x.intake_id===r.intake_id)){const x=evidence(v.evidence_json);need(v.source_hash===e.hash(canonical(x))&&x.channel===v.channel&&x.evidence_id===v.evidence_id&&x.evidence_sha256===v.evidence_sha256,'TEST-liitteen lähde ei täsmää');}
   for(const v of t.CashPurchaseIntakeBank.filter(x=>x.intake_id===r.intake_id)){const x=bankEvidence(v.evidence_json,day);need(v.source_hash===e.hash(canonical(x))&&bankKey(v,x)&&x.source===v.source&&x.evidence_id===v.evidence_id&&x.evidence_sha256===v.evidence_sha256&&x.amount_cents===v.amount_cents&&x.booking_date===v.booking_date,'TEST-pankkitodisteen lähde ei täsmää');}
 }
 // Existing narrow AP engine remains compatible with its independent TEST rehearsals;
 // a staged identity, once present, must pass intake review before AP can use it.
 function linkPurchase(t,e,source,purchase,day){
   if(!Array.isArray(t.CashPurchaseIntake))return;
   const r=t.CashPurchaseIntake.find(x=>sameDoc(x,source));if(!r)return;
   validate(t,e,r,day);
   need(r.review_status==='READY_FOR_AP_TEST'||r.review_status==='LINKED_AP_TEST','Ostotosite on manuaalisessa verotarkistuksessa');
   need(sameAP(r.source_json,source)&&(!r.purchase_id||r.purchase_id===purchase.purchase_id),'Ostotositteen tiliöinnin lähde ei täsmää');
   need(t.CashPurchaseIntakeEvidence.some(x=>x.intake_id===r.intake_id&&x.channel==='ORIGINAL'&&x.evidence_sha256===source.evidence_sha256),'Tiliöinti tarvitsee tarkistetun alkuperäisen liitteen');
   r.purchase_id=purchase.purchase_id;r.review_status='LINKED_AP_TEST';
 }
 function guardPayment(t,purchase,s){
   const b=(t.CashPurchaseIntakeBank||[]).find(x=>bankKey(x,s));if(!b)return;
   const r=t.CashPurchaseIntake.find(x=>x.intake_id===b.intake_id);
   need(r?.purchase_id===purchase.purchase_id&&r.review_status==='LINKED_AP_TEST'&&b.source===s.source&&b.amount_cents===s.amount_cents&&b.booking_date===s.booking_date&&b.evidence_sha256===s.evidence_sha256,'Pankkitapahtuma on tarkistettu toiselle ostotositteelle tai eri lähteellä');
 }
 function serve(req,e){
   const rid=req?.request_id??null;
   try{
     need(req?.api_version===1&&routes.includes(req.method)&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rid)&&req.params&&JSON.stringify(req).length<=250000);
     if(!e.actor)fail('Kirjaudu Google-tilillä','AUTH_REQUIRED');
     const actor=e.actor.toLowerCase(),m=req.method,p=req.params;
     if(e.mode!=='TEST'||actor!==e.owner)fail('Vain omistajan luvitettu TEST-ostotosite','NOT_READY');
     const day=e.today(),now=e.now(),h=e.hash(canonical(p));
     const data=e.lock(()=>{
       const t=e.load();if(!enabled(t,e.mode,e.owner,actor))fail('Vain omistajan luvitettu TEST-ostotosite','NOT_READY');
       if(!t.BillingAccess.some(g=>g.identity.toLowerCase()===actor&&g.status==='ACTIVE'&&g.role==='accountant'&&g.scope_json?.all_accounts===true))fail('Ei kirjanpito-oikeutta','FORBIDDEN');
       const old=t.Operations.find(x=>x.request_id===rid);
       if(old){if(old.method!==m||old.actor_id!==actor||old.payload_hash!==h)fail('Pyyntötunniste on jo käytössä','CONFLICT');if(old.state==='COMMITTED')return copy(old.result_json);fail('Tarkista operaation tila','UNKNOWN_OUTCOME');}
       const commit=(entity,result,action)=>{need(writes.includes(m)&&JSON.stringify(result).length<=48000,'TEST-operaation tulos liian suuri');t.Operations.push({request_id:rid,actor_id:actor,method:m,payload_hash:h,state:'COMMITTED',entity_id:entity,reserved_number:null,result_json:copy(result),created_at:now,updated_at:now});t.AuditLog.push({event_id:e.uuid(),occurred_at:now,actor_id:actor,request_id:rid,entity_type:'purchase_intake_test',entity_id:entity,action,previous_version:null,next_version:null,reason_code:'OWNER_REVIEWED_TEST',payload_hash:h});e.commit(t);return copy(result);};
       const review=()=>{need(p.confirm_review===true,'Omistajan TEST-tarkastus puuttuu');return str(p.review_reason,500);};
       const detail=r=>{validate(t,e,r,day);return {test_only:true,intake:copy(r),evidence:copy(t.CashPurchaseIntakeEvidence.filter(x=>x.intake_id===r.intake_id)),bank_matches:copy(t.CashPurchaseIntakeBank.filter(x=>x.intake_id===r.intake_id)),official_vat_return:false};};
       if(m==='accounting.purchaseIntakeList'){
         obj(p,['limit','cursor']);const limit=int(p.limit??30,1,100),sorted=[...t.CashPurchaseIntake].sort((a,b)=>a.document_date.localeCompare(b.document_date)||a.intake_id.localeCompare(b.intake_id));let start=0;if(p.cursor!=null){start=sorted.findIndex(x=>x.intake_id===p.cursor)+1;need(start>0,'TEST-sivutunniste ei täsmää');}const rows=sorted.slice(start,start+limit);for(const r of rows)validate(t,e,r,day);return {test_only:true,items:copy(rows),next_cursor:start+limit<sorted.length?rows.at(-1).intake_id:null,official_vat_return:false};
       }
       if(m==='accounting.purchaseIntakeGet'){obj(p,['intake_id']);return detail(lookup(t,str(p.intake_id)));}
       if(m==='accounting.recordPurchaseIntake'){
         obj(p,['source','evidence','confirm_review','review_reason']);const reason=review(),s=profile(p.source,day),ev=evidence(p.evidence),sh=e.hash(canonical(s)),eh=e.hash(canonical(ev));
         let r=t.CashPurchaseIntake.find(x=>sameDoc(x,s));const duplicate=!!r;
         if(r){validate(t,e,r,day);if(r.source_hash!==sh)fail('Sama oikeushenkilö ja tositenumero, eri sisältö. Tarkista käsin.','CONFLICT');}
         else {r={intake_id:e.uuid(),supplier_legal_key:s.supplier_legal_key,document_number:s.document_number,document_date:s.document_date,document_kind:s.document_kind,source_hash:sh,source_json:s,review_status:'DOMESTIC_REVIEW',tax_review_reason_codes_json:reasons(s,getSetting(t,'accounting_cash_policy_v1')),purchase_id:null,recorded_by:actor,recorded_at:now,review_reason:reason};t.CashPurchaseIntake.push(r);}
         const prior=t.CashPurchaseIntakeEvidence.find(x=>x.evidence_id===ev.evidence_id);
         if(prior){if(prior.intake_id!==r.intake_id||prior.source_hash!==eh)fail('Sama liitetunniste, eri sisältö tai tositelähde','CONFLICT');return commit(r.intake_id,{test_only:true,intake:r,duplicate:true,evidence_duplicate:true},'DUPLICATE_INTAKE_EVIDENCE');}
         if(ev.evidence_sha256&&t.CashPurchaseIntakeEvidence.some(x=>x.intake_id!==r.intake_id&&x.evidence_sha256===ev.evidence_sha256))fail('Sama liite kuuluu toiseen ostotositteeseen','CONFLICT');
         t.CashPurchaseIntakeEvidence.push({evidence_row_id:e.uuid(),intake_id:r.intake_id,channel:ev.channel,evidence_id:ev.evidence_id,evidence_sha256:ev.evidence_sha256,source_hash:eh,evidence_json:ev,recorded_by:actor,recorded_at:now,review_reason:reason});
         r.review_status=status(t,r);
         const ap=(t.CashVatPurchases||[]).find(x=>sameDoc(r,x));
         if(ap&&r.review_status==='READY_FOR_AP_TEST'){need(sameAP(s,ap.source_json),'Aiemman TEST-oston tiedot eivät täsmää');linkPurchase(t,e,ap.source_json,ap,day);}
         if(ap&&r.review_status==='QUARANTINED')fail('Saman TEST-tositteen aiempi kotimaan kirjaus vaatii erillisen oikaisun','CONFLICT');
         validate(t,e,r,day);
         return commit(r.intake_id,{test_only:true,intake:r,duplicate,evidence_duplicate:false},duplicate?'ADD_INTAKE_EVIDENCE':'RECORD_INTAKE');
       }
       obj(p,['intake_id','bank','confirm_review','review_reason']);const reason=review(),r=lookup(t,str(p.intake_id)),s=bankEvidence(p.bank,day),sh=e.hash(canonical(s));validate(t,e,r,day);
       const prior=t.CashPurchaseIntakeBank.find(x=>bankKey(x,s));
       if(prior){if(prior.intake_id!==r.intake_id||prior.source_hash!==sh)fail('Sama pankkitapahtuma, eri tositelähde tai sisältö','CONFLICT');return commit(r.intake_id,{test_only:true,bank_match:prior,duplicate:true},'DUPLICATE_INTAKE_BANK');}
       need(r.source_json.currency==='EUR'&&r.document_kind!=='CREDIT'&&t.CashPurchaseIntakeBank.filter(x=>x.intake_id===r.intake_id).reduce((a,x)=>a+x.amount_cents,0)+s.amount_cents<=r.source_json.gross_cents,'Maksun kohdistus ylittää tositteen tai vaatii erilliskäsittelyn');
       need(!(t.CashVatOpeningSettlements||[]).some(x=>bankKey(x,s))&&!t.Payments.some(x=>bankKey(x,s))&&!(t.CashVatExceptionEvidence||[]).some(x=>bankKey(x,s)),'Sama pankkitapahtuma on toisessa tositelähteessä');
       const apEvent=(t.CashVatPurchaseEvents||[]).find(x=>bankKey(x,s));
       if(apEvent)need(r.purchase_id===apEvent.purchase_id&&apEvent.event_type==='PAYMENT'&&apEvent.gross_cents===s.amount_cents&&apEvent.source===s.source&&apEvent.event_date===s.booking_date&&apEvent.evidence_sha256===s.evidence_sha256,'Sama pankkitapahtuma on toisessa ostossa');
       need(!t.CashPurchaseIntakeBank.some(x=>x.evidence_id===s.evidence_id||x.evidence_sha256===s.evidence_sha256),'Sama pankkitodiste on jo käytetty');
       const b={bank_match_id:e.uuid(),intake_id:r.intake_id,source:s.source,external_account_key:s.external_account_key,external_transaction_id:s.external_transaction_id,amount_cents:s.amount_cents,booking_date:s.booking_date,evidence_id:s.evidence_id,evidence_sha256:s.evidence_sha256,source_hash:sh,evidence_json:s,recorded_by:actor,recorded_at:now,review_reason:reason};
       t.CashPurchaseIntakeBank.push(b);validate(t,e,r,day);
       return commit(r.intake_id,{test_only:true,bank_match:b,duplicate:false},'MATCH_INTAKE_BANK_TEST');
     });return {ok:true,data,request_id:rid,api_version:1};
   }catch(x){return {ok:false,error:{code:x.billingCode||'INTERNAL',message:x.billingCode?x.message:'TEST-ostotositteen virhe',field_errors:[],retryable:!!x.retryable},request_id:rid,api_version:1};}
 }
 return {routes,writes,enabled,serve,linkPurchase,guardPayment,validate};
})();
