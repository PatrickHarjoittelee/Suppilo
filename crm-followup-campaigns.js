/* Jatkoviestikampanjat: tallennettujen luonnosten erillinen tarkistusnäkymä.
 * Ei kirjoituksia, Outlook-kutsuja, kauppavaiheen siirtoa tai muistutusajoa.
 * Ensikontaktin massalähetyksen vaiheportti säilyy ennallaan. */
(function(root){
  'use strict';
  const campaignHeaders=['id','nimi','projekti','tila','omistaja_email','lahettaja_email','luotu_at','voimassa_asti_helsinki','aihe','sisalto_html','kuvaus','aloitusmalli_id','muistutus_3pv_id','muistutus_10pv_id'];
  const recipientHeaders=['kampanja_id','tili_id','contact_id','yritys','nimi','rooli','sahkoposti','tila','syy','varmennettu_at','ytunnus'];
  const templateHeaders=['id','nimi','aihe','sisalto','created_at','sulkee_kaupan'];
  const val=v=>String(v??'');
  const email=v=>val(v).trim().toLowerCase();
  const escape=v=>val(v).replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
  const first=v=>val(v).trim().split(/\s+/)[0]||'';
  function records(rows,headers){
    if(!Array.isArray(rows)||!rows.length||headers.some((h,i)=>val(rows[0]?.[i])!==h)) throw new Error('Kampanjasivun sarakkeet eivät täsmää.');
    return rows.slice(1).filter(r=>val(r[0]).trim()).map(r=>Object.fromEntries(headers.map((h,i)=>[h,val(r[i])])));
  }
  function snapshot(campaignRows,recipientRows,templateRows,owner){
    const campaigns=records(campaignRows,campaignHeaders).filter(c=>email(c.omistaja_email)===email(owner)&&email(owner));
    if(new Set(campaigns.map(c=>c.id)).size!==campaigns.length) throw new Error('Kampanjatunnus esiintyy kahdesti.');
    const recipients=records(recipientRows,recipientHeaders),templates=records(templateRows,templateHeaders);
    const templateMap=new Map(templates.map(t=>[t.id,t]));
    return campaigns.map(c=>{
      const rows=recipients.filter(r=>r.kampanja_id===c.id);
      const accountCount=new Map(),emails=new Map();
      for(const row of rows){accountCount.set(row.tili_id,(accountCount.get(row.tili_id)||0)+1);emails.set(email(row.sahkoposti),(emails.get(email(row.sahkoposti))||0)+1);}
      const checked=rows.map(row=>{
        let reason=row.syy;
        let state=row.tila;
        if(state==='LUONNOS'&&(!row.tili_id||!row.contact_id||!row.yritys||!first(row.nimi)||!row.rooli||!row.varmennettu_at||!/^\S+@\S+\.\S+$/.test(row.sahkoposti)||accountCount.get(row.tili_id)!==1||emails.get(email(row.sahkoposti))!==1)){
          state='PIDOSSA'; reason='Puutteellinen tai päällekkäinen kampanjarivi';
        }
        return {...row,tila:state,syy:reason};
      });
      return {...c,recipients:checked,steps:[{day:0,template:templateMap.get(c.aloitusmalli_id)},{day:3,template:templateMap.get(c.muistutus_3pv_id)},{day:10,template:templateMap.get(c.muistutus_10pv_id)}]};
    });
  }
  function renderTemplate(campaign,step,row){
    const tpl=campaign.steps.find(s=>s.day===step)?.template;
    if(!tpl||tpl.sulkee_kaupan==='1'||!tpl.aihe||!tpl.sisalto) throw new Error('Viestipohja puuttuu tai ei sovellu kampanjaan.');
    const vars={etunimi:first(row.nimi),nimi:row.nimi,yritys:row.yritys};
    const token=/\{\{(\w+)\}\}/g;
    const fill=(str,html)=>val(str).replace(token,(m,k)=>Object.hasOwn(vars,k)?(html?escape(vars[k]):vars[k]):m);
    const body=fill(tpl.sisalto,true),subject=fill(tpl.aihe,false);
    if(token.test(body)||/\{\{\w+\}\}/.test(subject)) throw new Error('Viestipohjassa on täyttämätön muuttuja.');
    return {subject,body};
  }
  function hasExpired(c,now=new Date()){
    const ymd=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Helsinki',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
    return !/^\d{4}-\d{2}-\d{2}$/.test(c.voimassa_asti_helsinki)||ymd>c.voimassa_asti_helsinki;
  }
  // Preview never loads remote links/images, forms, scripts or iframe code.  The
  // actual template remains unchanged in Sheets; only the display is filtered.
  function previewDocument(body){
    const d=new DOMParser().parseFromString(body,'text/html');
    const allowed=new Set(['P','DIV','SPAN','BR','B','STRONG','EM','I','U','A','TABLE','TBODY','THEAD','TR','TH','TD','H1','H2','H3','UL','OL','LI','FONT','HR']);
    const attrs=new Set(['style','bgcolor','width','height','align','border','cellspacing','cellpadding','role','color','face']);
    for(const element of Array.from(d.body.querySelectorAll('*'))){
      if(!allowed.has(element.tagName)){element.remove();continue;}
      for(const attr of Array.from(element.attributes))if(!attrs.has(attr.name.toLowerCase()))element.removeAttribute(attr.name);
      if(element.tagName==='A')element.setAttribute('aria-disabled','true');
    }
    return '<!doctype html><html lang="fi"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; form-action \'none\'; base-uri \'none\'"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:14px;font:15px/1.5 Arial,sans-serif;color:#20382c;background:white;overflow-wrap:anywhere">'+d.body.innerHTML+'</body></html>';
  }
  const api={snapshot,renderTemplate,hasExpired,previewDocument,campaignHeaders,recipientHeaders,templateHeaders};
  if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
  root.SuppiloFollowupCampaigns=api;
  if(typeof document==='undefined')return;
  let generation=0, dialog, owned=[], selectedCampaign=null, selectedRow=null, selectedStep=0;
  function node(tag,text,className){const el=document.createElement(tag);if(text!=null)el.textContent=text;if(className)el.className=className;return el;}
  function button(text,fn){const el=node('button',text,'btn btn-ghost btn-sm');el.type='button';el.addEventListener('click',fn);return el;}
  function close(){generation++;dialog?.remove();dialog=null;owned=[];selectedCampaign=null;selectedRow=null;}
  function section(){return node('div',null,'campaign-review-section');}
  function draw(){
    if(!dialog)return;
    const content=dialog.querySelector('[data-campaign-content]');content.replaceChildren();
    if(!owned.length){content.append(node('p','Sinulle ei ole tallennettu jatkoviestikampanjoita.'));return;}
    const select=node('select',null,'form-control');select.setAttribute('aria-label','Kampanja');
    for(const c of owned){const o=node('option',c.nimi);o.value=c.id;o.selected=c.id===selectedCampaign?.id;select.append(o);}
    select.addEventListener('change',()=>{selectedCampaign=owned.find(c=>c.id===select.value);selectedRow=null;selectedStep=0;draw();});content.append(select);
    const c=selectedCampaign||owned[0];selectedCampaign=c;
    const draft=c.recipients.filter(r=>r.tila==='LUONNOS').length,held=c.recipients.filter(r=>r.tila==='PIDOSSA').length;
    const summary=section();summary.append(node('strong',`${c.tila} · ${draft} vastaanottajaa · ${held} pidossa`),node('p',`${c.projekti} · lähettäjä ${c.lahettaja_email} · voimassa ${c.voimassa_asti_helsinki}`),node('p',c.kuvaus));
    if(hasExpired(c))summary.append(node('strong','Määräaika päättynyt – ei lähetettäväksi.'));
    const sent=c.recipients.filter(r=>r.tila==='LAHETETTY').length, uncertain=c.recipients.filter(r=>r.tila==='LAHETYS_KESKEN').length; if(sent||uncertain)summary.append(node('p',`${sent} lähetyspyyntö kirjattu (toimitus vahvistamatta) · ${uncertain} käsittelyssä tai epävarma (ei automaattista uusintaa).`)); summary.append(node('p','Tämä on tarkistusnäkymä. Lähetys edellyttää erillistä vahvistusta massalähetyksessä.'));content.append(summary);
    const stepBar=section();for(const step of c.steps){const label=step.day===0?'Aloitus':`+${step.day} pv`;const btn=button(label,()=>{selectedStep=step.day;drawPreview();});btn.disabled=!step.template;btn.setAttribute('aria-pressed',String(step.day===selectedStep));stepBar.append(btn);}content.append(stepBar);
    const filters=section(),search=node('input',null,'form-control');search.type='search';search.placeholder='Hae yritystä tai yhteyshenkilöä';search.setAttribute('aria-label',search.placeholder);
    const show=node('select',null,'form-control');for(const [v,t] of [['LUONNOS','Luonnokset'],['PIDOSSA','Pidossa'],['LAHETETTY','Lähetyspyynnöt kirjattu'],['LAHETYS_KESKEN','Käsittelemättä / epävarma'],['all','Kaikki']]){const opt=node('option',t);opt.value=v;show.append(opt);}filters.append(search,show);content.append(filters);
    const list=section();list.classList.add('campaign-review-list');content.append(list);
    const preview=section();preview.setAttribute('data-preview','');content.append(preview);
    function drawPreview(){
      preview.replaceChildren();
      for(const [i,btn] of Array.from(stepBar.querySelectorAll('button')).entries())btn.setAttribute('aria-pressed',String(c.steps[i].day===selectedStep));
      if(!selectedRow)selectedRow=c.recipients.find(r=>r.tila==='LUONNOS')||c.recipients[0];
      if(!selectedRow){preview.append(node('p','Ei vastaanottajia.'));return;}
      const r=selectedRow;
      try{const msg=renderTemplate(c,selectedStep,r);preview.append(node('strong',`Vastaanottaja: ${r.nimi} · ${r.yritys}`),node('p',`Aihe: ${msg.subject}`));if(r.syy)preview.append(node('p',`Pidossa: ${r.syy}`));const frame=node('iframe');frame.title='Personoidun sähköpostin esikatselu';frame.setAttribute('sandbox','');frame.srcdoc=previewDocument(msg.body);preview.append(frame);}
      catch(e){preview.append(node('p',e.message));}
    }
    function drawList(){
      list.replaceChildren();const term=search.value.trim().toLowerCase();const visible=c.recipients.filter(r=>(show.value==='all'||r.tila===show.value)&&(!term||`${r.yritys} ${r.nimi} ${r.sahkoposti}`.toLowerCase().includes(term)));
      list.append(node('p',`${visible.length} vastaanottajaa`));for(const r of visible){const line=node('div',null,'campaign-review-row');const name=node('div');name.append(node('strong',r.yritys),node('div',`${r.nimi} · ${r.rooli}`),node('div',r.sahkoposti));if(r.syy)name.append(node('div',r.syy));line.append(name,button('Esikatsele',()=>{selectedRow=r;drawPreview();preview.scrollIntoView({block:'nearest'});}));list.append(line);}if(!visible.length)list.append(node('p','Ei osumia.'));
    }
    search.addEventListener('input',drawList);show.addEventListener('change',drawList);drawList();drawPreview();
  }
  async function open(){
    close();const run=++generation;
    const owner=typeof currentUserEmail==='string'?currentUserEmail:'';
    dialog=node('div',null,'modal-overlay campaign-review-overlay');dialog.id='followup-campaign-modal';dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');
    const card=node('div',null,'modal campaign-review-card'),head=node('div',null,'modal-header');head.append(node('div','Jatkoviestikampanjat','modal-title'),button('Sulje',close));card.append(head);const content=node('div','Ladataan kampanjat…','campaign-review-content');content.setAttribute('data-campaign-content','');card.append(content);dialog.append(card);document.body.append(dialog);dialog.addEventListener('click',e=>{if(e.target===dialog)close();});
    if(!owner){content.textContent='Kirjaudu CRM:ään nähdäksesi omat kampanjasi.';return;}
    try{
      const [c,r,t]=await Promise.all([sheetGet('Kampanjat!A:N'),sheetGet("'Kampanjan vastaanottajat'!A:K"),sheetGet("'Sähköpostimallit'!A:F")]);
      if(run!==generation||!dialog)return;
      owned=snapshot(c,r,t,owner);selectedCampaign=owned[0];selectedStep=0;draw();
    }catch(e){if(run===generation&&dialog)content.textContent='Kampanjaluonnoksia ei voitu ladata. ' + (e?.message||'Tarkista Sheets-yhteys.');}
  }
  root.openFollowupCampaigns=open;
})(typeof window==='undefined'?globalThis:window);
