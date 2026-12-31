/* Suppilo mail safety: provider acceptance is not recipient delivery. */
(function(root){
  'use strict';
  const norm=x=>String(x||'').trim().toLowerCase();
  function isSenderRestriction(text){
    return /\b550[\s\S]{0,40}\b5\.1\.8\b|\bbad outbound sender\b|\bAS\(42004\)/i.test(String(text||''));
  }
  function isDeliveryNotice(text){
    return isSenderRestriction(text)||/^(undeliverable|ei voitu toimittaa|delivery status notification|non-delivery report)\b/i.test(String(text||'').trim());
  }
  function retryUntil(value,now=Date.now()){
    const raw=String(value||'').trim();if(!raw)return 0;
    if(/^\d+$/.test(raw))return now+Number(raw)*1000;
    const parsed=Date.parse(raw);return Number.isFinite(parsed)&&parsed>now?parsed:0;
  }
  // Deliberately do not infer delivery from a Graph acceptance, sent folder,
  // absence of an NDR, legacy status or manually edited task status. A future
  // controlled message-trace integration must set these fields with evidence.
  function hasVerifiedDelivery(a){return !!a&&a.transportState==='delivered' && a.transportEvidence==='exchange_message_trace'&&Boolean(a.transportTraceId)&&Number.isFinite(Date.parse(a.transportVerifiedAt||''));}
  function reminderHoldReason(row,original){
    if(!original||original.id!==row.ticket_id||original.contactId!==row.contact_id)return 'Alkuperäistä viestiä ei voitu täsmäyttää; ei lähetetä';
    if(original.transportState==='failed'||/toimitusvirhe|550\s+5\.1\.8/i.test(String(original.tila||'')+' '+String(original.deliveryError||'')+' '+String(original.muistiinpanot||'')))return 'Alkuperäinen viesti epäonnistui; ei lähetetä';
    if(!hasVerifiedDelivery(original)||norm(original.transportRecipient)!==norm(row.recipient_email))return 'Alkuperäisen viestin toimitusta ei ole vahvistettu; ei lähetetä';
    return 'Alkuperäinen toimitus vahvistettu; jatkoviesti edellyttää erillistä tarkistusta';
  }
  const api={isSenderRestriction,isDeliveryNotice,retryUntil,hasVerifiedDelivery,reminderHoldReason};
  if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
  root.SuppiloMailSafety=api;
})(typeof window==='undefined'?globalThis:window);
