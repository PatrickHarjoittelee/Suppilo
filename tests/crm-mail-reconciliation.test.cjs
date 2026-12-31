const {test}=require('node:test');const assert=require('node:assert/strict');const api=require('../crm-followup-campaigns.js'),safety=require('../crm-mail-safety.js');
const id='ETJ-FOLLOWUP-20261231',tid='TPL-ETJ-FOLLOWUP-20261231-0';
const recipients=Array.from({length:255},(_,i)=>({tila:'LAHETETTY',tili_id:'A'+i,contact_id:'Y'+i,sahkoposti:'contact'+i+'@example.invalid',yritys:'Synthetic '+i}));
const campaign={id,aloitusmalli_id:tid,lahettaja_email:'sender@example.invalid',recipients};
const crm=[[],...recipients.map((r,i)=>[r.tili_id,'','','','','',JSON.stringify([{tyyppi:'sahkoposti',id:'TK'+i,bulkTemplateId:tid,contactId:r.contact_id,bulkRecipientEmail:r.sahkoposti,aihe:'Subject',created_at:'2026-12-31T13:32:00Z'}])])];
const queue=[[],...recipients.flatMap((r,i)=>['1','2'].map(n=>['R'+i+n,r.tili_id,'TK'+i,r.contact_id,campaign.lahettaja_email,r.sahkoposti,'2027-01-03T13:32:00Z',n,'TPL-ETJ-FOLLOWUP-20261231-'+(n==='1'?'3':'10'),'pending']))];
const notices=recipients.slice(0,160).map((r,i)=>({id:'NDR'+i,subject:'Ei voitu toimittaa: Undeliverable: Subject',from:{emailAddress:{address:'postmaster@example.invalid'}},receivedDateTime:'2026-12-31T13:32:03Z',bodyPreview:'Delivery has failed to these recipients or groups: '+r.sahkoposti+' 550 5.1.8 bad outbound sender'}));
test('exact synthetic 160/95, all 510 reminders preserved, read-only snapshot',()=>{const before=JSON.stringify([campaign,crm,queue,notices]);const r=api.reconcile(campaign,crm,queue,notices,safety.isSystemSenderRestriction);assert.deepEqual([r.failed,r.unknown,r.blocked,r.validSeries],[160,95,0,255]);assert.equal(JSON.stringify([campaign,crm,queue,notices]),before);});
test('duplicates, wrong subjects, quoted human text and mismatched reminders not considered clean',()=>{const bad=[...notices,{...notices[0],id:'NDR-DUP'}, {...notices[0],id:'WRONG',subject:'Undeliverable: Other'}, {...notices[0],id:'HUMAN',from:{emailAddress:{address:'human@example.invalid'}}}];const q=queue.map(x=>[...x]);q[1][5]='wrong@example.invalid';const r=api.reconcile(campaign,crm,q,bad,safety.isSystemSenderRestriction);assert.equal(r.rows[0].status,'RISTIRIITAINEN NDR');assert.equal(r.rows[0].queueValid,false);assert.equal(r.failed,159);assert.equal(r.unknown,95);});

test('only exact matched NDR receives inert personalized draft view, and expiry is explicit',()=>{
 const c={...campaign,voimassa_asti_helsinki:'2026-12-31',recipients:recipients.map((r,i)=>({...r,nimi:'Test '+i})),steps:[{day:0,template:{aihe:'Subject',sisalto:'<p>Hei {{etunimi}}, {{yritys}}</p>'}}]};
 const report=api.reconcile(c,crm,queue,notices,safety.isSystemSenderRestriction);
 const before=JSON.stringify(c);
 const d=api.matchedDraft(c,report.rows[0],new Date('2026-12-31T21:59:59Z'));
 assert.equal(d.body,'<p>Hei Test, Synthetic 0</p>');assert.equal(d.recipient,'contact0@example.invalid');assert.equal(d.ticket,'TK0');assert.equal(d.expired,false);assert.match(d.label,/vain esikatselu/);
 assert.equal(api.matchedDraft(c,report.rows[0],new Date('2026-12-31T22:00:00Z')).expired,true);assert.match(api.matchedDraft(c,report.rows[0],new Date('2026-12-31T22:00:00Z')).label,/VANHENTUNUT/);
 assert.throws(()=>api.matchedDraft(c,report.rows[160]));assert.throws(()=>api.matchedDraft(c,{...report.rows[0],queueValid:false}));assert.throws(()=>api.matchedDraft(c,{...report.rows[0],recipient:'wrong@example.invalid'}));assert.throws(()=>api.matchedDraft(c,{...report.rows[0],originalSubject:'Changed'}));
 assert.equal(JSON.stringify(c),before);
});
