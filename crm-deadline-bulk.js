/* One-day owner-reviewed campaign, using the existing Bulk UI. No automatic send. */
(function(root){
  'use strict';
  const ID='ETJ-FOLLOWUP-20261231', TEMPLATE='TPL-ETJ-FOLLOWUP-20261231-0', DATE='2026-12-31';
  const stages=new Set(['Uusi','Liidi','Tietojenkeruu','Kontaktoi','Sovi tapaaminen','Tarjous työn alla','Selvitä tarve','Mahdollisuus']);
  const norm=x=>String(x??'').trim().toLowerCase();
  const day=(now=new Date())=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Helsinki',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
  function liveDay(now){return day(now)===DATE;}
  function accountAllowed(p){return p&&p.kampanja==='ETJ+'&&stages.has(p.vaihe);}
  function suppressed(acts,now=new Date()){
    return acts.some(a=>((a.thread||[]).some(t=>t.dir==='in'))||
      /toimitusvirhe|undeliverable|delivery fail|bounce|markkinointikiel|unsubscribe|ei halua.*viest/i.test([a.tila,a.aihe,a.teksti,a.muistiinpanot].join(' '))||
      (a.tyyppi==='sahkoposti'&&(a.tila==='Toimitettu'||a.transportState)&&[a.created_at,a.completed_at].some(x=>{const d=new Date(x||'');return !isNaN(d)&&day(d)===day(now);})));
  }
  // Only these exact warning reasons are reviewable; any extra reason is
  // a hard hold. Approval never changes CRM verification data.
  const warningReasons=new Set(['varmennettu suora osoite puuttuu','varmennus puutteellinen','lähdevarmennus puutteellinen','roolin yhteys energiavastuuseen epäselvä','aiempi lähetys nykyosoitteeseen varmistamatta','työosoitteen domain poikkeaa varmennetusta']);
  const generic=new Set(['info','sales','myynti','office','toimisto','hello','contact','yhteys','support','tuki','asiakaspalvelu','customer.service','customerservice','reception','vastaanotto','booking','varaus','reservations','laskutus','billing','accounting','hr','rekry','recruitment','jobs','careers','marketing','markkinointi']);
  function warningOnly(row){const reasons=norm(row?.syy).split(';').map(x=>x.trim()).filter(Boolean);return row?.tila==='PIDOSSA'&&reasons.length>0&&reasons.every(x=>warningReasons.has(x));}
  function directNamed(c){const email=norm(c?.sahkoposti);return !!norm(c?.nimi)&&!norm(c.nimi).startsWith('#')&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)&&!generic.has(email.split('@')[0]);}
  const badStatus=x=>/invalid|bounce|undeliverable|blocked|unsubscrib|rejected|not.?found|poistunut|virheellinen|kielletty/i.test(String(x||''));
  function priorDelivery(acts,c,now=new Date()){
    const email=norm(c?.sahkoposti);if(!email)return false;
    return acts.some(a=>a.tyyppi==='sahkoposti'&&a.tila==='Toimitettu'&&a.contactId===c.id&&
      (norm(a.bulkRecipientEmail)===email||String(a.teksti||'').toLowerCase().split(/[^a-z0-9._%+@-]+/).includes(email))&&
      [a.completed_at,a.created_at].some(x=>{const d=new Date(x||'');return !isNaN(d)&&day(d)<day(now);}));
  }
  function warningAuto(row,acts,c,now){return warningOnly(row)&&!norm(row.syy).includes('roolin yhteys')&&priorDelivery(acts,c,now);}
  function approvalKey(row){return JSON.stringify([row?.tili_id,row?.contact_id,row?.yritys,row?.nimi,norm(row?.sahkoposti),row?.syy]);}
  function match(row,p,c,warning=false){
    return !!row&&accountAllowed(p)&&row.tili_id===p.spara_id&&row.contact_id===c?.id&&row.yritys===p.yritys_nimi&&row.nimi===c.nimi&&norm(row.sahkoposti)===norm(c.sahkoposti)&&directNamed(c)&&
      (warning?warningOnly(row)&&!badStatus(c.contact_status)&&!badStatus(c.email_status):row.tila==='LUONNOS'&&c.contact_status==='verified'&&c.email_status==='verified');
  }
  function freshMatch(row,account,contact,verify,crm,p,c,now,warning=false){
    if(!liveDay(now)||!match(row,{...p,vaihe:crm?.[1]},c,warning)||account?.[0]!==p.spara_id||account[1]!=='ETJ+'||account[4]!==row.yritys||contact?.[0]!==c.id||contact[1]!==p.spara_id||contact[2]!==row.nimi||norm(contact[5])!==norm(row.sahkoposti)||crm?.[0]!==p.spara_id)return false;
    if(warning){if(verify?.[0]&&(verify[0]!==c.id||[verify[2],verify[3],verify[4]].some(badStatus)))return false;}
    else if(verify?.[0]!==c.id||verify[3]!=='verified'||verify[4]!=='verified')return false;
    if(/poissuljettu aktiivisesta|markkinointikiel|ei kontaktoida|ei sähköpost|unsubscribe|älä kontaktoi/i.test([account[18],account[19],account[20],crm[5]].join(' ')))return false;
    try{return !suppressed(JSON.parse(crm[6]||'[]'),now);}catch{return false;}
  }
  const api={ID,TEMPLATE,DATE,stages,liveDay,accountAllowed,suppressed,match,freshMatch,norm,warningOnly,warningAuto,approvalKey,priorDelivery};
  if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
  root.SuppiloDeadlineBulk=api;
})(typeof window==='undefined'?globalThis:window);
