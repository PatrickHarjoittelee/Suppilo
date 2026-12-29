// Reviewed, immutable synthetic exception evidence. No live document/bank
// retrieval, production mutation, or automatic credit-loss decision.
const BillingCashVatExceptions_=(()=>{
 const need=(c,m)=>{if(!c)throw Object.assign(new Error(m),{billingCode:'VALIDATION'});};
 const str=(s,max=150)=>{need(typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=max,'Tositetunnus puuttuu');return s;};
 const int=(n,min=0)=>{need(Number.isSafeInteger(n)&&n>=min&&n<=1000000000,'Virheellinen rahamäärä');return n;};
 const date=s=>{need(typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s),'Virheellinen tositepäivä');const d=new Date(s+'T00:00:00Z');need(!isNaN(d)&&d.toISOString().slice(0,10)===s,'Virheellinen tositepäivä');return s;};
 const doc=s=>{need(/^SYNTHETIC-[A-Za-z0-9._:-]{1,120}$/.test(str(s)),'Vain synteettinen tositetunnus');return s;};
 const digest=s=>{need(typeof s==='string'&&/^[a-f0-9]{64}$/.test(s),'Tositteen synteettinen SHA-256 puuttuu');return s;};
 function normalize(x,invoice,policy,today){
   need(x&&typeof x==='object'&&!Array.isArray(x)&&['BAD_DEBT','RECOVERY','REFUND','CUTOVER'].includes(x.kind),'Tuntematon tositelaji');
   const common=['kind','document_ref','document_hash','date'];
   const allowed={BAD_DEBT:['gross_cents','vat_cents','allocation'],RECOVERY:['gross_cents','related_event_id','source','external_account_key','external_transaction_id','value_date'],
     REFUND:['gross_cents','related_event_id','source','external_account_key','external_transaction_id','value_date'],CUTOVER:['prior_period','reported_gross_cents','reported_vat_cents','open_gross_cents']};
   need(Object.keys(x).every(k=>common.includes(k)||allowed[x.kind].includes(k)),'Tuntematon tositetietokenttä');
   const d=date(x.date),cutoff=date(policy.transition_date),base={kind:x.kind,document_ref:doc(x.document_ref),document_hash:digest(x.document_hash),date:d};
   need(d<=date(today),'Tulevaa tositetta ei voi hyväksyä');
   if(x.kind==='CUTOVER'){
     need(d===cutoff&&date(invoice.service_through??invoice.service_from)<cutoff&&typeof x.prior_period==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(x.prior_period)&&x.prior_period<cutoff.slice(0,7),
       'Siirtymätosite ei täsmää');
     need(x.reported_gross_cents===invoice.gross_cents&&x.reported_vat_cents===invoice.vat_cents&&x.open_gross_cents===invoice.gross_cents,'Vain kokonaan avoin, aiemmin ilmoitettu lasku');
     return {...base,prior_period:x.prior_period,reported_gross_cents:x.reported_gross_cents,reported_vat_cents:x.reported_vat_cents,open_gross_cents:x.open_gross_cents};
   }
   need(d>=cutoff&&d>=date(invoice.service_through??invoice.service_from),'Tosite edeltää suorite- tai siirtymäpäivää');
   const gross=int(x.gross_cents,1);need(gross<=invoice.gross_cents,'Tosite ylittää laskun summan');
   if(x.kind==='BAD_DEBT'){
     const vat=int(x.vat_cents),product=gross*invoice.vat_cents;need(vat<=gross&&vat<=invoice.vat_cents&&Number.isSafeInteger(product)&&Math.abs(vat-Math.round(product/invoice.gross_cents))<=1,'Luottotappion ALV-osuus ei täsmää laskuun');
     let allocation;
     if(x.allocation!==undefined){
       need(x.allocation&&typeof x.allocation==='object'&&!Array.isArray(x.allocation)&&Object.keys(x.allocation).length&&Object.keys(x.allocation).every(k=>['pending','due'].includes(k)),'Virheellinen luottotappiojako');
       allocation=Object.fromEntries(Object.entries(x.allocation).map(([k,v])=>{need(v&&Object.keys(v).every(k=>['gross_cents','vat_cents'].includes(k)),'Virheellinen luottotappiojako');return [k,{gross_cents:int(v.gross_cents),vat_cents:int(v.vat_cents)}];}));
     }
     return {...base,gross_cents:gross,vat_cents:vat,...(allocation?{allocation}:{})};
   }
   need(x.source==='SYNTHETIC'&&date(x.value_date)===d,'Vain synteettinen, täsmäävä pankkitodiste');
   return {...base,gross_cents:gross,related_event_id:str(x.related_event_id),source:x.source,external_account_key:doc(x.external_account_key),
     external_transaction_id:doc(x.external_transaction_id),value_date:x.value_date};
 }
 function event(row){
   const x=row.payload_json,base={event_id:'exception:'+row.evidence_id,type:x.kind,date:x.date,evidence_id:row.evidence_id,approved:true,reason:row.review_reason,gross_cents:x.gross_cents};
   if(x.kind==='BAD_DEBT')return {...base,vat_cents:x.vat_cents,...(x.allocation?{allocation:x.allocation}:{})};
   if(x.kind==='RECOVERY')return {...base,loss_event_id:x.related_event_id};
   if(x.kind==='REFUND')return {...base,credit_event_id:x.related_event_id};
   throw Object.assign(new Error('Siirtymätosite ei ole ALV-tapahtuma'),{billingCode:'VALIDATION'});
 }
 return {normalize,event};
})();
