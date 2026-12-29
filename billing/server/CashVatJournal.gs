// Cash-basis sales journal proposals for isolated TEST. Core performs source
// verification, owner/role/period guards, locking and atomic persistence.
const BillingCashVatJournal_=(()=>{
 const fail=msg=>{throw Object.assign(new Error(msg),{billingCode:'VALIDATION'});};
 const need=(c,msg)=>{if(!c)fail(msg);};
 const safe=n=>{need(Number.isSafeInteger(n),'Kirjauksen rahamäärä ylittää rajan');return n;};
 const money=n=>{need(Number.isSafeInteger(n)&&n>=0,'Virheellinen kirjaussumma');return n;};
 const str=v=>{need(typeof v==='string'&&v.trim()&&v.length<=120,'Kirjaustili tai tilikartta puuttuu');return v;};
 function chart(policy){
   need(policy?.journal_chart_verified===true,'TEST-tilikartta on vahvistettava');
   const roles=['receivables','sales_income','deferred_output_vat','output_vat','bank_clearing'];
   const accounts=Object.fromEntries(roles.map(role=>[role,str(policy.journal_accounts?.[role])]));
   need(new Set(Object.values(accounts)).size===roles.length,'Kirjausrooleilla on oltava erilliset tilit');
   const known=policy.journal_chart_accounts;
   need(Array.isArray(known)&&known.length>0&&known.length<=500,'Vahvistettu TEST-tilikartta puuttuu');
   const codes=known.map(x=>str(x.code));
   need(new Set(codes).size===codes.length&&Object.values(accounts).every(code=>known.some(x=>x.code===code&&x.active!==false)),'TEST-tili ei kuulu tilikarttaan');
   return {accounts,chart_id:str(policy.journal_chart_id)};
 }
 function make(policy,projection,invoice,eventHashes,hash,exceptionMeta={}){
   need(projection?.test_only===true&&projection.source_kind==='SALE'&&projection.accrual_proposal&&invoice.issue_date===projection.performance_date,
     'Eri suoritus- ja laskupäivä tai vanha avoin erä vaatii erilliskäsittelyn ennen TEST-kirjausta');
   const {accounts,chart_id}=chart(policy),verifiedExtra=(code)=>{code=str(code);need(!Object.values(accounts).includes(code)&&policy.journal_chart_accounts.some(x=>x.code===code&&x.active!==false),'Poikkeustilin on oltava vahvistettu erillinen TEST-tili');return code;};
   const knownExtra=new Set(),extraLine=(role,code,d,c)=>{knownExtra.add(code);return {role,account_code:code,debit_cents:money(d),credit_cents:money(c)};};
   const roleLine=(role,d,c)=>({role,account_code:accounts[role],debit_cents:money(d),credit_cents:money(c)});
   const transfer=(delta)=>{
     safe(delta);
     if(delta>0)return [roleLine('deferred_output_vat',delta,0),roleLine('output_vat',0,delta)];
     if(delta<0)return [roleLine('output_vat',-delta,0),roleLine('deferred_output_vat',0,-delta)];
     return [];
   };
   const source_invoice_id=str(invoice.invoice_id),source_hash=str(invoice.immutable_hash);
   const build=(event_id,entry_type,accounting_date,lines,state,source_event_hash)=>{
     for(const l of lines)need((Object.values(accounts).includes(l.account_code)||knownExtra.has(l.account_code))&&((l.debit_cents===0)!==(l.credit_cents===0)),'Virheellinen TEST-vienti');
     const total_debit_cents=lines.reduce((n,l)=>safe(n+l.debit_cents),0),total_credit_cents=lines.reduce((n,l)=>safe(n+l.credit_cents),0);
     need(total_debit_cents===total_credit_cents&&(total_debit_cents>0||entry_type==='BACKSTOP'),'TEST-vienti ei täsmää');
     const p={schema_version:1,test_only:true,status:'PROPOSED',approval_required:true,source_key:'cash-vat:'+source_invoice_id+':'+event_id,
       source_invoice_id,source_hash,event_id,entry_type,source_event_hash,chart_id,accounting_date,vat_period_id:accounting_date.slice(0,7),
       recognized_vat_delta_cents:state.recognized_vat_delta_cents,deferred_vat_after_cents:state.deferred_vat_after_cents,reportable_vat_after_cents:state.reportable_vat_after_cents,
       lines,total_debit_cents,total_credit_cents};
     return {...p,fingerprint:hash(p)};
   };
   const out=[build('ACCRUAL','ACCRUAL',invoice.issue_date,projection.accrual_proposal.filter(l=>l.debit_cents||l.credit_cents).map(l=>roleLine(l.role,l.debit_cents,l.credit_cents)),
       {recognized_vat_delta_cents:0,deferred_vat_after_cents:invoice.vat_cents,reportable_vat_after_cents:0},source_hash)];
   for(const event of projection.events){
     const delta=safe(event.recognized_vat_delta_cents),g=money(event.gross_cents||0);
     let lines;
     if(event.type==='PAYMENT'){
       need(g>0&&delta>=0,'Virheellinen maksukirjaus');
       // Bank event itself will debit the actual bank and credit clearing once.
       // Per allocation only clear receivables against the clearing role.
       lines=[roleLine('bank_clearing',g,0),roleLine('receivables',0,g),...transfer(delta)];
     }else if(event.type==='REVERSAL'){
       need(g>0&&delta<=0,'Virheellinen maksun peruutus');
       lines=[roleLine('receivables',g,0),roleLine('bank_clearing',0,g),...transfer(delta)];
     }else if(event.type==='CREDIT'){
       const deferred=money(event.deferred_credit_vat_cents||0),reported=money(-delta),net=money(g-deferred-reported);
       need(g>0,'Virheellinen hyvityskirjaus');
       // One credit entry handles both revenue/AR and its VAT split.
       lines=[roleLine('sales_income',net,0),roleLine('deferred_output_vat',deferred,0),roleLine('output_vat',reported,0),roleLine('receivables',0,g)].filter(l=>l.debit_cents||l.credit_cents);
     }else if(event.type==='BACKSTOP'){
       need(delta>=0,'Virheellinen takarajakirjaus');lines=transfer(delta);
     }else if(['BAD_DEBT','RECOVERY','REFUND'].includes(event.type)){
       const evidence=exceptionMeta[event.event_id];need(evidence?.kind===event.type&&evidence.gross_cents===g,'Poikkeus vaatii pysyvän tositelähteen');
       if(event.type==='BAD_DEBT'){
         const expense=verifiedExtra(policy.journal_bad_debt_expense_account),deferred=money(event.deferred_loss_vat_cents||0),reported=money(-delta),net=money(g-deferred-reported);
         lines=[extraLine('bad_debt_expense',expense,net,0),roleLine('deferred_output_vat',deferred,0),roleLine('output_vat',reported,0),roleLine('receivables',0,g)].filter(l=>l.debit_cents||l.credit_cents);
       }else{
         const bank=verifiedExtra(policy.journal_bank_accounts?.[evidence.external_account_key]);need(bank!==policy.journal_bad_debt_expense_account,'Pankki- ja luottotappiotilit eivät voi olla sama tili');
         if(event.type==='RECOVERY'){
           const expense=verifiedExtra(policy.journal_bad_debt_expense_account),vat=money(delta),net=money(g-vat);
           lines=[extraLine('bank',bank,g,0),extraLine('bad_debt_expense',expense,0,net),roleLine('output_vat',0,vat)].filter(l=>l.debit_cents||l.credit_cents);
         }else{
           need(delta===0,'Palautus ei saa kirjata ALV:tä uudelleen');
           lines=[roleLine('receivables',g,0),extraLine('bank',bank,0,g)];
         }
       }
     }else fail('Poikkeus vaatii pysyvän tositelähteen ennen kirjausta');
     const evidence=event.type==='BACKSTOP'?hash({source_hash,event_id:event.event_id,date:event.date}):eventHashes[event.event_id];
     need(typeof evidence==='string'&&evidence.length>0,'Tapahtuman muuttumaton lähde puuttuu');
     out.push(build(event.event_id,event.type,event.date,lines,event,evidence));
   }
   return out;
 }
 return {make,chart};
})();
