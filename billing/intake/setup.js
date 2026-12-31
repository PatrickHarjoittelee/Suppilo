'use strict';
(async()=>{
  const $=id=>document.getElementById(id);
  const status=text=>{$('status').textContent=text;};
  let session;
  try{
    const response=await fetch('/api/session',{credentials:'same-origin',cache:'no-store'});
    if(response.status===401)return;
    if(!response.ok)throw Error();
    session=await response.json();if(!session.ok)throw Error();
  }catch(_){status('Suojattu yhteys ei vastaa. Yritä myöhemmin uudelleen.');return;}
  $('login').hidden=true;$('setup').hidden=false;
  const chosen={};
  let pickerReady=false;
  $('verify').disabled=true;
  const script=document.createElement('script');
  script.src='https://apis.google.com/js/api.js';
  script.onload=()=>gapi.load('picker',{callback:()=>{pickerReady=true;status('Valitse kumpikin arkistokansio.');},onerror:()=>status('Google-valitsin ei käynnistynyt.')});
  script.onerror=()=>status('Google-valitsin ei käynnistynyt.');
  document.head.append(script);
  for(const purpose of ['invoices','receipts'])$(purpose).addEventListener('click',()=>{
    if(!pickerReady){status('Google-valitsin latautuu.');return;}
    const view=new google.picker.DocsView(google.picker.ViewId.FOLDERS).setIncludeFolders(true).setSelectFolderEnabled(true);
    const picker=new google.picker.PickerBuilder().addView(view).setOAuthToken(session.accessToken).setDeveloperKey(session.pickerKey).setAppId(session.pickerAppId).setOrigin(location.origin).setCallback(data=>{
      if(data.action!==google.picker.Action.PICKED||!Array.isArray(data.docs)||data.docs.length!==1)return;
      const doc=data.docs[0];chosen[purpose]=String(doc.id||'');
      $(purpose+'-label').textContent=String(doc.name||'Valittu');
      $('verified').hidden=true;
      $('verify').disabled=!(chosen.invoices&&chosen.receipts&&chosen.invoices!==chosen.receipts);
    }).build();
    picker.setVisible(true);
  });
  $('verify').addEventListener('click',async()=>{
    $('verify').disabled=true;
    $('verified').hidden=true;
    status('Varmennetaan valitut kansiot ja rajatut Exchange-laatikot…');
    try{
      const response=await fetch('/api/verify',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json','X-Intake-CSRF':session.csrf},body:JSON.stringify(chosen)});
      const result=await response.json();if(!response.ok||!result.ok||result.intakeEnabled!==false)throw Error();
      $('catalog').replaceChildren();
      for(const field of result.resources){
        const label=document.createElement('label');
        label.textContent=(field.purpose==='invoices'?'Ostolaskut':'Kuitit')+' / '+(field.provider==='exchange'?'Exchange':'Drive');
        const select=document.createElement('select'),option=document.createElement('option');
        option.value=field.id;option.textContent=field.label;select.append(option);select.disabled=true;
        label.append(select);$('catalog').append(label);
      }
      $('verified').hidden=false;
      status(result.message);
    }catch(_){status('Varmennus epäonnistui. Tarkista käyttöoikeudet ja valitse vain hyväksytyt kansiot. Ei tuontia.');}
    finally{$('verify').disabled=false;}
  });
})();
