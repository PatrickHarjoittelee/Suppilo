// Cash-basis VAT v1: deterministic, pure TEST projection only.
// No Sheets, network, journal write or production activation from this module.
const BillingCashVat_=(()=>{
 const fail=(msg,code='VALIDATION')=>{throw Object.assign(new Error(msg),{billingCode:code});};
 const need=(c,msg)=>{if(!c)fail(msg);};
 const int=(v,min=0)=>{need(Number.isSafeInteger(v)&&v>=min,'Virheellinen senttimäärä');return v;};
 const add=(a,b)=>{const n=a+b;need(Number.isSafeInteger(n),'Rahamäärä ylittää rajan');return n;};
 const str=(v,max=160)=>{need(typeof v==='string'&&v.trim().length>0&&v.length<=max,'Puuttuva lähdetunniste tai perustelu');return v;};
 const date=v=>{need(typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v),'Virheellinen päivä');const d=new Date(v+'T00:00:00Z');need(!isNaN(d)&&d.toISOString().slice(0,10)===v,'Virheellinen päivä');return v;};
 const yearLater=v=>{const d=new Date(date(v)+'T00:00:00Z'),y=d.getUTCFullYear()+1,m=d.getUTCMonth(),last=new Date(Date.UTC(y,m+1,0)).getUTCDate();return new Date(Date.UTC(y,m,Math.min(d.getUTCDate(),last))).toISOString().slice(0,10);};
 const canonical=x=>x===null||typeof x!=='object'?JSON.stringify(x):Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
 const box=(g=0,v=0)=>{need(Number.isSafeInteger(g)&&Number.isSafeInteger(v)&&g>=0&&v>=0&&v<=g,'ALV-erän saldo virheellinen');return {g,v};};
 const include=(a,b)=>{a.g=add(a.g,b.g);a.v=add(a.v,b.v);box(a.g,a.v);};
 const remainingVat=(b,g)=>{
   if(g===b.g)return b.v;if(!g)return 0;
   const product=g*b.v;need(Number.isSafeInteger(product),'Rahamäärä liian suuri suhteutettavaksi');
   return Math.floor(add(product,Math.floor(b.g/2))/b.g);
 };
 const take=(b,g,v=undefined)=>{
   int(g);need(g<=b.g,'Tapahtuma ylittää lähteen jäljellä olevan määrän');
   const n=v===undefined?remainingVat(b,g):int(v);
   need(n<=b.v&&n<=g&&(g!==b.g||n===b.v),'ALV-osuus ei täsmää lähde-erään');
   b.g-=g;b.v-=n;box(b.g,b.v);return box(g,n);
 };
 const takePair=(b,x)=>take(b,x.g,x.v);
 const clone=x=>JSON.parse(JSON.stringify(x));
 const practiceTaxCode=(policy,bps)=>!Number.isInteger(bps)?undefined:policy?.journal_chart_id==='TEST-PRACTICE'?({2550:'FI_STANDARD',1350:'FI_PRACTICE_REDUCED_135',1000:'FI_PRACTICE_REDUCED_10',0:'FI_PRACTICE_NO_VAT'})[bps]:bps===2550?'FI_STANDARD':undefined;
 function preview(policy,source,events,asOf){
   need(policy&&policy.basis==='CASH'&&policy.eligibility_verified===true&&policy.consistent_sales_and_purchases===true,'Maksuperusteen edellytyksiä ei ole vahvistettu');
   need(int(policy.statutory_calendar_turnover_cents)<=50000000,'Maksuperusteen liikevaihtoraja ylittyy');
   const cutoff=date(policy.transition_date),as_of=date(asOf);
   need(String(policy.eligibility_year)===cutoff.slice(0,4)&&as_of>=cutoff,'Maksuperusteen kalenterivuosi tai aloitus ei täsmää');
   const rate=source?.vat_bps,code=source?.kind==='PURCHASE'?practiceTaxCode(policy,rate):rate===2550?'FI_STANDARD':undefined;
   need(source&&['SALE','PURCHASE'].includes(source.kind)&&source.currency==='EUR'&&source.domestic===true&&source.ordinary===true&&code&&source.tax_code===code,'Vain tavallinen kotimaan tapahtuma hyväksytyllä TEST-verokannalla');
   const source_id=str(source.source_id),performance=date(source.performance_date),gross=int(source.gross_cents,1),vat=int(source.vat_cents);
   need((rate===0?vat===0:vat>0)&&vat<gross&&as_of>=performance,'Tositteen ALV tai suorituspäivä ei täsmää');
   const rowCount=int(source.tax_row_count??1,1);
   need(rowCount<=40&&Number.isSafeInteger(vat*10000)&&Number.isSafeInteger((gross-vat)*rate)&&Math.abs(vat*10000-(gross-vat)*rate)<=rowCount*5000,'Tositteen ALV ei vastaa hyväksyttyä verokantaa');
   // Amounts are the validated source-document cents, not VAT recomputed
   // from rounded gross. Rounding of invoice rows is preserved.
   const sale=source.kind==='SALE';if(!sale)need(source.fully_deductible===true,'Oston vähennysoikeus on tarkistettava erikseen');
   const pending=box(),due=box(),paid=box(),credited=box(),losses=new Map(),refunds=new Map(),payments=new Map();
   let opening=0,reported=0,revision=0;
   const warnings=[];
   if(as_of.slice(0,4)!==cutoff.slice(0,4))warnings.push('CROSS_YEAR_ELIGIBILITY_REVIEW');
   if(source.transition==='POST_CUTOVER'){
     need(performance>=cutoff,'Ennen siirtymää suoritettu palvelu vaatii siirtymäselvityksen');include(pending,box(gross,vat));
   }else if(source.transition==='LEGACY_ALREADY_REPORTED'){
     const x=source.cutover_review;
     need(performance<cutoff&&x?.approved===true&&x.reported_gross_cents===gross&&x.reported_vat_cents===vat,'Vanhan avoimen erän ilmoitettu ALV on vahvistettava');
     str(x.evidence_id);need(/^\d{4}-\d{2}$/.test(x.prior_period||'')&&date(x.prior_period+'-01')<(cutoff.slice(0,7)+'-01'),'Vanhan erän verokausi puuttuu');
     include(due,box(gross,vat));opening=vat;warnings.push('LEGACY_OPENING_REVIEWED');
   }else fail('Vanha tai tuntematon erä vaatii siirtymäselvityksen');
   const backstop_date=sale&&source.transition==='POST_CUTOVER'?yearLater(performance):null;
   const rows=[],eventIds=new Map();
   need(Array.isArray(events)&&events.length<=1000,'Liian monta tapahtumaa');
   for(const e of events){
     str(e?.event_id);need(!e.event_id.startsWith('backstop:'),'Varattu tapahtumatunniste');const d=date(e.date);need(d>=cutoff&&d>=performance,'Ennakkomaksu tai vanhan kauden tapahtuma vaatii erilliskäsittelyn');
     need(Number.isSafeInteger(e.sequence)&&e.sequence>=0,'Tapahtumajärjestys puuttuu');
     const prior=eventIds.get(e.event_id);
     if(prior)need(canonical(prior)===canonical(e),'Sama tapahtumatunniste, eri sisältö');
     else eventIds.set(e.event_id,clone(e));
   }
   const ordered=[...eventIds.values()].filter(e=>e.date<=as_of).sort((a,b)=>a.date.localeCompare(b.date)||a.sequence-b.sequence||a.event_id.localeCompare(b.event_id));
   need(ordered.every((e,n)=>n===0||e.date!==ordered[n-1].date||e.sequence!==ordered[n-1].sequence),'Saman päivän tapahtumajärjestys on epäselvä');
   let backstopDone=false;
   const invariants=()=>{
     const all=[pending,due,paid,credited,...losses.values()];
     need(all.reduce((n,x)=>add(n,x.g),0)===gross&&all.reduce((n,x)=>add(n,x.v),0)===vat,'Lähde-erän täsmäytys epäonnistui');
     need(add(due.v,paid.v)===add(opening,reported),'Tunnistetun ALV:n täsmäytys epäonnistui');
   };
   const record=(e,delta,review=false,details={})=>{
     reported=add(reported,delta);invariants();
     rows.push({event_id:e.event_id,type:e.type,date:e.date,period_id:e.date.slice(0,7),source_id,
       payment_id:e.payment_id??null,allocation_id:e.allocation_id??null,reference:e.reference??null,evidence_id:e.evidence_id??null,
       recognized_vat_delta_cents:delta,deferred_vat_after_cents:pending.v,reportable_vat_after_cents:reported,
       review_required:review,...details});
   };
   const applyBackstop=()=>{
     if(backstopDone||!backstop_date||backstop_date>as_of)return;
     backstopDone=true;const x=take(pending,pending.g);include(due,x);
     record({event_id:'backstop:'+source_id+':'+backstop_date,type:'BACKSTOP',date:backstop_date},x.v,false,{gross_cents:x.g});
   };
   // Use exact verified splits for credits/write-offs. Automatic attribution
   // is allowed only if exactly one eligible bucket remains (no ambiguity).
   const adjustment=(e,eligible)=>{
     const g=int(e.gross_cents,1),v=int(e.vat_cents),available=Object.entries(eligible).filter(([,b])=>b.g>0);
     let split=e.allocation;
     if(!split){need(available.length===1,'Hyvityksen tai luottotappion ALV-jako on vahvistettava');split={[available[0][0]]:{gross_cents:g,vat_cents:v}};}
     need(split&&typeof split==='object'&&!Array.isArray(split)&&Object.keys(split).every(k=>Object.prototype.hasOwnProperty.call(eligible,k)),'Virheellinen kohdistus');
     const out={};let sumG=0,sumV=0;
     for(const [k,x] of Object.entries(split)){out[k]=take(eligible[k],int(x.gross_cents),int(x.vat_cents));sumG=add(sumG,out[k].g);sumV=add(sumV,out[k].v);}
     need(sumG===g&&sumV===v,'Hyvityksen tai luottotappion ALV-jako ei täsmää');
     return out;
   };
   function approved(e){need(e.approved===true,'Tapahtuma vaatii hyväksynnän');str(e.evidence_id);str(e.reason,500);}
   for(const e of ordered){
     if(backstop_date&&e.date>backstop_date)applyBackstop();
     if(e.type==='PAYMENT'){
       approved(e);const g=int(e.gross_cents,1);
       need(g<=add(due.g,pending.g),'Maksu ylittää avoimen lähde-erän; liikamaksu erilliskäsittelyyn');
       const a=take(due,Math.min(g,due.g)),b=take(pending,g-a.g);include(paid,a);include(paid,b);
       payments.set(e.event_id,{a,b,g,revision,reversed:false});
       record(e,b.v,true,{gross_cents:g,already_recognized_gross_cents:a.g});
     }else if(e.type==='REVERSAL'){
       approved(e);const p=payments.get(str(e.reverses_event_id));
       need(p&&!p.reversed&&p.revision===revision&&int(e.gross_cents,1)===p.g,'Peruutus vaatii sellaisenaan alkuperäisen maksukohdistuksen, jota ei ole myöhemmin oikaistu');
       takePair(paid,p.a);takePair(paid,p.b);include(due,p.a);
       const afterBackstop=!!(backstop_date&&e.date>=backstop_date);
       include(afterBackstop?due:pending,p.b);p.reversed=true;
       record(e,afterBackstop?0:-p.b.v,true,{gross_cents:p.g,reverses_event_id:e.reverses_event_id});
     }else if(e.type==='CREDIT'){
       approved(e);revision++;
       const parts=adjustment(e,{pending,due,paid});Object.values(parts).forEach(x=>include(credited,x));
       if(parts.paid?.g)refunds.set(e.event_id,parts.paid.g);
       record(e,-add(parts.due?.v||0,parts.paid?.v||0),true,{gross_cents:e.gross_cents,deferred_credit_vat_cents:parts.pending?.v||0,refund_due_gross_cents:parts.paid?.g||0});
     }else if(e.type==='BAD_DEBT'){
       approved(e);need(sale,'Oston luottotappio ei kuulu tähän malliin');revision++;
       const parts=adjustment(e,{pending,due}),l=box();Object.values(parts).forEach(x=>include(l,x));losses.set(e.event_id,l);
       record(e,-(parts.due?.v||0),true,{gross_cents:e.gross_cents,deferred_loss_vat_cents:parts.pending?.v||0});
     }else if(e.type==='RECOVERY'){
       approved(e);need(sale,'Oston luottotappion palautus ei kuulu tähän malliin');revision++;
       const loss=losses.get(str(e.loss_event_id));need(loss,'Alkuperäinen hyväksytty luottotappio puuttuu');
       const amount=take(loss,int(e.gross_cents,1));include(paid,amount);
       record(e,amount.v,true,{gross_cents:amount.g,loss_event_id:e.loss_event_id});
     }else if(e.type==='REFUND'){
       approved(e);revision++;
       const creditId=str(e.credit_event_id),dueRefund=refunds.get(creditId)||0,g=int(e.gross_cents,1);
       need(g<=dueRefund,'Palautus ylittää hyväksytyn hyvityksen palautusvelan');refunds.set(creditId,dueRefund-g);
       // VAT was adjusted by the credit. Refunding the money is not a
       // second tax event.
       record(e,0,true,{gross_cents:g,credit_event_id:creditId});
     }else fail('Tapahtumatyyppi vaatii erilliskäsittelyn');
   }
   applyBackstop();invariants();
   const refund_due_gross_cents=[...refunds.values()].reduce((n,g)=>add(n,g),0);
   const net=gross-vat,roles=sale?[['receivables',gross,0],['sales_income',0,net],['deferred_output_vat',0,vat]]:
     [['expense',net,0],['deferred_input_vat',vat,0],['payables',0,gross]];
   const monthly=new Map();
   for(const event of rows)monthly.set(event.period_id,add(monthly.get(event.period_id)||0,event.recognized_vat_delta_cents));
   return {test_only:true,source_id,source_kind:source.kind,as_of,performance_date:performance,backstop_date,deferred_vat_cents:pending.v,reportable_vat_cents:reported,
     vat_direction:sale?'OUTPUT':'DEDUCTIBLE_INPUT',periods:[...monthly].sort(([a],[b])=>a.localeCompare(b)).map(([period_id,recognized_vat_delta_cents])=>({period_id,recognized_vat_delta_cents})),
     opening_reported_vat_cents:opening,open_gross_cents:add(pending.g,due.g),refund_due_gross_cents,
     accrual_proposal:source.transition==='POST_CUTOVER'?roles.filter(([,d,c])=>d||c).map(([role,debit_cents,credit_cents])=>({role,debit_cents,credit_cents})):null,
     events:rows,warnings,official_vat_return:false,production_posting:false};
 }
 return {preview,practiceTaxCode};
})();
