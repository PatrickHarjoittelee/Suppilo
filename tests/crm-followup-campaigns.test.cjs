const {test}=require('node:test');const assert=require('node:assert/strict');
const api=require('../crm-followup-campaigns.js');const fs=require('node:fs');
const campaign=['C1','TEST followup','ETJ+','LUONNOS','owner@example.invalid','sender@example.invalid','2026-12-31','2026-12-31','Subject','<p>Preview</p>','No scheduled','T0','T3','T10'];
const row=['C1','A1','Y1','TEST & Co','First Last','CEO','first@example.invalid','LUONNOS','','2026-12-30','TEST'];
const templates=[api.templateHeaders,...[0,3,10].map(n=>['T'+n,'Template '+n,'Subject {{yritys}}','<p>Hei {{etunimi}}, {{yritys}}</p>','2026-12-31','0'])];
const snap=(rows=[row],own='owner@example.invalid')=>api.snapshot([api.campaignHeaders,campaign],[api.recipientHeaders,...rows],templates,own);
test('owner-only snapshot and distinct stages',()=>{assert.equal(snap()[0].recipients[0].tila,'LUONNOS');assert.deepEqual(snap()[0].steps.map(s=>s.day),[0,3,10]);assert.deepEqual(snap([row],'other@example.invalid'),[]);assert.deepEqual(snap([row],''),[]);});
test('personalization preserves company and first name as escaped HTML',()=>{const c=snap()[0];assert.deepEqual(api.renderTemplate(c,3,c.recipients[0]),{subject:'Subject TEST & Co',body:'<p>Hei First, TEST &amp; Co</p>'});});
test('duplicates, absent contact, and held rows never become draft',()=>{const different=[...row];different[1]='A2';different[2]='Y2';const missing=[...row];missing[2]='';const held=[...row];held[7]='PIDOSSA';held[8]='reply';assert.ok(snap([row,different])[0].recipients.every(r=>r.tila==='PIDOSSA'));assert.equal(snap([missing])[0].recipients[0].tila,'PIDOSSA');assert.equal(snap([held])[0].recipients[0].syy,'reply');});
test('unknown tokens and closes-deal templates cannot render',()=>{const c=snap()[0];c.steps[0].template.sisalto='{{unknown}}';assert.throws(()=>api.renderTemplate(c,0,row));c.steps[0].template.sisalto='<p>Normal</p>';c.steps[0].template.sulkee_kaupan='1';assert.throws(()=>api.renderTemplate(c,0,row));});
test('expiry is Helsinki midnight even when local date differs',()=>{const c=snap()[0];assert.equal(api.hasExpired(c,new Date('2026-12-31T21:59:59Z')),false);assert.equal(api.hasExpired(c,new Date('2026-12-31T22:00:00Z')),true);});
test('existing first-contact gate and no campaign send-side effects',()=>{const crm=fs.readFileSync(require('node:path').join(__dirname,'../crm.html'),'utf8'),code=fs.readFileSync(require('node:path').join(__dirname,'../crm-followup-campaigns.js'),'utf8');assert.match(crm,/BULK_ELIGIBLE_STAGES=new Set\(\['Tietojenkeruu','Kontaktoi'\]\)/);assert.match(crm,/openFollowupCampaigns\(\);closeQuickAdd\(\)/);assert.doesNotMatch(code,/sheetPut\(|sheetAppend\(|createAndSendGraphMessage\(|enqueueReminderSeries\(|saveCrmState\(/);});
const deadline=require('../crm-deadline-bulk.js');
const deadlineRow={tila:'LUONNOS',tili_id:'A1',contact_id:'Y1',yritys:'TEST & Co',nimi:'First Last',sahkoposti:'first@example.invalid'};
const dp={spara_id:'A1',kampanja:'ETJ+',vaihe:'Sovi tapaaminen',yritys_nimi:'TEST & Co'};
const dc={id:'Y1',nimi:'First Last',sahkoposti:'first@example.invalid',contact_status:'verified',email_status:'verified'};
const time=new Date('2026-12-31T12:00:00Z');
test('deadline permits earlier contact only for exact reviewed open record',()=>{
 assert.equal(deadline.match(deadlineRow,dp,dc),true);
 for(const patch of [{vaihe:'Ei juuri nyt'},{vaihe:'Sopimus syntynyt'},{kampanja:'Kumppanit'}])assert.equal(deadline.match(deadlineRow,{...dp,...patch},dc),false);
 for(const tila of ['PIDOSSA','LAHETYS_KESKEN','LAHETETTY'])assert.equal(deadline.match({...deadlineRow,tila},dp,dc),false);
 assert.equal(deadline.match(deadlineRow,dp,{...dc,sahkoposti:'changed@example.invalid'}),false);
 assert.equal(deadline.match(deadlineRow,dp,{...dc,email_status:'probable'}),false);
});
test('deadline suppresses same-day sends, replies and delivery failures, not older successful contacts',()=>{
 assert.equal(deadline.suppressed([{tyyppi:'sahkoposti',tila:'Toimitettu',created_at:'2026-09-10T12:00:00Z'}],time),false);
 assert.equal(deadline.suppressed([{tyyppi:'sahkoposti',tila:'Toimitettu',created_at:'2026-12-30T22:00:00Z'}],time),true);
 assert.equal(deadline.suppressed([{thread:[{dir:'in'}]}],time),true);
 assert.equal(deadline.suppressed([{aihe:'Undeliverable'}],time),true);
 assert.equal(deadline.liveDay(new Date('2026-12-31T22:00:00Z')),false);
});
test('fresh preflight checks actual CRM, account, contact and verification rows',()=>{
 const account=['A1','ETJ+','','','TEST & Co'], contact=['Y1','A1','First Last','','','first@example.invalid'], verify=['Y1','','','verified','verified'], crm=['A1','Sovi tapaaminen','','','','','[]'];
 assert.equal(deadline.freshMatch(deadlineRow,account,contact,verify,crm,dp,dc,time),true);
 assert.equal(deadline.freshMatch(deadlineRow,account,contact,verify,['A1','Ei juuri nyt'],dp,dc,time),false);
 assert.equal(deadline.freshMatch(deadlineRow,account,contact,['Y1','','','probable','verified'],crm,dp,dc,time),false);
 assert.equal(deadline.freshMatch(deadlineRow,account,contact,verify,crm,dp,dc,new Date('2026-12-31T22:00:00Z')),false);
});
test('ordinary gate unchanged; campaign requires exact mode, durable reservation before send and no stage mutation',()=>{
 const src=fs.readFileSync(require('node:path').join(__dirname,'../crm.html'),'utf8');
 assert.match(src,/BULK_ELIGIBLE_STAGES=new Set\(\['Tietojenkeruu','Kontaktoi'\]\)/);
 assert.match(src,/const reservation=deadline\?await claimBulkDeadline\(p,c,runId\):null;[\s\S]*?const created=await createAndSendGraphMessage/);
 assert.match(src,/if\(!deadline\)advanceDealToSoviTapaaminen/);
 assert.match(src,/if\(!deadline\)await saveBulkEmailRule/);
 assert.match(src,/\['LAHETYS_KESKEN',claim\]/);
 assert.match(src,/\['LAHETETTY',now\]/);
});

test('warning exceptions are exact, scoped and never override a hard hold',()=>{
 const warning={...deadlineRow,tila:'PIDOSSA',syy:'Varmennettu suora osoite puuttuu; varmennus puutteellinen'};
 const account=['A1','ETJ+','','','TEST & Co'], contact=['Y1','A1','First Last','','','first@example.invalid'], verify=['Y1','','','verified','verified'];
 const acts=[{tyyppi:'sahkoposti',tila:'Toimitettu',contactId:'Y1',teksti:'Lähetetty first@example.invalid',created_at:'2026-12-10T12:00:00Z'}], crm=['A1','Sovi tapaaminen','','','','',JSON.stringify(acts)];
 assert.equal(deadline.warningOnly(warning),true);assert.equal(deadline.match(warning,dp,dc),false);
 assert.equal(deadline.warningAuto(warning,acts,dc,time),true);
 assert.equal(deadline.warningAuto({...warning,syy:'roolin yhteys energiavastuuseen epäselvä'},acts,dc,time),false);
 assert.equal(deadline.priorDelivery(acts,{...dc,sahkoposti:'changed@example.invalid'},time),false);
 assert.equal(deadline.priorDelivery([{...acts[0],created_at:'2026-12-31T12:00:00Z'}],dc,time),false);
 assert.equal(deadline.freshMatch(warning,account,contact,verify,crm,dp,dc,time,true),true);
 assert.equal(deadline.freshMatch(warning,account,contact,[],crm,dp,{...dc,email_status:'probable'},time,true),true);
 for(const reason of ['Vastaus tai toimitusvirhe','Tänään jo lähetetty','tilillä varoitus','Aiempi rajaus tai kielto','Muistutus jonossa tai käsittelyssä','unknown']){
  assert.equal(deadline.warningOnly({...warning,syy:warning.syy+'; '+reason}),false);
  assert.equal(deadline.freshMatch({...warning,syy:warning.syy+'; '+reason},account,contact,verify,crm,dp,dc,time,true),false);
 }
 const bounced=['Y1','','','invalid','verified'];
 assert.equal(deadline.freshMatch(warning,account,contact,bounced,crm,dp,dc,time,true),false);
 for(const hardAct of [{thread:[{dir:'in'}]},{aihe:'Undeliverable'},{tyyppi:'sahkoposti',tila:'Toimitettu',created_at:'2026-12-31T10:00:00Z'}]){
   assert.equal(deadline.freshMatch(warning,account,contact,verify,[...crm.slice(0,6),JSON.stringify([...acts,hardAct])],dp,dc,time,true),false);
 }
 assert.equal(deadline.match({...warning,sahkoposti:'info@example.invalid'},dp,{...dc,sahkoposti:'info@example.invalid'},true),false);
 assert.notEqual(deadline.approvalKey(warning),deadline.approvalKey({...warning,sahkoposti:'changed@example.invalid'}));
});
