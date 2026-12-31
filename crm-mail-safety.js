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
  function isSystemDeliveryNotice(message){
    const subject=String(message?.subject||'').trim();
    if(!/^(undeliverable|ei voitu toimittaa|delivery status notification|non-delivery report|toimitus epäonnistui)\b/i.test(subject))return false;
    const addresses=[message?.from?.emailAddress?.address,message?.sender?.emailAddress?.address].map(norm);
    return addresses.some(a=>/^(microsoftExchange[0-9a-f]{12,}|postmaster|mailer-daemon)@/i.test(a));
  }
  function isSystemSenderRestriction(message){
    return isSystemDeliveryNotice(message)&&isSenderRestriction([message?.subject,message?.bodyPreview,message?.body?.content].join(' '));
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
  // Exact incident template identifiers are not customer identities. A
  // malformed or mismatched affected record is held, never treated as normal.
  const INCIDENT_TEMPLATE='TPL-ETJ-FOLLOWUP-20261231';
  function isIncidentTemplate(id){return ['0','3','10'].some(step=>id===INCIDENT_TEMPLATE+'-'+step);}
  function isIncidentReminder(row,original){return isIncidentTemplate(row?.template_id)||isIncidentTemplate(original?.bulkTemplateId);}
  function knownFailure(a){return !!a&&(String(a.transportState||'').startsWith('failed')||!!a.deliveryError||/toimitusvirhe|550\s+5\.1\.8/i.test(String(a.tila||'')+' '+String(a.muistiinpanot||''))||(a.thread||[]).some(t=>t.dir==='in'&&isDeliveryNotice([t.subject,t.preview].join(' '))));}
  function matchesOriginal(row,a){return !!a&&a.id===row.ticket_id&&a.contactId===row.contact_id&&!!norm(a.bulkRecipientEmail||a.transportRecipient)&&norm(a.bulkRecipientEmail||a.transportRecipient)===norm(row.recipient_email);}
  function reminderHoldReason(row,original){
    if(!matchesOriginal(row,original))return 'Alkuperäistä viestiä ei voitu täsmäyttää; ei lähetetä';
    if(knownFailure(original))return 'Alkuperäinen viesti epäonnistui; ei lähetetä';
    if(!hasVerifiedDelivery(original))return 'Alkuperäisen viestin toimitusta ei ole vahvistettu; ei lähetetä';
    return 'Alkuperäinen toimitus vahvistettu; jatkoviesti edellyttää erillistä tarkistusta';
  }
  const api={isSenderRestriction,isSystemDeliveryNotice,isSystemSenderRestriction,isDeliveryNotice,retryUntil,hasVerifiedDelivery,reminderHoldReason,isIncidentTemplate,isIncidentReminder,knownFailure,matchesOriginal};
  if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
  root.SuppiloMailSafety=api;
})(typeof window==='undefined'?globalThis:window);
