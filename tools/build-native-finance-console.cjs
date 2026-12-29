// Keep the native TEST view derived from the exact reviewed owner console.
// The latter remains unchanged, with Google HtmlService transport and PROD gates.
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
const source=fs.readFileSync(path.join(root,'billing/server/SalesConsole.html'),'utf8');
const css=fs.readFileSync(path.join(root,'billing/client/nativeFinance.css'),'utf8');
let body=source.slice(source.indexOf('<body><main>')+12,source.indexOf('</main>'));
let script=source.slice(source.lastIndexOf('<script>')+8,source.lastIndexOf('</script>'));
function replaceExact(code,old,next){if(code.split(old).length!==2)throw Error('Owner console changed: '+old.slice(0,80));return code.replace(old,next);}
const sections=[...body.matchAll(/<section(?:\s[^>]*)?>[\s\S]*?<\/section>/g)].map(x=>x[0]);
if(sections.length!==10||!/id="accountingForm"/.test(sections[4])||!/id="purchaseIntakeSection"/.test(sections[5])||!/id="openingSection"/.test(sections[7]))throw Error('Owner console section structure changed');
const readonlyNotice='<p class="notice">Tällä väylällä vain synteettisten TEST-tietojen katselu ja tiliöinnin esikatselu. Kirjaaminen, tositteiden tuonti ja maksut on estetty.</p>';
body='<div id="message" role="status" aria-live="polite"></div><button id="recover" class="secondary">Tarkista kesken jäänyt TEST-toiminto</button>'+
 '<div data-panel="sales">'+sections.slice(0,5).join('')+'</div>'+
 '<div data-panel="purchases" hidden>'+readonlyNotice+sections.slice(5,7).join('')+'</div>'+
 '<div data-panel="accounting" hidden>'+readonlyNotice+sections.slice(7).join('')+'</div>';
