const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const api=require('../crm-mail-safety.js');
const src=fs.readFileSync(require('node:path').join(__dirname,'../crm.html'),'utf8');
const row={ticket_id:'ticket-test',contact_id:'contact-test',recipient_email:'test@example.invalid'};
const original={id:row.ticket_id,contactId:row.contact_id,tila:'Toimitettu',done:true,transportRecipient:row.recipient_email};
test('Graph acceptance, old label, no NDR and explicit failure remain on hold',()=>{
 for(const a of [original,{...original,transportState:'submitted'},{...original,transportState:'failed'},{...original,transportState:'delivered'}]){
  assert.equal(api.hasVerifiedDelivery(a),false);assert.match(api.reminderHoldReason(row,a),/ei lähetetä/);
 }
 assert.match(api.reminderHoldReason(row,null),/täsmäyttää/);
 assert.match(api.reminderHoldReason(row,{...original,tila:'Toimitusvirhe'}),/epäonnistui/);
});
test('trace evidence matched to original still requires distinct review; wrong recipient remains held',()=>{
 const delivered={...original,transportState:'delivered',transportEvidence:'exchange_message_trace',transportTraceId:'TRACE-TEST-1',transportVerifiedAt:'2026-12-31T12:00:00Z'};
 assert.equal(api.hasVerifiedDelivery(delivered),true);assert.match(api.reminderHoldReason(row,delivered),/erillistä tarkistusta/);
 assert.match(api.reminderHoldReason(row,{...delivered,transportRecipient:'wrong@example.invalid'}),/ei lähetetä/);
});
test('sender restriction and delivery notices are not contacts replying',()=>{
 for(const value of ['550 5.1.8 Access denied, bad outbound sender AS(42004)','550 5.1.8','Bad outbound sender'])assert.equal(api.isSenderRestriction(value),true);
 assert.equal(api.isSenderRestriction('550 5.1.1 user unknown'),false);
 assert.equal(api.isDeliveryNotice('Ei voitu toimittaa: TEST'),true);assert.equal(api.isDeliveryNotice('Undeliverable: TEST'),true);
 assert.equal(api.isDeliveryNotice('Kiitos kiinnostavasta viestistä'),false);
 const notice={subject:'Undeliverable: TEST',bodyPreview:'550 5.1.8 Access denied, bad outbound sender',from:{emailAddress:{address:'postmaster@example.invalid'}}};
 assert.equal(api.isSystemDeliveryNotice(notice),true);assert.equal(api.isSystemDeliveryNotice({...notice,bodyPreview:'generic notice'}),true);assert.equal(api.isSystemSenderRestriction({...notice,bodyPreview:'generic notice'}),false);assert.equal(api.isSystemSenderRestriction(notice),true);assert.equal(api.isSystemSenderRestriction({...notice,from:{emailAddress:{address:'human@example.invalid'}}}),false);assert.equal(api.isSystemSenderRestriction({...notice,subject:'FW: quoted information'}),false);
});
test('Retry-After seconds and HTTP date; no automatic replay path',()=>{
 const now=Date.parse('2026-12-31T12:00:00Z');assert.equal(api.retryUntil('120',now),now+120000);assert.equal(api.retryUntil('Thu, 31 Dec 2026 12:05:00 GMT',now),now+300000);assert.equal(api.retryUntil('invalid',now),0);
 const bulk=src.slice(src.indexOf('async function startBulkEmailSend()'),src.indexOf('function soittoyritysCount'));
 assert.match(bulk,/x\.selected\.length>BULK_EMAIL_MAX_PER_RUN/);assert.match(bulk,/await assertBulkSenderAvailable\(token\)/);assert.match(bulk,/bulkRecordTransportError\(e\);[\s\S]*?break;/);assert.match(src,/const BULK_EMAIL_DELAY_MS = 60000;/);
 assert.match(bulk,/transportState:'submitted'/);assert.match(bulk,/localStorage.setItem\(bulkUncertainAttemptKey\(\),[\s\S]*?await createAndSendGraphMessage/);assert.match(src,/if\(sendRes.status!==202\)throw Error/);assert.match(bulk,/stopped='Kirjaus epäonnistui/);assert.doesNotMatch(bulk,/tila:'Toimitettu'/);
});
test('exact campaign and known failures are held; unrelated ordinary reminder path remains',()=>{
 const incident={...row,template_id:'TPL-ETJ-FOLLOWUP-20261231-3'},other={...row,template_id:'TPL-ORDINARY-3'};
 assert.equal(api.isIncidentReminder(incident,original),true);assert.equal(api.isIncidentReminder(other,{...original,bulkTemplateId:'TPL-ETJ-FOLLOWUP-20261231-0'}),true);
 assert.equal(api.isIncidentReminder(other,original),false);assert.equal(api.knownFailure(original),false);assert.equal(api.knownFailure({...original,transportState:'failed_sender'}),true);
 assert.equal(api.matchesOriginal(incident,original),true);assert.equal(api.matchesOriginal({...incident,recipient_email:'other@example.invalid'},original),false);
 const worker=src.slice(src.indexOf('async function processOverdueReminders('),src.indexOf('// Avaa saman lomakkeen'));
 assert.match(worker,/isIncidentReminder\(r,original\)\|\|window.SuppiloMailSafety.knownFailure\(original\)\)\{held\+\+;continue;\}/);
 assert.match(worker,/await assertBulkSenderAvailable\(token,sender\)/);assert.match(worker,/normalizedEmailAddress\(r.sender_email\)!==sender/);assert.match(worker,/createAndSendGraphMessage/);assert.match(worker,/maybeCreateSoittoyritysTask/);
 assert.match(src,/if\(reminderIncidentHold\(r\)\)/);assert.match(src,/const initialStatus=incident\?'blocked':'pending'/);
 assert.match(src,/if\(deadline\|\|window.SuppiloMailSafety.isIncidentTemplate\(x.templateId\)\)/);
});

test('provider preflight reads metadata and preview before an exact bounded NDR body',()=>{
 const check=src.slice(src.indexOf('async function assertBulkSenderAvailable('),src.indexOf('async function startBulkEmailSend()'));
 assert.match(check,/\$select=id,subject,bodyPreview,from,sender/);assert.doesNotMatch(check,/\$select=id,subject,body,bodyPreview/);
 assert.match(check,/if\(!safety.isSystemDeliveryNotice\(m\)\)continue;/);assert.match(check,/if\(!blocked\)\{[\s\S]*?detailsRead>50[\s\S]*?encodeURIComponent\(m.id\)/);
 assert.match(check,/report\?\.id!==m.id[\s\S]*?typeof report.body\?\.content!=='string'/);assert.match(check,/if\(next\)throw/);assert.match(check,/fields!=='bodyPreview,from,id,sender,subject'/);assert.match(check,/if\(!detail.ok\)throw/);
});
