// Disposable browser-only exercise. Never import this into real CRM billingClient.
const Practice=(()=>{
'use strict';
const KEY='suppilo.finance.practice.v1',ACTOR='practice@example.invalid',ACCOUNT='ID99990001',BANK='SYNTHETIC-PRACTICE-BANK';
const buyer={name:'Synteettinen Asiakas Oy',tax_id:'TEST-ONLY',address:'Testikatu 1',postal_code:'00000',city:'Testikaupunki',country:'FI'};
const clone=x=>JSON.parse(JSON.stringify(x));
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
 const settings={environment:'TEST',delivery_enabled:false,next_invoice_number:900001,invoice_prefix:'TEST-',payment_term_days:14,allowed_tax_rates:{FI_STANDARD:2550},seller:{name:'Synteettinen Myyjä Oy',tax_id:'TEST-ONLY',address:'Testikatu 2',postal_code:'00000',city:'Testikaupunki',country:'FI'},accounting_sales_v1:{basis:'CASH'},accounting_cash_policy_v1:policy,purchase_intake_v1:{test_enabled:true}};
 t.Settings=Object.entries(settings).map(([key,value_json])=>({key,value_json,version:1,updated_at:'2027-01-01T10:00:00Z',updated_by:ACTOR}));
 t.BillingAccess=['viewer','editor','approver','accountant'].map((role,i)=>({access_id:'TEST-ACCESS-'+i,identity:ACTOR,role,scope_json:{all_accounts:true},status:'ACTIVE'}));
 return {version:1,date:'2027-01-01',tables:t};
}
const validDate=d=>/^2027-\d\d-\d\d$/.test(d)&&!isNaN(Date.parse(d))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
function create(storage,uuid,locks){
 const crmAccount={spara_id:ACCOUNT,yritys_nimi:buyer.name,juridinen_yhtio:buyer.name,y_tunnus:buyer.tax_id,osoite:buyer.address,postinumero:buyer.postal_code,kaupunki:buyer.city};
 function read(){
  const raw=storage.getItem(KEY);if(raw===null)return initial();
  const x=JSON.parse(raw);
  if(x.version!==1||!validDate(x.date)||!x.tables||!Object.keys(initial().tables).every(k=>Array.isArray(x.tables[k]))||x.tables.Settings.find(r=>r.key==='environment')?.value_json!=='TEST'||x.tables.Settings.find(r=>r.key==='invoice_prefix')?.value_json!=='TEST-')throw Error('Harjoitustieto ei kelpaa. Nollaa vain harjoitusdata.');
  return x;
 }
 const save=x=>storage.setItem(KEY,JSON.stringify(x));
 const serial=fn=>locks.request(KEY,fn);
 const allow=/^(accounts\.(get|search)|invoices\.(list|get|createDraft|updateDraft|preview|issue|creditDraft|abandonDraft)|account\.summary|reskontra\.summary|payments\.import|operations\.get|accounting\.(journalConfig|cashVatEventProposals|approveCashVatEvent|cashVatTestJournal|cashVatBankProposal|approveCashVatBank|cashVatBankReconciliation|cashVatPurchaseList|recordCashVatPurchase|recordCashVatPurchasePayment|recordCashVatPurchaseCredit|cashVatPurchaseProposals|approveCashVatPurchaseEvent|cashVatPurchaseJournal|cashVatMonthlyReconciliation|purchaseIntakeList|purchaseIntakeGet|recordPurchaseIntake|matchPurchaseIntakeBank))$/;
 function rpc(method,params={}){
  return serial(()=>{
   if(!allow.test(method))throw Error('Toiminto ei kuulu paikalliseen harjoitukseen.');
   const x=read(),request={api_version:1,request_id:uuid(),method,params},env={mode:'TEST',actor:ACTOR,owner:ACTOR,uuid,hash,now:()=>x.date+'T10:00:00Z',today:()=>x.date,lock:f=>f(),load:()=>clone(x.tables),commit:t=>{x.tables=clone(t);save(x);},crm:{getCrmAccount:id=>id===ACCOUNT?clone(crmAccount):null,getCrmContact:()=>null,getCrmDeal:()=>null,searchAccounts:q=>[buyer.name,ACCOUNT,buyer.tax_id].some(v=>v.toLowerCase().includes(q.toLowerCase()))?[{account_id:ACCOUNT,name:buyer.name,tax_id:buyer.tax_id}]:[]}};
   if(params.account_id&&params.account_id!==ACCOUNT)throw Error('Vain harjoitusasiakas.');
   if(method==='invoices.updateDraft'&&params.patch?.buyer_snapshot_json&&BillingCore_.canonical(params.patch.buyer_snapshot_json)!==BillingCore_.canonical(buyer))throw Error('Vain harjoitusasiakas.');
   const result=BillingCashVatPurchases_.routes.includes(method)?BillingCashVatPurchases_.serve(request,env):BillingPurchaseIntake_.routes.includes(method)?BillingPurchaseIntake_.serve(request,env):BillingCore_.serve(request,env);
   if(!result.ok)throw Error(result.error.message+' ('+result.error.code+')');
   return result.data;
  });
 }
 return {rpc,read:()=>serial(()=>clone(read())),setDate:d=>serial(()=>{if(!validDate(d))throw Error('Valitse päivä vuodelta 2027.');const x=read();if(d<x.date)throw Error('Harjoituspäivää ei siirretä taaksepäin; nollaa jakso tarvittaessa.');x.date=d;save(x);}),reset:()=>serial(()=>{storage.removeItem(KEY);})};
}
return {create,key:KEY,account:ACCOUNT,bank:BANK,buyer,hash};
})();
