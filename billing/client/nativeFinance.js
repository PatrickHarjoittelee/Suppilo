(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.suppiloNativeFinance=factory();
})(typeof self!=='undefined'?self:globalThis,function(){
  'use strict';
  const tabs=[
    ['sales','Myyntilaskut','Luo, tarkista ja vahvista synteettisiä myynti- ja hyvityslaskuja.',[
      ['Uusi lasku','Asiakas, laskurivit, esikatselu ja vahvistus.'],
      ['Tallennetut laskut','Laskuluonnokset, laskut ja hyvityslaskut.']]],
    ['purchases','Ostolaskut','Tarkista synteettiset ostolaskut, kuitit ja ostotositteiden vastaanotto.',[
      ['Ostolaskut ja kuitit','Tositteet ja tarkistettavat ostot.'],
      ['Tositteiden vastaanotto','Lähteet, duplikaatit ja ALV-tarkistus.']]],
    ['accounting','Kirjanpito','Tarkista päiväkirja, pääkirja, avaustase sekä maksuperusteisen ALV:n valmius.',[
      ['Päiväkirja','Kirjaukset päiväjärjestyksessä.'],['Pääkirja','Kirjaukset kirjanpitotileittäin.'],
      ['ALV-täsmäytys','Kuukausittainen tarkistus.'],['Avaustase','Vanhat avoimet erät ja alkusaldot.']]]
  ];
  let mounted=null;
  function tokenExpiry(token){
    try{
      const payload=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
      const data=JSON.parse(atob(payload));
      return Number.isSafeInteger(data.exp)?data.exp*1000:0;
    }catch(_){return 0;}
  }
  function createHost(container,options={}){
    const platform=options.platform||globalThis;
    const doc=container.ownerDocument||platform.document;
    const host=doc.createElement('div');
    host.setAttribute('data-native-finance','');
    const shadow=host.attachShadow({mode:'open'});
    const style=doc.createElement('style');style.textContent=platform.suppiloNativeFinanceConsole.css;
    const main=doc.createElement('div');
    main.innerHTML='<header><h1>Taloushallinto <span class="badge">TEST · ei tuotanto</span></h1><p class="notice">Suppilon sisäinen näkymä. Ainoastaan erillisen TEST-palvelun synteettisiä tietoja. Ei oikeita laskuja, maksuja tai ALV-ilmoituksia.</p></header>'+
      '<div class="nav" role="tablist" aria-label="Taloushallinnon osiot"></div>'+
      '<div class="status" role="status" aria-live="polite"></div>'+
      '<p><a class="secondary" style="display:inline-block;color:inherit;padding:10px;border:1px solid currentColor;border-radius:8px" href="billing/practice/index.html?v=20270101.2">Vaihda yritykseen: Spara TEST Oy</a></p><p class="notice">TEST-yritys on nollattavissa, ja sillä on kaksi kuvitteellista laskutuskumppania. Tiedot vain tässä selaimessa; ei Google-yhteyttä tai tuotantotietoja.</p>'+
      '<div class="auth"></div><button class="secondary disconnect" hidden>Katkaise TEST-yhteys</button>'+
      '<section class="offline"><h2></h2><p></p><div class="offline-cards"></div><p class="notice">Tuotantokirjanpito ei muutu eikä testitietoja näytetä tuotantolukuina.</p></section>'+
      '<div class="console" hidden></div>';
    shadow.append(style,main);
    const $=s=>main.querySelector(s),nav=$('.nav'),status=$('.status'),auth=$('.auth'),disconnect=$('.disconnect'),offline=$('.offline'),consoleEl=$('.console');
    const config=platform.suppiloBillingGateway.validatedConfig(options.config??platform.suppiloBillingGatewayConfig);
    let tab='sales',controller=null,connector=null,idToken=null,expiresAt=0,timer=null,generation=0,closed=false;
    const btns=tabs.map(([key,label])=>{const b=doc.createElement('button');b.type='button';b.setAttribute('role','tab');b.textContent=label;b.dataset.tab=key;b.onclick=()=>select(key);nav.append(b);return b;});
    function select(key){
      if(!tabs.some(t=>t[0]===key))return;
      tab=key;btns.forEach(b=>b.setAttribute('aria-selected',String(b.dataset.tab===tab)));
      const info=tabs.find(t=>t[0]===tab);
      offline.querySelector('h2').textContent=info[1];
      offline.querySelector('p').textContent=info[2];
      const cards=offline.querySelector('.offline-cards');cards.replaceChildren();
      for(const [label,description] of info[3]){
        const card=doc.createElement('article');card.className='offline-card';
        const title=doc.createElement('h3');title.textContent=label;
        const text=doc.createElement('p');text.textContent=description;
        const gate=doc.createElement('small');gate.textContent='🔒 TEST-yhteys vaaditaan';
        card.append(title,text,gate);cards.append(card);
      }
      if(controller)controller.showPanel(tab);
    }
    function clear(message){
      generation++;
      if(timer!==null){platform.clearTimeout(timer);timer=null;}
      idToken=null;expiresAt=0;
      if(connector)connector.close();connector=null;controller=null;
      consoleEl.replaceChildren();consoleEl.hidden=true;offline.hidden=false;disconnect.hidden=true;
      auth.hidden=false;status.textContent=message;
    }
    async function connect(token){
      if(closed||!config)return;
      clear('Tarkistetaan omistajan TEST-yhteyttä…');
      const gen=generation;
      auth.hidden=true;
      expiresAt=tokenExpiry(token);
      if(!expiresAt||expiresAt<=Date.now()){clear('Kirjautumistunniste vanhentui. Kirjaudu uudelleen.');return;}
      idToken=token;
      let instance;
      try{
        instance=platform.suppiloBillingGateway.createConnector({config,fetchImpl:platform.fetch.bind(platform),getIdToken:()=>Date.now()<expiresAt?idToken:null,baseClient:platform.billingClient,platform});
        connector=instance;
        await instance.health();
        const r=await instance.client.call('accounts.get',{account_id:platform.suppiloBillingGateway.TEST_ACCOUNT});
        if(!r.ok||!platform.suppiloBillingGateway.isTestAccount(r.data))throw Error('TEST-account not verified');
        if(closed||generation!==gen){instance.close();return;}
        controller=platform.suppiloNativeFinanceConsole.mount(consoleEl,instance.client,()=>select('sales'));
        offline.hidden=true;consoleEl.hidden=false;disconnect.hidden=false;select(tab);
        status.textContent='Omistajan TEST-yhteys vahvistettu. Myyntilaskut vain synteettisiä; ostot ja kirjanpito katselutilassa.';
        timer=platform.setTimeout(()=>clear('TEST-istunto vanhentui. Kirjaudu omistajana uudelleen.'),Math.max(1,expiresAt-Date.now()));
      }catch(_){
        if(!closed&&generation===gen)clear('TEST-yhteyttä tai omistajan käyttöoikeutta ei voitu varmistaa. Tietoja ei näytetä. Vanha tuotantolaskutus toimii erikseen.');
        else if(instance)instance.close();
      }
    }
    select('sales');
    if(!config){
      auth.hidden=true;
      status.textContent='Suojattua TEST-rajapintaa ei ole vielä julkaistu. Näkymä on valmis yhteyden käyttöönottoon, mutta tietoja tai testisaldoja ei näytetä.';
    }else if(!platform.google?.accounts?.id?.initialize){
      status.textContent='Google-tunnistus ei ole käytettävissä tässä selaimessa. Päivitä sivu tai avaa tuettu selain. Tuotantolaskutus toimii erikseen.';
    }else{
      status.textContent='Kirjaudu omistajana erilliseen TEST-laskutukseen. Suppilon Sheets-kirjautumistunnistetta ei käytetä tähän yhteyteen.';
      try{
        platform.google.accounts.id.initialize({client_id:config.googleClientId,callback:r=>{if(typeof r?.credential==='string')void connect(r.credential);},auto_select:false});
        platform.google.accounts.id.renderButton(auth,{type:'standard',theme:'outline',size:'large',text:'signin_with',logo_alignment:'left'});
      }catch(_){status.textContent='Google-tunnistusta ei voitu käynnistää. TEST-yhteys on suljettu.';}
    }
    disconnect.onclick=()=>{
      if(platform.google?.accounts?.id?.disableAutoSelect)platform.google.accounts.id.disableAutoSelect();
      clear('TEST-yhteys katkaistu. Kirjaudu omistajana uudelleen.');
    };
    container.append(host);
    return {host,destroy(){closed=true;clear('TEST-yhteys suljettu.');host.remove();},select};
  }
  function render(container,fallbackHtml){
    if(!container)return;
    if(mounted?.container===container&&container.contains(mounted.component.host)){
      mounted.fallback.innerHTML=fallbackHtml;return;
    }
    if(mounted)mounted.component.destroy();
    container.replaceChildren();
    const component=createHost(container);
    // Keep the existing protected owner-only production console accessible
    // until the in-CRM path can be separately approved for real data.
    const details=container.ownerDocument.createElement('details');
    details.style.cssText='margin-top:12px;padding:8px 0';
    const title=container.ownerDocument.createElement('summary');title.textContent='Nykyinen suojattu tuotantolaskutus';
    details.append(title);
    const fallback=container.ownerDocument.createElement('div');fallback.innerHTML=fallbackHtml;
    details.append(fallback);container.append(details);
    details.open=true;
    mounted={container,component,fallback};
  }
  function logout(){if(mounted){mounted.component.destroy();mounted.container.replaceChildren();mounted=null;}}
  return {render,logout,createHost,tokenExpiry};
});
