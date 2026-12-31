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
      (a.tyyppi==='sahkoposti'&&a.tila==='Toimitettu'&&[a.created_at,a.completed_at].some(x=>{const d=new Date(x||'');return !isNaN(d)&&day(d)===day(now);})));
  }
  function match(row,p,c){return !!row&&row.tila==='LUONNOS'&&accountAllowed(p)&&row.tili_id===p.spara_id&&row.contact_id===c?.id&&row.yritys===p.yritys_nimi&&row.nimi===c.nimi&&norm(row.sahkoposti)===norm(c.sahkoposti)&&c.contact_status==='verified'&&c.email_status==='verified';}
  function freshMatch(row,account,contact,verify,crm,p,c,now){
    if(!liveDay(now)||!match(row,{...p,vaihe:crm?.[1]},c)||account?.[0]!==p.spara_id||account[1]!=='ETJ+'||account[4]!==row.yritys||contact?.[0]!==c.id||contact[1]!==p.spara_id||contact[2]!==row.nimi||norm(contact[5])!==norm(row.sahkoposti)||verify?.[0]!==c.id||verify[3]!=='verified'||verify[4]!=='verified'||crm?.[0]!==p.spara_id)return false;
    if(/poissuljettu aktiivisesta|markkinointikiel|ei kontaktoida|ei sähköpost|unsubscribe|älä kontaktoi/i.test([account[18],account[19],account[20],crm[5]].join(' ')))return false;
    try{return !suppressed(JSON.parse(crm[6]||'[]'),now);}catch{return false;}
  }
  const api={ID,TEMPLATE,DATE,stages,liveDay,accountAllowed,suppressed,match,freshMatch,norm};
  if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
  root.SuppiloDeadlineBulk=api;
})(typeof window==='undefined'?globalThis:window);
