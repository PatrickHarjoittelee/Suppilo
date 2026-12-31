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

  // Incident reconciliation is read-only. No delivery result can release a
  // hold, write to CRM or authorize another send.
  const incidentId='ETJ-FOLLOWUP-20261231', initialId='TPL-ETJ-FOLLOWUP-20261231-0';
  const noticeSubject=s=>val(s).replace(/^ei voitu toimittaa:\s*/i,'').replace(/^undeliverable:\s*/i,'').trim();
  function ndrRecipient(s){return email(val(s).match(/Delivery has failed to these recipients or groups:\s*(?:<[^>]+>\s*)*([^\s<>()]+@[^\s<>()]+)/i)?.[1]?.replace(/[.,;:]$/,''));}
  function reconcile(c,crm,queue,notices,systemRestriction){
    if(c?.id!==incidentId||c.aloitusmalli_id!==initialId)throw Error('Kampanja ei täsmää.');
    const states=crm.slice(1), sent=c.recipients.filter(r=>r.tila==='LAHETETTY');
    const addressCounts=new Map();for(const r of sent)addressCounts.set(email(r.sahkoposti),(addressCounts.get(email(r.sahkoposti))||0)+1);
    const rows=sent.map(r=>{
      const records=states.filter(x=>x[0]===r.tili_id);
      let acts=[];try{if(records.length===1)acts=JSON.parse(records[0][6]||'[]');}catch{}
      const candidates=Array.isArray(acts)?acts.filter(a=>a.tyyppi==='sahkoposti'&&a.bulkTemplateId===initialId&&a.contactId===r.contact_id&&email(a.bulkRecipientEmail)===email(r.sahkoposti)&&a.id&&Date.parse(a.created_at)>=Date.parse('2026-12-30T22:00:00Z')&&Date.parse(a.created_at)<Date.parse('2026-12-31T22:00:00Z')):[];
      const a=candidates.length===1&&addressCounts.get(email(r.sahkoposti))===1?candidates[0]:null;
      const linked=a?queue.slice(1).filter(q=>q[2]===a.id):[];
      const q=linked.filter(q=>q[1]===r.tili_id&&q[3]===r.contact_id&&email(q[4])===email(c.lahettaja_email)&&email(q[5])===email(r.sahkoposti)&&q[8]===('TPL-ETJ-FOLLOWUP-20261231-'+(q[7]==='1'?'3':q[7]==='2'?'10':'invalid')));
      const validQueue=q.length===2&&linked.length===2&&new Set(q.map(x=>x[7])).size===2&&new Set(q.map(x=>x[0])).size===2;
      const matched=a?notices.filter(m=>systemRestriction(m)&&noticeSubject(m.subject)===a.aihe&&ndrRecipient(m.bodyPreview)===email(r.sahkoposti)&&Date.parse(m.receivedDateTime)>=Date.parse(a.created_at)&&Date.parse(m.receivedDateTime)<=Date.parse(a.created_at)+86400000):[];
      const unique=new Set(matched.map(m=>m.id).filter(Boolean));
      const status=!a?'TÄSMÄYTYS PUUTTUU':unique.size===1&&matched.length===1?'NDR VAHVISTETTU':unique.size===0?'EI TOIMITUSVAHVISTUSTA':'RISTIRIITAINEN NDR';
      return {company:r.yritys,recipient:r.sahkoposti,accountId:r.tili_id,contactId:r.contact_id,ticket:a?.id||'',originalSubject:a?.aihe||'',status,queueCount:q.length,queueValid:validQueue,reminders:q.map(x=>({id:x[0],due:x[6],state:x[9]}))};
    });
    return {rows,failed:rows.filter(r=>r.status==='NDR VAHVISTETTU').length,unknown:rows.filter(r=>r.status==='EI TOIMITUSVAHVISTUSTA').length,blocked:rows.filter(r=>!['NDR VAHVISTETTU','EI TOIMITUSVAHVISTUSTA'].includes(r.status)).length,validSeries:rows.filter(r=>r.queueValid).length};
  }

  function matchedDraft(c,r,now=new Date()){
    if(c?.id!==incidentId||c.aloitusmalli_id!==initialId||r?.status!=='NDR VAHVISTETTU'||!r.ticket||!r.queueValid)throw Error('Luonnosta ei voi esikatsella: täsmäytys tai muistutussarja puuttuu.');
    const rows=c.recipients.filter(x=>x.tila==='LAHETETTY'&&x.tili_id===r.accountId&&x.contact_id===r.contactId&&email(x.sahkoposti)===email(r.recipient));
    if(rows.length!==1)throw Error('Vastaanottaja ei täsmää.');
    const rendered=renderTemplate(c,0,rows[0]);
    if(rendered.subject!==r.originalSubject)throw Error('Viestipohjan aihe on muuttunut; tarkista erikseen.');
    const expired=hasExpired(c,now);
    return {subject:rendered.subject,body:rendered.body,recipient:rows[0].sahkoposti,company:rows[0].yritys,name:rows[0].nimi,ticket:r.ticket,expired,label:expired?'VANHENTUNUT POHJA – vain historiallinen esikatselu':'TARKISTAMATON LUONNOS – vain esikatselu',deadline:c.voimassa_asti_helsinki};
  }
  const api={snapshot,renderTemplate,hasExpired,previewDocument,campaignHeaders,recipientHeaders,templateHeaders,reconcile,ndrRecipient,matchedDraft};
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
    if(c.id===incidentId){
      const recovery=section(),action=button('Toimitusten täsmäytys (vain luku)',async()=>{
        action.disabled=true;const details=node('p','Tarkistetaan…');recovery.append(details);
        try{
          const safety=root.SuppiloMailSafety;
          const auth=await microsoftAccessTokenSilentOnly();
          if(!safety||!auth?.token||email(auth.sender)!==email(c.lahettaja_email))throw Error('Yhdistä kampanjan oma Outlook-tunnus Asetuksissa.');
          const [cr,rr,tr,crm,queue]=await Promise.all([sheetGet('Kampanjat!A:N'),sheetGet("'Kampanjan vastaanottajat'!A:K"),sheetGet("'Sähköpostimallit'!A:F"),sheetGet("'CRM-tila'!A:M"),sheetGet('Muistutusjono!A:S')]);
          const fresh=snapshot(cr,rr,tr,currentUserEmail).find(x=>x.id===incidentId);
          if(!fresh||email(fresh.lahettaja_email)!==email(auth.sender))throw Error('Ajantasainen kampanja ei täsmää.');
          const filter='receivedDateTime ge 2026-12-31T00:00:00Z and receivedDateTime lt 2027-01-02T00:00:00Z';
          const projection='id,subject,bodyPreview,receivedDateTime,from,sender';
          let next='https://graph.microsoft.com/v1.0/me/messages?$filter='+encodeURIComponent(filter)+'&$select='+projection+'&$top=100',notices=[],seen=new Set(),detailsCount=0;
          const subjects=new Set([fresh.aihe,...crm.slice(1).flatMap(row=>{try{return JSON.parse(row[6]||'[]').filter(a=>a.bulkTemplateId===initialId).map(a=>a.aihe)}catch{return []}})]);
          for(let page=0;next&&page<30;page++){
            const u=new URL(next);if(u.origin!=='https://graph.microsoft.com'||u.pathname!=='/v1.0/me/messages'||(u.searchParams.get('$select')||'').split(',').sort().join(',')!==projection.split(',').sort().join(','))throw Error('Outlook-tarkistus jäi epävarmaksi.');
            const res=await fetch(next,{headers:{Authorization:'Bearer '+auth.token}});if(!res.ok)throw Error('Outlook-tarkistus epäonnistui.');
            const data=await res.json();if(!Array.isArray(data.value)||email(microsoftAccount?.username)!==email(auth.sender))throw Error('Outlook-tunnus tai tulos muuttui.');
            for(const m of data.value){if(!m.id||seen.has(m.id))continue;seen.add(m.id);if(!safety.isSystemDeliveryNotice(m)||!subjects.has(noticeSubject(m.subject)))continue;
              let report=m;
              if(!safety.isSystemSenderRestriction(m)||!ndrRecipient(m.bodyPreview)){
                if(++detailsCount>350)throw Error('Toimitusvirheiden tarkistus jäi kesken.');
                const d=await fetch('https://graph.microsoft.com/v1.0/me/messages/'+encodeURIComponent(m.id)+'?$select=id,subject,body,receivedDateTime,from,sender',{headers:{Authorization:'Bearer '+auth.token}});if(!d.ok)throw Error('Toimitusvirheraportin tarkistus epäonnistui.');
                report=await d.json();if(report?.id!==m.id||!safety.isSystemDeliveryNotice(report)||typeof report.body?.content!=='string')throw Error('Toimitusvirheraportin täsmäytys epäonnistui.');
                report={...report,bodyPreview:ndrRecipient(m.bodyPreview)?m.bodyPreview:htmlToPlainText(report.body.content)};
              }
              if(safety.isSystemSenderRestriction(report))notices.push(report);
            }next=data['@odata.nextLink']||null;
          }
          if(next||email(microsoftAccount?.username)!==email(auth.sender))throw Error('Tarkistus ei valmistunut.');
          const result=reconcile(fresh,crm,queue,notices,safety.isSystemSenderRestriction);
          details.textContent=`${result.rows.length} kirjattua lähetystä · ${result.failed} täsmäävää toimitusvirhettä · ${result.unknown} ilman toimitusvahvistusta · ${result.blocked} täsmäytettävää · ${result.validSeries} ehjää kahden muistutuksen sarjaa.`;
          recovery.append(node('p','Ei lähetys- tai tietomuokkaustoimintoa. Ennen mitään myöhempää muutosta tarvitaan riippumaton Exchange Message Trace ja erikseen tarkistettu korvaava viesti. Alkuperäiset tikettilinkit ja ajastukset säilyvät.'));
          const table=node('div',null,'campaign-review-list'),draftPanel=section();draftPanel.setAttribute('data-matched-draft','');
          const draftRows=new Set(result.rows.filter(r=>{try{matchedDraft(fresh,r);return true;}catch{return false;}}));
          const readyCount=draftRows.size;
          let onlyDrafts=false;
          const draftFilter=button('Palautuneet luonnokset ('+readyCount+')',()=>{onlyDrafts=!onlyDrafts;draftFilter.setAttribute('aria-pressed',String(onlyDrafts));draftPanel.replaceChildren();drawRecoveryRows();});
          draftFilter.setAttribute('aria-pressed','false');recovery.append(draftFilter);
          recovery.append(node('p',readyCount+' täsmäävää toimitusvirhettä ja ehjää muistutussarjaa: yksittäisen luonnoksen esikatselu. Voimassaolo päättyy '+fresh.voimassa_asti_helsinki+' (Helsinki). Ei lähetysvalmiita luonnoksia.'));
          function drawRecoveryRows(){
          table.replaceChildren();
          for(const r of result.rows){
            if(onlyDrafts&&!draftRows.has(r))continue;
            const line=node('div',null,'campaign-review-row');
            line.append(node('div',r.company+' · '+r.recipient),node('div',r.status+' · '+(r.ticket||'tiketistä ei varmuutta')+' · '+r.queueCount+'/2 muistutusta'+(r.queueValid?'':' (tarkista)')),node('div',r.reminders.map(q=>q.id+' / '+q.due+' / '+q.state).join(' · ')));
            if(draftRows.has(r))line.append(button('Esikatsele luonnos',()=>{
              draftPanel.replaceChildren();
              try{
                const d=matchedDraft(fresh,r);
                draftPanel.append(node('strong',d.label),node('p','Määräaika '+d.deadline+' (Helsinki). Ei lähetettäväksi. Riippumaton toimitusvarmistus ja erillinen hyväksyntä tarvitaan.'),node('p','Vastaanottaja: '+d.name+' · '+d.company+' · '+d.recipient),node('p','Alkuperäinen tiketti: '+d.ticket),node('p','Aihe: '+d.subject));
                const frame=node('iframe');frame.title='Täsmäytetyn viestin luonnoksen esikatselu';frame.setAttribute('sandbox','');frame.srcdoc=previewDocument(d.body);draftPanel.append(frame);
              }catch(e){draftPanel.append(node('p',e.message));}
              draftPanel.scrollIntoView({block:'nearest'});
            }));
            table.append(line);
          }
          if(!table.children.length)table.append(node('p','Ei täsmäytettyjä luonnosesikatseluja.'));
          }
          drawRecoveryRows();recovery.append(table,draftPanel);
        }catch(e){details.textContent=e.message;}finally{action.disabled=false;}
      });recovery.append(action);content.append(recovery);
    }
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
