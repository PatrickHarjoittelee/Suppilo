// Shared by the Node gateway and the separate API-executable TEST script.
// Copy this exact file as GatewayPolicy.gs in the dedicated synthetic project.
const BillingGatewayPolicy_ = (() => {
  const READ = Object.freeze([
    'accounts.get','accounts.search','account.summary','reskontra.summary','products.list',
    'invoices.list','invoices.get','invoices.preview','invoices.reminderCheck',
    'dispatches.get','contracts.list','exports.get','operations.get',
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
  const fixtureSearch = ['synteettinen asiakas oy','test-only',ACCOUNT.toLowerCase()];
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
        if(k==='buyer_snapshot_json'&&v!=null &&
          (!object(v)||Object.keys(v).length!==Object.keys(BUYER).length||
            !Object.keys(BUYER).every(n=>own(v,n)&&v[n]===BUYER[n]))) return restricted();
        if(k==='recipient_snapshot_json'&&v!=null &&
          (!object(v)||Object.keys(v).some(n=>!['name','email','channel'].includes(n))||
           (own(v,'email')&&!(typeof v.email==='string'&&/^[^\s@]+@[^\s@]+\.invalid$/i.test(v.email)))||
           (own(v,'name')&&!(typeof v.name==='string'&&/^(TEST|Synteettinen)/i.test(v.name)))||
           (own(v,'channel')&&v.channel!=='EMAIL'))) return restricted();
        if(k==='order_ref'&&v!=null&&!(typeof v==='string'&&/^TEST-/i.test(v))) return restricted();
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
      if(q.length<2||!fixtureSearch.some(s=>s.includes(q))) return restricted();
    }
    if(req.method==='operations.cancelUnseen'&&
      (!SALES_WRITES.includes(req.params.method)||req.params.confirm_cancel_unseen!==true||
       !UUID.test(req.params.request_id||'')||req.params.request_id===req.request_id)) return restricted();
    // Prevent even a trusted caller from bypassing the engine's document cap.
    try { if(JSON.stringify(req).length>250000) return bad(); } catch (_) { return bad(); }
    return null;
  }
  return Object.freeze({READ,WRITES,SALES_WRITES,ACCOUNT,BUYER,validate,requestId});
})();
if (typeof module !== 'undefined' && module.exports) module.exports=BillingGatewayPolicy_;