body=replaceExact(body,'Hae CRM-tiliä nimellä tai tunnuksella<input id="search" autocomplete="off">','Synteettinen TEST-asiakas<input id="search" value="Synteettinen" readonly autocomplete="off">');
body=replaceExact(body,'<button id="find">Hae</button>','<button id="find">Hae TEST-asiakas</button>');
body=replaceExact(body,'Kotimaan laskutus, ALV 25,5 %. Hinnat verottomina.','Synteettinen kotimaan TEST-lasku, ALV 25,5 %. Anna vain testihintoja ja TEST-alkuiset selitteet. Ei oikeita henkilö- tai yritystietoja.');
body=replaceExact(body,'<button id="issue" hidden>Vahvista lasku</button>','<button id="issue" hidden>Vahvista TEST-lasku</button>');
// The owner template uses generic IDs but Shadow DOM keeps these isolated
// from real CRM forms, and all lookup/interaction is explicitly scoped.
script=replaceExact(script,'document.getElementById(id)',"scope.querySelector('#'+id)");
script=script.replaceAll('document.querySelectorAll(','scope.querySelectorAll(').replaceAll("document.addEventListener('input'","scope.addEventListener('input'");
script=replaceExact(script,"try{billingClient.setTransport(billingClient.createGoogleScriptTransport(google.script.run));}\ncatch(e){tell('Suojattu Google-yhteys puuttuu.');throw e;}","");
script=replaceExact(script,"$('archive').hidden=state!=='ISSUED';","$('archive').hidden=true;");
script=replaceExact(script,"$('issue').textContent=state==='ISSUING'?'Jatka keskeytynyttä vahvistusta':credit?'Vahvista hyvityslasku':'Vahvista lasku';","$('issue').textContent=state==='ISSUING'?'Jatka TEST-vahvistusta':credit?'Vahvista TEST-hyvityslasku':'Vahvista TEST-lasku';");
script=replaceExact(script,"[...scope.querySelectorAll('#buyer input,#rows input,#rows button,#service_from,#service_through,#due_date,#order_ref,#add')].forEach(el=>el.disabled=readonly||busy);","[...scope.querySelectorAll('#buyer input,#rows input,#rows button,#service_from,#service_through,#due_date,#order_ref,#add')].forEach(el=>el.disabled=readonly||busy);\n  for(const el of $('buyer').querySelectorAll('input'))el.readOnly=true;\n  suppressWrites();");
script=replaceExact(script,"r.description||''","r.description||'TEST-Palvelu'");
script=replaceExact(script,"'Tarpeeton luonnos'","'TEST-Tarpeeton luonnos'");
script=replaceExact(script,"$('creditReason').value=''","$('creditReason').value='TEST-Hyvitys'");
script=replaceExact(script,"if(ar)showPdf(ar.archive_id)","if(false&&ar)showPdf(ar.archive_id)");
script=replaceExact(script,"tell('Lasku vahvistettu. Arkistoi PDF ennen lähettämistä.')","tell('Synteettinen TEST-lasku vahvistettu. Ei oikeaa laskua, PDF-arkistoa tai lähetystä.')");
script=replaceExact(script,"await openInvoice(id);$('summary').scrollIntoView?.({behavior:'smooth'});","await openInvoice(id);onSalesTab();$('summary').scrollIntoView?.({behavior:'smooth'});");
script=replaceExact(script,"'Vahvistetaanko '+(current.invoice.kind==='CREDIT'?'hyvityslasku ':'lasku ')","'Vahvistetaanko synteettinen TEST-'+(current.invoice.kind==='CREDIT'?'hyvityslasku ':'lasku ')");
script=replaceExact(script,"function showPdf(id){","function showPdf(id){return; /* PDF-arkisto ja lähetys eivät kuulu TEST-väylään. */");
script=script.replaceAll("if(p.status==='PROPOSED'&&p.can_approve===true){","if(false /* TEST gateway: no accounting writes */){");
script=script.replaceAll('Ei hyväksyttävissä: tarkista aiemmat kirjaukset, avoin kausi ja palvelimen valmius.','Tiliöintiehdotus nähtävissä. Hyväksyntä on lukittu tässä näkymässä.');
script=replaceExact(script,"$('reset').onclick=()=>{if(!current||confirm('Suljetaanko nykyinen lasku? Tallennetut laskut säilyvät.'))reset();};$('refresh').onclick=job(()=>refresh());$('more').onclick=job(()=>refresh(true));reset();$('refresh').click();","$('reset').onclick=()=>{if(!current||confirm('Suljetaanko nykyinen lasku? Tallennetut TEST-laskut säilyvät.'))reset();};$('refresh').onclick=job(()=>refresh());$('more').onclick=job(()=>refresh(true));reset();$('refresh').click();");
const suppress=`
function suppressWrites(){
 const ids=['archive','previewOpeningImport','previewBankImport','approveSales','approveCashEvent','reviewCashMonth','recordOpeningImport','approveOpening','approveOpeningSettlement','recordIntake','matchIntake','purchaseRecord','purchaseApprove','purchasePayment','purchaseCredit'];
 for(const id of ids){const el=$(id);if(el){el.hidden=true;el.disabled=true;el.onclick=null;}}
 for(const el of scope.querySelectorAll('#intakeTest details,#purchaseTest details,#openingImportFields,#bankImportFields'))el.hidden=true;
 for(const id of ['intakeBankAccount','intakeBankTransaction','intakeBankAmount','intakeBankDate','intakeBankEvidence','intakeBankDigest','intakeBankReason']){
   const p=$(id)?.closest('label');if(p)p.hidden=true;
 }
 for(const id of ['approvalFields','cashEventApproval','cashMonthApproval','purchaseApproval','openingApproveFields','openingSettlementApproval','openingImportApproval']){const el=$(id);if(el)el.hidden=true;}
 // No draft or accounting proposal for a real customer can enter this scope.
}
`;
const out=`// Generated from SalesConsole.html and nativeFinance.css. Do not edit by hand.
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.suppiloNativeFinanceConsole=factory();})(typeof self!=='undefined'?self:globalThis,function(){
'use strict';
const css=${JSON.stringify(css)};
const markup=${JSON.stringify(body)};
function mount(scope,billingClient,onSalesTab){
scope.innerHTML=markup;
${script}
${suppress}
suppressWrites();
return {showPanel(name){for(const p of scope.querySelectorAll('[data-panel]'))p.hidden=p.dataset.panel!==name;}};
}
return {css,mount};
});
`;
const file=path.join(root,'billing/client/nativeFinanceConsole.generated.js');
if(process.argv.includes('--check')){if(!fs.existsSync(file)||fs.readFileSync(file,'utf8')!==out){console.error('Native finance generated console is stale');process.exit(1);}}
else fs.writeFileSync(file,out);
