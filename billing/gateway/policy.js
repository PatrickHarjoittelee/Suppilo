// Shared by the Node gateway and the separate API-executable TEST script.
// Copy this exact file as GatewayPolicy.gs in the dedicated synthetic project.
const BillingGatewayPolicy_ = (() => {
  const READ = Object.freeze([
    'accounts.get','accounts.search','account.summary','reskontra.summary','products.list',
    'invoices.list','invoices.get','invoices.preview','invoices.reminderCheck',
    'operations.get',
    'accounting.journalConfig','accounting.salesProposal','accounting.journalList','accounting.salesJournalSummary',
    'accounting.cashVatPreview','accounting.cashVatInvoicePreview','accounting.cashVatEventProposals','accounting.cashVatTestJournal',
    'accounting.cashVatBankProposal','accounting.cashVatBankReconciliation','accounting.cashVatExceptionEvidence',
    'accounting.purchaseIntakeList','accounting.purchaseIntakeGet','accounting.cashVatPurchaseList',
    'accounting.cashVatPurchaseProposals','accounting.cashVatPurchaseJournal',
    'accounting.cashVatMonthlyReconciliation','accounting.cashVatProductionPreflight',
    'accounting.cashVatOpeningProposal','accounting.cashVatOpeningStatus','accounting.cashVatOpeningSettlementProposals'
  ]);
  const SALES_WRITES = Object.freeze([
    'products.save','invoices.createDraft','invoices.updateDraft','invoices.issue',
    'invoices.creditDraft','invoices.abandonDraft','invoices.setDispute'
  ]);
  const WRITES = Object.freeze([...SALES_WRITES,'operations.cancelUnseen']);
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const ACCOUNT = 'ID99990001';
  const BUYER = Object.freeze({name:'Synteettinen Asiakas Oy',tax_id:'TEST-ONLY',address:'Testikatu 1',postal_code:'00000',city:'Testikaupunki',country:'FI'});
  const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const own = (x,k) => Object.prototype.hasOwnProperty.call(x,k);
  const requestId = x => object(x) && typeof x.request_id === 'string' && UUID.test(x.request_id) ? x.request_id : null;
  const issue = (code,message) => ({code,message});
  const bad = () => issue('VALIDATION','Virheellinen TEST-pyyntö');
  const restricted = () => issue('FORBIDDEN','Vain synteettinen TEST-aineisto on sallittu');
  const reservedKey = /^(?:__proto__|constructor|prototype|environment|actor|owner|authorization|accesstoken|refreshtoken|clientsecret|spreadsheetid|sheetid|scriptid|deploymentid|archivefolderid|seller(?:snapshotjson)?|iban|bic)$/i;
  const fixtureSearch = ['synteettinen','synteettinen asiakas oy',ACCOUNT.toLowerCase()];
  const SELLER = Object.freeze({name:'Synteettinen Myyjä Oy',tax_id:'TEST-ONLY',address:'Testikatu 2',postal_code:'00000',city:'Testikaupunki',country:'FI'});
  const syntheticText = x => typeof x==='string' && /^(?:TEST-\s*|Synteettinen[\s:-]+)\S/i.test(x);
  const syntheticRef = x => typeof x==='string' && /^TEST-\S/i.test(x);
  const nullable = x => x==null||x==='';
  const exactSnapshot=(v,expected)=>object(v)&&Object.keys(v).length===Object.keys(expected).length&&Object.keys(expected).every(k=>own(v,k)&&v[k]===expected[k]);
  const fixtureRecipient=v=>v==null||(object(v)&&Object.keys(v).every(k=>['name','email','channel'].includes(k))&&
    (!own(v,'email')||(typeof v.email==='string'&&/^[^\s@]+@[^\s@]+\.invalid$/i.test(v.email)))&&
    (!own(v,'name')||syntheticText(v.name))&&(!own(v,'channel')||v.channel==='EMAIL'));
  const keysOnly=(v,keys)=>object(v)&&Object.keys(v).every(k=>keys.includes(k));
  function validate(req) {
    if (!object(req) || Object.keys(req).length !== 4 ||
      !['method','params','request_id','api_version'].every(k => own(req,k)) ||
      req.api_version !== 1 || typeof req.method !== 'string' ||
      !requestId(req) || !object(req.params)) return bad();
    if (!READ.includes(req.method) && !WRITES.includes(req.method))
      return issue('NOT_READY','Toiminto ei ole sallittu TEST-yhteydessä');
    let nodes=0;
    function inspect(x,depth=0) {
      if (++nodes>20000 || depth>24) return bad();
      if(x===null || typeof x==='boolean' || typeof x==='string') return null;
      if(typeof x==='number') return Number.isFinite(x) ? null : bad();
      if(Array.isArray(x)) {
        for(const v of x){const error=inspect(v,depth+1);if(error)return error;}
        return null;
      }
      if(!object(x)) return bad();
      for(const [k,v] of Object.entries(x)){
        if(reservedKey.test(k.replace(/[_-]/g,''))||['__proto__','constructor','prototype'].includes(k)) return restricted();
        if(['account_id','source_account_id','deal_account_id'].includes(k) && v!=null && v!==ACCOUNT) return restricted();
        if(['deal_id','recipient_contact_id','contact_id','einvoice_address','operator_id'].includes(k) && v!=null) return restricted();
        if(k==='buyer_snapshot_json'&&v!=null&&!exactSnapshot(v,BUYER)) return restricted();
        if(k==='recipient_snapshot_json'&&!fixtureRecipient(v))return restricted();
        if(k==='order_ref'&&v!=null&&!syntheticRef(v))return restricted();
        // Direct email input is only useful for a synthetic recipient.
        if(k==='email'&&v!=null&&!(typeof v==='string'&&/^[^\s@]+@[^\s@]+\.invalid$/i.test(v))) return restricted();
        const error=inspect(v,depth+1);if(error)return error;
      }
      return null;
    }
    const error=inspect(req.params);
    if(error) return error;
    if(req.method==='accounts.search'){
      const q=typeof req.params.query==='string'?req.params.query.trim().toLowerCase():'';
      if(!fixtureSearch.includes(q)) return restricted();
    }
    if(req.method==='products.save'){
      const product=req.params.product;
      if(!object(product)||!syntheticText(product.sku)||!syntheticText(product.name)||
         (product.description!=null&&!syntheticText(product.description)))return restricted();
    }
    if(['invoices.createDraft','invoices.updateDraft'].includes(req.method)&&
      (req.method==='invoices.createDraft'||req.params.rows!=null)){
      if(!Array.isArray(req.params.rows)||!req.params.rows.length||
         req.params.rows.some(r=>!object(r)||!syntheticText(r.description)))return restricted();
    }
    if(['invoices.creditDraft','invoices.abandonDraft','invoices.setDispute'].includes(req.method)&&
       !syntheticText(req.params.reason))return restricted();
    if(req.method==='operations.cancelUnseen'&&
      (!SALES_WRITES.includes(req.params.method)||req.params.confirm_cancel_unseen!==true||
       !UUID.test(req.params.request_id||'')||req.params.request_id===req.request_id)) return restricted();
    // Prevent even a trusted caller from bypassing the engine's document cap.
    try { if(JSON.stringify(req).length>250000) return bad(); } catch (_) { return bad(); }
    return null;
  }
  // Reject mixed data before it leaves the Apps Script wrapper, and again
  // at the HTTPS boundary. Dedicated synthetic storage is still mandatory:
  // aggregate amounts/opaque identifiers cannot prove their own origin.
  const ACCOUNT_FIELDS=['spara_id','yritys_nimi','juridinen_yhtio','y_tunnus','osoite','postinumero','kaupunki','parent_tili_id'];
  const SEARCH_FIELDS=['account_id','name','tax_id'];
  const INVOICE_FIELDS=['invoice_id','kind','state','version','account_id','source_account_id','deal_account_id','deal_id','recipient_contact_id','currency','seller_snapshot_json','buyer_snapshot_json','recipient_snapshot_json','invoice_number','reference','issue_date','due_date','service_from','service_through','order_ref','net_cents','vat_cents','gross_cents','tax_breakdown_json','immutable_hash','dispute_state','created_at','created_by','issued_at','issued_by','updated_at','account_name','balance_cents'];
  const ROW_FIELDS=['row_id','invoice_id','row_no','product_id','subscription_id','period_key','original_row_id','description','unit','quantity_milli','unit_net_cents','discount_bps','vat_bps','tax_code','tax_reason','period_start','period_end_exclusive','net_cents','vat_cents','gross_cents'];
  const PRODUCT_FIELDS=['product_id','sku','name','description','unit','unit_net_cents','vat_bps','tax_code','effective_from','active','version','created_at','updated_at'];
  const CREDIT_FIELDS=['credit_invoice_id','original_invoice_id','reason','created_at'];
  const isInvoiceNumber=x=>typeof x==='string'&&/^TEST-[0-9]+$/.test(x);
  const fixtureAccount=v=>keysOnly(v,ACCOUNT_FIELDS)&&v.spara_id===ACCOUNT&&v.yritys_nimi===BUYER.name&&v.y_tunnus===BUYER.tax_id&&
    v.osoite===BUYER.address&&v.postinumero===BUYER.postal_code&&v.kaupunki===BUYER.city&&
    (nullable(v.juridinen_yhtio)||v.juridinen_yhtio===BUYER.name)&&nullable(v.parent_tili_id);
  const fixtureSearchResult=v=>keysOnly(v,SEARCH_FIELDS)&&v.account_id===ACCOUNT&&v.name===BUYER.name&&v.tax_id===BUYER.tax_id;
  const fixtureInvoice=v=>keysOnly(v,INVOICE_FIELDS)&&typeof v.invoice_id==='string'&&!!v.invoice_id&&
    v.account_id===ACCOUNT&&['INVOICE','CREDIT'].includes(v.kind)&&v.currency==='EUR'&&
    exactSnapshot(v.buyer_snapshot_json,BUYER)&&exactSnapshot(v.seller_snapshot_json,SELLER)&&
    fixtureRecipient(v.recipient_snapshot_json)&&nullable(v.deal_id)&&nullable(v.recipient_contact_id)&&
    (nullable(v.source_account_id)||v.source_account_id===ACCOUNT)&&(nullable(v.deal_account_id)||v.deal_account_id===ACCOUNT)&&
    (nullable(v.order_ref)||syntheticRef(v.order_ref))&&(!own(v,'account_name')||v.account_name===BUYER.name)&&
    (['ISSUED','ISSUING'].includes(v.state)?isInvoiceNumber(v.invoice_number):
      ['DRAFT','ABANDONED'].includes(v.state)&&v.invoice_number==null);
  const fixtureRow=(v,id)=>keysOnly(v,ROW_FIELDS)&&v.invoice_id===id&&syntheticText(v.description)&&
    nullable(v.subscription_id)&&nullable(v.period_key);
  const fixtureProduct=v=>keysOnly(v,PRODUCT_FIELDS)&&syntheticText(v.name)&&syntheticText(v.sku)&&
    (v.description==null||syntheticText(v.description));
  const fixtureCredit=v=>keysOnly(v,CREDIT_FIELDS)&&syntheticText(v.reason);
  const fixtureInvoiceResult=v=>keysOnly(v,['invoice','rows','version','totals','credit_links','dispatches','balance'])&&
    fixtureInvoice(v.invoice)&&Array.isArray(v.rows)&&v.rows.length>0&&v.rows.every(r=>fixtureRow(r,v.invoice.invoice_id))&&
    (v.credit_links===undefined||Array.isArray(v.credit_links)&&v.credit_links.every(fixtureCredit))&&
    // First-stage gateway does not archive or dispatch. Do not expose
    // Drive identifiers or recipients from an unexpected archived chain.
    (v.dispatches===undefined||Array.isArray(v.dispatches)&&v.dispatches.length===0);
  const fixtureProductResult=v=>keysOnly(v,['product'])&&fixtureProduct(v.product);
  // Accounting reads may include source invoice references/proposals. Check
  // known identifying fields even when nested; never forward a PROD number
  // or foreign customer snapshot in another domain's response.
  function safeResponseTree(v,depth=0){
    if(depth>32)return false;
    if(v===null||typeof v==='string'||typeof v==='boolean')return true;
    if(typeof v==='number')return Number.isFinite(v);
    if(Array.isArray(v))return v.every(x=>safeResponseTree(x,depth+1));
    if(!object(v))return false;
    if(own(v,'invoice_id')&&own(v,'state')&&own(v,'buyer_snapshot_json')&&!fixtureInvoice(v))return false;
    for(const [k,x] of Object.entries(v)){
      if(['__proto__','constructor','prototype'].includes(k))return false;
      if(['invoice_number','original_number','original_invoice_number','reserved_number'].includes(k)&&x!=null&&!isInvoiceNumber(x))return false;
      if(['account_id','source_account_id','deal_account_id','account_ref','spara_id'].includes(k)&&!nullable(x)&&x!==ACCOUNT)return false;
      if(k==='buyer_snapshot_json'&&!exactSnapshot(x,BUYER))return false;
      if(k==='seller_snapshot_json'&&!exactSnapshot(x,SELLER))return false;
      if(k==='recipient_snapshot_json'&&!fixtureRecipient(x))return false;
      if(!safeResponseTree(x,depth+1))return false;
    }
    return true;
  }
  const SAFE_ERROR_TEXT=Object.freeze({
    AUTH_REQUIRED:'Kirjaudu omistajan Google-tilillä',FORBIDDEN:'Ei oikeutta TEST-toimintoon',
    VALIDATION:'TEST-pyynnön tiedot on tarkistettava',NOT_FOUND:'TEST-tietuetta ei löydy',
    DUPLICATE:'TEST-tietue tai tunniste on jo käytössä',CONFLICT:'TEST-tietueen tila muuttui; päivitä tai tarkista operaatio',
    CONFIG_MISMATCH:'TEST-palvelun asetukset eivät täsmää',UNSUPPORTED_TAX:'Verokanta tai verokoodi ei ole hyväksytty',
    UNKNOWN_OUTCOME:'TEST-operaation tulosta ei voitu varmistaa; tarkista tila samalla pyyntötunnisteella',
    INTERNAL:'TEST-laskutuspalvelun virhe',LOCK_TIMEOUT:'TEST-palvelu on varattu',NOT_READY:'Toiminto ei ole käytössä TEST-yhteydessä'
  });
  const knownCode=code=>typeof code==='string'&&own(SAFE_ERROR_TEXT,code);
  function validateResponse(req,r){
    if(!object(req)||!object(r)||r.api_version!==1||r.request_id!==requestId(req))return false;
    if(r.ok===false)return !own(r,'data')&&object(r.error)&&knownCode(r.error.code);
    if(r.ok!==true||own(r,'error')||!own(r,'data')||!safeResponseTree(r.data))return false;
    const d=r.data;
    switch(req.method){
      case 'accounts.get':return fixtureAccount(d);
      case 'accounts.search':return keysOnly(d,['items'])&&Array.isArray(d.items)&&d.items.length<=1&&d.items.every(fixtureSearchResult);
      case 'invoices.list':return keysOnly(d,['items','next_cursor'])&&Array.isArray(d.items)&&d.items.every(fixtureInvoice);
      case 'invoices.preview':return keysOnly(d,['snapshot','totals','draft_label','validation'])&&fixtureInvoiceResult(d.snapshot)&&
        Array.isArray(d.validation)&&d.validation.every(x=>object(x)&&knownCode(x.code));
      case 'invoices.get':case 'invoices.createDraft':case 'invoices.updateDraft':case 'invoices.issue':
      case 'invoices.creditDraft':case 'invoices.abandonDraft':case 'invoices.setDispute':return fixtureInvoiceResult(d);
      case 'products.list':return keysOnly(d,['items','next_cursor'])&&Array.isArray(d.items)&&d.items.every(fixtureProduct);
      case 'products.save':return fixtureProductResult(d);
      case 'operations.get':
        return keysOnly(d,['request_id','state','result'])&&d.request_id===req.params.request_id&&
          (d.state==='COMMITTED'?(fixtureInvoiceResult(d.result)||fixtureProductResult(d.result)):
            ['RESERVED','FAILED_SAFE','NEEDS_REVIEW'].includes(d.state)&&d.result==null);
      case 'operations.cancelUnseen':
        return keysOnly(d,['request_id','state'])&&d.request_id===req.params.request_id&&['COMMITTED','RESERVED','FAILED_SAFE','NEEDS_REVIEW'].includes(d.state);
      default:return true;
    }
  }
  function sanitizeResponse(req,r){
    if(!validateResponse(req,r))return null;
    if(r.ok===false)return {api_version:1,request_id:r.request_id,ok:false,error:{code:r.error.code,
      message:SAFE_ERROR_TEXT[r.error.code],field_errors:[],retryable:r.error.retryable===true}};
    if(req.method==='invoices.preview')return {...r,data:{...r.data,validation:r.data.validation.map(x=>({code:x.code,message:SAFE_ERROR_TEXT[x.code]}))}};
    return r;
  }
  return Object.freeze({READ,WRITES,SALES_WRITES,ACCOUNT,BUYER,SELLER,validate,validateResponse,sanitizeResponse,requestId});
})();
if (typeof module !== 'undefined' && module.exports) module.exports=BillingGatewayPolicy_;
