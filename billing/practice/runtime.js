// Disposable browser-only exercise. Never import this into real CRM billingClient.
const Practice=(()=>{
'use strict';
const KEY='suppilo.finance.practice.v1',ACTOR='practice@example.invalid',ACCOUNT='ID99990001',BANK='SYNTHETIC-PRACTICE-BANK';
const seller={name:'Spara TEST Oy',tax_id:'TEST-ONLY-SPARA',address:'Harjoituskatu 1',postal_code:'00000',city:'Testikaupunki',country:'FI'};
const legacyBuyer={name:'Synteettinen Asiakas Oy',tax_id:'TEST-ONLY',address:'Testikatu 1',postal_code:'00000',city:'Testikaupunki',country:'FI'};
const companies=[
 {account_id:ACCOUNT,supplier_key:'SYNTHETIC-TEST-KIINTEISTO',buyer:{name:'TEST Kiinteistö Oy',tax_id:'TEST-ONLY',address:'Testikatu 1',postal_code:'00000',city:'Testikaupunki',country:'FI'}},
 {account_id:'ID99990002',supplier_key:'SYNTHETIC-TEST-TEKNIIKKA',buyer:{name:'TEST Tekniikka Oy',tax_id:'TEST-ONLY-2',address:'Testikatu 3',postal_code:'00000',city:'Testikaupunki',country:'FI'}}
];
const buyer=companies[0].buyer,company=id=>companies.find(c=>c.account_id===id);
const supplierName=k=>companies.find(c=>c.supplier_key===k)?.buyer.name||'Aiempi TEST-toimittaja';
const clone=x=>JSON.parse(JSON.stringify(x));
const expenseAccounts=[
 {code:'TEST-OSTOKULU',name:'Yleiset ostokulut'},
 {code:'TEST-KULU-VUOKRA',name:'Vuokrat ja toimitilat'},
 {code:'TEST-KULU-MATERIAALI',name:'Tarvikkeet ja materiaalit'},
 {code:'TEST-KULU-PALVELU',name:'Ostopalvelut'},
 {code:'TEST-KULU-OHJELMISTO',name:'Ohjelmistot ja lisenssit'},
 {code:'TEST-KULU-MATKA',name:'Matkakulut'},
 {code:'TEST-KULU-INFRA',name:'Infrakulut'},
 {code:'TEST-KULU-PALAVERI',name:'Palaverikulut'},
 {code:'TEST-KULU-MARKKINOINTI',name:'Markkinointikulut'},
 {code:'TEST-KULU-ALIHANKINTA',name:'Alihankinta'},
 {code:'TEST-KULU-ATK-PIEN',name:'ATK-laitteiden pienhankinnat'},
 {code:'TEST-KULU-TUOTANTO-OHJELMISTO',name:'Ohjelmistot tuotannossa'},
 {code:'TEST-KULU-AJONEUVO',name:'Ajoneuvokulut'},
 {code:'TEST-KULU-AJONEUVOLEASING',name:'Ajoneuvoleasing'},
 {code:'TEST-KULU-AJONEUVOVERO',name:'Ajoneuvovero'},
 {code:'TEST-KULU-AUTOHUOLTO',name:'Autohuolto, korjaus ja hinaus'},
 {code:'TEST-KULU-AUTOPAIKKA',name:'Autotalli- ja autopaikkavuokrat'},
 {code:'TEST-KULU-POLTTOAINE',name:'Polttoaine- ja sähköauton latauskulut'},
 {code:'TEST-KULU-TAKSI',name:'Taksi- ja kuljetuskulut'},
 {code:'TEST-KULU-VALITYS',name:'Välityskulut'},
 {code:'TEST-KULU-KATSASTUS',name:'Katsastukset'},
 {code:'TEST-KULU-HALLINTO',name:'Hallintopalvelut'},
 {code:'TEST-KULU-KOULUTUS',name:'Henkilökunnan koulutus'},
 {code:'TEST-KULU-HUOLTO',name:'Huollot, korjaukset ja asennukset'},
 {code:'TEST-KULU-KALUSTO',name:'Kone- ja kalustokulut'},
 {code:'TEST-KULU-KORKO',name:'Korkokulut'},
 {code:'TEST-KULU-KASITTELY',name:'Käsittelykulut ja palvelumaksut'},
 {code:'TEST-KULU-KAYTTOVUOKRA',name:'Käyttövuokrat'},
 {code:'TEST-KULU-LUPA',name:'Lupamaksut'},
 {code:'TEST-KULU-NEUVOTTELU',name:'Neuvottelukulut'},
 {code:'TEST-KULU-PIENHANKINTA',name:'Pienhankinnat'},
 {code:'TEST-KULU-PUHELIN',name:'Puhelin- ja tietoliikennekulut'},
 {code:'TEST-KULU-PESULA',name:'Pesulapalvelut'},
 {code:'TEST-KULU-TUTKIMUS',name:'Tutkimus- ja kehityskulut'},
 {code:'TEST-KULU-TYOVAATE',name:'Työvaatteet ja suojavälineet'},
 {code:'TEST-KULU-VAKUUTUS',name:'Vakuutukset'},
 {code:'TEST-KULU-VARASTO',name:'Varastovuokrat'},
 {code:'TEST-KULU-MUUT',name:'Muut liikekulut'}
];
// These are review labels, not expense accounts. Never turn tax, financing,
 // payroll or potentially restricted-deduction items into ordinary FULL-VAT
 // purchase postings simply because a bank transaction matches an amount.
const reviewLabels=['ALV ja verosuoritukset','Ennakkovero','Ennakonpidätysvelka','Laina, pääomalaina ja lainanlyhennys','Velan takaisinmaksu','Hyvitys / palautus','Myyntiraportti','Liittymismaksu / mahdollinen käyttöomaisuus','Edustuskulut','Henkilökunnan virkistys','Palkkiot ja palkat','TyEL-, YEL- ja työttömyysvakuutusmaksut','Työtapaturma- ja ryhmähenkivakuutus','Työterveyshuolto','Lahjoitukset','Ulosottokulut'];
const getExpenseAccounts=state=>[...expenseAccounts,...(state?.practiceExpenseAccounts||[])];
const expenseName=(code,state)=>getExpenseAccounts(state).find(a=>a.code===code)?.name||code;
const cashPolicy=x=>x.tables.Settings.find(r=>r.key==='accounting_cash_policy_v1').value_json;
const selectedExpense=(x,id)=>cashPolicy(x).practice_expense_by_purchase?.[id]||'TEST-OSTOKULU';
const K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
function hash(s){
 const input=new TextEncoder().encode(s),len=input.length,size=Math.ceil((len+9)/64)*64,b=new Uint8Array(size);b.set(input);b[len]=128;
 const v=new DataView(b.buffer);v.setUint32(size-8,Math.floor(len/0x20000000));v.setUint32(size-4,(len*8)>>>0);
 const H=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19],w=new Uint32Array(64),r=(x,n)=>(x>>>n)|(x<<(32-n));
 for(let off=0;off<size;off+=64){
  for(let i=0;i<16;i++)w[i]=v.getUint32(off+i*4);
  for(let i=16;i<64;i++){const a=w[i-15],z=w[i-2];w[i]=(w[i-16]+(r(a,7)^r(a,18)^(a>>>3))+w[i-7]+(r(z,17)^r(z,19)^(z>>>10)))>>>0;}
  let [a,c,d,e,f,g,h,j]=H;
  for(let i=0;i<64;i++){const t1=(j+(r(f,6)^r(f,11)^r(f,25))+((f&g)^(~f&h))+K[i]+w[i])>>>0,t2=((r(a,2)^r(a,13)^r(a,22))+((a&c)^(a&d)^(c&d)))>>>0;j=h;h=g;g=f;f=(e+t1)>>>0;e=d;d=c;c=a;a=(t1+t2)>>>0;}
  [a,c,d,e,f,g,h,j].forEach((x,i)=>H[i]=(H[i]+x)>>>0);
 }
 return H.map(x=>x.toString(16).padStart(8,'0')).join('');
}
function initial(){
 const t=Object.fromEntries([...Object.keys(BILLING_SCHEMA_.tables),'JournalEntries','CashVatEntries','CashVatBankEntries','CashVatExceptionEvidence','CashVatReviewPackets',...Object.keys(BILLING_CASH_PURCHASE_DEFS_),...Object.keys(BILLING_PURCHASE_INTAKE_DEFS_)].map(n=>[n,[]]));
 const accounts={receivables:'TEST-1700',sales_income:'TEST-3000',deferred_output_vat:'TEST-ODOTTAVA-MYYNTIALV',output_vat:'TEST-2939',bank_clearing:'TEST-SELVITYS'},purchase={expense:'TEST-OSTOKULU',payables:'TEST-OSTOVELKA',deferred_input_vat:'TEST-ODOTTAVA-OSTOALV',deductible_input_vat:'TEST-VAHENNETTAVA-ALV'};
 const policy={basis:'CASH',preview_enabled:true,eligibility_verified:true,consistent_sales_and_purchases:true,statutory_calendar_turnover_cents:0,eligibility_year:'2027',transition_date:'2027-01-01',journal_test_enabled:true,journal_bank_test_enabled:true,journal_bank_required:true,journal_exception_test_enabled:true,purchase_journal_test_enabled:true,journal_chart_verified:true,journal_chart_id:'TEST-PRACTICE',journal_accounts:accounts,purchase_accounts:purchase,journal_chart_accounts:[...Object.values(accounts),...Object.values(purchase),'TEST-PANKKI','TEST-LUOTTOTAPPIO'].map(code=>({code,active:true})),journal_bank_accounts:{[BANK]:'TEST-PANKKI'},journal_bad_debt_expense_account:'TEST-LUOTTOTAPPIO',journal_periods:Array.from({length:12},(_,i)=>({period_id:'2027-'+String(i+1).padStart(2,'0'),status:'OPEN'})),monthly_reconciliation_test_enabled:true};
 const settings={environment:'TEST',delivery_enabled:false,next_invoice_number:900001,invoice_prefix:'TEST-',payment_term_days:14,allowed_tax_rates:{FI_STANDARD:2550},seller:clone(seller),accounting_sales_v1:{basis:'CASH'},accounting_cash_policy_v1:policy,purchase_intake_v1:{test_enabled:true}};
 t.Settings=Object.entries(settings).map(([key,value_json])=>({key,value_json,version:1,updated_at:'2027-01-01T10:00:00Z',updated_by:ACTOR}));
 t.BillingAccess=['viewer','editor','approver','accountant'].map((role,i)=>({access_id:'TEST-ACCESS-'+i,identity:ACTOR,role,scope_json:{all_accounts:true},status:'ACTIVE'}));
 return upgrade({version:2,date:'2027-01-01',tables:t});
}
function upgrade(x){
 const policy=cashPolicy(x);
 if(policy.journal_chart_id!=='TEST-PRACTICE')throw Error('Väärä harjoitustilikartta.');
 x.practiceExpenseAccounts??=[];
 if(!Array.isArray(x.practiceExpenseAccounts)||x.practiceExpenseAccounts.length>100||x.practiceExpenseAccounts.some(a=>!/^TEST-KULU-OMA-[0-9]{3}$/.test(a.code)||typeof a.name!=='string'||a.name.length<2||a.name.length>80))throw Error('Harjoituksen omat kulutilit eivät kelpaa.');
 for(const a of getExpenseAccounts(x))if(!policy.journal_chart_accounts.some(c=>c.code===a.code))policy.journal_chart_accounts.push({code:a.code,active:true});
 policy.practice_expense_by_purchase??={};
 x.practiceBank??=[];
 x.practiceStatements??=[];
 if(!Array.isArray(x.practiceStatements)||x.practiceStatements.length>12)throw Error('TEST-tiliotteet eivät kelpaa.');
 policy.bank_import_preview_test_enabled=true;
 return x;
}
const validDate=d=>/^2027-\d\d-\d\d$/.test(d)&&!isNaN(Date.parse(d))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
function create(storage,uuid,locks){
 const accounts=companies.map(c=>({spara_id:c.account_id,yritys_nimi:c.buyer.name,juridinen_yhtio:c.buyer.name,y_tunnus:c.buyer.tax_id,osoite:c.buyer.address,postinumero:c.buyer.postal_code,kaupunki:c.buyer.city}));
 function read(){
  const raw=storage.getItem(KEY);if(raw===null)return initial();
  const x=JSON.parse(raw);
  if(![1,2].includes(x.version)||!validDate(x.date)||!x.tables||!Object.keys(initial().tables).every(k=>Array.isArray(x.tables[k]))||x.tables.Settings.find(r=>r.key==='environment')?.value_json!=='TEST'||x.tables.Settings.find(r=>r.key==='invoice_prefix')?.value_json!=='TEST-')throw Error('Harjoitustieto ei kelpaa. Nollaa vain harjoitusdata.');
  // Upgrade only the practice configuration; existing immutable invoice snapshots,
  // hashes, purchase sources, numbering, events and journal entries are not changed.
  const setting=x.tables.Settings.find(r=>r.key==='seller');
  if(!setting)throw Error('Harjoitusyrityksen asetukset puuttuvat.');
  if(x.version===1){const previous=setting.value_json;
   if(previous?.name!=='Synteettinen Myyjä Oy'||previous.tax_id!=='TEST-ONLY')throw Error('Vanhan harjoitusyrityksen asetukset eivät täsmää.');
   setting.value_json=clone(seller);setting.version++;x.version=2;
  }
  if(BillingCore_.canonical(setting.value_json)!==BillingCore_.canonical(seller))throw Error('Vain Spara TEST Oy:n harjoitustila sallitaan.');
  return upgrade(x);
 }
 const save=x=>storage.setItem(KEY,JSON.stringify(x));
 const serial=fn=>locks.request(KEY,fn);
 const allow=/^(accounts\.(get|search)|invoices\.(list|get|createDraft|updateDraft|preview|issue|creditDraft|abandonDraft)|account\.summary|reskontra\.summary|payments\.import|operations\.get|accounting\.(journalConfig|cashVatEventProposals|approveCashVatEvent|cashVatTestJournal|cashVatBankProposal|approveCashVatBank|cashVatBankReconciliation|cashVatPurchaseList|recordCashVatPurchase|recordCashVatPurchasePayment|recordCashVatPurchaseCredit|cashVatPurchaseProposals|approveCashVatPurchaseEvent|cashVatPurchaseJournal|cashVatMonthlyReconciliation|purchaseIntakeList|purchaseIntakeGet|recordPurchaseIntake|matchPurchaseIntakeBank|previewCashVatBankStatement))$/;
 function perform(method,params={},x=read(),persist=true){
   if(!allow.test(method))throw Error('Toiminto ei kuulu paikalliseen harjoitukseen.');
   const request={api_version:1,request_id:uuid(),method,params},env={mode:'TEST',actor:ACTOR,owner:ACTOR,uuid,hash,now:()=>x.date+'T10:00:00Z',today:()=>x.date,lock:f=>f(),load:()=>clone(x.tables),commit:t=>{x.tables=clone(t);if(persist)save(x);},crm:{getCrmAccount:id=>clone(accounts.find(a=>a.spara_id===id)||null),getCrmContact:()=>null,getCrmDeal:()=>null,searchAccounts:q=>accounts.filter(a=>[a.yritys_nimi,a.spara_id,a.y_tunnus].some(v=>v.toLowerCase().includes(q.toLowerCase()))).map(a=>({account_id:a.spara_id,name:a.yritys_nimi,tax_id:a.y_tunnus}))}};
   if(params.account_id&&!company(params.account_id))throw Error('Vain harjoitusasiakas.');
   if(method==='invoices.updateDraft'&&params.patch?.buyer_snapshot_json){
    const i=x.tables.Invoices.find(i=>i.invoice_id===params.invoice_id),c=company(i?.account_id);
    const allowed=c?[c.buyer,...(i.account_id===ACCOUNT?[legacyBuyer]:[])]:[];
    if(!allowed.some(b=>BillingCore_.canonical(params.patch.buyer_snapshot_json)===BillingCore_.canonical(b)))throw Error('Vain laskun oma harjoitusasiakas.');
   }
   const result=method==='accounting.previewCashVatBankStatement'?BillingCashVatImportPreview_.serve(request,env):BillingCashVatPurchases_.routes.includes(method)?BillingCashVatPurchases_.serve(request,env):BillingPurchaseIntake_.routes.includes(method)?BillingPurchaseIntake_.serve(request,env):BillingCore_.serve(request,env);
   if(!result.ok)throw Error(result.error.message+' ('+result.error.code+')');
   return result.data;
 }
 const rpc=(method,params={})=>serial(()=>perform(method,params));
 // Simulate an incoming original document from a fixed fictional counterparty.
 // The canonical intake engine persists its identity, evidence hash and review state.
 function receiveState(x,account_id,net,kind,rate,day,statementRef=null){
   const c=company(account_id);if(!c)throw Error('Vain harjoitustoimittaja.');
   if(!Number.isSafeInteger(net)||net<2||net>700000000||!['INVOICE','RECEIPT'].includes(kind))throw Error('Virheellinen TEST-tositesumma tai laji.');
   if(!BillingCashVat_.practiceTaxCode(cashPolicy(x),rate))throw Error('Valitse harjoituksen ALV-kanta.');
   const vat=Math.floor((net*rate+5000)/10000);
   if(rate>0&&vat===0)throw Error('Anna suurempi harjoitussumma.');
   const count=x.tables.CashPurchaseIntake.filter(i=>i.supplier_legal_key===c.supplier_key).length;
   const ref=statementRef??(c.supplier_key+'-'+String(count+1).padStart(4,'0')),evidence_id=ref+'-ORIGINAL';
   const source={supplier_legal_key:c.supplier_key,supplier_country:'FI',supplier_identity_verified:true,document_number:ref,document_kind:kind,document_date:day,performance_date:day,currency:'EUR',gross_cents:net+vat,supplier_vat_cents:vat,reverse_charge:false,deduction:'FULL',ordinary:true,tax_lines:[{gross_cents:net+vat,supplier_vat_cents:vat,vat_bps:rate}]};
   const evidence_sha256=hash(BillingCore_.canonical({source,sender:c.buyer,recipient:seller}));
   if(statementRef){
    const old=x.tables.CashPurchaseIntake.find(i=>i.document_number===statementRef);
    if(old){
     if(BillingCore_.canonical(old.source_json)!==BillingCore_.canonical(source))throw Error('Tapahtumalle on jo luotu erilainen TEST-tosite. Tarkista saapuneet tositteet.');
     return {intake:clone(old),duplicate:true};
    }
   }
   return perform('accounting.recordPurchaseIntake',{source,evidence:{channel:'ORIGINAL',evidence_id,evidence_sha256},confirm_review:true,review_reason:'Synteettinen vastaanottosimulaatio; ei oikea liite'},x);
 }
 function receive(account_id,net,kind='INVOICE',rate=2550){return serial(()=>{const x=read();return receiveState(x,account_id,net,kind,rate,x.date);});}
 function accept(intake_id,expense='TEST-OSTOKULU'){
  return serial(()=>{
   const x=read(),r=perform('accounting.purchaseIntakeGet',{intake_id},x),i=r.intake;
   if(!companies.some(c=>c.supplier_key===i.supplier_legal_key)||!['READY_FOR_AP_TEST','LINKED_AP_TEST'].includes(i.review_status))throw Error('TEST-tosite vaatii tarkastuksen.');
   const original=r.evidence.find(e=>e.channel==='ORIGINAL');if(!original)throw Error('Alkuperäinen TEST-tosite puuttuu.');
   const z=i.source_json;
   const source={document_kind:z.document_kind,supplier_key:i.supplier_legal_key,document_number:i.document_number,evidence_id:original.evidence_id,evidence_sha256:original.evidence_sha256,invoice_date:z.document_date,performance_date:z.performance_date,gross_cents:z.gross_cents,vat_cents:z.supplier_vat_cents,currency:'EUR',domestic:true,ordinary:true,fully_deductible:true,tax_code:BillingCashVat_.practiceTaxCode(cashPolicy(x),z.tax_lines[0].vat_bps),vat_bps:z.tax_lines[0].vat_bps};
   if(!getExpenseAccounts(x).some(a=>a.code===expense))throw Error('Valitse harjoituksen kulutili.');
   const result=perform('accounting.recordCashVatPurchase',{source,confirm_review:true,review_reason:'Synteettinen saapunut TEST-tosite hyväksytty'},x,false);
   if(!result.duplicate)setExpense(x,result.purchase.purchase_id,expense);
   save(x);return result;
  });
 }
 function setExpense(x,id,code){
  if(!getExpenseAccounts(x).some(a=>a.code===code)||!x.tables.CashVatPurchases.some(p=>p.purchase_id===id))throw Error('Valitse harjoituksen kulutili.');
  if(x.tables.CashVatPurchaseEntries.some(p=>p.purchase_id===id))throw Error('Kirjattua kulutiliä ei voi muuttaa. Harjoittele uudella tositteella.');
  if(code==='TEST-OSTOKULU')delete cashPolicy(x).practice_expense_by_purchase[id];
  else cashPolicy(x).practice_expense_by_purchase[id]=code;
 }
 function addExpense(name){
  return serial(()=>{const x=read();
   if(typeof name!=='string')throw Error('Anna kulutilin nimi.');
   name=name.trim().replace(/\s+/g,' ');
   if(name.length<2||name.length>80||/[\x00-\x1f\x7f]/.test(name))throw Error('Anna 2–80 merkin kulutilin nimi.');
   if(getExpenseAccounts(x).some(a=>a.name.toLocaleLowerCase('fi-FI')===name.toLocaleLowerCase('fi-FI')))throw Error('Samanniminen TEST-kulutili on jo olemassa.');
   if(x.practiceExpenseAccounts.length>=100)throw Error('Harjoitukseen mahtuu 100 omaa kulutiliä.');
   const code='TEST-KULU-OMA-'+String(x.practiceExpenseAccounts.length+1).padStart(3,'0');
   const a={code,name};x.practiceExpenseAccounts.push(a);cashPolicy(x).journal_chart_accounts.push({code,active:true});save(x);return clone(a);
  });
 }
 function chooseExpense(id,code){return serial(()=>{const x=read();setExpense(x,id,code);save(x);});}
 // Bank entries are simulated independently of documents; only matching creates
 // a purchase payment. Both canonical evidence and payment commit together.
 function simulateBank(amount){
  return serial(()=>{const x=read();if(!Number.isSafeInteger(amount)||amount<=0||amount>1000000000)throw Error('Virheellinen TEST-pankkisumma.');
   const ref='SYNTHETIC-'+uuid().toUpperCase(),b={source:'SYNTHETIC',external_account_key:BANK,external_transaction_id:ref,amount_cents:amount,booking_date:x.date,value_date:x.date,reference:null,evidence_id:ref,evidence_sha256:hash(ref)};
   x.practiceBank.push(b);save(x);return clone(b);
  });
 }
 function matchBankState(x,intake_id,transaction_id){
   const b=x.practiceBank.find(v=>v.external_transaction_id===transaction_id),i=x.tables.CashPurchaseIntake.find(v=>v.intake_id===intake_id);
   if(!b||!i?.purchase_id||i.review_status!=='LINKED_AP_TEST')throw Error('Hyväksy ensin ostotosite ja valitse TEST-pankkitapahtuma.');
   const existing=x.tables.CashPurchaseIntakeBank.find(v=>v.external_transaction_id===transaction_id);
   if(existing&&existing.intake_id!==intake_id)throw Error('Pankkitapahtuma on jo täsmäytetty toiseen tositteeseen.');
   const paid=x.tables.CashVatPurchaseEvents.filter(v=>v.purchase_id===i.purchase_id&&v.event_type==='PAYMENT'&&v.external_transaction_id!==transaction_id).reduce((n,v)=>n+v.gross_cents,0),open=i.source_json.gross_cents-paid;
   if(b.amount_cents>open||i.document_kind==='RECEIPT'&&b.amount_cents!==open)throw Error('Pankkisumma ei täsmää avoimeen kuittiin tai laskuun.');
   const m=perform('accounting.matchPurchaseIntakeBank',{intake_id,bank:b,confirm_review:true,review_reason:'Synteettinen kohdistus'},x,false);
   const p=perform('accounting.recordCashVatPurchasePayment',{purchase_id:i.purchase_id,payment:b,confirm_review:true,review_reason:'Synteettinen täsmäytetty ostomaksu'},x,false);
   return {match:m.bank_match,event:p.event,duplicate:m.duplicate&&p.duplicate};
 }
 function matchBank(intake_id,transaction_id){return serial(()=>{const x=read(),r=matchBankState(x,intake_id,transaction_id);save(x);return r;});}
 // Statement records are only local, unposted synthetic source drafts. The
 // exact canonical engine remains the authority for balance and identity.
 const header='external_transaction_id;booking_date;value_date;amount_cents;reference;booking_status;reversal_indicator';
 const monthOK=m=>/^2027-(0[1-9]|1[0-2])$/.test(m);
 function lastDay(month){if(!monthOK(month))throw Error('Valitse harjoituskuukausi.');return new Date(Date.UTC(2027,Number(month.slice(5)),0)).toISOString().slice(0,10);}
 function previousMonth(month){return month==='2027-01'?null:'2027-'+String(Number(month.slice(5))-1).padStart(2,'0');}
 function statementMeta(x,meta){
  const {month,end,opening_cents,closing_cents}=meta;
  if(!monthOK(month)||!validDate(end)||end.slice(0,7)!==month||end>x.date)throw Error('Tiliotteen päättymispäivä ei saa olla harjoituspäivän jälkeen.');
  return {statement_id:'SYNTHETIC-STATEMENT-'+month,external_account_key:BANK,currency:'EUR',period_start:month+'-01',period_end:end,opening_balance_cents:opening_cents,closing_balance_cents:closing_cents};
 }
 const quote=s=>'"'+String(s??'').replace(/"/g,'""')+'"';
 function statementCSV(rows){
  if(!Array.isArray(rows)||rows.length>200)throw Error('Tiliotteelle mahtuu enintään 200 TEST-tapahtumaa.');
  return [header,...rows.map(r=>[r.external_transaction_id,r.booking_date,r.value_date,r.amount_cents,r.reference||'', 'BOOK',String(r.reversal_indicator===true)].map(quote).join(';'))].join('\n');
 }
 function statementPreview(x,meta,rows,raw=null,delimiter=';'){
  const statement=statementMeta(x,meta),text=raw??statementCSV(rows);
  const result=perform('accounting.previewCashVatBankStatement',{format:'CSV',text,delimiter,statement},x,false);
  const prior=x.practiceStatements.find(s=>s.month===previousMonth(meta.month)),previousClosing=prior&&prior.end===lastDay(prior.month)&&prior.reconciled?prior.closing_cents:null;
  const openingMatches=prior?previousClosing!=null&&previousClosing===meta.opening_cents:true;
  const foreign=new Set(x.practiceStatements.filter(s=>s.month!==meta.month).flatMap(s=>s.rows.map(r=>r.external_transaction_id.toUpperCase())));
  const old=x.practiceStatements.find(s=>s.month===meta.month);
  const locked=!!old&&(x.practiceStatements.some(s=>s.month>meta.month)||old.rows.some(r=>x.tables.Payments.some(p=>p.external_transaction_id.toUpperCase()===r.external_transaction_id.toUpperCase())||x.tables.CashPurchaseIntakeBank.some(p=>p.external_transaction_id.toUpperCase()===r.external_transaction_id.toUpperCase())));
  if(result.transactions.some(r=>foreign.has(r.external_transaction_id.toUpperCase())))throw Error('Sama pankkitapahtumatunnus on jo toisen kuukauden tiliotteella.');
  if(result.transactions.some(r=>x.practiceBank.some(b=>b.external_transaction_id.toUpperCase()===r.external_transaction_id.toUpperCase()&&(b.external_transaction_id!==r.external_transaction_id||b.amount_cents!==-r.amount_cents||b.booking_date!==r.booking_date||b.value_date!==r.value_date||(b.reference??null)!==(r.reference??null)))))throw Error('Sama TEST-pankkitapahtuma on jo eri sisällöllä.');
  return {...result,previousClosing,priorIncomplete:!!prior&&previousClosing==null,openingMatches,locked,reviewReady:result.ready_for_owner_review&&openingMatches};
 }
 function normalizedRows(result,rows){
  return result.transactions.map((r,n)=>{
   const description=rows?.[n]?.description||'';
   if(typeof description!=='string'||description.length>160||/[\x00-\x1f]/.test(description))throw Error('TEST-selitteen enimmäispituus on 160 merkkiä.');
   return {external_transaction_id:r.external_transaction_id,booking_date:r.booking_date,value_date:r.value_date,amount_cents:r.amount_cents,reference:r.reference??'',reversal_indicator:r.reversal_indicator,description};
  });
 }
 function statementStatus(month){return serial(()=>{const x=read();if(!monthOK(month))throw Error('Valitse harjoituskuukausi.');const saved=x.practiceStatements.find(s=>s.month===month),prior=x.practiceStatements.find(s=>s.month===previousMonth(month)),previousClosing=prior&&prior.reconciled&&prior.end===lastDay(prior.month)?prior.closing_cents:null;return {saved:clone(saved??null),previousClosing,priorIncomplete:!!prior&&previousClosing==null,latestEnd:[lastDay(month),x.date].sort()[0],preview:saved?statementPreview(x,saved,saved.rows):null};});}
 function previewStatement(meta,rows){return serial(()=>statementPreview(read(),meta,rows));}
 function importStatement(meta,text,delimiter){return serial(()=>{const result=statementPreview(read(),meta,null,text,delimiter);return {rows:normalizedRows(result),preview:result};});}
 function saveStatement(meta,rows){return serial(()=>{
  const x=read(),p=statementPreview(x,meta,rows),old=x.practiceStatements.find(s=>s.month===meta.month),clean=normalizedRows(p,rows),data={month:meta.month,end:meta.end,opening_cents:meta.opening_cents,closing_cents:meta.closing_cents,rows:clean,reconciled:p.reviewReady,source_hash:p.statement_hash};
  if(!old&&x.practiceStatements.some(s=>s.month>meta.month))throw Error('Myöhempi TEST-tiliote on jo tallennettu. Harjoittele aikajärjestyksessä.');
  if(p.priorIncomplete)throw Error('Täydennä ja täsmäytä ensin edellisen kuukauden TEST-tiliote.');
  if(!p.openingMatches)throw Error('Alkusaldo ei täsmää edelliseen TEST-loppusaldoon.');
  if(p.locked&&BillingCore_.canonical(old)!==BillingCore_.canonical(data))throw Error('Tiliote on lukittu kohdistusten tai myöhempien kuukausien vuoksi. Käytä erillistä oikaisua.');
  x.practiceStatements=x.practiceStatements.filter(s=>s.month!==meta.month);x.practiceStatements.push(data);save(x);return p;
 });}
 // Creating a missing practice receipt does not accept, match or post it.
 // The booking date and gross amount are fixed by the saved synthetic source.
 function receiveStatementReceipt(month,transaction_id,account_id,rate){
  return serial(()=>{const x=read(),s=x.practiceStatements.find(v=>v.month===month);
   if(!s)throw Error('Tallenna TEST-tiliote ensin.');
   const p=statementPreview(x,s,s.rows),r=p.transactions.find(v=>v.external_transaction_id===transaction_id);
   if(!p.reviewReady||!r||r.status!=='NEW_REVIEW'||r.amount_cents>=0||r.reversal_indicator||r.booking_date!==r.value_date||r.reference&&!/^SYNTHETIC-[A-Za-z0-9._:-]+$/.test(r.reference))throw Error('Tapahtuma ei kelpaa TEST-kuitin luontiin.');
   if(!Number.isInteger(rate)||!BillingCashVat_.practiceTaxCode(cashPolicy(x),rate))throw Error('Valitse harjoituksen ALV-kanta.');
   const gross=-r.amount_cents,net=Math.round(gross*10000/(10000+rate));
   if(net+Math.floor((net*rate+5000)/10000)!==gross)throw Error('Summaa ei voi jakaa valitulla ALV-kannalla sentilleen. Tarkista tosite.');
   const ref='SYNTHETIC-RECEIPT-'+hash(transaction_id.toUpperCase()).slice(0,32).toUpperCase();
   return receiveState(x,account_id,net,'RECEIPT',rate,r.booking_date,ref);
  });
 }
 function matchStatement(month,transaction_id,{intake_id,invoice_id}={}){
  return serial(()=>{const x=read(),s=x.practiceStatements.find(v=>v.month===month);if(!s)throw Error('Tallenna TEST-tiliote ensin.');
   const p=statementPreview(x,s,s.rows),r=p.transactions.find(v=>v.external_transaction_id===transaction_id);
   if(!p.reviewReady||!r||r.status!=='NEW_REVIEW'||r.reversal_indicator||r.booking_date!==r.value_date)throw Error('Tapahtuma ei ole valmis tavalliseen TEST-kohdistukseen. Tarkista saldo ja tapahtuma.');
   if(r.amount_cents<0&&intake_id&&!invoice_id){
    if(r.reference&&!/^SYNTHETIC-[A-Za-z0-9._:-]+$/.test(r.reference))throw Error('Ostomaksun viitteen on oltava synteettinen TEST-viite.');
    const b={source:'SYNTHETIC',external_account_key:BANK,external_transaction_id:r.external_transaction_id,amount_cents:-r.amount_cents,booking_date:r.booking_date,value_date:r.value_date,reference:r.reference,evidence_id:r.external_transaction_id,evidence_sha256:r.source_hash};
    if(!x.practiceBank.some(v=>v.external_transaction_id===r.external_transaction_id))x.practiceBank.push(b);
    const result=matchBankState(x,intake_id,r.external_transaction_id);save(x);return result;
   }
   if(r.amount_cents>0&&invoice_id&&!intake_id){
    const i=x.tables.Invoices.find(v=>v.invoice_id===invoice_id),ref=String(r.reference||'').replace(/\s/g,'');
    if(!i||i.state!=='ISSUED'||i.kind!=='INVOICE'||!ref||ref!==i.reference||r.booking_date<i.issue_date)throw Error('Valitse viitteeltään vastaava vahvistettu TEST-myyntilasku.');
    const open=perform('invoices.list',{account_id:i.account_id},x,false).items.find(v=>v.invoice_id===invoice_id)?.balance_cents;
    if(!Number.isSafeInteger(open)||open<r.amount_cents)throw Error('Maksu ylittää avoimen saatavan.');
    const result=perform('payments.import',{source:'SYNTHETIC',batch_id:'TEST-STATEMENT-'+month,transactions:[{external_account_key:BANK,external_transaction_id:r.external_transaction_id,amount_cents:r.amount_cents,booking_date:r.booking_date,value_date:r.value_date,reference:ref}]},x,false);
    if(result.accepted.length!==1||result.unmatched.length||!x.tables.PaymentAllocations.some(a=>a.payment_id===result.accepted[0]&&a.invoice_id===invoice_id&&a.amount_cents===r.amount_cents))throw Error('Maksu ei kohdistunut yksiselitteisesti.');
    save(x);return result;
   }
   throw Error('Valitse tapahtuman suuntaa vastaava TEST-tosite.');
  });
 }
 return {rpc,receive,receiveStatementReceipt,accept,chooseExpense,addExpense,simulateBank,matchBank,statementStatus,previewStatement,importStatement,saveStatement,matchStatement,read:()=>serial(()=>clone(read())),setDate:d=>serial(()=>{if(!validDate(d))throw Error('Valitse päivä vuodelta 2027.');const x=read();if(d<x.date)throw Error('Harjoituspäivää ei siirretä taaksepäin; nollaa jakso tarvittaessa.');x.date=d;save(x);}),reset:()=>serial(()=>{storage.removeItem(KEY);})};
}
return {create,key:KEY,account:ACCOUNT,bank:BANK,buyer:clone(buyer),seller:clone(seller),companies:clone(companies),supplierName,expenseAccounts:clone(expenseAccounts),reviewLabels:clone(reviewLabels),getExpenseAccounts,expenseName,selectedExpense,hash};
})();
