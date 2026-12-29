// Source-independent, read-only synthetic TEST import previews.
// No storage of input bytes, bank connection, actual payment or PROD route.
const BillingCashVatImportPreview_=(()=>{
 const routes=['accounting.previewCashVatOpeningImport','accounting.previewCashVatBankStatement'];
 const fail=(m,code='VALIDATION')=>{throw Object.assign(Error(m),{billingCode:code});};
 const need=(c,m)=>{if(!c)fail(m);},canonical=x=>BillingCore_.canonical(x);
 const copy=x=>JSON.parse(JSON.stringify(x));
 const safe=n=>{need(Number.isSafeInteger(n),'Tuonnin senttiraja ylittyy');return n;};
 const int=(n,min=-1000000000,max=1000000000)=>{need(Number.isSafeInteger(n)&&n>=min&&n<=max,'Virheellinen senttimäärä');return n;};
 const cents=s=>{need(typeof s==='string'&&/^-?(0|[1-9]\d*)$/.test(s)&&s!=='-0','Vain tarkka kokonaislukusentti');return int(Number(s));};
 const euCents=s=>{need(typeof s==='string'&&/^(0|[1-9]\d*)(\.\d{1,2})?$/.test(s),'Vain tarkka EUR-summa, enintään kaksi desimaalia');const [a,b='']=s.split('.');return int(safe(Number(a)*100+Number(b.padEnd(2,'0'))),0);};
 const str=(s,max=160)=>{need(typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=max&&!/[\x00-\x1f]/.test(s),'Virheellinen lähdetunniste');return s;};
 const synth=s=>{s=str(s);need(/^SYNTHETIC-[A-Za-z0-9._:-]+$/.test(s),'Vain synteettinen TEST-lähdetunniste');return s;};
 const digest=s=>{need(typeof s==='string'&&/^[a-f0-9]{64}$/.test(s),'Todisteen SHA-256 puuttuu');return s;};
 const keys=(x,allowed)=>need(x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(k=>allowed.includes(k)),'Tuntematon tuontikenttä');
 const date=s=>{need(typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s),'Virheellinen päivämäärä');const d=new Date(s+'T00:00:00Z');need(!isNaN(d)&&d.toISOString().slice(0,10)===s,'Virheellinen päivämäärä');return s;};
 const priorDay=s=>{const d=new Date(date(s)+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-1);return d.toISOString().slice(0,10);};
 const rawText=s=>{need(typeof s==='string'&&s.length>0&&s.length<=150000&&!s.includes('\u0000'),'Tuontiteksti puuttuu tai on liian suuri');return s;};
 // JSON parsing rejects duplicate object keys (JSON.parse alone silently
 // keeps the last one), unsafe numbers, excessive nesting and object traps.
 function strictJson(raw){
   const s=rawText(raw).replace(/^\uFEFF/,''),space=()=>{while(i<s.length&&/[ \t\r\n]/.test(s[i]))i++;};let i=0,nodes=0;
   function string(){
     need(s[i]==='"','JSON-merkkijono puuttuu');const start=i++;
     while(i<s.length){const c=s[i++];if(c==='\\'){need(i<s.length,'Virheellinen JSON-pako');i++;}else if(c==='"'){try{return JSON.parse(s.slice(start,i));}catch(_){fail('Virheellinen JSON-merkkijono');}}}
     fail('JSON-merkkijono on kesken');
   }
   function value(depth=0){
     need(depth<=30&&++nodes<=10000,'JSON-rakenne on liian suuri');space();const c=s[i];
     if(c==='"')return string();
     if(c==='{'){
       i++;space();const out=Object.create(null),seen=new Set();if(s[i]==='}'){i++;return out;}
       while(true){space();const k=string();need(!seen.has(k)&&!['__proto__','prototype','constructor'].includes(k),'JSON-avain on kahdesti tai kielletty');seen.add(k);space();need(s[i++]===':','JSON-kenttä on virheellinen');out[k]=value(depth+1);space();const end=s[i++];if(end==='}')return out;need(end===',','JSON-objekti on virheellinen');}
     }
     if(c==='['){
       i++;space();const out=[];if(s[i]===']'){i++;return out;}
       while(true){out.push(value(depth+1));space();const end=s[i++];if(end===']')return out;need(end===',','JSON-lista on virheellinen');}
     }
     for(const [literal,v] of [['true',true],['false',false],['null',null]])if(s.startsWith(literal,i)){i+=literal.length;return v;}
     const m=s.slice(i).match(/^-?(?:0|[1-9]\d*)/);need(m&&m[0]!=='-0','JSON-lukujen on oltava tarkkoja kokonaislukuja');
     i+=m[0].length;return safe(Number(m[0]));
   }
   const result=value();space();need(i===s.length,'JSON-tiedostossa on ylimääräistä tai ei-kokonaislukuista sisältöä');return result;
 }
 function csv(raw,delimiter,headers,maxRows){
   const s=rawText(raw).replace(/^\uFEFF/,'');need([',',';'].includes(delimiter),'Valitse CSV-erotin');
   const rows=[];let row=[],field='',quoted=false,closed=false,started=false;
   const cell=()=>{row.push(field);field='';closed=false;started=false;need(row.length<=headers.length,'CSV: ylimääräisiä sarakkeita');};
   const end=()=>{cell();need(row.length===headers.length,'CSV: sarakemäärä ei täsmää');rows.push(row);row=[];need(rows.length<=maxRows+1,'CSV: liian monta riviä');};
   for(let i=0;i<s.length;i++){
     const c=s[i];
     if(quoted){if(c==='"'){if(s[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else{need(c!=='\n'&&c!=='\r','CSV: monirivinen kenttä ei ole sallittu');field+=c;}continue;}
     if(c===delimiter){cell();continue;}
     if(c==='\n'||c==='\r'){if(c==='\r'){need(s[i+1]==='\n','CSV: virheellinen rivinvaihto');i++;}end();continue;}
     need(!closed,'CSV: merkkijonon jälkeen ylimääräistä sisältöä');
     if(c==='"'){need(!started&&!field,'CSV: lainausmerkki väärässä kohdassa');quoted=true;started=true;}else{field+=c;started=true;}
   }
   need(!quoted,'CSV: lainaus on kesken');if(row.length||field||closed||started)end();
   need(rows.length&&canonical(rows[0])===canonical(headers),'CSV: otsikot eivät vastaa mallia');
   return rows.slice(1).map(r=>Object.fromEntries(headers.map((h,n)=>[h,r[n]])));
 }
 const TRIAL=['account_code','debit_cents','credit_cents'];
 const ITEMS=['item_key','kind','counterparty_key','document_number','document_date','performance_date','source_sha256','source_invoice_id','original_gross_cents','original_vat_cents','open_gross_cents','open_vat_cents','prior_tax_period','prior_tax_treatment','tax_evidence_id','tax_evidence_sha256','currency','domestic','ordinary','tax_code','vat_bps','fully_deductible'];
 const BANKS=['external_account_key','statement_balance_cents','evidence_id','evidence_sha256'];
 const bool=s=>{need(['true','false'].includes(s),'CSV: käytä true/false');return s==='true';};
 function openingBundle(p){
   if(p.format==='JSON'){
     keys(p,['format','text','expected_sha256']);return {source:strictJson(p.text),texts:{opening_json:p.text}};
   }
   need(p.format==='CSV_BUNDLE','Tuntematon avaustuontimuoto');keys(p,['format','delimiter','metadata_json','trial_csv','open_items_csv','bank_balances_csv','expected_sha256']);
   const metadata=strictJson(p.metadata_json);keys(metadata,['cutover_date','previous_close_date','closing_evidence_id','closing_evidence_sha256','coverage','tax_opening_balances']);
   const trial=csv(p.trial_csv,p.delimiter,TRIAL,120).map(x=>({...x,debit_cents:cents(x.debit_cents),credit_cents:cents(x.credit_cents)}));
   const items=csv(p.open_items_csv,p.delimiter,ITEMS,60).map(x=>{
     const v={...x,source_invoice_id:x.source_invoice_id||null,original_gross_cents:cents(x.original_gross_cents),original_vat_cents:cents(x.original_vat_cents),open_gross_cents:cents(x.open_gross_cents),open_vat_cents:cents(x.open_vat_cents),vat_bps:cents(x.vat_bps),domestic:bool(x.domestic),ordinary:bool(x.ordinary)};
     if(x.fully_deductible==='')delete v.fully_deductible;else v.fully_deductible=bool(x.fully_deductible);return v;
   });
   const bank=csv(p.bank_balances_csv,p.delimiter,BANKS,60).map(x=>({...x,statement_balance_cents:cents(x.statement_balance_cents)}));
   return {source:{...metadata,trial_balance:trial,open_items:items,bank_balances:bank},texts:{metadata_json:p.metadata_json,trial_csv:p.trial_csv,open_items_csv:p.open_items_csv,bank_balances_csv:p.bank_balances_csv}};
 }
 function evidenceHashes(texts,expected,hash){
   const hashes=Object.fromEntries(Object.entries(texts).map(([k,v])=>[k,hash(rawText(v))]));
   if(expected!==undefined){keys(expected,Object.keys(hashes));need(Object.keys(expected).length===Object.keys(hashes).length,'Kaikkien tuontitiedostojen tarkisteet vaaditaan');for(const [k,v] of Object.entries(expected))need(digest(v)===hashes[k],'Tuontitiedoston tarkiste ei täsmää');}
   return hashes;
 }
 // Deliberately narrow XML parser: no DTD, external entities, processing
 // instructions, mixed namespaces, CDATA or multi-statement/paged input.
 function xml(raw){
   let s=rawText(raw).replace(/^\uFEFF/,'').trim();s=s.replace(/^<\?xml\s+[^?]*\?>\s*/,'');
   need(!s.includes('<!')&&!s.includes('<?'),'XML: DTD, entiteetit ja käsittelyohjeet eivät ole sallittuja');
   const decode=v=>{need(!/&(?!amp;|lt;|gt;|quot;|apos;)/.test(v),'XML: tuntematon entiteetti');return v.replace(/&(amp|lt|gt|quot|apos);/g,(_,k)=>({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}[k]));};
   let i=0,root=null,prefix=null,nodes=0;const stack=[];
   while(i<s.length){
     if(s[i]!=='<'){const end=s.indexOf('<',i),j=end<0?s.length:end,v=decode(s.slice(i,j));if(stack.length)stack.at(-1).text+=v;else need(!v.trim(),'XML: juuren ulkopuolista sisältöä');i=j;continue;}
     let j=i+1,quote=null;for(;j<s.length;j++){const c=s[j];if(quote){if(c===quote)quote=null;}else if(c==='"'||c==="'")quote=c;else if(c==='>')break;}
     need(j<s.length&&!quote,'XML: tagi on kesken');let tag=s.slice(i+1,j).trim();i=j+1;
     if(tag.startsWith('/')){need(stack.length&&stack.at(-1).name===tag.slice(1).trim(),'XML: sulkeva tagi ei täsmää');stack.pop();continue;}
     const self=tag.endsWith('/');if(self)tag=tag.slice(0,-1).trim();
     const m=tag.match(/^([A-Za-z][A-Za-z0-9._:-]*)([\s\S]*)$/);need(m,'XML: virheellinen tagi');
     const name=m[1],parts=name.split(':');need(parts.length<=2,'XML: virheellinen nimiavaruus');const p=parts.length===2?parts[0]:'';
     if(prefix===null)prefix=p;need(p===prefix,'XML: sekoitettu nimiavaruus');
     const attrs=Object.create(null);let rem=m[2];
     while(rem.trim()){
       const a=rem.match(/^\s+([A-Za-z][A-Za-z0-9._:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')([\s\S]*)$/);
       need(a&&!Object.prototype.hasOwnProperty.call(attrs,a[1]),'XML: virheellinen tai toistuva attribuutti');attrs[a[1]]=decode(a[2]??a[3]);rem=a[4];
     }
     if(root)need(!Object.keys(attrs).some(k=>k==='xmlns'||k.startsWith('xmlns:')),'XML: nimiavaruuden vaihto ei ole sallittu');
     need(++nodes<=6000&&stack.length<40,'XML: rakenne on liian suuri');
     const node={name,local:parts.at(-1),attrs,children:[],text:''};
     if(stack.length)stack.at(-1).children.push(node);else{need(root===null,'XML: useita juuria');root=node;}
     if(!self)stack.push(node);
   }
   need(root&&!stack.length,'XML: rakenne on kesken');return {root,prefix};
 }
 const children=(n,k)=>n.children.filter(x=>x.local===k);
 function one(n,k,required=true){const a=children(n,k);need(a.length<2&&(!required||a.length===1),'XML: odotetaan yhtä '+k+'-kenttää');return a[0]??null;}
 function leaf(n){need(n&&n.children.length===0&&n.text.trim(),'XML: puuttuva tekstikenttä');return n.text.trim();}
 const val=(n,k)=>leaf(one(n,k));
 function optional(n,k){const v=one(n,k,false);return v?leaf(v):null;}
 function signedAmt(n){const amt=one(n,'Amt');need(amt.attrs.Ccy==='EUR','Vain EUR-tiliote');const d=val(n,'CdtDbtInd');need(['CRDT','DBIT'].includes(d),'XML: tilitapahtuman suunta puuttuu');return safe((d==='CRDT'?1:-1)*euCents(leaf(amt)));}
 function dayChoice(n,k){const x=one(n,k),dt=one(x,'Dt',false);need(dt&&!one(x,'DtTm',false),'XML: tässä muodossa vaaditaan päivämäärä ilman kellonaikaa');return date(leaf(dt));}
 function dateRange(n,prefix){const a=one(n,prefix+'Dt',false),b=one(n,prefix+'DtTm',false);need(!!a!==!!b,'XML: tiliotteen aikaväli puuttuu');if(a)return date(leaf(a));const s=leaf(b);need(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?$/.test(s)&&!isNaN(new Date(s)),'XML: virheellinen aikaväli');return date(s.slice(0,10));}
 function camt(raw){
   const {root,prefix}=xml(raw),ns=root.attrs[prefix?'xmlns:'+prefix:'xmlns'];
   need(root.local==='Document'&&['urn:iso:std:iso:20022:tech:xsd:camt.053.001.02','urn:iso:std:iso:20022:tech:xsd:camt.053.001.08'].includes(ns),'Vain määritelty camt.053.001.02/.08 TEST-osajoukko');
   const body=one(root,'BkToCstmrStmt'),stmt=one(body,'Stmt'),header=one(body,'GrpHdr',false);
   need(root.children.length===1&&body.children.every(x=>['GrpHdr','Stmt'].includes(x.local)),'XML: ylimääräinen viesti tai lausunto');
   need(!one(stmt,'StmtPgntn',false)&&!(header&&one(header,'MsgPgntn',false)),'Sivutettu tai keskeneräinen tiliote vaatii erilliskäsittelyn');
   const acct=one(stmt,'Acct'),id=one(acct,'Id');need(!one(id,'IBAN',false),'Vain synteettinen TEST-tilitunnus, ei oikeaa IBANia');
   const account=synth(val(one(id,'Othr'),'Id'));need(val(acct,'Ccy')==='EUR','Vain EUR-tiliote');
   const range=one(stmt,'FrToDt'),start=dateRange(range,'Fr'),end=dateRange(range,'To');
   const balances=children(stmt,'Bal').map(b=>({type:val(one(one(b,'Tp'),'CdOrPrtry'),'Cd'),amount:signedAmt(b),date:dayChoice(b,'Dt')}));
   const op=balances.filter(x=>x.type==='OPBD'),cl=balances.filter(x=>x.type==='CLBD'),pr=balances.filter(x=>x.type==='PRCD');
   need(op.length===1&&cl.length===1&&pr.length<=1&&balances.every(x=>['OPBD','CLBD','PRCD'].includes(x.type)),'Vain yksi alku- ja loppukirjaussaldo');
   need([start,priorDay(start)].includes(op[0].date)&&cl[0].date===end&&(!pr.length||pr[0].amount===op[0].amount&&pr[0].date===priorDay(start)),'XML: saldopäivät tai edellinen saldo eivät täsmää');
   const transactions=children(stmt,'Ntry').map(n=>{
     const st=one(n,'Sts');need(st.children.length<=1,'XML: virheellinen tapahtumatila');const status=st.children.length?val(st,'Cd'):leaf(st);need(status==='BOOK','Vain kirjatut pankkitapahtumat');
     const nd=one(n,'NtryDtls',false),tx=nd?children(nd,'TxDtls'):[];need(tx.length<=1&&!(nd&&one(nd,'Btch',false)),'Kooste- tai erätapahtuma vaatii erilliskäsittelyn');
     need(!['AmtDtls','Chrgs'].some(k=>one(n,k,false)||(tx[0]&&one(tx[0],k,false))),'Valuutanvaihto, erittelysumma tai kuluerä vaatii erilliskäsittelyn');
     const rem=tx[0]?one(tx[0],'RmtInf',false):null,strd=rem?one(rem,'Strd',false):null,ref=strd?one(strd,'CdtrRefInf',false):null;
     const reversal=optional(n,'RvslInd');need(reversal===null||['true','false','1','0'].includes(reversal),'XML: virheellinen peruutusmerkintä');
     return {external_transaction_id:synth(val(n,'AcctSvcrRef')),booking_date:dayChoice(n,'BookgDt'),value_date:dayChoice(n,'ValDt'),amount_cents:signedAmt(n),reference:ref?str(val(ref,'Ref'),80):null,
       booking_status:'BOOK',reversal_indicator:reversal==='true'||reversal==='1',unstructured_reference_present:!!(rem&&children(rem,'Ustrd').length)};
   });
   return {statement:{statement_id:synth(val(stmt,'Id')),external_account_key:account,currency:'EUR',period_start:start,period_end:end,opening_balance_cents:op[0].amount,closing_balance_cents:cl[0].amount},transactions,format:ns.split(':').at(-1)};
 }
 const BANK_COLS=['external_transaction_id','booking_date','value_date','amount_cents','reference','booking_status','reversal_indicator'];
 function bankBundle(p){
   if(p.format==='CAMT053'){keys(p,['format','text','expected_sha256']);return camt(p.text);}
   need(p.format==='CSV','Tuntematon tiliotemuoto');keys(p,['format','text','delimiter','statement','expected_sha256']);
   const x=p.statement;keys(x,['statement_id','external_account_key','currency','period_start','period_end','opening_balance_cents','closing_balance_cents']);
   const statement={statement_id:synth(x.statement_id),external_account_key:synth(x.external_account_key),currency:x.currency,period_start:date(x.period_start),period_end:date(x.period_end),opening_balance_cents:int(x.opening_balance_cents),closing_balance_cents:int(x.closing_balance_cents)};
   const transactions=csv(p.text,p.delimiter,BANK_COLS,200).map(r=>({external_transaction_id:synth(r.external_transaction_id),booking_date:date(r.booking_date),value_date:date(r.value_date),amount_cents:cents(r.amount_cents),reference:r.reference?str(r.reference,80):null,booking_status:r.booking_status,reversal_indicator:bool(r.reversal_indicator),unstructured_reference_present:false}));
   return {statement,transactions,format:'CSV'};
 }
 const bankKey=(a,b)=>a.external_account_key&&b.external_account_key&&String(a.external_account_key).toUpperCase()===String(b.external_account_key).toUpperCase()&&String(a.external_transaction_id).toUpperCase()===String(b.external_transaction_id).toUpperCase();
 function existingBank(t,key){
   const rows=[];
   for(const p of t.Payments||[])if(bankKey(p,key)){
     const allocations=(t.PaymentAllocations||[]).filter(a=>a.payment_id===p.payment_id),posting_entry_present=(t.CashVatBankEntries||[]).some(x=>x.payment_id===p.payment_id&&x.status==='POSTED_TEST');
     const allocation_review_pending=allocations.reduce((n,a)=>safe(n+a.amount_cents),0)!==p.amount_cents||allocations.some(a=>!(t.CashVatEntries||[]).some(x=>x.event_id==='allocation:'+a.allocation_id&&x.status==='POSTED_TEST')&&!(t.CashVatOpeningSettlementEntries||[]).some(x=>x.proposal_json?.allocation_id===a.allocation_id&&x.status==='POSTED_TEST'));
     rows.push({lane:'SALES_PAYMENT',id:p.payment_id,amount:p.amount_cents,date:p.booking_date,value:p.value_date,ref:p.reference??null,refKnown:true,reversal:!!p.reverses_payment_id,posting_entry_present,allocation_review_pending});
   }
   for(const p of t.CashVatPurchaseEvents||[])if(bankKey(p,key))rows.push({lane:'PURCHASE_PAYMENT',id:p.event_id,purchase_id:p.purchase_id,amount:-p.source_json.amount_cents,date:p.event_date,value:p.source_json.value_date,ref:p.source_json.reference??null,refKnown:true,reversal:p.event_type==='REVERSAL',evidence:p.evidence_sha256,posting_entry_present:(t.CashVatPurchaseEntries||[]).some(x=>x.event_id===p.event_id&&x.status==='POSTED_TEST')});
   for(const p of t.CashVatExceptionEvidence||[])if(bankKey(p,key))rows.push({lane:'EXCEPTION_PAYMENT',id:p.evidence_id,amount:(p.evidence_kind==='RECOVERY'?1:-1)*p.payload_json.gross_cents,date:p.event_date,value:p.payload_json.value_date,ref:null,refKnown:false,reversal:false,posting_entry_present:(t.CashVatEntries||[]).some(x=>x.event_id==='exception:'+p.evidence_id&&x.status==='POSTED_TEST')});
   for(const p of t.CashVatOpeningSettlements||[])if(bankKey(p,key)){
     const item=(t.CashVatOpeningRegisters||[]).find(x=>x.opening_id===p.opening_id)?.source_json?.open_items?.find(x=>x.item_key===p.item_key);
     rows.push({lane:'OPENING_SETTLEMENT',id:p.settlement_id,amount:item?(item.kind==='AR'?1:-1)*p.amount_cents:null,date:p.event_date,value:p.event_date,ref:null,refKnown:false,reversal:p.amount_cents<0,posting_entry_present:(t.CashVatOpeningSettlementEntries||[]).some(x=>x.settlement_id===p.settlement_id&&x.status==='POSTED_TEST')});
   }
   for(const p of t.CashPurchaseIntakeBank||[])if(bankKey(p,key)){
     const linked=(t.CashPurchaseIntake||[]).find(x=>x.intake_id===p.intake_id),event=(t.CashVatPurchaseEvents||[]).find(x=>bankKey(x,p)&&x.purchase_id===linked?.purchase_id);
     rows.push({lane:'INTAKE_BANK_PROOF',id:p.bank_match_id,purchase_id:linked?.purchase_id??null,amount:-p.amount_cents,date:p.booking_date,value:p.evidence_json.value_date,ref:p.evidence_json.reference??null,refKnown:true,reversal:false,evidence:p.evidence_sha256,posting_entry_present:!!event&&(t.CashVatPurchaseEntries||[]).some(x=>x.event_id===event.event_id&&x.status==='POSTED_TEST')});
   }
   return rows;
 }
 function bankPreview(t,e,policy,p,day){
   const {statement:s,transactions:rows,format}=bankBundle(p),cutoff=date(policy.transition_date);
   need(s.currency==='EUR'&&policy.journal_bank_accounts?.[s.external_account_key]&&s.period_start<=s.period_end&&s.period_end<=day,'Tiliote, valuutta tai TEST-tilikartta ei täsmää');
   const chart=policy.journal_chart_accounts;
   need(policy.journal_chart_verified===true&&Array.isArray(chart)&&chart.some(x=>x.code===policy.journal_bank_accounts[s.external_account_key]&&x.active!==false),'TEST-pankkitili ei ole vahvistettu');
   need(rows.length<=200&&rows.every(r=>r.booking_status==='BOOK'&&r.amount_cents!==0&&r.booking_date>=s.period_start&&r.booking_date<=s.period_end&&r.value_date<=day),'Tiliotteen tapahtuma ei ole kirjattu tai on kauden ulkopuolella');
   const evidence_sha256=e.hash(rawText(p.text));if(p.expected_sha256!==undefined)need(digest(p.expected_sha256)===evidence_sha256,'Tiliotteen tarkiste ei täsmää');
   const seen=new Set(),result=[];
   for(const r of rows){
     const key={external_account_key:s.external_account_key,external_transaction_id:r.external_transaction_id},id=r.external_transaction_id.toUpperCase();
     need(!seen.has(id),'Sama pankkitapahtumatunnus kahdesti tiliotteella');seen.add(id);
     const matches=existingBank(t,key),reasons=[];
     const normRef=v=>v==null?null:String(v).replace(/\s/g,'');
     const exact=matches.every(x=>x.amount===r.amount_cents&&x.date===r.booking_date&&x.value===r.value_date&&(!x.refKnown||normRef(x.ref)===normRef(r.reference))&&x.reversal===r.reversal_indicator);
     const linkedPair=matches.length===2&&matches.some(x=>x.lane==='PURCHASE_PAYMENT')&&matches.some(x=>x.lane==='INTAKE_BANK_PROOF')&&matches[0].purchase_id&&matches[0].purchase_id===matches[1].purchase_id&&matches[0].evidence===matches[1].evidence;
     const conflict=matches.length>0&&(!exact||(matches.length>1&&!linkedPair));
     const status=conflict?'CONFLICT':matches.length?'EXACT_DUPLICATE':'NEW_REVIEW';
     if(conflict)reasons.push('EXISTING_BANK_SOURCE_CONFLICT');
     if(status==='EXACT_DUPLICATE'&&matches.some(x=>!x.posting_entry_present||x.allocation_review_pending))reasons.push('EXISTING_SOURCE_POSTING_REVIEW');
     if(r.booking_date!==r.value_date)reasons.push('BOOKING_VALUE_DATE_REVIEW');
     if(r.booking_date<cutoff)reasons.push('BEFORE_TRANSITION_REVIEW');
     if(r.reversal_indicator)reasons.push('REVERSAL_LINEAGE_REVIEW');
     if(r.amount_cents<0)reasons.push('OUTGOING_AP_OR_REFUND_REVIEW');
     if(r.amount_cents>0&&!r.reference)reasons.push('UNMATCHED_REFERENCE_REVIEW');
     if(r.unstructured_reference_present)reasons.push('UNSTRUCTURED_REFERENCE_REVIEW');
     const source={...key,...r};result.push({...source,status,review_reasons:reasons,matches:matches.map(x=>({lane:x.lane,id:x.id,posting_entry_present:x.posting_entry_present===true,...(x.allocation_review_pending?{allocation_review_pending:true}:{})})),source_hash:e.hash(canonical(source))});
   }
   const movement_cents=result.reduce((n,r)=>safe(n+r.amount_cents),0),expectedClosing=safe(s.opening_balance_cents+movement_cents),difference=safe(s.closing_balance_cents-expectedClosing);
   const blockers=[];if(difference!==0)blockers.push('STATEMENT_BALANCE_MISMATCH');if(result.some(r=>r.status==='CONFLICT'))blockers.push('BANK_SOURCE_CONFLICT');
   return {test_only:true,format,evidence_sha256,metadata_source:p.format==='CSV'?'OPERATOR_SUPPLIED_CANONICAL':'PARSED_STATEMENT',statement_metadata_hash:e.hash(canonical(s)),statement:s,statement_hash:e.hash(canonical({statement:s,rows:result.map(r=>r.source_hash).sort()})),movement_cents,calculated_closing_cents:expectedClosing,balance_difference_cents:difference,
     balance_reconciled:difference===0,new_count:result.filter(r=>r.status==='NEW_REVIEW').length,duplicate_count:result.filter(r=>r.status==='EXACT_DUPLICATE').length,conflict_count:result.filter(r=>r.status==='CONFLICT').length,
     ready_for_owner_review:blockers.length===0,review_required_count:result.filter(r=>r.status==='NEW_REVIEW'||r.review_reasons.length).length,blockers,transactions:result,can_apply:false,production_posting:false};
 }
 function enabled(t,mode,owner,actor,kind){
   const policy=t.Settings.find(x=>x.key==='accounting_cash_policy_v1')?.value_json;
   return mode==='TEST'&&!!owner&&owner===actor&&t.Settings.find(x=>x.key==='environment')?.value_json==='TEST'&&t.Settings.find(x=>x.key==='delivery_enabled')?.value_json===false&&
     t.Settings.find(x=>x.key==='accounting_sales_v1')?.value_json?.basis==='CASH'&&policy?.basis==='CASH'&&(kind==='opening'?policy.opening_import_preview_test_enabled===true&&BillingCashVatOpening_.enabled(t,mode,owner,actor):policy.bank_import_preview_test_enabled===true&&policy.journal_chart_verified===true&&!!policy.journal_bank_accounts&&Object.keys(policy.journal_bank_accounts).length>0);
 }
 function serve(req,e){
   const rid=req?.request_id??null;
   try{
     need(req?.api_version===1&&routes.includes(req.method)&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rid)&&req.params&&JSON.stringify(req).length<=250000,'Virheellinen TEST-tuontipyyntö');
     const actor=(e.actor||'').toLowerCase();if(e.mode!=='TEST'||actor!==e.owner)fail('Vain omistajan luvitettu TEST-tuontiesikatselu','NOT_READY');
     const data=e.lock(()=>{
       const t=e.load(),kind=req.method==='accounting.previewCashVatOpeningImport'?'opening':'bank';if(!enabled(t,e.mode,e.owner,actor,kind))fail('Vain omistajan luvitettu TEST-tuontiesikatselu','NOT_READY');
       if(!t.BillingAccess.some(g=>g.identity.toLowerCase()===actor&&g.status==='ACTIVE'&&g.role==='accountant'&&g.scope_json?.all_accounts===true))fail('Ei kirjanpito-oikeutta','FORBIDDEN');
       const p=req.params,policy=t.Settings.find(x=>x.key==='accounting_cash_policy_v1').value_json,day=e.today();
       if(kind==='bank')return bankPreview(t,e,policy,p,day);
       const {source,texts}=openingBundle(p),input_hashes=evidenceHashes(texts,p.expected_sha256,e.hash);
       const result=BillingCashVatOpening_.previewImport(t,e,source,policy,day);
       return {...result,format:p.format,input_hashes,test_only:true,can_apply:false,production_posting:false};
     });
     return {ok:true,data,request_id:rid,api_version:1};
   }catch(e){return {ok:false,error:{code:e.billingCode||'INTERNAL',message:e.billingCode?e.message:'TEST-tuontiesikatselun virhe',field_errors:[],retryable:!!e.retryable},request_id:rid,api_version:1};}
 }
 return {routes,enabled,serve,strictJson,csv,camt,bankPreview};
})();
