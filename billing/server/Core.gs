// Billing v1: synchronous, transport-independent domain service.
const BillingCore_ = (() => {
  const err = (code, message, retryable=false) => { throw Object.assign(new Error(message), {billingCode:code,retryable}); };
  const require = (condition, message='Virheellinen arvo') => { if (!condition) err('VALIDATION',message); };
  const copy = x => JSON.parse(JSON.stringify(x));
  const canonical = x => x === null || typeof x !== 'object' ? JSON.stringify(x) :
    Array.isArray(x) ? '['+x.map(canonical).join(',')+']' :
    '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
  const string = (x,max=500) => { require(typeof x==='string' && x.trim().length>0 && x.length<=max); return x.trim(); };
  const integer = (x,min=0,max=1000000000) => { require(Number.isSafeInteger(x)&&x>=min&&x<=max); return x; };
  const safe = x => { require(Number.isSafeInteger(x),'Rahamäärä ylittää rajan'); return x; };
  const date = x => { require(typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)); const d=new Date(x+'T00:00:00Z'); require(!isNaN(d)&&d.toISOString().slice(0,10)===x);return x; };
  const addDays = (x,n) => { const d=new Date(date(x)+'T00:00:00Z'); d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10); };
  // Apps Script's editor rejects BigInt literals. Divide the first operand
  // before multiplication, so products stay exactly in the safe integer
  // range even when the undivided a*b would exceed it. Nonnegative inputs.
  const roundedProduct=(a,b,d)=>{
    require(Number.isSafeInteger(a)&&a>=0&&Number.isSafeInteger(b)&&b>=0&&Number.isSafeInteger(d)&&d>0);
    const whole=safe(Math.floor(a/d)*b),rest=safe((a%d)*b);
    return safe(whole+Math.floor(safe(rest+Math.floor(d/2))/d));
  };
  const reference = base => { require(/^\d{3,19}$/.test(base)&&/^\d*[1-9]\d*$/.test(base)); const sum=[...base].reverse().reduce((a,d,i)=>a+Number(d)*[7,3,1][i%3],0);return base+((10-sum%10)%10); };
  const sum = (rs,k) => rs.reduce((a,r)=>safe(a+r[k]),0);
  const money = (r,sign=1) => {
    const q=integer(r.quantity_milli,1),p=integer(r.unit_net_cents),d=integer(r.discount_bps??0,0,10000),v=integer(r.vat_bps,0,10000);
    const base=roundedProduct(q,p,1000),net=roundedProduct(base,10000-d,10000);
    const vat=roundedProduct(net,v,10000);
    return {net_cents:sign*net,vat_cents:sign*vat,gross_cents:safe(sign*(net+vat))};
  };
  const totals = rows => {
    const tax={}; for(const r of rows){const k=r.vat_bps+'|'+r.tax_code;const g=tax[k]||(tax[k]={vat_bps:r.vat_bps,tax_code:r.tax_code,net_cents:0,vat_cents:0,gross_cents:0});for(const f of ['net_cents','vat_cents','gross_cents'])g[f]=safe(g[f]+r[f]);}
    return {net_cents:sum(rows,'net_cents'),vat_cents:sum(rows,'vat_cents'),gross_cents:sum(rows,'gross_cents'),tax_breakdown_json:Object.values(tax)};
  };
  // Immutable presentation snapshot. All fields are bounded, allowlisted or escaped
  // by the renderer. No remote assets, HTML/CSS input or financial settings.
  const defaultInvoiceTemplate=()=>({format:1,title:'Lasku',accent:'#17634D',table_fill:'#E8EFEB',font:'Arial',body_pt:10,title_pt:24,seller_position:'left',payment_position:'bottom',logo_position:'left',logo:null,footer:''});
  function invoiceTemplate(value){
    require(value&&typeof value==='object'&&!Array.isArray(value),'Laskupohja puuttuu');
    const d=defaultInvoiceTemplate();
    require(Object.keys(value).length===Object.keys(d).length&&Object.keys(d).every(k=>Object.prototype.hasOwnProperty.call(value,k)),'Laskupohjan kentät eivät täsmää');
    require(value.format===1,'Tuntematon laskupohjaversio');
    const title=string(value.title,60);require(!/[\x00-\x1F\x7F]/.test(title),'Virheellinen otsikko');
    const color=x=>{require(typeof x==='string'&&/^#[0-9A-Fa-f]{6}$/.test(x),'Virheellinen värikoodi');return x.toUpperCase();};
    require(['Arial','Verdana','Georgia','Times New Roman'].includes(value.font),'Virheellinen fontti');
    require(['left','right'].includes(value.seller_position)&&['top','bottom'].includes(value.payment_position)&&['left','right'].includes(value.logo_position),'Virheellinen sijoittelu');
    require(typeof value.footer==='string'&&value.footer.length<=500&&!/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(value.footer),'Virheellinen alatunniste');
    const logo=value.logo;
    if(logo!==null){
      require(typeof logo==='string'&&logo.length<=10000,'Logo ylittää laskupohjan tallennusrajan');
      const match=/^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(logo);
      require(match&&match[2].length%4===0&&(match[1]==='png'?match[2].startsWith('iVBORw0KGgo'):match[2].startsWith('/9j/')),'Vain PNG- tai JPEG-logo sallittu');
      const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',bytes=[];
      for(let j=0;j<match[2].length;j+=4){
        const chars=match[2].slice(j,j+4),a=alphabet.indexOf(chars[0]),b=alphabet.indexOf(chars[1]),c=alphabet.indexOf(chars[2]),d=alphabet.indexOf(chars[3]);
        require(a>=0&&b>=0&&(c>=0||chars[2]==='='&&chars[3]==='=')&&(d>=0||chars[3]==='='),'Virheellinen logo');
        bytes.push((a<<2)|(b>>4));if(c>=0)bytes.push(((b&15)<<4)|(c>>2));if(d>=0)bytes.push(((c&3)<<6)|d);
      }
      let w=0,h=0;
      if(match[1]==='png'){
        const u32=j=>bytes[j]*16777216+bytes[j+1]*65536+bytes[j+2]*256+bytes[j+3];
        require(bytes.length>=45&&u32(8)===13&&String.fromCharCode(...bytes.slice(12,16))==='IHDR'&&String.fromCharCode(...bytes.slice(-8,-4))==='IEND','Virheellinen PNG-logo');
        w=u32(16);h=u32(20);
      }else{
        require(bytes[0]===255&&bytes[1]===216&&bytes[bytes.length-2]===255&&bytes[bytes.length-1]===217,'Virheellinen JPEG-logo');
        let j=2;
        while(j+4<bytes.length&&bytes[j]===255){
          let marker=bytes[++j];while(marker===255&&j<bytes.length)marker=bytes[++j];j++;
          if(marker===218||marker===217)break;
          const len=bytes[j]*256+bytes[j+1];require(len>=2&&j+len<=bytes.length,'Virheellinen JPEG-logo');
          if([192,193,194].includes(marker)&&len>=8){h=bytes[j+3]*256+bytes[j+4];w=bytes[j+5]*256+bytes[j+6];break;}
          j+=len;
        }
      }
      require(w>0&&w<=400&&h>0&&h<=160,'Logo on pienennettävä enintään 400 × 160 pikseliin');
    }
    return {format:1,title,accent:color(value.accent),table_fill:color(value.table_fill),font:value.font,body_pt:integer(value.body_pt,9,12),title_pt:integer(value.title_pt,18,30),seller_position:value.seller_position,payment_position:value.payment_position,logo_position:value.logo_position,logo,footer:value.footer.trim()};
  }
  const roles={
    'templates.get':['admin'],'templates.save':['admin'],
    'accounts.get':['viewer','editor','approver'],'accounts.search':['viewer','editor','approver'],'products.list':['viewer','editor'],'products.save':['editor'],
    'account.summary':['viewer','editor','approver','accountant'],'reskontra.summary':['viewer','editor','approver','accountant'],
    'payments.import':['accountant'],'payments.allocate':['accountant'],'exports.create':['accountant'],'exports.get':['accountant'],
    'accounting.salesProposal':['accountant'],'accounting.approveSalesProposal':['accountant'],
    'accounting.journalConfig':['accountant'],'accounting.journalList':['accountant'],'accounting.salesJournalSummary':['accountant'],
    'accounting.cashVatPreview':['accountant'],'accounting.cashVatInvoicePreview':['accountant'],
    'accounting.cashVatEventProposals':['accountant'],'accounting.approveCashVatEvent':['accountant'],'accounting.cashVatTestJournal':['accountant'],
    'accounting.purchaseIntakeList':['accountant'],'accounting.purchaseIntakeGet':['accountant'],'accounting.recordPurchaseIntake':['accountant'],'accounting.matchPurchaseIntakeBank':['accountant'],
    'accounting.cashVatPurchaseList':['accountant'],'accounting.recordCashVatPurchase':['accountant'],'accounting.recordCashVatPurchasePayment':['accountant'],'accounting.recordCashVatPurchaseCredit':['accountant'],'accounting.cashVatPurchaseProposals':['accountant'],'accounting.approveCashVatPurchaseEvent':['accountant'],'accounting.cashVatPurchaseJournal':['accountant'],
    'accounting.cashVatBankProposal':['accountant'],'accounting.approveCashVatBank':['accountant'],'accounting.cashVatBankReconciliation':['accountant'],
    'accounting.recordCashVatException':['accountant'],'accounting.cashVatExceptionEvidence':['accountant'],
    'accounting.cashVatMonthlyReconciliation':['accountant'],'accounting.reviewCashVatMonth':['accountant'],'accounting.cashVatProductionPreflight':['accountant'],
    'accounting.recordCashVatOpening':['accountant'],'accounting.cashVatOpeningProposal':['accountant'],'accounting.approveCashVatOpening':['accountant'],'accounting.cashVatOpeningStatus':['accountant'],'accounting.recordCashVatOpeningSettlement':['accountant'],'accounting.recordCashVatOpeningAllocation':['accountant'],'accounting.cashVatOpeningSettlementProposals':['accountant'],'accounting.approveCashVatOpeningSettlement':['accountant'],
    'invoices.list':['viewer','editor','approver','accountant'],'invoices.get':['viewer','editor','approver','accountant'],
    'invoices.preview':['viewer','editor','approver'],'invoices.createDraft':['editor'],'invoices.updateDraft':['editor'],
    'invoices.issue':['approver'],'invoices.creditDraft':['approver'],'invoices.abandonDraft':['editor','approver'],
    'invoices.setDispute':['approver'],'invoices.reminderCheck':['approver'], 'pdf.archive':['approver'], 'dispatches.send':['approver'], 'dispatches.get':['viewer','approver'], 'contracts.list':['viewer','editor','approver'], 'contracts.save':['editor'], 'subscriptions.generateDue':['approver']
  };
  function serve(request,env) {
    const rid=request?.request_id??null;
    const wrap=data=>({ok:true,data,request_id:rid,api_version:1});
    try{
      require(request&&request.api_version===1&&typeof request.method==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rid));
      require(request.params&&typeof request.params==='object'&&!Array.isArray(request.params)&&JSON.stringify(request).length<=250000);
      if(typeof env.actor!=='string'||!env.actor.trim())err('AUTH_REQUIRED','Kirjaudu Google-tilillä');
      return env.lock(()=>wrap(run(request,env)));
    }catch(e){return {ok:false,error:{code:e.billingCode||'INTERNAL',message:e.billingCode?e.message:'Laskutuspalvelun virhe',field_errors:[],retryable:!!e.retryable},request_id:rid,api_version:1};}
  }
  function run(req,e){
    const p=req.params, m=req.method, id=req.request_id, now=e.now(),day=e.today(),actor=e.actor.toLowerCase(),hash=e.hash(canonical(p));
    let t=e.load();
    const rowsFor=i=>t.InvoiceRows.filter(r=>r.invoice_id===i.invoice_id).sort((a,b)=>a.row_no-b.row_no);
    const get=(name,key)=>t[name].find(r=>r[BILLING_SCHEMA_.tables[name].primary_key]===key);
    const must=(name,key)=>{const a=get(name,key);if(!a)err('NOT_FOUND','Tietuetta ei löydy');return a;};
    const settings=k=>get('Settings',k)?.value_json;
    const prod=e.mode==='PROD';
    if(settings('environment')!==(prod?'PROD':'TEST')||settings('delivery_enabled')!==false)err('CONFIG_MISMATCH','Laskutusympäristö ei täsmää');
    if(prod){
      if(e.owner!==actor||settings('manual_pdf_enabled')!==true)err('FORBIDDEN','Tuotannon manuaalinen laskutus ei ole käytössä');
      if(!['templates.get','templates.save','accounts.get','accounts.search','products.list','products.save','account.summary','reskontra.summary','invoices.list','invoices.get','invoices.createDraft','invoices.updateDraft','invoices.preview','invoices.issue','invoices.abandonDraft','invoices.creditDraft','accounting.salesProposal','accounting.approveSalesProposal','accounting.journalConfig','accounting.journalList','accounting.salesJournalSummary','accounting.cashVatProductionPreflight','operations.get','operations.cancelUnseen'].includes(m))err('NOT_READY','Vain manuaalinen PDF-laskutus');
    }
    if(m.startsWith('templates.')&&e.owner!==actor)err('FORBIDDEN','Vain omistaja voi muokata laskupohjaa');
    const grants=t.BillingAccess.filter(r=>r.identity.toLowerCase()===actor&&r.status==='ACTIVE');
    const permit=(method,account)=>{const allowed=roles[method];if(!allowed)err('NOT_READY','Toiminto ei ole vielä käytössä');
      if(!grants.some(g=>allowed.includes(g.role)&&(account==null?g.scope_json?.all_accounts===true:g.scope_json?.all_accounts===true||g.scope_json?.account_ids?.includes(account))))err('FORBIDDEN','Ei laskutusoikeutta');};
    const accountOf=(method,params)=>{
      if(method==='accounts.get'||method==='invoices.createDraft'||method==='account.summary')return string(params.account_id);
      if(method==='invoices.list')return params.account_id==null?null:string(params.account_id);
      if(method==='invoices.creditDraft')return must('Invoices',params.original_invoice_id).account_id;
      if(method.startsWith('invoices.')||['accounting.salesProposal','accounting.approveSalesProposal','accounting.cashVatInvoicePreview','accounting.cashVatEventProposals','accounting.approveCashVatEvent','accounting.cashVatTestJournal','accounting.recordCashVatException','accounting.cashVatExceptionEvidence'].includes(method))return must('Invoices',params.invoice_id).account_id;
      return null;
    };
    const opAccess=op=>{if(op.method==='templates.save'&&e.owner!==actor)err('FORBIDDEN','Vain omistaja');if(['accounting.reviewCashVatMonth','accounting.recordCashVatOpening','accounting.approveCashVatOpening','accounting.recordCashVatOpeningSettlement','accounting.recordCashVatOpeningAllocation','accounting.approveCashVatOpeningSettlement'].includes(op.method)&&e.owner!==actor)err('FORBIDDEN','Vain omistajan TEST-kuukausi');if(prod&&['accounting.approveCashVatEvent','accounting.approveCashVatBank','accounting.recordCashVatException','accounting.recordCashVatPurchase','accounting.recordCashVatPurchasePayment','accounting.recordCashVatPurchaseCredit','accounting.approveCashVatPurchaseEvent','accounting.reviewCashVatMonth','accounting.recordPurchaseIntake','accounting.matchPurchaseIntakeBank','accounting.recordCashVatOpening','accounting.approveCashVatOpening','accounting.recordCashVatOpeningSettlement','accounting.recordCashVatOpeningAllocation','accounting.approveCashVatOpeningSettlement'].includes(op.method))err('NOT_READY','Vain TEST');if(op.actor_id!==actor)err('FORBIDDEN','Ei operaation oikeutta');const dispatch=get('Dispatches',op.entity_id);const inv=get('Invoices',dispatch?.invoice_id||op.entity_id);const contract=get('Contracts',op.entity_id);permit(op.method,/^(payments|exports)\./.test(op.method)?null:(inv?.account_id??contract?.account_id??null));};
    if(m==='operations.get'){const op=must('Operations',p.request_id);opAccess(op);return {request_id:op.request_id,state:op.state, result:op.state==='COMMITTED'?op.result_json:null};}
    if(m==='operations.cancelUnseen'){
      // An explicit cancellation is serialized with the original operation.
      // If the original is already reserved/committed it is NEVER changed.
      const target=string(p.request_id,36),method=string(p.method,80);
      require(target!==id&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(target)&&p.confirm_cancel_unseen===true);
      require(['templates.save','products.save','invoices.createDraft','invoices.updateDraft','invoices.issue','invoices.creditDraft','invoices.abandonDraft','invoices.setDispute',
        'pdf.archive','dispatches.send','contracts.save','subscriptions.generateDue','payments.import','payments.allocate','exports.create','accounting.approveSalesProposal','accounting.approveCashVatEvent','accounting.approveCashVatBank','accounting.recordCashVatException','accounting.recordCashVatPurchase','accounting.recordCashVatPurchasePayment','accounting.recordCashVatPurchaseCredit','accounting.approveCashVatPurchaseEvent','accounting.reviewCashVatMonth','accounting.recordPurchaseIntake','accounting.matchPurchaseIntakeBank','accounting.recordCashVatOpening','accounting.approveCashVatOpening','accounting.recordCashVatOpeningSettlement','accounting.recordCashVatOpeningAllocation','accounting.approveCashVatOpeningSettlement'].includes(method));
      if(prod&&['accounting.approveCashVatEvent','accounting.approveCashVatBank','accounting.recordCashVatException','accounting.recordCashVatPurchase','accounting.recordCashVatPurchasePayment','accounting.recordCashVatPurchaseCredit','accounting.approveCashVatPurchaseEvent','accounting.reviewCashVatMonth','accounting.recordPurchaseIntake','accounting.matchPurchaseIntakeBank','accounting.recordCashVatOpening','accounting.approveCashVatOpening','accounting.recordCashVatOpeningSettlement','accounting.recordCashVatOpeningAllocation','accounting.approveCashVatOpeningSettlement'].includes(method))err('NOT_READY','Vain TEST');
      if(['accounting.recordCashVatPurchase','accounting.recordCashVatPurchasePayment','accounting.recordCashVatPurchaseCredit','accounting.approveCashVatPurchaseEvent','accounting.reviewCashVatMonth','accounting.recordPurchaseIntake','accounting.matchPurchaseIntakeBank','accounting.recordCashVatOpening','accounting.approveCashVatOpening','accounting.recordCashVatOpeningSettlement','accounting.recordCashVatOpeningAllocation','accounting.approveCashVatOpeningSettlement'].includes(method)&&actor!==e.owner)err('FORBIDDEN','Vain omistajan TEST-osto');
      if(method==='templates.save'&&e.owner!==actor)err('FORBIDDEN','Vain omistaja');
      permit(method,null); // initial private TEST owner, not a bypass for scoped users
      const prior=get('Operations',target);
      if(prior){opAccess(prior);if(prior.method!==method)err('CONFLICT','Operaation metodi ei täsmää');return {request_id:target,state:prior.state};}
      t.Operations.push({request_id:target,actor_id:actor,method,payload_hash:e.hash(canonical({cancelled:true,target})),state:'FAILED_SAFE',
        entity_id:null,reserved_number:null,result_json:null,created_at:now,updated_at:now});
      t.AuditLog.push({event_id:e.uuid(),occurred_at:now,actor_id:actor,request_id:id,entity_type:'operation',entity_id:target,action:'CANCEL_UNSEEN',
        previous_version:null,next_version:null,reason_code:'USER_REVIEW',payload_hash:hash});
      e.commit(t);
      return {request_id:target,state:'FAILED_SAFE'};
    }

    if(!roles[m])err('NOT_READY','Toiminto ei ole vielä käytössä');
    if(!grants.some(g=>roles[m].includes(g.role)))err('FORBIDDEN','Ei laskutusoikeutta');
    permit(m,accountOf(m,p));
    let old=get('Operations',id);
    if(old){
      if(old.actor_id!==actor||old.method!==m||old.payload_hash!==hash)err('CONFLICT','Pyyntötunniste on jo käytössä');
      opAccess(old);
      if(old.state==='COMMITTED')return old.result_json;
      if(old.state!=='RESERVED'||m!=='invoices.issue')err('UNKNOWN_OUTCOME','Tarkista operaation tila');
    }
    const save=(table,row)=>{
      const key=BILLING_SCHEMA_.tables[table].primary_key; const idx=t[table].findIndex(x=>x[key]===row[key]);
      if(idx<0)t[table].push(row);else t[table][idx]=row;return row;
    };
    const audit=(i,action,prev,next,reason=null)=>save('AuditLog',{event_id:e.uuid(),occurred_at:now,actor_id:actor,request_id:id,entity_type:'invoice',entity_id:i.invoice_id,action,previous_version:prev,next_version:next,reason_code:reason,payload_hash:hash});
    const result=i=>({invoice:copy(i),rows:copy(rowsFor(i)),version:i.version,totals:totals(rowsFor(i))});
    const operation=(state,entity,number,data)=>{require(JSON.stringify(data).length<=48000,'Laskun koko ylittää tallennusrajan');return save('Operations',{request_id:id,actor_id:actor,method:m,payload_hash:hash,state,entity_id:entity,reserved_number:number,result_json:data,created_at:old?.created_at||now,updated_at:now});};
    const commit=(entity,data,number=null)=>{operation('COMMITTED',entity,number,data);e.commit(t);return data;};
    if(m==='templates.get'||m==='templates.save'){
      const key='invoice_template_v1',prior=get('Settings',key);
      if(m==='templates.get')return {version:prior?.version??0,template:prior?invoiceTemplate(prior.value_json):defaultInvoiceTemplate()};
      require(Object.keys(p).length===2&&Number.isSafeInteger(p.expected_version),'Laskupohjan versio puuttuu');
      if(p.expected_version!==(prior?.version??0))err('CONFLICT','Laskupohja muuttui. Lataa asetukset uudelleen.');
      const template=invoiceTemplate(p.template),next=(prior?.version??0)+1;
      save('Settings',{key,value_json:template,version:next,updated_at:now,updated_by:actor});
      save('AuditLog',{event_id:e.uuid(),occurred_at:now,actor_id:actor,request_id:id,entity_type:'settings',entity_id:key,action:'SAVE_TEMPLATE',previous_version:prior?.version??null,next_version:next,reason_code:null,payload_hash:hash});
      return commit(key,{version:next,template});
    }
    const version=(i,states=['DRAFT'])=>{if(i.version!==p.expected_version||!states.includes(i.state))err('CONFLICT','Laskun versio tai tila muuttunut');};
    const tax=r=>{const rates=settings('allowed_tax_rates');if(!rates||r.vat_bps<=0||rates[r.tax_code]!==r.vat_bps)err('UNSUPPORTED_TAX','Verokanta tai verokoodi ei ole hyväksytty');};
    const account=key=>{const a=e.crm.getCrmAccount(string(key));if(!a)err('NOT_FOUND','CRM-tiliä ei löydy');return a;};
    const links=(i)=>{
      account(i.account_id);
      if(i.source_account_id){const source=account(i.source_account_id);if(source.spara_id!==i.account_id&&source.parent_tili_id!==i.account_id)err('VALIDATION','Maksajan ja toimipaikan yhteys epäselvä');}
      if(i.deal_id||i.deal_account_id){require(i.deal_id&&i.deal_account_id===i.account_id);require(e.crm.getCrmDeal(i.deal_account_id,i.deal_id),'Kauppaa ei löydy');}
      if(i.recipient_contact_id)require(e.crm.getCrmContact(i.source_account_id||i.account_id,i.recipient_contact_id)||e.crm.getCrmContact(i.account_id,i.recipient_contact_id),'Kontaktia ei löydy');
    };
    const party=a=>{require(a&&typeof a==='object');for(const k of ['name','tax_id','address','postal_code','city'])string(a[k],300);require(a.country==='FI','Vain Suomen kotimaan laskutus');if(prod){require(/^\d{5}$/.test(a.postal_code),'Postinumero puuttuu');require(/^\d{7}-\d$/.test(a.tax_id),'Y-tunnus puuttuu');}};
    const seller=a=>{
      party(a);
      if(!prod)return;
      const iban=string(a.iban,40).replace(/\s/g,'').toUpperCase();
      require(/^FI\d{16}$/.test(iban),'Virheellinen suomalainen IBAN');
      const expanded=iban.slice(4)+iban.slice(0,4).replace(/[A-Z]/g,c=>String(c.charCodeAt(0)-55));
      require([...expanded].reduce((r,n)=>(r*10+Number(n))%97,0)===1,'IBAN-tarkiste ei täsmää');
      require(/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(a.bic),'BIC puuttuu');
      require(a.vat_id==='FI'+a.tax_id.replace('-',''),'ALV-tunnus ei täsmää Y-tunnukseen');
    };
    const allowedPatch=['buyer_snapshot_json','recipient_snapshot_json','due_date','service_from','service_through','order_ref','recipient_contact_id'];
    function patch(i,values){
      require(values&&typeof values==='object'&&!Array.isArray(values));
      for(const k of Object.keys(values)){require(allowedPatch.includes(k),'Kenttää ei voi muuttaa');i[k]=copy(values[k]);}
      if(i.due_date)date(i.due_date);if(i.service_from)date(i.service_from);if(i.service_through)date(i.service_through);
      if(i.service_from&&i.service_through)require(i.service_from<=i.service_through);
      if(i.order_ref!=null)string(i.order_ref);
      if(i.buyer_snapshot_json)for(const k of Object.keys(i.buyer_snapshot_json))require(['name','tax_id','address','postal_code','city','country'].includes(k),'Tuntematon ostajatiedon kenttä');
      if(i.recipient_snapshot_json){require(typeof i.recipient_snapshot_json==='object'&&!Array.isArray(i.recipient_snapshot_json));for(const k of Object.keys(i.recipient_snapshot_json)){require(['name','email','channel','einvoice_address','operator_id'].includes(k),'Tuntematon vastaanottajakenttä');string(i.recipient_snapshot_json[k]);}}
    }
    function makeRows(i,input){
      require(Array.isArray(input)&&input.length>0&&input.length<=40,'Laskurivien määrä 1–40');
      const prior=rowsFor(i);
      return input.map((r,n)=>{
        const product=r.product_id?must('Products',r.product_id):null;
        const line={row_id:prior[n]?.row_id||e.uuid(),invoice_id:i.invoice_id,row_no:n+1,product_id:product?.product_id||null,
          subscription_id:null,period_key:null,original_row_id:null,description:string(r.description??product?.name),unit:string(r.unit??product?.unit,40),
          quantity_milli:integer(r.quantity_milli,1),unit_net_cents:integer(r.unit_net_cents??product?.unit_net_cents),
          discount_bps:integer(r.discount_bps??0,0,10000),vat_bps:integer(r.vat_bps??product?.vat_bps,0,10000),
          tax_code:string(r.tax_code??product?.tax_code,60),tax_reason:null,
          period_start:r.period_start?date(r.period_start):null,period_end_exclusive:r.period_end_exclusive?date(r.period_end_exclusive):null};
        require((!line.period_start&&!line.period_end_exclusive)||(line.period_start&&line.period_end_exclusive&&line.period_start<line.period_end_exclusive),'Virheellinen laskutuskausi');require(!r.subscription_id&&!r.period_key&&!r.original_row_id,'Vain tavalliset laskurivit tässä rajapinnassa');tax(line);
        return Object.assign(line,money(line));
      });
    }
    function setRows(i,rs){t.InvoiceRows=t.InvoiceRows.filter(r=>r.invoice_id!==i.invoice_id).concat(rs);Object.assign(i,totals(rs));save('Invoices',i);}
    const sellerSnapshot=()=>{
      const snapshot=copy(settings('seller')||{});
      delete snapshot.invoice_template_v1;
      const template=get('Settings','invoice_template_v1');
      if(template)snapshot.invoice_template_v1=invoiceTemplate(template.value_json);
      return snapshot;
    };
    const initial=(a,kind='INVOICE')=>({invoice_id:e.uuid(),kind,state:'DRAFT',version:1,account_id:a.spara_id,currency:'EUR',
      seller_snapshot_json:sellerSnapshot(),
      buyer_snapshot_json:{name:a.juridinen_yhtio||a.yritys_nimi,tax_id:a.y_tunnus,address:a.osoite||'',postal_code:a.postinumero||'',city:a.kaupunki||'',country:'FI'},
      recipient_snapshot_json:null,invoice_number:null,reference:null,issue_date:null,due_date:addDays(day,integer(settings('payment_term_days')??14,0,365)),
      service_from:null,service_through:null,dispute_state:'NONE',created_at:now,created_by:actor,updated_at:now});
    const page=(items)=>{const limit=integer(p.limit??50,1,100),start=p.cursor==null?0:integer(Number(p.cursor),0,10000000);return {items:copy(items.slice(start,start+limit)),next_cursor:start+limit<items.length?String(start+limit):null};};
    if(m==='accounts.get')return copy(account(p.account_id));
    if(m==='accounts.search'){
      const q=string(p.query,100);require(q.length>=2,'Anna vähintään kaksi merkkiä');
      return {items:copy(e.crm.searchAccounts(q))};
    }
    if(m==='products.list')return page(t.Products.filter(x=>!p.active_only||x.active));
    if(m==='products.save'){
      const x=p.product;require(x&&typeof x==='object');const prior=x.product_id?must('Products',x.product_id):null;
      if(prior&&prior.version!==p.expected_version)err('CONFLICT','Tuotteen versio muuttunut');
      const product={product_id:prior?.product_id||e.uuid(),sku:string(x.sku,80),name:string(x.name),description:x.description==null?null:string(x.description),unit:string(x.unit,40),unit_net_cents:integer(x.unit_net_cents),vat_bps:integer(x.vat_bps,1,10000),tax_code:string(x.tax_code,60),effective_from:date(x.effective_from??day),active:x.active!==false,version:(prior?.version??0)+1,created_at:prior?.created_at||now,updated_at:now};
      tax(product);if(t.Products.some(y=>y.sku===product.sku&&y.product_id!==product.product_id))err('DUPLICATE','Tuotekoodi on jo käytössä');
      save('Products',product);save('AuditLog',{event_id:e.uuid(),occurred_at:now,actor_id:actor,request_id:id,entity_type:'product',entity_id:product.product_id,action:'SAVE',previous_version:prior?.version??null,next_version:product.version,reason_code:null,payload_hash:hash});return commit(product.product_id,{product});
    }
    // Authoritative TEST receivables; no browser-side storage or outbound I/O.
    const outstanding=i=>{
      if(i.kind!=='INVOICE'||i.state!=='ISSUED')return null;
      const credits=t.CreditNotes.filter(c=>c.original_invoice_id===i.invoice_id)
        .map(c=>must('Invoices',c.credit_invoice_id)).filter(c=>c.state==='ISSUED');
      return safe(safe(i.gross_cents+sum(credits,'gross_cents'))-sum(t.PaymentAllocations.filter(a=>a.invoice_id===i.invoice_id),'amount_cents'));
    };
    const remaining=pm=>safe(pm.amount_cents-sum(t.PaymentAllocations.filter(a=>a.payment_id===pm.payment_id),'amount_cents'));
    const accountantAll=grants.some(g=>g.role==='accountant'&&g.scope_json?.all_accounts===true);
    function summary(invoices,contracts,as){
      const issued=invoices.filter(i=>i.state==='ISSUED');
      const originals=issued.filter(i=>i.kind==='INVOICE');
      let open=0,overdue=0,disputed=0,credit=0,count=0;
      const forecast={overdue:0,d30:0,d60:0,d90plus:0};
      for(const inv of originals){
        const b=outstanding(inv);
        if(b<0){credit=safe(credit-b);continue;}
        if(!b)continue;
        count++;
        if(inv.dispute_state==='DISPUTED'){disputed=safe(disputed+b);continue;}
        open=safe(open+b);
        if(!inv.due_date)continue;
        if(inv.due_date<as){overdue=safe(overdue+b);forecast.overdue=safe(forecast.overdue+b);}
        else{
          const days=(Date.parse(inv.due_date)-Date.parse(as))/86400000;
          const key=days<=30?'d30':days<=60?'d60':'d90plus';
          forecast[key]=safe(forecast[key]+b);
        }
      }
      const active=(x)=>x.status==='ACTIVE'&&x.start_on<=as&&(!x.end_on||x.end_on>=as);
      const subs=t.Subscriptions.filter(s=>active(s)&&(!s.resumed_on||s.resumed_on<=as)&&contracts.some(c=>c.contract_id===s.contract_id&&active(c)));
      let mrr=0,arr=0;
      for(const s of subs){const net=money(s).net_cents;mrr=safe(mrr+(s.cadence==='ANNUAL'?roundedProduct(net,1,12):net));arr=safe(arr+(s.cadence==='ANNUAL'?net:safe(net*12)));}
      return {as_of:as,invoiced_net_cents:sum(issued,'net_cents'),invoiced_gross_cents:sum(issued,'gross_cents'),
        open_cents:open,overdue_cents:overdue,disputed_cents:disputed,credit_balance_cents:credit,
        year_net_cents:sum(issued.filter(i=>i.issue_date?.slice(0,4)===as.slice(0,4)),'net_cents'),
        mrr_net_cents:mrr,arr_net_cents:arr,next_charge_on:subs.map(s=>s.next_charge_on).filter(Boolean).sort()[0]||null,
        forecast_cents:forecast,open_invoice_count:count};
    }
    function receiptAudit(type,entity,action,prior,next,reason=null){
      save('AuditLog',{event_id:e.uuid(),occurred_at:now,actor_id:actor,request_id:id,entity_type:type,entity_id:entity,action,previous_version:prior,next_version:next,reason_code:reason,payload_hash:hash});
    }
    // Allocations change only mutable invoice metadata, not issued rows, numbers or hash.
    function allocate(pm,inv,amount,reverses=null){
      const allocation={allocation_id:e.uuid(),payment_id:pm.payment_id,invoice_id:inv.invoice_id,amount_cents:amount,
        reverses_allocation_id:reverses,created_at:now,created_by:actor};
      save('PaymentAllocations',allocation);
      const prior=inv.version;inv.version=safe(prior+1);inv.updated_at=now;save('Invoices',inv);
      receiptAudit('allocation',allocation.allocation_id,reverses?'REVERSE':'ALLOCATE',null,null);
      receiptAudit('invoice',inv.invoice_id,reverses?'PAYMENT_REVERSED':'PAYMENT_ALLOCATED',prior,inv.version);
      return allocation;
    }
    if(m==='account.summary'){
      account(p.account_id);
      const inv=t.Invoices.filter(i=>i.account_id===p.account_id),contracts=t.Contracts.filter(c=>c.account_id===p.account_id);
      return {account_ref:p.account_id,totals:summary(inv,contracts,date(p.as_of??day))};
    }
    if(m==='reskontra.summary'){
      const totals=summary(t.Invoices,t.Contracts,date(p.as_of??day));
      return {...totals,unallocated_payments:accountantAll?t.Payments.filter(pm=>pm.status==='POSTED'&&pm.amount_cents>0&&remaining(pm)>0)
        .map(pm=>({payment_id:pm.payment_id,booking_date:pm.booking_date,reference:pm.reference,amount_cents:pm.amount_cents,remaining_cents:remaining(pm)})):[]};
    }
    if(m==='invoices.list'){
      const selected=t.Invoices.filter(i=>(p.account_id==null||i.account_id===p.account_id)&&(!p.state||i.state===p.state));
      return page(selected.map(i=>({...i,account_name:i.buyer_snapshot_json?.name||i.account_id,balance_cents:outstanding(i)})));
    }
    if(m==='payments.import'){
      const source=string(p.source,80);string(p.batch_id,150);
      require(['SYNTHETIC','MANUAL_TEST','BANK_TEST'].includes(source),'Vain synteettinen testiaineisto sallittu');
      require(Array.isArray(p.transactions)&&p.transactions.length>0&&p.transactions.length<=50,'Tuontierä 1–50 tapahtumaa');
      const accepted=[],duplicates=[],unmatched=[];
      for(const tx of p.transactions){
        require(tx&&typeof tx==='object'&&!Array.isArray(tx));
        const values={source,external_account_key:string(tx.external_account_key,150),external_transaction_id:string(tx.external_transaction_id,150),
          currency:tx.currency??'EUR',amount_cents:integer(tx.amount_cents,-1000000000,1000000000),booking_date:date(tx.booking_date),
          value_date:date(tx.value_date??tx.booking_date),reference:tx.reference==null||tx.reference===''?null:string(tx.reference,80).replace(/\s/g,''),
          reverses_payment_id:tx.reverses_payment_id==null?null:string(tx.reverses_payment_id,150)};
        require(values.currency==='EUR'&&values.amount_cents!==0,'Vain ei-nollainen euromäärä');
        if((t.CashVatOpeningSettlements||[]).some(x=>x.external_account_key&&String(x.external_account_key).toUpperCase()===values.external_account_key.toUpperCase()&&String(x.external_transaction_id).toUpperCase()===values.external_transaction_id.toUpperCase())||(t.CashPurchaseIntakeBank||[]).some(x=>String(x.external_account_key).toUpperCase()===values.external_account_key.toUpperCase()&&String(x.external_transaction_id).toUpperCase()===values.external_transaction_id.toUpperCase())||[...(t.CashVatExceptionEvidence||[]),...(t.CashVatPurchaseEvents||[])].some(x=>x.source===source&&x.external_account_key===values.external_account_key&&x.external_transaction_id===values.external_transaction_id))err('CONFLICT','Pankkitapahtuma on jo käytössä toisessa tositelähteessä');
        const prior=t.Payments.find(pm=>pm.source===source&&pm.external_account_key===values.external_account_key&&pm.external_transaction_id===values.external_transaction_id);
        if(prior){
          if(Object.keys(values).some(k=>(prior[k]??null)!==values[k]))err('CONFLICT','Sama pankkitapahtumatunnus, eri sisältö');
          duplicates.push(prior.payment_id);continue;
        }
        const pm={payment_id:e.uuid(),...values,status:'POSTED',version:1,created_at:now};
        if(pm.amount_cents<0){
          const original=must('Payments',pm.reverses_payment_id);
          require(original.source===source&&original.external_account_key===pm.external_account_key&&original.currency===pm.currency&&
            original.status==='POSTED'&&original.amount_cents>0&&pm.amount_cents===-original.amount_cents&&pm.booking_date>=original.booking_date,
            'Oikaisu edellyttää alkuperäistä vastaavaa positiivista maksua');
          require(!t.Payments.some(x=>x.reverses_payment_id===original.payment_id),'Maksu on jo oikaistu');
          save('Payments',pm);
          const allocations=t.PaymentAllocations.filter(a=>a.payment_id===original.payment_id);
          for(const a of allocations)allocate(pm,must('Invoices',a.invoice_id),-a.amount_cents,a.allocation_id);
          const priorVersion=original.version;original.status='REVERSED';original.version=safe(priorVersion+1);save('Payments',original);
          receiptAudit('payment',original.payment_id,'REVERSED',priorVersion,original.version);
          receiptAudit('payment',pm.payment_id,'REVERSAL',null,1);
        }else{
          require(!pm.reverses_payment_id,'Positiivinen maksu ei ole oikaisu');save('Payments',pm);
          receiptAudit('payment',pm.payment_id,'IMPORT',null,1);
          const matches=t.Invoices.filter(i=>i.state==='ISSUED'&&i.kind==='INVOICE'&&pm.reference&&i.reference===pm.reference);
          if(matches.length===1&&outstanding(matches[0])>0)allocate(pm,matches[0],Math.min(pm.amount_cents,outstanding(matches[0])));
          if(remaining(pm)>0)unmatched.push(pm.payment_id);
        }
        accepted.push(pm.payment_id);
      }
      return commit(null,{accepted,duplicates,unmatched});
    }
    if(m==='payments.allocate'){
      const pm=must('Payments',p.payment_id),inv=must('Invoices',p.invoice_id),amount=integer(p.amount_cents,1,1000000000);
      if(inv.version!==p.expected_version)err('CONFLICT','Laskun versio muuttunut');
      require(pm.status==='POSTED'&&pm.amount_cents>0,'Maksu ei ole kohdistettavissa');
      require(outstanding(inv)>0&&amount<=outstanding(inv)&&amount<=remaining(pm),'Kohdistus ylittää avoimen saldon tai maksun jäännöksen');
      const allocation=allocate(pm,inv,amount);
      return commit(inv.invoice_id,{allocation,balance:outstanding(inv),invoice_version:inv.version});
    }
    if(m==='exports.create'||m==='exports.get'){
      if(m==='exports.get')return copy(must('ExportBatches',p.export_id).manifest_json);
      const from=date(p.period_start),to=date(p.period_end_exclusive);
      require(from<to&&(!p.format||p.format==='csv'),'Virheellinen vientijakso tai muoto');
      const invoices=t.Invoices.filter(i=>i.state==='ISSUED'&&i.issue_date>=from&&i.issue_date<to).sort((a,b)=>a.invoice_id.localeCompare(b.invoice_id));
      // Include both original and separate signed reversal; do not erase history.
      const payments=t.Payments.filter(pm=>['POSTED','REVERSED'].includes(pm.status)&&pm.booking_date>=from&&pm.booking_date<to).sort((a,b)=>a.payment_id.localeCompare(b.payment_id));
      const allocations=t.PaymentAllocations.filter(a=>payments.some(pm=>pm.payment_id===a.payment_id)).sort((a,b)=>a.allocation_id.localeCompare(b.allocation_id));
      const records=[['Tositenumero','Pvm','Tyyppi','Tili','Viite','Netto','ALV','Brutto','Valuutta','TapahtumaID']];
      const euro=n=>(n/100).toFixed(2);
      for(const i of invoices)records.push([i.invoice_number,i.issue_date,i.kind==='CREDIT'?'HYVITYS':'LASKU',i.account_id,i.reference,euro(i.net_cents),euro(i.vat_cents),euro(i.gross_cents),i.currency,i.invoice_id]);
      for(const pm of payments){
        const accounts=[...new Set(allocations.filter(a=>a.payment_id===pm.payment_id).map(a=>must('Invoices',a.invoice_id).account_id))];
        records.push([pm.payment_id,pm.booking_date,pm.amount_cents<0?'MAKSUOIKAISU':'MAKSU',accounts.length===1?accounts[0]:'',pm.reference,'','',euro(pm.amount_cents),pm.currency,pm.payment_id]);
      }
      // Text fields can be opened in spreadsheets. Neutralize formula prefixes;
      // negative money values are generated by the service, never arbitrary text.
      const cell=(value,index)=>{
        let s=String(value??'');
        if(![5,6,7].includes(index)&&/^[\s\u0000-\u0020]*[=+\-@]/.test(s))s="'"+s;
        return /[;"\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;
      };
      const csv=records.map(r=>r.map(cell).join(';')).join('\n');
      const manifest={schema_version:1,period_start:from,period_end_exclusive:to,row_count:records.length-1,csv_text:csv,
        invoice_ids:invoices.map(i=>i.invoice_id),payment_ids:payments.map(pm=>pm.payment_id),
        invoice_tax:invoices.map(i=>({invoice_id:i.invoice_id,net_cents:i.net_cents,vat_cents:i.vat_cents,gross_cents:i.gross_cents,tax_breakdown:copy(i.tax_breakdown_json||[])})),
        allocations:allocations.map(a=>({allocation_id:a.allocation_id,payment_id:a.payment_id,invoice_id:a.invoice_id,amount_cents:a.amount_cents,reverses_allocation_id:a.reverses_allocation_id??null})),
        credit_links:t.CreditNotes.filter(c=>invoices.some(i=>i.invoice_id===c.credit_invoice_id)).map(c=>({credit_invoice_id:c.credit_invoice_id,original_invoice_id:c.original_invoice_id})),
        invoice_gross_cents:sum(invoices,'gross_cents'),payment_cents:sum(payments,'amount_cents'),allocated_cents:sum(allocations,'amount_cents'),
        format:'GENERIC_UTF8_TEST',warning:'Ei Fivaldi-tuontivalmis. Uusi snapshot ei ole lisäkirjaus.'};
      const fingerprint=e.hash(canonical(manifest)),existing=t.ExportBatches.find(x=>x.manifest_json?.fingerprint===fingerprint);
      if(existing)return commit(existing.export_id,copy(existing.manifest_json));
      const exportId=e.uuid();Object.assign(manifest,{export_id:exportId,created_at:now,status:'READY',fingerprint,file_hash:e.hash(csv)});
      require(JSON.stringify(manifest).length<=40000,'Vientierä liian suuri; rajaa ajanjakso');
      save('ExportBatches',{export_id:exportId,period_start:from,period_end_exclusive:to,schema_version:1,created_at:now,status:'READY',file_id:null,file_hash:manifest.file_hash,manifest_json:manifest,ack_at:null});
      receiptAudit('export',exportId,'CREATE',null,null);
      return commit(exportId,copy(manifest));
    }
    if(m==='invoices.createDraft'){
      require(p.currency==='EUR');const i=initial(account(p.account_id));
      for(const k of ['source_account_id','deal_account_id','deal_id','recipient_contact_id'])i[k]=p[k]==null?null:string(p[k]);
      links(i);setRows(i,makeRows(i,p.rows));audit(i,'CREATE',null,1);return commit(i.invoice_id,result(i));
    }
    if(m==='invoices.creditDraft'){
      const orig=must('Invoices',p.original_invoice_id);require(orig.kind==='INVOICE'&&orig.state==='ISSUED');links(orig);
      const i=initial(account(orig.account_id),'CREDIT');for(const k of ['source_account_id','deal_account_id','deal_id','recipient_contact_id','buyer_snapshot_json','seller_snapshot_json','recipient_snapshot_json','service_from','service_through'])i[k]=copy(orig[k]??null);
      i.due_date=day;require(Array.isArray(p.rows)&&p.rows.length>0&&p.rows.length<=40);
      const rs=p.rows.map((r,n)=>{const o=rowsFor(orig).find(x=>x.row_id===r.original_row_id);require(o,'Alkuperäinen rivi puuttuu');const line={...copy(o),row_id:e.uuid(),invoice_id:i.invoice_id,row_no:n+1,original_row_id:o.row_id,subscription_id:null,period_key:null,quantity_milli:integer(r.quantity_milli,1),unit_net_cents:integer(r.unit_net_cents),discount_bps:integer(r.discount_bps??0,0,10000)};return Object.assign(line,money(line,-1));});
      save('CreditNotes',{credit_invoice_id:i.invoice_id,original_invoice_id:orig.invoice_id,reason:string(p.reason),created_at:now});setRows(i,rs);creditLimit(i);audit(i,'CREDIT_DRAFT',null,1);return commit(i.invoice_id,result(i));
    }
    // Canonical source fingerprint deliberately excludes mutable metadata (e.g. payment allocations).
    const canonicalRow=(table,row,exclude=[])=>Object.fromEntries(BILLING_SCHEMA_.tables[table].columns.filter(k=>!exclude.includes(k)).map(k=>[k,row[k]??null]));
    const invoiceDigest=inv=>e.hash(canonical({invoice:canonicalRow('Invoices',inv,['immutable_hash','state','dispute_state','version','updated_at']),rows:rowsFor(inv).map(r=>canonicalRow('InvoiceRows',r)),credit:get('CreditNotes',inv.invoice_id)?canonicalRow('CreditNotes',get('CreditNotes',inv.invoice_id)):null}));
    const journalStatus=prod?'POSTED':'POSTED_TEST';
    const journalEnabled=()=>Array.isArray(t.JournalEntries)&&settings(prod?'accounting_journal_prod_enabled':'accounting_journal_test_enabled')===true;
    function parsePeriods(values,monthly=false){
      require(Array.isArray(values)&&values.length>0&&values.length<=60,'Kirjanpidon kaudet puuttuvat');
      const periods=values.map(q=>({period_id:string(q.period_id,100),starts_on:date(q.starts_on),ends_before:date(q.ends_before),status:q.status}));
      require(new Set(periods.map(q=>q.period_id)).size===periods.length&&periods.every(q=>q.starts_on<q.ends_before&&['OPEN','LOCKED'].includes(q.status)),'Kirjanpitokauden määritys on virheellinen');
      require(periods.every((q,i)=>periods.every((r,j)=>i===j||q.ends_before<=r.starts_on||r.ends_before<=q.starts_on)),'Kaudet ovat päällekkäisiä');
      if(monthly)for(const q of periods){
        const next=new Date(q.starts_on+'T00:00:00Z');next.setUTCMonth(next.getUTCMonth()+1);
        require(q.period_id===q.starts_on.slice(0,7)&&q.starts_on.endsWith('-01')&&q.ends_before===next.toISOString().slice(0,10),'ALV-kauden on oltava kalenterikuukausi');
      }
      return periods;
    }
    function journalConfig(){
      const cfg=settings('accounting_sales_v1');
      if(cfg?.basis==='CASH')err('NOT_READY','Maksuperusteinen ALV vaatii pankki-, osto- ja siirtymäprosessin');
      if(cfg?.enabled!==true||cfg.mapping_verified!==true)err('NOT_READY','Kirjanpitäjän vahvistama tilikartta puuttuu');
      const chart=string(cfg.chart_id,100),fiscal=string(cfg.fiscal_year_id,100);
      const accounts=['receivables','sales_income','output_vat'].map(k=>string(cfg.accounts?.[k],40));
      require(new Set(accounts).size===3,'Tiliöintirooleilla on oltava erilliset tilit');
      const periods=parsePeriods(cfg.periods);
      const explicitVat=prod||cfg.vat_period_mode!=null||cfg.vat_periods!=null;
      let vatPeriods=[];
      if(explicitVat){
        require(cfg.vat_period_mode==='MONTHLY','Vain kuukausittainen ALV-kausi on tuettu');
        vatPeriods=parsePeriods(cfg.vat_periods,true);
      }
      if(prod){
        require(cfg.environment==='PROD'&&cfg.basis==='INVOICE','Vain vahvistettu tuotannon laskuperusteinen kotimaan myynti on tuettu');
        const start=date(cfg.fiscal_year_start),end=date(cfg.fiscal_year_end_exclusive);
        require(start>=date('2027-01-01')&&start<end&&periods.concat(vatPeriods).every(q=>q.starts_on>=start&&q.ends_before<=end),'Tilikausi ja kaudet eivät vastaa hyväksyttyä aloitusta');
        require(Array.isArray(cfg.chart_accounts)&&cfg.chart_accounts.length>0&&cfg.chart_accounts.length<=500,'Vahvistettu tilikartta puuttuu');
        const codes=cfg.chart_accounts.map(q=>({code:string(q.code,40),name:string(q.name,300),active:q.active!==false}));
        require(new Set(codes.map(q=>q.code)).size===codes.length&&accounts.every(code=>codes.some(q=>q.code===code&&q.active)),'Tiliöintitili ei kuulu vahvistettuun tilikarttaan');
      }
      return {chart,fiscal,accounts,periods,vatPeriods,explicitVat};
    }
    function selectedPeriod(periods,id,day){
      const matching=periods.filter(q=>q.starts_on<=day&&day<q.ends_before);
      if(matching.length!==1||matching[0].period_id!==id||matching[0].status!=='OPEN')err('CONFLICT','Kausi puuttuu, on lukittu tai ei vastaa valittua päivää');
      return matching[0];
    }
    function journalEntryVerified(entry){
      const proposal=entry.proposal_json,inv=must('Invoices',entry.source_invoice_id);
      const {fingerprint,...body}=proposal;
      if(fingerprint!==entry.proposal_fingerprint||e.hash(canonical(body))!==fingerprint||inv.state!=='ISSUED'||invoiceDigest(inv)!==inv.immutable_hash||entry.source_hash!==inv.immutable_hash||
        entry.source_key!=='sales_invoice:'+inv.invoice_id||proposal.source?.kind!==inv.kind)err('CONFLICT','Kirjatun tositteen tarkiste ei täsmää');
      if(inv.kind==='CREDIT'){
        const link=must('CreditNotes',inv.invoice_id),orig=must('Invoices',link.original_invoice_id);
        if(proposal.source.original_invoice?.invoice_id!==orig.invoice_id||proposal.source.original_invoice?.immutable_hash!==orig.immutable_hash||invoiceDigest(orig)!==orig.immutable_hash||orig.kind!=='INVOICE')err('CONFLICT','Kirjatun hyvityksen alkuperä ei täsmää');
        const original=(t.JournalEntries||[]).find(j=>j.source_invoice_id===orig.invoice_id&&j.status===entry.status);
        if(!original)err('CONFLICT','Kirjatun hyvityksen alkuperäinen kirjaus puuttuu');
        journalEntryVerified(original);
      }
      const amounts={sales_income:inv.net_cents,output_vat:inv.vat_cents,receivables:-inv.gross_cents};
      require(proposal.lines.every(l=>Object.keys(amounts).includes(l.role))&&Object.entries(amounts).every(([role,amount])=>proposal.lines.filter(l=>l.role===role).reduce((n,l)=>safe(n+l.credit_cents-l.debit_cents),0)===amount),'Kirjatun tositteen summat eivät täsmää');
      if(entry.status==='POSTED'){
        require(proposal.vat_period_id===date(proposal.vat_date).slice(0,7)&&proposal.vat_date>='2027-01-01'&&entry.accounting_date>='2027-01-01','Kirjattu ALV-kausi ei täsmää');
      }
      return entry;
    }
    const cashPolicy=()=>settings('accounting_cash_policy_v1');
    const cashSelected=()=>settings('accounting_sales_v1')?.basis==='CASH';
    const cashEligibilityStatus=()=>{
      const q=cashPolicy(),amount=q?.statutory_calendar_turnover_cents,limit=50000000;
      const verified=q?.eligibility_verified===true&&String(q.eligibility_year)===day.slice(0,4)&&Number.isSafeInteger(amount)&&amount>=0;
      return {calendar_year:day.slice(0,4),verified,threshold_cents:limit,warning_threshold_cents:45000000,
        statutory_calendar_turnover_cents:verified?amount:null,status:!verified?'UNVERIFIED':amount>limit?'LIMIT_EXCEEDED_REVIEW':amount>=45000000?'NEAR_LIMIT_REVIEW':'BELOW_WARNING'};
    };
    const cashPreviewEnabled=()=>!prod&&cashSelected()&&cashPolicy()?.preview_enabled===true;
    const cashPostingEnabled=()=>cashPreviewEnabled()&&e.owner===actor&&cashPolicy()?.journal_test_enabled===true&&Array.isArray(t.CashVatEntries);
    const cashExceptionEnabled=()=>cashPostingEnabled()&&cashPolicy()?.journal_exception_test_enabled===true&&Array.isArray(t.CashVatExceptionEvidence);
    const cashBankEnabled=()=>cashPostingEnabled()&&cashPolicy()?.journal_bank_test_enabled===true&&Array.isArray(t.CashVatBankEntries);
    const cashOpeningEnabled=()=>typeof BillingCashVatOpening_!=='undefined'&&BillingCashVatOpening_.enabled(t,e.mode,e.owner,actor);
    const openingPosted=()=>cashPolicy()?.opening_register_required!==true||(cashOpeningEnabled()&&BillingCashVatOpening_.hasVerifiedOpening(t,e,cashPolicy(),day));
    const cashMonthlyEnabled=()=>cashExceptionEnabled()&&cashBankEnabled()&&cashPolicy()?.monthly_reconciliation_test_enabled===true&&Array.isArray(t.CashVatReviewPackets)&&typeof BillingCashVatPurchases_!=='undefined'&&BillingCashVatPurchases_.enabled(t,e.mode,e.owner,actor);
    function cashPreviewGate(){
      if(!cashPreviewEnabled())err('NOT_READY','Maksuperusteisen ALV:n esikatselu on vain eristetyssä TESTissä');
      return cashPolicy();
    }
    if(m==='accounting.journalConfig'){
      require(Object.keys(p).length===0);
      if(cashSelected())return {enabled:false,basis:'CASH',chart_id:null,fiscal_year_id:null,periods:[],vat_period_mode:'MONTHLY',vat_periods:[],
        cash_activation_ready:false,cash_preview_test_only:cashPreviewEnabled(),cash_event_posting_test_only:cashPostingEnabled(),cash_bank_posting_test_only:cashBankEnabled(),cash_exception_review_test_only:cashExceptionEnabled(),purchase_intake_test_only:typeof BillingPurchaseIntake_!=='undefined'&&BillingPurchaseIntake_.enabled(t,e.mode,e.owner,actor),cash_purchase_test_only:typeof BillingCashVatPurchases_!=='undefined'&&BillingCashVatPurchases_.enabled(t,e.mode,e.owner,actor),cash_eligibility:cashEligibilityStatus(),cash_statutory_turnover:typeof BillingCashVatReconciliation_!=='undefined'?BillingCashVatReconciliation_.turnover(cashPolicy(),day.slice(0,4),day):null,cash_monthly_review_test_only:cashMonthlyEnabled(),cash_opening_test_only:cashOpeningEnabled(),cash_opening_import_preview_test_only:typeof BillingCashVatImportPreview_!=='undefined'&&BillingCashVatImportPreview_.enabled(t,e.mode,e.owner,actor,'opening'),cash_bank_import_preview_test_only:typeof BillingCashVatImportPreview_!=='undefined'&&BillingCashVatImportPreview_.enabled(t,e.mode,e.owner,actor,'bank'),cash_production_preflight_read_only:prod&&e.owner===actor&&typeof BillingCashVatReconciliation_!=='undefined',
        activation_blockers:['AP_PAYMENT_FLOW','BANK_ALLOCATION_FLOW','CUTOVER_REGISTER','ELIGIBILITY_VERIFICATION']};
      if(settings('accounting_sales_v1')?.enabled!==true||settings('accounting_sales_v1')?.mapping_verified!==true)return {enabled:false,basis:null,cash_activation_ready:false,cash_preview_test_only:false,purchase_intake_test_only:typeof BillingPurchaseIntake_!=='undefined'&&BillingPurchaseIntake_.enabled(t,e.mode,e.owner,actor),chart_id:null,fiscal_year_id:null,periods:[],vat_period_mode:'MONTHLY',vat_periods:[]};
      const c=journalConfig();
      return {enabled:journalEnabled(),basis:'INVOICE',cash_activation_ready:false,cash_preview_test_only:false,purchase_intake_test_only:typeof BillingPurchaseIntake_!=='undefined'&&BillingPurchaseIntake_.enabled(t,e.mode,e.owner,actor),chart_id:c.chart,fiscal_year_id:c.fiscal,periods:c.periods,vat_period_mode:'MONTHLY',vat_periods:c.vatPeriods};
    }
    if(m==='accounting.cashVatPreview'){
      const policy=cashPreviewGate();require(Object.keys(p).every(k=>['source','events','as_of'].includes(k)));
      return BillingCashVat_.preview(policy,p.source,p.events,p.as_of);
    }
    if(['accounting.journalList','accounting.salesJournalSummary'].includes(m)){
      const c=journalConfig(),allowed=m==='accounting.journalList'?['fiscal_year_id','period_id','cursor','limit']:['fiscal_year_id','period_id','vat_period_id'];
      require(Object.keys(p).every(k=>allowed.includes(k))&&p.fiscal_year_id===c.fiscal,'Tilikausi ei täsmää');
      if(p.period_id!=null)require(c.periods.some(q=>q.period_id===p.period_id),'Kirjanpitokausi puuttuu');
      const rows=(t.JournalEntries||[]).filter(j=>j.status===journalStatus&&j.fiscal_year_id===c.fiscal).map(journalEntryVerified)
        .sort((a,b)=>a.accounting_date.localeCompare(b.accounting_date)||a.journal_id.localeCompare(b.journal_id));
      const within=(periods,id,day)=>periods.some(q=>q.period_id===id&&q.starts_on<=day&&day<q.ends_before);
      if(rows.some(j=>!within(c.periods,j.period_id,j.accounting_date)||(j.status==='POSTED'&&!within(c.vatPeriods,j.proposal_json.vat_period_id,j.proposal_json.vat_date))))err('CONFLICT','Aiemman kirjauksen kausi puuttuu tai on muuttunut');
      if(m==='accounting.journalList')return page(rows.filter(j=>p.period_id==null||j.period_id===p.period_id));
      require(p.period_id!=null&&c.vatPeriods.some(q=>q.period_id===p.vat_period_id),'Valitse kirjanpito- ja ALV-kausi');
      const accounting=rows.filter(j=>j.period_id===p.period_id),vat=rows.filter(j=>j.proposal_json.vat_period_id===p.vat_period_id);
      const balance=(entries,role)=>entries.flatMap(j=>j.proposal_json.lines).filter(l=>l.role===role).reduce((n,l)=>safe(n+l.credit_cents-l.debit_cents),0);
      return {fiscal_year_id:c.fiscal,period_id:p.period_id,vat_period_id:p.vat_period_id,
        net_sales_cents:balance(accounting,'sales_income'),output_vat_cents:balance(vat,'output_vat'),
        receivables_net_debit_cents:-balance(accounting,'receivables'),accounting_entries:accounting.length,vat_entries:vat.length,
        scope:prod?'POSTED_SALES_ONLY':'POSTED_TEST_SALES_ONLY',official_vat_return:false};
    }
    const cashPaymentEvidence=pm=>Object.fromEntries(['payment_id','source','external_account_key','external_transaction_id','currency','amount_cents','booking_date','value_date','reference','reverses_payment_id'].map(k=>[k,pm[k]??null]));
    function bankProposal(pm){
      const policy=cashPolicy();
      require(policy.basis==='CASH'&&policy.eligibility_verified===true&&policy.consistent_sales_and_purchases===true&&Number.isSafeInteger(policy.statutory_calendar_turnover_cents)&&policy.statutory_calendar_turnover_cents>=0&&policy.statutory_calendar_turnover_cents<=50000000&&String(policy.eligibility_year)===policy.transition_date?.slice(0,4),'Maksuperusteen edellytykset on vahvistettava');
      require(['POSTED','REVERSED'].includes(pm.status)&&pm.currency==='EUR'&&['SYNTHETIC','MANUAL_TEST','BANK_TEST'].includes(pm.source),'Synteettinen pankkitapahtuma vaaditaan');
      require(pm.booking_date===pm.value_date&&date(pm.booking_date)<=day&&pm.booking_date>=date(policy.transition_date),'Pankkitapahtuman päivä vaatii erilliskäsittelyn');
      const amount=integer(pm.amount_cents,-1000000000,1000000000);
      require(amount!==0&&(amount<0)===!!pm.reverses_payment_id,'Pankkitapahtuman suunta tai oikaisulähde puuttuu');
      const {accounts,chart_id}=BillingCashVatJournal_.chart(policy);
      const bank=string(policy.journal_bank_accounts?.[pm.external_account_key],120);
      require(!Object.values(accounts).includes(bank)&&policy.journal_chart_accounts.some(x=>x.code===bank&&x.active!==false),'Pankkitilin on oltava vahvistettu erillinen TEST-tili');
      const lines=[{role:'bank',account_code:bank,debit_cents:Math.max(amount,0),credit_cents:Math.max(-amount,0)},
        {role:'bank_clearing',account_code:accounts.bank_clearing,debit_cents:Math.max(-amount,0),credit_cents:Math.max(amount,0)}];
      const proposal={schema_version:1,test_only:true,status:'PROPOSED',approval_required:true,source_key:'cash-bank:'+pm.payment_id,
        payment_id:pm.payment_id,reverses_payment_id:pm.reverses_payment_id??null,source_hash:e.hash(canonical(cashPaymentEvidence(pm))),
        chart_id,accounting_date:pm.booking_date,period_id:pm.booking_date.slice(0,7),lines,total_debit_cents:Math.abs(amount),total_credit_cents:Math.abs(amount)};
      return {...proposal,fingerprint:e.hash(canonical(proposal))};
    }
    function verifiedBank(pm){
      const row=t.CashVatBankEntries?.find(x=>x.payment_id===pm.payment_id);
      if(!row)return null;
      const proposal=bankProposal(pm);
      if(row.status!=='POSTED_TEST'||row.source_key!==proposal.source_key||row.fingerprint!==proposal.fingerprint||canonical(row.proposal_json)!==canonical(proposal))err('CONFLICT','Aiemman pankkikirjauksen muuttumaton lähde ei täsmää');
      return row;
    }
    if(['accounting.cashVatBankProposal','accounting.approveCashVatBank','accounting.cashVatBankReconciliation'].includes(m)){
      if(!cashBankEnabled())err('NOT_READY','Vain omistajan luvitettu TEST-pankkikirjaus');
      const approve=m==='accounting.approveCashVatBank';
      require(Object.keys(p).every(k=>['payment_id',...(approve?['fingerprint','confirm_post','review_reason']:[])].includes(k)));
      const pm=must('Payments',p.payment_id),proposal=bankProposal(pm),prior=verifiedBank(pm);
      const policy=cashPolicy();
      const periods=policy.journal_periods;
      require(Array.isArray(periods)&&periods.length&&new Set(periods.map(x=>x.period_id)).size===periods.length&&periods.every(x=>/^\d{4}-(0[1-9]|1[0-2])$/.test(x.period_id)&&['OPEN','LOCKED'].includes(x.status)),'TEST-kaudet puuttuvat');
      let original=null;
      if(pm.reverses_payment_id){
        const src=must('Payments',pm.reverses_payment_id);
        require(src.amount_cents===-pm.amount_cents&&src.status==='REVERSED'&&src.external_account_key===pm.external_account_key&&src.source===pm.source,'Pankkioikaisu ei täsmää');
        original=verifiedBank(src);
      }
      const open=periods.some(x=>x.period_id===proposal.period_id&&x.status==='OPEN')&&(proposal.accounting_date.slice(0,4)===String(policy.eligibility_year)||policy.journal_cross_year_reviewed?.includes(proposal.accounting_date.slice(0,4))===true);
      if(m==='accounting.cashVatBankProposal')return {...proposal,status:prior?'POSTED_TEST':'PROPOSED',can_approve:!prior&&open&&openingPosted()&&(!pm.reverses_payment_id||!!original)};
      if(m==='accounting.cashVatBankReconciliation'){
        const allocations=t.PaymentAllocations.filter(x=>x.payment_id===pm.payment_id);
        const approved=allocations.map(a=>({a,row:t.CashVatEntries.find(r=>r.event_id==='allocation:'+a.allocation_id&&r.source_invoice_id===a.invoice_id)})).filter(x=>x.row);
        for(const {a,row} of approved){
          const q=row.proposal_json,expected=e.hash(canonical({allocation:a,payment:cashPaymentEvidence(pm)}));
          const clearing=q.lines.filter(l=>l.role==='bank_clearing').reduce((n,l)=>safe(n+l.debit_cents-l.credit_cents),0);
          const {fingerprint,...body}=q;
          if(row.status!=='POSTED_TEST'||q.source_event_hash!==expected||clearing!==a.amount_cents||fingerprint!==e.hash(canonical(body)))err('CONFLICT','Kohdistuksen kirjaus ei täsmää pankkitapahtumaan');
        }
        const allocated=sum(allocations,'amount_cents'),posted=approved.reduce((n,x)=>safe(n+x.a.amount_cents),0);
        require(Math.abs(allocated)<=Math.abs(pm.amount_cents)&&Math.abs(posted)<=Math.abs(allocated),'Pankkitapahtuman kohdistukset eivät täsmää');
        return {test_only:true,payment_id:pm.payment_id,bank_posted:!!prior,source_amount_cents:pm.amount_cents,allocated_cents:allocated,
          approved_allocated_cents:posted,unallocated_cents:safe(pm.amount_cents-allocated),pending_approval_cents:safe(allocated-posted),
          bank_net_debit_cents:prior?pm.amount_cents:0,clearing_net_credit_cents:safe((prior?pm.amount_cents:0)-posted),reconciled:!!prior&&pm.amount_cents===posted,official_vat_return:false};
      }
      require(p.confirm_post===true,'Kirjanpitäjän vahvistus puuttuu');const reason=string(p.review_reason,500);
      if(p.fingerprint!==proposal.fingerprint)err('CONFLICT','Pankkikirjausehdotus on muuttunut');
      if(prior)return commit(null,{journal:copy(prior),duplicate:true});
      require(open&&openingPosted()&&(!pm.reverses_payment_id||!!original),'Avaus, avoin kausi ja alkuperäinen pankkikirjaus vaaditaan');
      const row={entry_id:e.uuid(),payment_id:pm.payment_id,reverses_payment_id:proposal.reverses_payment_id,source_key:proposal.source_key,source_hash:proposal.source_hash,accounting_date:proposal.accounting_date,period_id:proposal.period_id,
        status:'POSTED_TEST',fingerprint:proposal.fingerprint,proposal_json:proposal,approved_by:actor,approved_at:now,review_reason:reason,total_debit_cents:proposal.total_debit_cents,total_credit_cents:proposal.total_credit_cents};
      t.CashVatBankEntries.push(row);receiptAudit('cash_bank',row.entry_id,'POST_BANK_TEST',null,null,'ACCOUNTANT_APPROVED');
      return commit(null,{journal:copy(row),duplicate:false});
    }
    if(m==='accounting.cashVatProductionPreflight'){
      require(Object.keys(p).length===0);
      if(!prod||e.owner!==actor||!cashSelected()||typeof BillingCashVatReconciliation_==='undefined')err('NOT_READY','Vain omistajan tuotannon maksuperusteen valmiustarkistus');
      return BillingCashVatReconciliation_.productionPreflight(cashPolicy(),settings('accounting_cash_preflight_v1'),day);
    }
    if(['accounting.cashVatMonthlyReconciliation','accounting.reviewCashVatMonth'].includes(m)){
      if(!cashMonthlyEnabled())err('NOT_READY','Vain omistajan luvitettu kuukausittainen TEST-täsmäytys');
      const approve=m==='accounting.reviewCashVatMonth';
      require(Object.keys(p).every(k=>['period_id',...(approve?['fingerprint','confirm_review','review_reason']:[])].includes(k)));
      const policy=cashPolicy();
      const packet=BillingCashVatReconciliation_.build({t,policy,period_id:p.period_id,today:day,hash:e.hash,
        verifySale:(invoice,asOf)=>{const {projection,eventHashes,exceptionMeta}=cashInvoiceProjection(asOf,invoice);return BillingCashVatJournal_.make(policy,projection,invoice,eventHashes,x=>e.hash(canonical(x)),exceptionMeta);},
        verifyPurchase:(purchase,asOf)=>BillingCashVatPurchases_.monthlyProposals(t,e,purchase,policy,asOf,day),
        verifyBank:pm=>verifiedBank(pm),verifyCutover:(row,invoice)=>{
          const r=exceptionEvidenceVerified(row,invoice),normalized=BillingCashVatExceptions_.normalize(r.payload_json,invoice,policy,day);
          require(canonical(normalized)===canonical(r.payload_json),'Siirtymätositteen sisältö ei täsmää');
          require(!t.PaymentAllocations.some(a=>a.invoice_id===invoice.invoice_id&&must('Payments',a.payment_id).booking_date<policy.transition_date)&&
            !t.CreditNotes.some(l=>l.original_invoice_id===invoice.invoice_id&&must('Invoices',l.credit_invoice_id).state==='ISSUED'&&must('Invoices',l.credit_invoice_id).issue_date<policy.transition_date),'Vanhan erän avoin saldo ei täsmää');
          return r;
        },
        verifyIntake:typeof BillingPurchaseIntake_!=='undefined'?row=>BillingPurchaseIntake_.validate(t,e,row,day):null,
        verifyOpening:cashOpeningEnabled()?asOf=>BillingCashVatOpening_.monthlyOpening(t,e,policy,asOf,day):null});
      const prior=t.CashVatReviewPackets.find(x=>x.period_id===packet.period_id);
      if(prior){
        const {fingerprint,...body}=prior.packet_json;
        if(prior.status!=='REVIEWED_TEST'||prior.fingerprint!==fingerprint||e.hash(canonical(body))!==fingerprint)err('CONFLICT','Aiemman TEST-kuukausipaketin tarkiste ei täsmää');
      }
      if(!approve)return {packet,reviewed_packet:prior?{packet_id:prior.packet_id,fingerprint:prior.fingerprint,reviewed_at:prior.reviewed_at,review_matches_current:prior.fingerprint===packet.fingerprint}:null};
      require(p.confirm_review===true,'Omistajan TEST-kuukausitarkastus puuttuu');const reason=string(p.review_reason,500);
      if(p.fingerprint!==packet.fingerprint)err('CONFLICT','Kuukausipaketti on muuttunut');
      if(prior){if(prior.fingerprint!==packet.fingerprint)err('CONFLICT','Tarkastettu kuukausi on muuttunut; vaatii erillisen sovituksen');return commit(null,{packet:copy(prior),duplicate:true});}
      require(packet.review_status==='READY_FOR_OWNER_REVIEW'&&packet.blocker_count===0,'Kuukausitäsmäytyksen esteet on ratkaistava ja kaudet lukittava');
      const row={packet_id:e.uuid(),period_id:packet.period_id,fingerprint:packet.fingerprint,packet_json:packet,status:'REVIEWED_TEST',reviewed_by:actor,reviewed_at:now,review_reason:reason};
      t.CashVatReviewPackets.push(row);receiptAudit('cash_vat_month',row.packet_id,'REVIEW_MONTH_TEST',null,null,'OWNER_REVIEWED_TEST');
      return commit(null,{packet:copy(row),duplicate:false});
    }
    const i=must('Invoices',p.invoice_id);
    function exceptionEvidenceVerified(row,invoice=i){
      const i=invoice;
      const payload=row.payload_json,body={invoice_id:row.invoice_id,source_hash:row.source_hash,payload,recorded_by:row.recorded_by,recorded_at:row.recorded_at,review_reason:row.review_reason};
      require(row.invoice_id===i.invoice_id&&row.source_hash===i.immutable_hash&&row.fingerprint===e.hash(canonical(body))&&row.evidence_kind===payload.kind&&row.document_ref===payload.document_ref&&row.document_hash===payload.document_hash&&row.event_date===payload.date&&row.source===(payload.source??null)&&row.external_account_key===(payload.external_account_key??null)&&row.external_transaction_id===(payload.external_transaction_id??null),'Poikkeustositteen muuttumaton lähde ei täsmää');
      return row;
    }
    function cashInvoiceProjection(asOf,invoice=i){
      const i=invoice;
      const policy=cashPreviewGate();
      require(i.kind==='INVOICE'&&i.state==='ISSUED','Vain alkuperäisen vahvistetun laskun esikatselu');
      const checkSource=inv=>{
        require(inv.state==='ISSUED'&&inv.currency==='EUR'&&inv.seller_snapshot_json?.country==='FI'&&inv.buyer_snapshot_json?.country==='FI'&&rowsFor(inv).length&&rowsFor(inv).every(r=>r.tax_code==='FI_STANDARD'&&r.vat_bps===2550),'Vain tavallinen kotimaan lasku');
        if(!inv.immutable_hash||invoiceDigest(inv)!==inv.immutable_hash)err('CONFLICT','Laskun muuttumaton sisältö ei täsmää');
        const total=totals(rowsFor(inv));require(['net_cents','vat_cents','gross_cents'].every(k=>total[k]===inv[k]),'Laskun summat eivät täsmää');
      };
      checkSource(i);
      require(!rowsFor(i).some(r=>r.subscription_id||r.period_start||r.period_end_exclusive),'Kausipalvelun suoritusajankohta vaatii erilliskäsittelyn');
      const performance=date(i.service_through??i.service_from),transition=performance>=date(policy.transition_date)?'POST_CUTOVER':'LEGACY_ALREADY_REPORTED';
      const evidence=(t.CashVatExceptionEvidence||[]).filter(r=>r.invoice_id===i.invoice_id).map(r=>exceptionEvidenceVerified(r,i));
      if(evidence.length&&!cashExceptionEnabled())err('NOT_READY','Kirjattujen poikkeustodisteiden TEST-portti on suljettu');
      const cutover=evidence.find(r=>r.evidence_kind==='CUTOVER');
      if(cutover)require(transition==='LEGACY_ALREADY_REPORTED','Siirtymätosite ei vastaa laskun päivää');
      const source={source_id:i.invoice_id,kind:'SALE',currency:'EUR',domestic:true,ordinary:true,tax_code:'FI_STANDARD',vat_bps:2550,
        performance_date:performance,gross_cents:i.gross_cents,vat_cents:i.vat_cents,tax_row_count:rowsFor(i).length,transition,
        ...(transition==='LEGACY_ALREADY_REPORTED'?{cutover_review:cutover?{...cutover.payload_json,evidence_id:cutover.evidence_id,approved:true}:policy.legacy_openings?.[i.invoice_id]}:{})};
      const candidates=[],eventHashes={},exceptionMeta={};
      for(const a of t.PaymentAllocations.filter(x=>x.invoice_id===i.invoice_id)){
        const pm=must('Payments',a.payment_id);
        require(['POSTED','REVERSED'].includes(pm.status)&&pm.currency==='EUR'&&['SYNTHETIC','MANUAL_TEST','BANK_TEST'].includes(pm.source),'Vain eristetty testimaksu');
        eventHashes['allocation:'+a.allocation_id]=e.hash(canonical({allocation:a,payment:cashPaymentEvidence(pm)}));
        const reversing=a.amount_cents<0;
        require(reversing===!!a.reverses_allocation_id,'Maksun oikaisulähde puuttuu');
        candidates.push({event_id:'allocation:'+a.allocation_id,type:reversing?'REVERSAL':'PAYMENT',date:date(pm.booking_date),recorded_at:a.created_at,
          payment_id:pm.payment_id,allocation_id:a.allocation_id,reference:pm.reference??null,gross_cents:Math.abs(a.amount_cents),
          evidence_id:a.allocation_id,approved:true,reason:'Synthetic posted payment allocation',
          ...(reversing?{reverses_event_id:'allocation:'+a.reverses_allocation_id}:{})});
      }
      for(const link of t.CreditNotes.filter(x=>x.original_invoice_id===i.invoice_id)){
        const c=must('Invoices',link.credit_invoice_id);if(c.state!=='ISSUED')continue;checkSource(c);
        require(c.kind==='CREDIT'&&c.account_id===i.account_id,'Hyvityksen lähde ei täsmää');
        const allocation=policy.credit_allocations?.[c.invoice_id];
        eventHashes['credit:'+c.invoice_id]=e.hash(canonical({credit_hash:c.immutable_hash,link}));
        candidates.push({event_id:'credit:'+c.invoice_id,type:'CREDIT',date:date(c.issue_date),recorded_at:c.issued_at,
          gross_cents:-c.gross_cents,vat_cents:-c.vat_cents,evidence_id:c.invoice_id,approved:true,reason:'Synthetic issued credit',
          ...(allocation?{allocation:copy(allocation)}:{})});
      }
      for(const row of evidence){
        if(row.evidence_kind==='CUTOVER')continue;
        const ev=BillingCashVatExceptions_.event(row);
        eventHashes[ev.event_id]=row.fingerprint;exceptionMeta[ev.event_id]=row.payload_json;
        candidates.push({...ev,recorded_at:row.recorded_at});
      }
      // Date comes from the source allocation/credit or reviewed immutable evidence; never a browser VAT date.
      // Same-day simultaneous mixed types require a verified synthetic ordering
      // (e.g. importer and credit-note timestamps in tests may be identical).
      candidates.sort((a,b)=>a.date.localeCompare(b.date)||String(a.recorded_at).localeCompare(String(b.recorded_at))||
        ((policy.event_sequence?.[a.event_id]??0)-(policy.event_sequence?.[b.event_id]??0))||a.event_id.localeCompare(b.event_id));
      for(let n=1;n<candidates.length;n++){
        const a=candidates[n-1],b=candidates[n];
        if(a.date===b.date&&a.recorded_at===b.recorded_at&&a.type!==b.type)require(Number.isSafeInteger(policy.event_sequence?.[a.event_id])&&Number.isSafeInteger(policy.event_sequence?.[b.event_id])&&policy.event_sequence[a.event_id]!==policy.event_sequence[b.event_id],'Saman päivän lähdetapahtumien järjestys vaatii tarkistuksen');
      }
      const events=candidates.map(({recorded_at,...event},sequence)=>({...event,sequence}));
      const projection=BillingCashVat_.preview(policy,source,events,asOf);
      if(candidates.some(x=>x.payment_id&&must('Payments',x.payment_id).booking_date!==must('Payments',x.payment_id).value_date))projection.warnings.push('BOOKING_VALUE_DATE_REVIEW');
      return {projection,eventHashes,exceptionMeta};
    }
    if(['accounting.recordCashVatException','accounting.cashVatExceptionEvidence'].includes(m)){
      if(!cashExceptionEnabled())err('NOT_READY','Vain omistajan luvitettu TEST-poikkeustosite');
      const write=m==='accounting.recordCashVatException';
      require(Object.keys(p).every(k=>['invoice_id',...(write?['evidence','confirm_review','review_reason']:[])].includes(k)));
      require(i.kind==='INVOICE'&&i.state==='ISSUED','Vain alkuperäisen vahvistetun laskun tositteet');
      const existing=t.CashVatExceptionEvidence.filter(r=>r.invoice_id===i.invoice_id).map(r=>exceptionEvidenceVerified(r,i));
      if(!write)return {test_only:true,evidence:copy(existing),production_posting:false};
      require(p.confirm_review===true,'Kirjanpitäjän vahvistus puuttuu');
      const policy=cashPolicy(),reason=string(p.review_reason,500),payload=BillingCashVatExceptions_.normalize(p.evidence,i,policy,day);
      const fingerprint=e.hash(canonical({invoice_id:i.invoice_id,source_hash:i.immutable_hash,payload,recorded_by:actor,recorded_at:now,review_reason:reason}));
      const old=t.CashVatExceptionEvidence.find(r=>r.document_ref===payload.document_ref||r.document_hash===payload.document_hash);
      if(old){if(canonical(old.payload_json)!==canonical(payload)||old.invoice_id!==i.invoice_id||old.review_reason!==reason)err('CONFLICT','Tositetunnus on jo käytössä eri sisällöllä');return commit(i.invoice_id,{evidence:copy(exceptionEvidenceVerified(old)),duplicate:true});}
      if(payload.kind==='CUTOVER'){
        require(!existing.some(r=>r.evidence_kind==='CUTOVER'),'Siirtymätosite on jo vahvistettu');
        const priorPayments=t.PaymentAllocations.filter(a=>a.invoice_id===i.invoice_id).some(a=>must('Payments',a.payment_id).booking_date<policy.transition_date);
        const priorCredits=t.CreditNotes.filter(x=>x.original_invoice_id===i.invoice_id).some(x=>{const c=must('Invoices',x.credit_invoice_id);return c.state==='ISSUED'&&c.issue_date<policy.transition_date;});
        require(!priorPayments&&!priorCredits,'Osittain avoin vanha erä vaatii erillistä siirtymäsovitusta');
      }else{require(date(i.service_through??i.service_from)>=date(policy.transition_date),'Vanha erä vaatii erillisen siirtymäsovituksen');require(!(t.JournalEntries||[]).some(x=>x.source_invoice_id===i.invoice_id||x.original_invoice_id===i.invoice_id),'Lasku on jo kirjattu toisella perusteella');}
      if(payload.external_transaction_id){
        require(!(t.CashVatOpeningSettlements||[]).some(x=>x.external_account_key&&String(x.external_account_key).toUpperCase()===payload.external_account_key.toUpperCase()&&String(x.external_transaction_id).toUpperCase()===payload.external_transaction_id.toUpperCase())&&!(t.CashPurchaseIntakeBank||[]).some(x=>String(x.external_account_key).toUpperCase()===payload.external_account_key.toUpperCase()&&String(x.external_transaction_id).toUpperCase()===payload.external_transaction_id.toUpperCase())&&![...t.Payments,...t.CashVatExceptionEvidence,...(t.CashVatPurchaseEvents||[])].some(x=>x.source===payload.source&&x.external_account_key===payload.external_account_key&&x.external_transaction_id===payload.external_transaction_id),'Pankkitapahtuma on jo toisessa tositteessa');
        const bank=string(policy.journal_bank_accounts?.[payload.external_account_key],120),chart=BillingCashVatJournal_.chart(policy);
        require(!Object.values(chart.accounts).includes(bank)&&policy.journal_chart_accounts.some(x=>x.code===bank&&x.active!==false),'Poikkeuksen pankkitili vaatii vahvistetun TEST-kartan');
      }
      const row={evidence_id:e.uuid(),invoice_id:i.invoice_id,source_hash:i.immutable_hash,evidence_kind:payload.kind,event_date:payload.date,
        document_ref:payload.document_ref,document_hash:payload.document_hash,source:payload.source??null,external_account_key:payload.external_account_key??null,
        external_transaction_id:payload.external_transaction_id??null,payload_json:payload,fingerprint,recorded_by:actor,recorded_at:now,review_reason:reason};
      t.CashVatExceptionEvidence.push(row);
      const {projection,eventHashes,exceptionMeta}=cashInvoiceProjection(day);
      if(payload.kind!=='CUTOVER'){
        const proposed=BillingCashVatJournal_.make(policy,projection,i,eventHashes,x=>e.hash(canonical(x)),exceptionMeta),posted=t.CashVatEntries.filter(x=>x.source_invoice_id===i.invoice_id);
        if(posted.some((r,n)=>!proposed[n]||r.source_key!==proposed[n].source_key||r.fingerprint!==proposed[n].fingerprint||canonical(r.proposal_json)!==canonical(proposed[n])))err('CONFLICT','Poikkeustosite muuttaisi aiempaa kirjausta');
      }
      receiptAudit('cash_vat_evidence',row.evidence_id,'RECORD_TEST_EVIDENCE',null,null,'ACCOUNTANT_REVIEWED');
      return commit(i.invoice_id,{evidence:copy(row),duplicate:false});
    }
    if(m==='accounting.cashVatInvoicePreview'){
      require(Object.keys(p).every(k=>['invoice_id','as_of'].includes(k)));
      return cashInvoiceProjection(p.as_of).projection;
    }
    if(['accounting.cashVatEventProposals','accounting.approveCashVatEvent','accounting.cashVatTestJournal'].includes(m)){
      if(!cashPostingEnabled())err('NOT_READY','Vain omistajan luvitettu TEST-kirjaus');
      const approve=m==='accounting.approveCashVatEvent',policy=cashPolicy();
      require(Object.keys(p).every(k=>['invoice_id','as_of',...(approve?['source_key','fingerprint','confirm_post','review_reason']:[])].includes(k)));
      const asOf=date(p.as_of??day);require(asOf<=day,'Tulevaa tapahtumaa ei voi kirjata');
      const {projection,eventHashes,exceptionMeta}=cashInvoiceProjection(asOf);
      require(i.service_from===i.issue_date,'Monipäiväinen palvelu vaatii erilliskäsittelyn');
      require(!projection.warnings.includes('BOOKING_VALUE_DATE_REVIEW'),'Maksun kirjaus- ja arvopäivä vaativat tarkistuksen');
      const proposals=BillingCashVatJournal_.make(policy,projection,i,eventHashes,x=>e.hash(canonical(x)),exceptionMeta);
      const rows=t.CashVatEntries.filter(x=>x.source_invoice_id===i.invoice_id);
      // Original invoice-basis journal and cash journal are mutually exclusive.
      require(!(t.JournalEntries||[]).some(x=>x.source_invoice_id===i.invoice_id||x.original_invoice_id===i.invoice_id),'Lasku on jo kirjattu toisella perusteella');
      require(rows.length<=proposals.length,'Aiempi kirjaus puuttuu esikatselusta');
      for(let n=0;n<rows.length;n++){
        const row=rows[n],proposal=proposals[n];
        if(row.status!=='POSTED_TEST'||row.source_key!==proposal.source_key||row.fingerprint!==proposal.fingerprint||canonical(row.proposal_json)!==canonical(proposal))err('CONFLICT','Aiemman kirjauksen lähde tai järjestys on muuttunut');
      }
      const periods=policy.journal_periods;
      require(Array.isArray(periods)&&periods.length&&new Set(periods.map(x=>x.period_id)).size===periods.length&&periods.every(x=>/^\d{4}-(0[1-9]|1[0-2])$/.test(x.period_id)&&['OPEN','LOCKED'].includes(x.status)),'TEST-kaudet puuttuvat');
      const bankReady=q=>{if(policy.journal_bank_required!==true||!['PAYMENT','REVERSAL'].includes(q.entry_type))return true;if(!cashBankEnabled())return false;const a=must('PaymentAllocations',q.event_id.slice('allocation:'.length));return !!verifiedBank(must('Payments',a.payment_id));};
      const open=q=>bankReady(q)&&periods.some(x=>x.period_id===q.vat_period_id&&x.status==='OPEN')&&(q.accounting_date.slice(0,4)===String(policy.eligibility_year)||policy.journal_cross_year_reviewed?.includes(q.accounting_date.slice(0,4))===true);
      const balance=(rs,role)=>rs.flatMap(x=>x.proposal_json.lines).filter(l=>l.role===role).reduce((n,l)=>safe(n+l.credit_cents-l.debit_cents),0);
      if(rows.length){
        const prev=rows.at(-1).proposal_json;
        if(balance(rows,'output_vat')!==prev.reportable_vat_after_cents||balance(rows,'deferred_output_vat')!==prev.deferred_vat_after_cents)err('CONFLICT','Kirjatut ALV-saldot eivät täsmää');
      }
      if(m==='accounting.cashVatEventProposals')return {test_only:true,proposals:proposals.map((q,n)=>({...q,status:n<rows.length?'POSTED_TEST':'PROPOSED',review_required:n>=rows.length,can_approve:n===rows.length&&open(q)&&openingPosted()}))};
      if(m==='accounting.cashVatTestJournal'){
        const ids=[...new Set(rows.map(r=>r.vat_period_id))].sort();
        return {test_only:true,scope:'POSTED_TEST_CASH_SALES_ONLY',official_vat_return:false,entries:copy(rows),
          output_vat_cents:balance(rows,'output_vat'),deferred_output_vat_cents:balance(rows,'deferred_output_vat'),
          receivables_net_debit_cents:-balance(rows,'receivables'),net_sales_cents:balance(rows,'sales_income'),
          bank_clearing_net_debit_cents:-balance(rows,'bank_clearing'),bad_debt_expense_net_debit_cents:-balance(rows,'bad_debt_expense'),exception_bank_net_debit_cents:-balance(rows,'bank'),
          periods:ids.map(period_id=>({period_id,output_vat_cents:balance(rows.filter(r=>r.vat_period_id===period_id),'output_vat')}))};
      }
      require(p.confirm_post===true,'Kirjanpitäjän vahvistus puuttuu');
      const reason=string(p.review_reason,500),proposal=proposals.find(q=>q.source_key===p.source_key);
      if(!proposal||proposal.fingerprint!==p.fingerprint)err('CONFLICT','Tiliöintiehdotus on muuttunut');
      const existing=rows.find(x=>x.source_key===proposal.source_key);
      if(existing)return commit(i.invoice_id,{journal:copy(existing),duplicate:true});
      require(proposals[rows.length]===proposal&&open(proposal)&&openingPosted(),'Kirjaa ensin avaustase ja aiemmat tapahtumat avoimelle kaudelle');
      const entry={entry_id:e.uuid(),source_key:proposal.source_key,source_invoice_id:i.invoice_id,source_hash:i.immutable_hash,event_id:proposal.event_id,
        entry_type:proposal.entry_type,accounting_date:proposal.accounting_date,vat_period_id:proposal.vat_period_id,status:'POSTED_TEST',fingerprint:proposal.fingerprint,
        proposal_json:proposal,approved_by:actor,approved_at:now,review_reason:reason,total_debit_cents:proposal.total_debit_cents,total_credit_cents:proposal.total_credit_cents};
      t.CashVatEntries.push(entry);receiptAudit('cash_vat',entry.entry_id,'POST_CASH_TEST',null,null,'ACCOUNTANT_APPROVED');
      return commit(i.invoice_id,{journal:copy(entry),duplicate:false});
    }
    function salesProposal(){
      // Derived preview only. Never write ledger, operations, counters or audit rows here.
      // Fiscal periods and account mapping are trusted configuration, not browser inputs.
      require(Object.keys(p).every(k=>['invoice_id','accounting_date','period_id','vat_date','vat_period_id',...(m==='accounting.approveSalesProposal'?['fingerprint','confirm_post','review_reason']:[])].includes(k)),'Tuntematon tiliöintikenttä');
      if(i.state!=='ISSUED')err('CONFLICT','Vain vahvistetusta laskusta voi tehdä tiliöintiehdotuksen');
      const {chart,fiscal,accounts,periods,vatPeriods,explicitVat}=journalConfig();
      const periodId=string(p.period_id,100),accountingDate=date(p.accounting_date);
      selectedPeriod(periods,periodId,accountingDate);
      let vatDate=null,vatPeriodId=null;
      if(explicitVat){
        vatDate=date(p.vat_date);vatPeriodId=string(p.vat_period_id,100);selectedPeriod(vatPeriods,vatPeriodId,vatDate);
      }else require(p.vat_date==null&&p.vat_period_id==null,'ALV-kaudet eivät ole käytössä');
      if(prod){
        let start;try{start=date(e.earliestIssueDate);}catch(_){err('CONFIG_MISMATCH','Tuotannon ensimmäinen sallittu laskupäivä on määriteltävä');}
        require(start>='2027-01-01'&&day>=start&&date(i.issue_date)>=start&&accountingDate>=start&&vatDate>=start&&accountingDate<=day&&vatDate<=day,'Kirjauspäivä tai ALV-päivä ei ole hyväksytyllä tuotantoajalla');
      }
      const verified=inv=>{
        require(inv.state==='ISSUED'&&['INVOICE','CREDIT'].includes(inv.kind)&&inv.currency==='EUR'&&inv.seller_snapshot_json?.country==='FI'&&inv.buyer_snapshot_json?.country==='FI','Vain vahvistettu kotimaan eurolasku');
        if(!inv.immutable_hash||invoiceDigest(inv)!==inv.immutable_hash)err('CONFLICT','Laskun muuttumattoman sisällön tarkiste ei täsmää');
        const sign=inv.kind==='CREDIT'?-1:1,rs=rowsFor(inv);
        require(rs.length>0&&rs.every(r=>r.tax_code==='FI_STANDARD'&&r.vat_bps===2550),'Vain tavallisen kotimaan 25,5 % verokannan laskut tässä vaiheessa');
        for(const r of rs){const expected=money(r,sign);require(Object.keys(expected).every(k=>expected[k]===r[k]),'Laskurivin rahamäärä ei täsmää');}
        const total=totals(rs);
        require(['net_cents','vat_cents','gross_cents'].every(k=>total[k]===inv[k])&&sign*total.gross_cents>0,'Laskun summa ei täsmää tai on nolla');
        return total;
      };
      const total=verified(i);
      let original=null;
      if(i.kind==='CREDIT'){
        const link=must('CreditNotes',i.invoice_id),orig=must('Invoices',link.original_invoice_id);
        require(orig.kind==='INVOICE'&&orig.account_id===i.account_id,'Hyvityksen alkuperäinen lasku ei täsmää');
        verified(orig);creditLimit(i);
        require(rowsFor(i).every(r=>rowsFor(orig).some(o=>o.row_id===r.original_row_id&&o.tax_code===r.tax_code&&o.vat_bps===r.vat_bps)),'Hyvitysrivin alkuperäinen rivi puuttuu');
        original={invoice_id:orig.invoice_id,invoice_number:orig.invoice_number,immutable_hash:orig.immutable_hash};
      }
      const issue=date(i.issue_date),serviceFrom=date(i.service_from),serviceThrough=date(i.service_through??serviceFrom);
      const reasons=[];
      if(accountingDate!==issue||[serviceFrom,serviceThrough].some(d=>d.slice(0,7)!==accountingDate.slice(0,7)))reasons.push('CHECK_RECOGNITION_AND_VAT_PERIOD');
      if(explicitVat&&(vatDate!==issue||[serviceFrom,serviceThrough].some(d=>d.slice(0,7)!==vatDate.slice(0,7))))reasons.push('CHECK_VAT_PERIOD');
      if(original)reasons.push('CHECK_ORIGINAL_POSTING_ACCOUNTS_AND_PERIOD');
      const signed=[total.gross_cents,-total.net_cents,-total.vat_cents];
      const lines=['receivables','sales_income','output_vat'].map((role,n)=>({role,account_code:accounts[n],debit_cents:Math.max(signed[n],0),credit_cents:Math.max(-signed[n],0)})).filter(l=>l.debit_cents||l.credit_cents);
      const debit=sum(lines,'debit_cents'),credit=sum(lines,'credit_cents');
      require(debit===credit,'Tiliöinti ei täsmää');
      const proposal={schema_version:1,status:'PROPOSED',approval_required:true,ledger_posted:false,review_reasons:reasons,
        source_key:'sales_invoice:'+i.invoice_id,source:{invoice_id:i.invoice_id,invoice_number:i.invoice_number,immutable_hash:i.immutable_hash,kind:i.kind,original_invoice:original},
        fiscal_year_id:fiscal,chart_id:chart,period_id:periodId,accounting_date:accountingDate,invoice_date:issue,
        ...(explicitVat?{vat_date:vatDate,vat_period_id:vatPeriodId}:{}),
        service_from:serviceFrom,service_through:serviceThrough,currency:'EUR',lines,total_debit_cents:debit,total_credit_cents:credit};
      return {...proposal,fingerprint:e.hash(canonical(proposal))};
    }
    if(m==='accounting.salesProposal')return salesProposal();
    if(m==='accounting.approveSalesProposal'){
      if(!journalEnabled())err('NOT_READY','Kirjanpitokirjauksia ei ole otettu käyttöön');
      require(p.confirm_post===true,'Kirjanpitäjän vahvistus puuttuu');
      const reason=string(p.review_reason,500),proposal=salesProposal();
      require(!(t.CashVatEntries||[]).some(x=>x.source_invoice_id===i.invoice_id||x.source_invoice_id===proposal.source.original_invoice?.invoice_id),'Lasku on jo kirjattu maksuperusteisena');
      if(proposal.fingerprint!==p.fingerprint)err('CONFLICT','Tiliöintiehdotus on muuttunut');
      const existing=t.JournalEntries.find(x=>x.source_key===proposal.source_key);
      if(existing){
        if(existing.status!==journalStatus||existing.proposal_fingerprint!==proposal.fingerprint)err('CONFLICT','Lasku on jo kirjattu; käytä oikaisutositetta');
        journalEntryVerified(existing);
        return commit(i.invoice_id,{journal:copy(existing),duplicate:true});
      }
      if(proposal.source.original_invoice){
        const original=t.JournalEntries.find(x=>x.source_invoice_id===proposal.source.original_invoice.invoice_id);
        require(original&&original.status===journalStatus&&original.source_hash===proposal.source.original_invoice.immutable_hash,'Kirjaa alkuperäinen lasku ensin');
        journalEntryVerified(original);
        const prior=Object.fromEntries(original.proposal_json.lines.map(l=>[l.role,l.account_code]));
        const current=Object.fromEntries(proposal.lines.map(l=>[l.role,l.account_code]));
        require(Object.entries(current).every(([role,code])=>prior[role]===code),'Alkuperäisen tilit muuttuneet; oikaisu vaatii erillisen käsittelyn');
      }
      const journal={journal_id:e.uuid(),source_key:proposal.source_key,source_invoice_id:i.invoice_id,source_hash:i.immutable_hash,
        original_invoice_id:proposal.source.original_invoice?.invoice_id??null,
        accounting_date:proposal.accounting_date,period_id:proposal.period_id,fiscal_year_id:proposal.fiscal_year_id,
        proposal_fingerprint:proposal.fingerprint,proposal_json:proposal,status:journalStatus,approved_by:actor,approved_at:now,
        review_reason:reason,total_debit_cents:proposal.total_debit_cents,total_credit_cents:proposal.total_credit_cents};
      t.JournalEntries.push(journal);receiptAudit('journal',journal.journal_id,prod?'POST':'POST_TEST',null,null,'ACCOUNTANT_APPROVED');
      return commit(i.invoice_id,{journal:copy(journal),duplicate:false});
    }
    function creditLimit(invoice){
      if(invoice.kind!=='CREDIT')return;
      const link=must('CreditNotes',invoice.invoice_id),orig=must('Invoices',link.original_invoice_id);
      require(orig.state==='ISSUED'&&orig.kind==='INVOICE'&&orig.account_id===invoice.account_id);
      const active=t.CreditNotes.filter(c=>c.original_invoice_id===orig.invoice_id).map(c=>must('Invoices',c.credit_invoice_id)).filter(c=>c.invoice_id===invoice.invoice_id||['ISSUED','ISSUING'].includes(c.state));
      for(const o of rowsFor(orig)){
        const rs=active.flatMap(rowsFor).filter(r=>r.original_row_id===o.row_id);
        for(const k of ['net_cents','vat_cents','gross_cents'])require(-sum(rs,k)<=o[k],'Hyvitys ylittää alkuperäisen rivin jäljellä olevan summan');
      }
    }
    const validate=()=>{links(i);seller(i.seller_snapshot_json);party(i.buyer_snapshot_json);date(i.service_from);date(i.service_through??i.service_from);require(!i.service_through||i.service_through>=i.service_from);date(i.due_date);require(i.due_date>=day||i.kind==='CREDIT','Eräpäivä on menneisyydessä');require(rowsFor(i).length>0);for(const r of rowsFor(i)){if(r.subscription_id){const sub=must('Subscriptions',r.subscription_id),contract=must('Contracts',sub.contract_id);require(contract.account_id===i.account_id&&BillingSubscriptions_.validPeriod(sub,contract,r.period_start,r.period_end_exclusive),'Laskutuskausi tai sopimus ei ole voimassa');require(i.service_from===r.period_start&&i.service_through===addDays(r.period_end_exclusive,-1),'Palvelupäivien on vastattava laskutuskautta');}tax(r);const a=money(r,i.kind==='CREDIT'?-1:1);for(const k of Object.keys(a))require(a[k]===r[k],'Rivisumma ei täsmää');}creditLimit(i);};
    const digest=()=>invoiceDigest(i);
    if(m==='invoices.get'){const out=result(i),credit_links=t.CreditNotes.filter(c=>c.original_invoice_id===i.invoice_id||c.credit_invoice_id===i.invoice_id);return {...out,credit_links,dispatches:t.Dispatches.filter(d=>d.invoice_id===i.invoice_id),balance:outstanding(i)};}
    if(m==='invoices.reminderCheck'){
      const b=outstanding(i);
      const reason=b==null?'NOT_ISSUED':b<=0?'NO_BALANCE':i.dispute_state==='DISPUTED'?'DISPUTED':!i.due_date||i.due_date>=day?'NOT_OVERDUE':null;
      return {eligible:reason===null,reason,balance:b,as_of:day,simulated:true,delivery_count:0};
    }
    if(m==='invoices.preview'){if(i.version!==p.expected_version)err('CONFLICT','Versio muuttunut');let validation=[];if(i.state==='DRAFT'){try{validate();}catch(e){validation=[{code:e.billingCode||'INTERNAL',message:e.billingCode?e.message:'Virhe'}];}}return {snapshot:result(i),totals:totals(rowsFor(i)),draft_label:i.state==='DRAFT'?'LUONNOS':null,validation};}
    if(m==='invoices.updateDraft'){version(i);patch(i,p.patch||{});links(i);if(rowsFor(i).some(r=>r.subscription_id))require(p.rows==null,'Kausilaskun rivejä ei voi vaihtaa');if(i.kind==='CREDIT'){require(p.rows==null,'Hyvitysrivit lukittu; luo uusi luonnos');require(!Object.keys(p.patch||{}).some(k=>k!=='due_date'),'Hyvityksen tiedot tulevat alkuperäisestä laskusta');}const rs=p.rows==null?rowsFor(i):makeRows(i,p.rows);i.version++;i.updated_at=now;setRows(i,rs);audit(i,'UPDATE',i.version-1,i.version);return commit(i.invoice_id,result(i));}
    if(m==='invoices.abandonDraft'){version(i);string(p.reason);i.state='ABANDONED';i.version++;i.updated_at=now;save('Invoices',i);audit(i,'ABANDON',i.version-1,i.version,'USER_REQUEST');return commit(i.invoice_id,result(i));}
    if(m==='invoices.setDispute'){version(i,['ISSUED']);require(['DISPUTED','RESOLVED'].includes(p.dispute_state));string(p.reason);i.dispute_state=p.dispute_state;i.version++;i.updated_at=now;save('Invoices',i);audit(i,'DISPUTE',i.version-1,i.version,p.dispute_state);return commit(i.invoice_id,result(i));}
    if(m==='invoices.issue'){
      if(!old){
        if(prod){
          let start;try{start=date(e.earliestIssueDate);}catch(_){err('CONFIG_MISMATCH','Tuotannon ensimmäinen sallittu laskupäivä on määriteltävä');}
          if(day<start)err('NOT_READY','Vahvistaminen sallitaan aikaisintaan '+start+' (Suomen aika)');
        }
        version(i);validate();
        const seq=integer(settings('next_invoice_number'),100,prod?999999999999999:999999999), prefix=string(settings('invoice_prefix'),20);
        require(prod?/^SP-[A-Z0-9]{0,8}$/.test(prefix):prefix.startsWith('TEST-'),'Laskunumerosarja ei täsmää ympäristöön');
        const number=prefix+seq, ref=reference(String(seq));if(t.Invoices.some(x=>x.invoice_number===number||x.reference===ref)||t.Operations.some(o=>o.reserved_number===number))err('DUPLICATE','Laskunumero on jo varattu');
        const setting=must('Settings','next_invoice_number');setting.value_json=seq+1;setting.version++;setting.updated_at=now;setting.updated_by=actor;
        Object.assign(i,totals(rowsFor(i)),{state:'ISSUING',invoice_number:number,reference:ref,issue_date:day,issued_at:now,issued_by:actor,updated_at:now,version:i.version+1});i.immutable_hash=digest();
        require(JSON.stringify(result(i)).length<=47500,'Laskun koko ylittää tallennusrajan');
        save('Invoices',i);operation('RESERVED',i.invoice_id,number,null);audit(i,'RESERVE',i.version-1,i.version);
        // Durable atomic number reservation; retry with the SAME request ID after a timeout.
        e.commit(t);
      }
      require(i.state==='ISSUING'&&(!old||old.entity_id===i.invoice_id&&old.reserved_number===i.invoice_number));if(i.immutable_hash!==digest())err('UNKNOWN_OUTCOME','Varattu lasku ei täsmää');
      i.state='ISSUED';i.updated_at=now;save('Invoices',i);audit(i,'ISSUE',i.version,i.version);return commit(i.invoice_id,result(i),i.invoice_number);
    }
    err('NOT_READY','Toiminto ei ole vielä käytössä');
  }
  return {serve,money,totals,reference,canonical,invoiceTemplate,defaultInvoiceTemplate};
})();
