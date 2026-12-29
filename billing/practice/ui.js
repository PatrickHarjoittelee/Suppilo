(()=>{'use strict';
const $=id=>document.getElementById(id),money=v=>(v/100).toLocaleString('fi-FI',{style:'currency',currency:'EUR'}),reason='Synteettinen harjoitus',uuid=()=>crypto.randomUUID();
let app,selectedSale=null,selectedPurchase=null,activeTab='sales',busy=false;
const tell=s=>{$('message').textContent=s;};
const el=(tag,text)=>{const a=document.createElement(tag);if(text!=null)a.textContent=text;return a;};
const add=(parent,tag,text)=>{const a=el(tag,text);parent.append(a);return a;};
function action(parent,label,fn){const b=add(parent,'button',label);b.type='button';b.onclick=()=>job(fn);return b;}
function table(parent,heads,rows){const wrap=add(parent,'div');wrap.className='tablewrap';const t=add(wrap,'table'),tr=add(add(t,'thead'),'tr');heads.forEach(h=>add(tr,'th',h));const body=add(t,'tbody');for(const r of rows){const row=add(body,'tr');r.forEach(v=>add(row,'td',String(v??'')));}}
function cents(input){const s=input.value.trim().replace(',','.');if(!/^\d{1,7}(\.\d{1,2})?$/.test(s)||Number(s)<=0)throw Error('Anna positiivinen euromäärä.');return Math.round(Number(s)*100);}
function amountBox(parent,value){const input=add(parent,'input');input.inputMode='decimal';input.value=(value/100).toFixed(2);input.setAttribute('aria-label','Maksun euromäärä');return input;}
const vatLabel=v=>String(v/100).replace('.',',')+' %';
function expenseSelect(parent,id,state,value='TEST-OSTOKULU'){
 const label=add(parent,'label','Kulutili (TEST-tilikartta)'),select=add(label,'select');select.id=id;
 for(const a of Practice.getExpenseAccounts(state)){const o=add(select,'option',a.name+' · '+a.code);o.value=a.code;}
 select.value=value;return select;
}
function purchaseTotals(){try{const net=cents($('purchaseAmount')),vat=Math.floor((net*Number($('purchaseVat').value)+5000)/10000);$('purchaseTotals').textContent='Veroton '+money(net)+' · ALV '+money(vat)+' · yhteensä '+money(net+vat);}catch(_){$('purchaseTotals').textContent='Anna veroton hinta.';}}
const partnerOptions=(select)=>{for(const c of Practice.companies){const o=add(select,'option',c.buyer.name);o.value=c.account_id;}};
const row=net=>({description:'TEST-Harjoituspalvelu',unit:'kpl',quantity_milli:1000,unit_net_cents:net,discount_bps:0,vat_bps:2550,tax_code:'FI_STANDARD'});
const rpc=(m,p)=>app.rpc(m,p),date=async()=> (await app.read()).date;
function job(fn){if(busy)return;busy=true;document.querySelectorAll('button').forEach(b=>b.disabled=true);Promise.resolve().then(fn).catch(e=>tell(e.message||'Harjoitustoiminto epäonnistui.')).finally(()=>{busy=false;document.querySelectorAll('button').forEach(b=>b.disabled=false);});}
function name(i){return (i.invoice_number||'Luonnos')+' · '+(i.kind==='CREDIT'?'Hyvityslasku':'Myyntilasku')+' · '+(i.buyer_snapshot_json?.name||'TEST-asiakas')+' · '+money(i.gross_cents)+' · '+({DRAFT:'luonnos',ISSUED:'vahvistettu',ABANDONED:'hylätty',ISSUING:'vahvistetaan'}[i.state]||i.state);}
function renderProposals(parent,proposals,approve){
 for(const p of proposals){const x=add(parent,'div');x.className='box';add(x,'b',p.entry_type+' · '+p.accounting_date+' · '+(p.status==='POSTED_TEST'?'Kirjattu':'Ehdotus'));table(x,['Tili','Debet','Kredit'],p.lines.map(l=>[l.account_code,money(l.debit_cents),money(l.credit_cents)]));
  if(p.can_approve&&p.status==='PROPOSED')action(x,'Hyväksy TEST-kirjaus',()=>approve(p));}
}
async function sales(){
 const {tables}=await app.read(),list=$('salesList');list.replaceChildren();if(!tables.Invoices.length)add(list,'p','Ei vielä harjoituslaskuja.');
 for(const i of tables.Invoices.slice().reverse())action(list,name(i),async()=>{selectedSale=i.invoice_id;await saleDetail();});
 await saleDetail();
}
async function saleDetail(){
 const d=$('saleDetail');d.replaceChildren();if(!selectedSale)return;
 const x=await rpc('invoices.get',{invoice_id:selectedSale}),i=x.invoice,day=await date(),p=add(d,'div');p.className='box';add(p,'h3',name(i));add(p,'p','Myyjä: '+i.seller_snapshot_json?.name+' · Ostaja: '+i.buyer_snapshot_json?.name);add(p,'p','Veroton '+money(i.net_cents)+' · ALV '+money(i.vat_cents)+' · yhteensä '+money(i.gross_cents));
 if(i.state==='DRAFT'){
  if(i.kind==='INVOICE'&&i.service_from!==day)action(p,'Aseta suoritepäiväksi '+day,async()=>{await rpc('invoices.updateDraft',{invoice_id:i.invoice_id,expected_version:x.version,patch:{service_from:day}});await sales();});
  action(p,'Esikatsele ja vahvista TEST-lasku',async()=>{const r=await rpc('invoices.preview',{invoice_id:i.invoice_id,expected_version:x.version});if(r.validation?.length)throw Error(r.validation.map(z=>z.message).join('; '));if(!confirm('Vahvista vain TEST-lasku '+money(i.gross_cents)+'?'))return;await rpc('invoices.issue',{invoice_id:i.invoice_id,expected_version:x.version});tell('TEST-lasku vahvistettu. Ei lähetetty.');await sales();});
  action(p,'Hylkää luonnos',async()=>{if(!confirm('Hylätäänkö TEST-luonnos?'))return;await rpc('invoices.abandonDraft',{invoice_id:i.invoice_id,expected_version:x.version,reason:'TEST-tarpeeton luonnos'});await sales();});
 }
 if(i.state!=='ISSUED'||i.kind!=='INVOICE')return;
 const {tables}=await app.read(),credit=tables.CreditNotes.filter(c=>c.original_invoice_id===i.invoice_id).map(c=>tables.Invoices.find(v=>v.invoice_id===c.credit_invoice_id)).filter(c=>c?.state==='ISSUED').reduce((s,c)=>s+c.gross_cents,0),paid=tables.PaymentAllocations.filter(a=>a.invoice_id===i.invoice_id).reduce((s,a)=>s+a.amount_cents,0),open=i.gross_cents+credit-paid;
 add(p,'p','Avoin TEST-saaminen '+money(open));
 if(open>0){const input=amountBox(p,open);action(p,'Kirjaa TEST-maksutosite',async()=>{const n=cents(input);if(n>open)throw Error('Maksu ylittää avoimen summan.');if(!confirm('Merkitäänkö synteettinen saatu maksu '+money(n)+'? Ei pankkiyhteyttä.'))return;await rpc('payments.import',{source:'SYNTHETIC',batch_id:'TEST-'+uuid(),transactions:[{external_account_key:Practice.bank,external_transaction_id:'TEST-'+uuid(),amount_cents:n,booking_date:day,reference:i.reference}]});tell('TEST-maksutosite tallennettu. Hyväksy pankin ja myynnin kirjaus.');await sales();});}
 if(credit===0&&paid===0&&!tables.CreditNotes.some(c=>c.original_invoice_id===i.invoice_id&&tables.Invoices.some(v=>v.invoice_id===c.credit_invoice_id&&v.state==='DRAFT')))action(p,'Luo täysi TEST-hyvityslaskuluonnos',async()=>{const c=await rpc('invoices.creditDraft',{original_invoice_id:i.invoice_id,rows:x.rows.map(r=>({original_row_id:r.row_id,quantity_milli:r.quantity_milli,unit_net_cents:r.unit_net_cents})),reason:'TEST-täysi hyvitys'});selectedSale=c.invoice.invoice_id;await sales();});
 for(const a of tables.PaymentAllocations.filter(a=>a.invoice_id===i.invoice_id)){const z=await rpc('accounting.cashVatBankProposal',{payment_id:a.payment_id});renderProposals(p,[{...z,entry_type:'PANKKITAPAHTUMA'}],async q=>{await rpc('accounting.approveCashVatBank',{payment_id:a.payment_id,fingerprint:q.fingerprint,confirm_post:true,review_reason:reason});await sales();});}
 const result=await rpc('accounting.cashVatEventProposals',{invoice_id:i.invoice_id,as_of:day});
 renderProposals(p,result.proposals,async q=>{await rpc('accounting.approveCashVatEvent',{invoice_id:i.invoice_id,as_of:day,source_key:q.source_key,fingerprint:q.fingerprint,confirm_post:true,review_reason:reason});tell('TEST-myyntikirjaus hyväksytty.');await sales();});
 const j=await rpc('accounting.cashVatTestJournal',{invoice_id:i.invoice_id,as_of:day});add(p,'p','Kirjattu veroton myynti '+money(j.net_sales_cents)+' · odottava myynnin ALV '+money(j.deferred_output_vat_cents)+' · ilmoituskelpoinen myynnin ALV (laskennallinen TEST) '+money(j.output_vat_cents));
}
async function purchases(){
 const state=await app.read(),{tables}=state,list=$('purchaseList'),inbox=$('incomingList'),bank=$('bankList');list.replaceChildren();inbox.replaceChildren();bank.replaceChildren();const chart=$('expenseChartList');chart.replaceChildren();table(chart,['Kulutili','TEST-tunnus'],Practice.getExpenseAccounts(state).map(a=>[a.name,a.code]));
 if(!tables.CashPurchaseIntake.length)add(inbox,'p','Ei vielä saapuneita TEST-ostotositteita.');
 for(const i of tables.CashPurchaseIntake.slice().reverse()){
  const x=add(inbox,'div');x.className='box';const z=i.source_json;
  add(x,'b',Practice.supplierName(i.supplier_legal_key)+' · '+(z.document_kind==='RECEIPT'?'Kuitti':'Ostolasku'));
  add(x,'p','Tosite '+i.document_number+' · '+i.document_date+' · '+money(z.gross_cents)+' (ALV '+vatLabel(z.tax_lines[0].vat_bps)+' = '+money(z.supplier_vat_cents)+')');
  add(x,'p','Vastaanottaja: '+Practice.seller.name+' · '+(i.review_status==='LINKED_AP_TEST'?'Hyväksytty ostoreskontraan':i.review_status==='READY_FOR_AP_TEST'?'Saapunut, odottaa hyväksyntää':'Vaatii tarkastuksen'));
  if(i.review_status==='READY_FOR_AP_TEST'){
   const account=expenseSelect(x,'expense-'+i.intake_id,state);
   action(x,'Hyväksy saapunut TEST-tosite',async()=>{if(!confirm('Hyväksytäänkö synteettinen ostotosite tilille '+Practice.expenseName(account.value,state)+'? Kirjanpitokirjaus hyväksytään erikseen.'))return;const r=await app.accept(i.intake_id,account.value);selectedPurchase=r.purchase.purchase_id;await purchases();tell('TEST-ostotosite tallennettu. Hyväksy kirjaus erikseen.');});
  }
  else if(i.purchase_id)action(x,'Avaa hyväksytty TEST-tosite',async()=>{selectedPurchase=i.purchase_id;await purchaseDetail();});
 }
 if(!tables.CashVatPurchases.length)add(list,'p','Ei vielä hyväksyttyjä harjoitustositeita.');
 for(const i of tables.CashVatPurchases.slice().reverse())action(list,Practice.supplierName(i.supplier_key)+' · '+i.document_number+' · '+money(i.gross_cents),async()=>{selectedPurchase=i.purchase_id;await purchaseDetail();});
 if(!state.practiceBank.length)add(bank,'p','Ei vielä simuloituja pankkiveloituksia.');
 for(const b of state.practiceBank.slice().reverse()){
   const m=tables.CashPurchaseIntakeBank.find(v=>v.external_transaction_id===b.external_transaction_id),i=m&&tables.CashPurchaseIntake.find(v=>v.intake_id===m.intake_id);
   const item=add(bank,'div');item.className='box';add(item,'b',b.booking_date+' · '+money(b.amount_cents));add(item,'p',i?'Täsmäytetty: '+i.document_number:'Kohdistamatta');
 }
 await purchaseDetail();
}
async function purchaseDetail(){
 const d=$('purchaseDetail');d.replaceChildren();if(!selectedPurchase)return;const state=await app.read(),{tables}=state,i=tables.CashVatPurchases.find(v=>v.purchase_id===selectedPurchase);if(!i)return;
 const day=await date(),p=add(d,'div');p.className='box';add(p,'h3',i.document_number);add(p,'p','Toimittaja: '+Practice.supplierName(i.supplier_key));add(p,'p','Veroton '+money(i.gross_cents-i.vat_cents)+' · ALV '+vatLabel(i.source_json.vat_bps)+' = '+money(i.vat_cents)+' · Brutto '+money(i.gross_cents));
 const code=Practice.selectedExpense(state,i.purchase_id),posted=tables.CashVatPurchaseEntries.some(e=>e.purchase_id===i.purchase_id);
 if(posted)add(p,'p','Kirjattu kulutili: '+Practice.expenseName(code,state)+' ('+code+')');
 else {const account=expenseSelect(p,'detailExpense',state,code);action(p,'Tallenna kulutili',async()=>{await app.chooseExpense(i.purchase_id,account.value);await purchases();tell('TEST-kulutili tallennettu.');});}
 const intake=tables.CashPurchaseIntake.find(v=>v.purchase_id===i.purchase_id);
 const paid=tables.CashVatPurchaseEvents.filter(e=>e.purchase_id===i.purchase_id&&e.event_type==='PAYMENT').reduce((s,e)=>s+e.gross_cents,0),open=i.gross_cents-paid;
 add(p,'p','Avoin TEST-ostovelka '+money(open));
 if(intake){
  const box=add(p,'div');box.className='box';add(box,'h4','Kuittien ja maksujen täsmäytys');
  const matched=tables.CashPurchaseIntakeBank.filter(v=>v.intake_id===intake.intake_id);
  for(const m of matched)add(box,'p','Täsmäytetty '+m.booking_date+' · '+money(m.amount_cents));
  if(!matched.length)add(box,'p','Ei täsmäytettyjä pankkiveloituksia.');
  if(open>0){
   const candidates=state.practiceBank.filter(b=>!tables.CashPurchaseIntakeBank.some(v=>v.external_transaction_id===b.external_transaction_id)&&b.booking_date>=i.performance_date&&b.amount_cents<=open&&(intake.document_kind!=='RECEIPT'||b.amount_cents===open));
   if(candidates.length){
    const l=add(box,'label','Valitse sopiva TEST-pankkiveloitus'),select=add(l,'select');select.id='matchBank';
    for(const b of candidates){const option=add(select,'option',b.booking_date+' · '+money(b.amount_cents)+' · '+b.external_transaction_id.slice(-8));option.value=b.external_transaction_id;}
    action(box,'Täsmäytä valittu pankkitapahtuma',async()=>{if(!confirm('Kohdistetaanko valittu TEST-pankkiveloitus tähän tositteeseen?'))return;await app.matchBank(intake.intake_id,select.value);await purchases();tell('TEST-pankkitapahtuma täsmäytetty. Hyväksy maksu kirjanpitoon erikseen.');});
   }else add(box,'p','Ei sopivaa kohdistamatonta pankkiveloitusta. Simuloi ensin pankkiveloitus.');
   const input=amountBox(box,open);action(box,'Simuloi tämän summan TEST-pankkiveloitus',async()=>{await app.simulateBank(cents(input));await purchases();tell('TEST-pankkiveloitus luotu. Valitse se ja täsmäytä.');});
  }
 }else if(open>0)add(p,'p','Aiempi harjoitustosite ilman vastaanottolinkkiä. Uusilla tositteilla voit harjoitella täsmäytystä.');

 const result=await rpc('accounting.cashVatPurchaseProposals',{purchase_id:i.purchase_id,as_of:day});renderProposals(p,result.proposals,async q=>{if($('detailExpense')&&$('detailExpense').value!==code)throw Error('Tallenna valitsemasi kulutili ensin.');await rpc('accounting.approveCashVatPurchaseEvent',{purchase_id:i.purchase_id,as_of:day,source_key:q.source_key,fingerprint:q.fingerprint,confirm_post:true,review_reason:reason});tell('TEST-ostokirjaus hyväksytty.');await purchases();});
 const j=await rpc('accounting.cashVatPurchaseJournal',{purchase_id:i.purchase_id,as_of:day});add(p,'p','Kirjattu ostokulu '+money(j.expense_net_debit_cents)+' · odottava ostojen ALV '+money(j.deferred_input_vat_cents)+' · vähennettävä ALV (laskennallinen TEST) '+money(j.deductible_input_vat_cents));
}
async function journal(){
 const state=await app.read(),{tables}=state,m=$('month').value,actual=await date();if(!/^2027-(0[1-9]|1[0-2])$/.test(m)||m>actual.slice(0,7))throw Error('Valitse jo alkanut harjoituskuukausi.');
 const j=[...tables.CashVatEntries,...tables.CashVatBankEntries,...tables.CashVatPurchaseEntries].filter(e=>e.accounting_date.startsWith(m)&&e.status==='POSTED_TEST').sort((a,b)=>a.accounting_date.localeCompare(b.accounting_date));
 const rows=j.flatMap(e=>e.proposal_json.lines.map(l=>[e.accounting_date,e.entry_type||'PANKKI',l.account_code,l.debit_cents,l.credit_cents]));
 const day=$('daybook'),ledger=$('ledger'),vat=$('vat');day.replaceChildren();ledger.replaceChildren();vat.replaceChildren();
 const r=await rpc('accounting.cashVatMonthlyReconciliation',{period_id:m}),p=r.packet||r;
 const unmatched=state.practiceBank.filter(b=>b.booking_date.slice(0,7)<=m&&!tables.CashPurchaseIntakeBank.some(r=>r.external_transaction_id===b.external_transaction_id));
 if(unmatched.length)add(vat,'p','Kohdistamattomia TEST-pankkiveloituksia '+unmatched.length+' · '+money(unmatched.reduce((n,b)=>n+b.amount_cents,0))+' (eivät ole vielä kirjanpidossa).');
 add(vat,'h3','ALV · '+m);add(vat,'p','Kirjattu myynnin ALV '+money(p.output_vat_cents)+' · vähennettävä ALV '+money(p.deductible_input_vat_cents)+' · netto '+money(p.net_vat_cents));add(vat,'p','Tämä on keskeneräinen harjoituslaskelma, ei ilmoitus. '+(p.blocker_count||0)+' tarkistettavaa kohtaa.');
 if(!rows.length){add(day,'p','Ei hyväksyttyjä kirjauksia.');return;}
 table(day,['Päivä','Tapahtuma','Tili','Debet','Kredit'],rows.map(r=>[...r.slice(0,3),money(r[3]),money(r[4])]));
 const groups=new Map();for(const r of rows){const items=groups.get(r[2])||[];items.push(r);groups.set(r[2],items);}
 for(const [code,items] of [...groups].sort(([a],[b])=>a.localeCompare(b))){add(ledger,'h4',Practice.expenseName(code,state)===code?code:Practice.expenseName(code,state)+' · '+code);table(ledger,['Päivä','Tapahtuma','Debet','Kredit'],items.map(r=>[r[0],r[1],money(r[3]),money(r[4])]));add(ledger,'p','Tilin nettodebet '+money(items.reduce((s,r)=>s+r[3]-r[4],0)));}
}
async function tab(key){activeTab=key;document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.tab===key)));document.querySelectorAll('.panel').forEach(p=>p.hidden=p.id!==key);if(key==='sales')await sales();if(key==='buy')await purchases();if(key==='journal')await journal();}
async function refresh(){const d=await date();$('date').value=d;$('month').value=d.slice(0,7);await tab(activeTab);}
try{
 if(!navigator.locks||!crypto.randomUUID)throw Error('Avaa harjoitus tavallisessa ajantasaisessa Chrome-selaimessa. Tallennusta ei voi turvallisesti käyttää tässä selaimessa.');
 app=Practice.create(localStorage,uuid,navigator.locks);partnerOptions($('saleCustomer'));partnerOptions($('purchaseSupplier'));$('purchaseVat').onchange=purchaseTotals;$('purchaseAmount').oninput=purchaseTotals;purchaseTotals();
 $('advance').onclick=()=>job(async()=>{await app.setDate($('date').value);await refresh();tell('Harjoituspäivä päivitetty.');});
 $('reset').onclick=()=>job(async()=>{if(!confirm('Poistetaanko kaikki Spara TEST Oy:n harjoitustiedot tässä selaimessa? Oikeaan Spara Energia Oy:hyn tämä ei vaikuta.'))return;await app.reset();selectedSale=null;selectedPurchase=null;await refresh();tell('Harjoitusjakso nollattu.');});
 $('draft').onclick=()=>job(async()=>{const net=cents($('saleAmount')),d=await date();const a=await rpc('invoices.createDraft',{account_id:$('saleCustomer').value,currency:'EUR',rows:[row(net)]});await rpc('invoices.updateDraft',{invoice_id:a.invoice.invoice_id,expected_version:a.version,patch:{service_from:d}});selectedSale=a.invoice.invoice_id;await sales();tell('TEST-luonnos luotu.');});
 $('purchase').onclick=()=>job(async()=>{await app.receive($('purchaseSupplier').value,cents($('purchaseAmount')),$('purchaseKind').value,Number($('purchaseVat').value));await purchases();tell('TEST-ostotosite saapui vastaanottoon. Tarkista ja hyväksy se erikseen.');});
 $('samples').onclick=()=>job(async()=>{for(const [n,c] of Practice.companies.entries())await app.receive(c.account_id,n===0?10000:18000,'INVOICE');await purchases();tell('Kaksi TEST-esimerkkilaskua saapui vastaanottoon.');});
 $('addExpense').onclick=()=>job(async()=>{const a=await app.addExpense($('newExpenseName').value);$('newExpenseName').value='';await purchases();tell('TEST-kulutili lisätty: '+a.name+' · '+a.code);});
 $('simulateBank').onclick=()=>job(async()=>{await app.simulateBank(cents($('bankAmount')));await purchases();tell('TEST-pankkiveloitus luotu. Valitse hyväksytty tosite ja täsmäytä.');});
 $('refreshJournal').onclick=()=>job(journal);document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>job(()=>tab(b.dataset.tab)));
 job(async()=>{await refresh();tell('Harjoitusjakso valmis. Aloita ensimmäisestä TEST-laskusta tai ostotositteesta.');});
}catch(e){document.querySelectorAll('button').forEach(b=>b.disabled=true);tell(e.message);}
})();
