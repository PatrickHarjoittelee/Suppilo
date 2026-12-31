(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.suppiloFinanceResources=factory();
})(typeof self!=='undefined'?self:globalThis,function(){
  'use strict';
  const fields=[
    {key:'invoices',label:'Ostolaskujen vastaanotto',kind:'mailbox',providers:[['exchange','Microsoft Exchange'],['gmail','Google Workspace']]},
    {key:'receipts',label:'Kuittien vastaanotto',kind:'mailbox',providers:[['exchange','Microsoft Exchange'],['gmail','Google Workspace']]},
    {key:'archive',label:'Tositteiden arkisto',kind:'folder',providers:[['drive','Google Drive'],['sharepoint','Microsoft SharePoint / OneDrive']]}
  ];
  const maxAge=15*60*1000;
  // This release accepts synthetic catalog data only. Real provider discovery must
  // be supplied by an authenticated owner-only backend with scoped permissions.
  function validateCatalog(catalog,now=Date.now()){
    if(!catalog||catalog.environment!=='TEST'||catalog.synthetic!==true||!Array.isArray(catalog.resources))return [];
    const result=[],keys=new Set(),duplicates=new Set();
    for(const entry of catalog.resources){
      if(!entry||entry.verified!==true||entry.synthetic!==true||typeof entry.id!=='string'||!entry.id.trim()||entry.id.length>200||
         typeof entry.label!=='string'||!entry.label.trim()||entry.label.length>250)continue;
      const verified=Date.parse(entry.verifiedAt);
      if(!Number.isFinite(verified)||verified>now||now-verified>maxAge)continue;
      const field=fields.find(f=>f.key===entry.purpose);
      if(!field||field.kind!==entry.kind||!field.providers.some(([key])=>key===entry.provider))continue;
      if(entry.kind==='mailbox'&&entry.access!=='READ_ONLY')continue;
      if(entry.kind==='folder'&&entry.access!=='ARCHIVE_SCOPED')continue;
      const key=[entry.purpose,entry.provider,entry.id].join('|');
      if(keys.has(key)){duplicates.add(key);continue;}
      keys.add(key);result.push({...entry,key});
    }
    return result.filter(entry=>!duplicates.has(entry.key));
  }
  const mounted=new WeakMap();
  function mount(container,{catalog=null}={}){
    if(!container)return null;
    if(mounted.has(container))return mounted.get(container);
    const doc=container.ownerDocument,controls=new Map();
    const status=doc.createElement('p');status.className='finance-settings-note';status.setAttribute('role','status');
    container.replaceChildren(status);
    const options=(select,list)=>{select.replaceChildren();for(const [value,label] of list){const o=doc.createElement('option');o.value=value;o.textContent=label;select.append(o);}};
    for(const field of fields){
      const section=doc.createElement('div');section.className='form-grid';section.style.marginBottom='12px';
      const providerBox=doc.createElement('div');providerBox.className='form-group full';
      const providerLabel=doc.createElement('label');providerLabel.textContent=field.label+' – palveluntarjoaja';providerLabel.htmlFor='finance-provider-'+field.key;
      const provider=doc.createElement('select');provider.className='form-control';provider.id=providerLabel.htmlFor;options(provider,field.providers);
      providerBox.append(providerLabel,provider);
      const targetBox=doc.createElement('div');targetBox.className='form-group full';
      const targetLabel=doc.createElement('label');targetLabel.textContent=field.label+' – varmennettu '+(field.kind==='mailbox'?'postilaatikko':'kansio');targetLabel.htmlFor='finance-target-'+field.key;
      const target=doc.createElement('select');target.id=targetLabel.htmlFor;target.className='form-control';
      targetBox.append(targetLabel,target);section.append(providerBox,targetBox);container.append(section);
      controls.set(field.key,{field,provider,target});
      provider.addEventListener('change',()=>refresh());
    }
    function refresh(){
      const entries=validateCatalog(catalog);
      for(const {field,provider,target} of controls.values()){
        const previous=target.value;
        const matching=entries.filter(e=>e.purpose===field.key&&e.provider===provider.value);
        options(target,[['',matching.length?'Valitse varmennettu kohde':'Ei varmennettuja kohteita'],...matching.map(e=>[e.id,e.label])]);
        target.disabled=matching.length===0;
        if(matching.some(e=>e.id===previous))target.value=previous;
      }
      status.textContent=entries.length
        ?'TEST – vain synteettiset varmennetut kohteet. Valinta ei tallenna asetuksia eikä käynnistä vastaanottoa.'
        :'Ei varmennettua palveluyhteyttä. Postilaatikoiden ja arkistokansion valinta avautuu vasta omistajan suojatun yhteyden käyttöönoton jälkeen. Osoitteita tai kansiopolkuja ei syötetä käsin. Ei tuontia, tallennusta eikä lähetyksiä.';
    }
    const controller={refresh};
    mounted.set(container,controller);refresh();
    return controller;
  }
  return {mount,validateCatalog};
});
