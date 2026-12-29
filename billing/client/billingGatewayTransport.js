(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.suppiloBillingGateway=factory();
})(typeof self!=='undefined'?self:globalThis,function(){
  'use strict';
  const TEST_ACCOUNT='ID99990001';
  const methods=new Set([
    'accounts.get','accounts.search','account.summary','reskontra.summary','products.list',
    'invoices.list','invoices.get','invoices.preview','invoices.reminderCheck',
    'operations.get','accounting.journalConfig','accounting.salesProposal','accounting.journalList',
    'accounting.salesJournalSummary','accounting.cashVatInvoicePreview','accounting.cashVatEventProposals',
    'accounting.cashVatTestJournal','accounting.purchaseIntakeList','accounting.purchaseIntakeGet',
    'accounting.cashVatPurchaseList','accounting.cashVatPurchaseProposals','accounting.cashVatPurchaseJournal',
    'accounting.cashVatMonthlyReconciliation','accounting.cashVatProductionPreflight',
    'accounting.cashVatOpeningProposal','accounting.cashVatOpeningStatus','accounting.cashVatOpeningSettlementProposals',
    'invoices.createDraft','invoices.updateDraft','invoices.issue','invoices.creditDraft','invoices.abandonDraft',
    'operations.cancelUnseen'
  ]);
  const salesWrites=new Set(['invoices.createDraft','invoices.updateDraft','invoices.issue','invoices.creditDraft','invoices.abandonDraft']);
  const syntheticText=s=>typeof s==='string'&&/^(TEST-[A-Za-z0-9À-ÖØ-öø-ÿ]|Synteettinen(?:[ -]|$))/i.test(s.trim());
  function validatedConfig(raw){
    if(raw?.environment!=='TEST'||typeof raw.origin!=='string'||typeof raw.googleClientId!=='string')return null;
    try{
      const u=new URL(raw.origin);
      if(u.protocol!=='https:'||u.port||u.username||u.password||u.pathname!=='/'||u.search||u.hash||u.origin!==raw.origin)return null;
      if(!/^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(raw.googleClientId))return null;
      return Object.freeze({environment:'TEST',origin:u.origin,googleClientId:raw.googleClientId});
    }catch(_){return null;}
  }
  function isTestBuyer(b){
    return b&&b.name==='Synteettinen Asiakas Oy'&&b.tax_id==='TEST-ONLY'&&b.country==='FI'&&
      b.address==='Testikatu 1'&&b.postal_code==='00000'&&b.city==='Testikaupunki';
  }
  function isTestAccount(a){return a?.spara_id===TEST_ACCOUNT&&a?.y_tunnus==='TEST-ONLY'&&a?.yritys_nimi==='Synteettinen Asiakas Oy'&&(!a.juridinen_yhtio||a.juridinen_yhtio===a.yritys_nimi)&&a.osoite==='Testikatu 1'&&a.postinumero==='00000'&&a.kaupunki==='Testikaupunki';}
  function localFailure(req,code,message){return {ok:false,api_version:1,request_id:req.request_id,error:{code,message,retryable:false}};}
  function permitted(req){
    if(!methods.has(req.method)||req.api_version!==1||typeof req.params!=='object'||!req.params)return false;
    const p=req.params;
    for(const k of ['account_id','source_account_id','deal_account_id'])if(p[k]!=null&&p[k]!==TEST_ACCOUNT)return false;
    if(req.method==='accounts.search')return p.query==='Synteettinen';
    if(['accounts.get','account.summary','invoices.createDraft'].includes(req.method)&&p.account_id!==TEST_ACCOUNT)return false;
    if(req.method==='operations.cancelUnseen'&&!salesWrites.has(p.method))return false;
    if(['invoices.createDraft','invoices.updateDraft'].includes(req.method)){
      if(!Array.isArray(p.rows)||!p.rows.length||!p.rows.every(r=>syntheticText(r.description)&&['kpl','h','kk','pv'].includes(r.unit)))return false;
      if(req.method==='invoices.updateDraft'&&(!isTestBuyer(p.patch?.buyer_snapshot_json)||(p.patch.order_ref&&!/^TEST-/.test(p.patch.order_ref))))return false;
    }
    if(['invoices.creditDraft','invoices.abandonDraft'].includes(req.method)&&!syntheticText(p.reason))return false;
    return true;
  }
  function validResponse(req,r){
    return r&&r.api_version===1&&r.request_id===req.request_id&&
      (r.ok===true&&Object.prototype.hasOwnProperty.call(r,'data')||r.ok===false&&typeof r.error?.code==='string');
  }
  function testInvoice(i){
    return i?.account_id===TEST_ACCOUNT&&isTestBuyer(i.buyer_snapshot_json)&&
      (['DRAFT','ABANDONED'].includes(i.state)?i.invoice_number==null:['ISSUED','ISSUING'].includes(i.state)&&/^TEST-\d+$/.test(i.invoice_number||''));
  }
  function testResponse(req,r){
    if(!r.ok)return r;
    const d=r.data;
    if(req.method==='accounts.get'&&!isTestAccount(d))throw Error('TEST identity mismatch');
    if(req.method==='accounts.search'){
      if(!Array.isArray(d?.items)||!d.items.every(x=>x.account_id===TEST_ACCOUNT&&x.tax_id==='TEST-ONLY'&&x.name==='Synteettinen Asiakas Oy'))throw Error('TEST listing mismatch');
    }
    if(req.method==='invoices.list'&&(!Array.isArray(d?.items)||!d.items.every(testInvoice)))throw Error('TEST invoices mismatch');
    if(d?.invoice&&!testInvoice(d.invoice))throw Error('TEST invoice mismatch');
    if(req.method==='invoices.preview'&&!testInvoice(d?.snapshot?.invoice))throw Error('TEST invoice preview mismatch');
    return r;
  }
  function createConnector({config,fetchImpl,getIdToken,baseClient,platform=globalThis,timeoutMs=25000}){
    const pinned=validatedConfig(config);
    if(!pinned||!baseClient?.createIsolatedClient||typeof getIdToken!=='function')throw TypeError('TEST gateway not configured');
    const client=baseClient.createIsolatedClient();
    const prefix='suppilo.finance.TEST.'+pinned.origin+'.';
    const p=platform;
    let live=true;
    async function fetchJson(url,options){
      const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),timeoutMs);
      try{
        const r=await fetchImpl(url,{...options,signal:ctrl.signal,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
        const data=await r.json();
        if(!live)throw Error('TEST session closed');
        return {r,data};
      }finally{clearTimeout(timeout);}
    }
    async function health(){
      const {r,data}=await fetchJson(pinned.origin+'/health',{method:'GET'});
      if(!r.ok||data?.ok!==true||data?.environment!=='TEST'||data?.api_version!==1)throw Error('TEST gateway unavailable');
    }
    async function raw(req){
      if(!live)return localFailure(req,'AUTH_REQUIRED','TEST-istunto on suljettu.');
      if(!permitted(req))return localFailure(req,'FORBIDDEN','Vain rajatut synteettiset TEST-toiminnot ovat käytössä.');
      const token=getIdToken();
      if(typeof token!=='string'||!token)return localFailure(req,'AUTH_REQUIRED','Kirjaudu TEST-laskutukseen uudelleen.');
      const {data}=await fetchJson(pinned.origin+'/v1/billing/rpc',{method:'POST',
        headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},
        body:JSON.stringify(req)});
      if(!validResponse(req,data))throw Error('TEST gateway response mismatch');
      return testResponse(req,data);
    }
    // Same durable write recovery guard as the HtmlService client, but a
    // separate isolated instance/key. CRM account views never receive this transport.
    const bridge={withSuccessHandler(success){return {withFailureHandler(fail){return {billingRpc(req){Promise.resolve().then(()=>raw(req)).then(success,fail);}};}};}};
    const storage={
      getItem:key=>p.localStorage.getItem(prefix+key),
      setItem:(key,val)=>p.localStorage.setItem(prefix+key,val),
      removeItem:key=>p.localStorage.removeItem(prefix+key)
    };
    const locks={request:(key,fn)=>p.navigator?.locks?.request?p.navigator.locks.request(prefix+key,fn):Promise.reject(Error('Web Locks unavailable'))};
    const adapter=client.createGoogleScriptTransport(bridge,{storage,locks:p.navigator?.locks?locks:null,crypto:p.crypto,TextEncoder:p.TextEncoder});
    client.setTransport(adapter);
    // Client-side success is never sufficient to grant authority. The server
    // validates every request plus owner token and TEST environment.
    return {client,health,close(){live=false;client.setTransport(null);}};
  }
  return {validatedConfig,createConnector,permitted,testResponse,isTestAccount,syntheticText,TEST_ACCOUNT};
});
