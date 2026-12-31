const {chromium}=require('playwright');const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');const root=path.join(__dirname,'..'),api=require('../crm-followup-campaigns.js');
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),p=path.resolve(root,'.'+u.pathname);if(!p.startsWith(root+'/')||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);res.end();return;}res.setHeader('content-type',p.endsWith('.html')?'text/html':'text/javascript');res.end(fs.readFileSync(p));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});try{for(const width of [393,1100]){const page=await browser.newPage({viewport:{width,height:850}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());await page.goto(origin+'/crm.html');await page.evaluate(({headers,recipientHeaders,templateHeaders})=>{document.getElementById('login-screen').style.display='none';document.getElementById('app').style.display='block';currentUserEmail='owner@example.invalid';globalThis.__reads=[];const d={'Kampanjat!A:N':[headers,['C','TEST-kampanja','ETJ+','LUONNOS','owner@example.invalid','sender@example.invalid','2026-12-31','2026-12-31','Subject','<p>Preview</p>','No writes','T0','T3','T10']],"'Kampanjan vastaanottajat'!A:K":[recipientHeaders,['C','A1','Y1','TEST & Co','First Last','CEO','first@example.invalid','LUONNOS','','2026-12-30','TEST'],['C','A2','Y2','Held Co','Other Last','CEO','other@example.invalid','PIDOSSA','Reply','2026-12-30','TEST2']],"'Sähköpostimallit'!A:F":[templateHeaders,...[0,3,10].map(n=>['T'+n,'Template '+n,'Subject '+n,'<p>Hei {{etunimi}}, {{yritys}} '+n+'</p><a href="https://example.invalid">Paina</a><script>window.top.bad=true</script><img src="https://example.invalid/tracker" onerror="window.top.bad=true">','2026-12-31','0'])]};sheetGet=async range=>{__reads.push(range);if(!(range in d))throw Error('Unexpected read');return d[range];};sheetPut=sheetAppend=async()=>{throw Error('Unexpected write');};},{headers:api.campaignHeaders,recipientHeaders:api.recipientHeaders,templateHeaders:api.templateHeaders});await page.getByRole('button',{name:'Lisää',exact:true}).click();await page.getByRole('button',{name:'Jatkoviestikampanjat'}).click();await page.getByText('LUONNOS · 1 vastaanottajaa · 1 pidossa',{exact:true}).waitFor();await page.getByRole('button',{name:'+3 pv',exact:true}).click();const modal=page.locator('#followup-campaign-modal');await modal.getByText('Aihe: Subject 3').waitFor();const frame=page.frameLocator('#followup-campaign-modal iframe');await frame.getByText('Hei First, TEST & Co 3').waitFor();assert.equal(await frame.locator('img,script').count(),0);assert.equal(await frame.locator('a').getAttribute('href'),null);await modal.getByRole('combobox').nth(1).selectOption('PIDOSSA');await modal.getByRole('button',{name:'Esikatsele'}).click();await modal.getByText('Pidossa: Reply').waitFor();assert.equal(await page.evaluate(()=>window.bad),undefined);const w=await modal.locator('.campaign-review-card').evaluate(el=>({scroll:el.scrollWidth,client:el.clientWidth}));assert.ok(w.scroll<=w.client+1,JSON.stringify(w));assert.deepEqual(await page.evaluate(()=>__reads),['Kampanjat!A:N',"'Kampanjan vastaanottajat'!A:K","'Sähköpostimallit'!A:F"]);assert.deepEqual(errors,[]);await modal.getByRole('button',{name:'Sulje'}).click();
await page.evaluate(({headers,recipientHeaders,templateHeaders})=>{
  const realDate=Date;window.Date=class extends realDate {constructor(...a){super(...(a.length?a:['2026-12-31T12:00:00Z']));}static now(){return new realDate('2026-12-31T12:00:00Z').valueOf();}};
  const cid='ETJ-FOLLOWUP-20261231',tid='TPL-ETJ-FOLLOWUP-20261231-0';
  allProspects=[{spara_id:'A1',yritys_nimi:'TEST & Co',kampanja:'ETJ+',segmentti:'Teollisuus',vaihe:'Sovi tapaaminen',aktiviteetit:'[]'},{spara_id:'A2',yritys_nimi:'Held Co',kampanja:'ETJ+',segmentti:'Teollisuus',vaihe:'Sovi tapaaminen',aktiviteetit:'[]'}];
  allContacts=[{id:'Y1',tili_id:'A1',nimi:'First Last',sahkoposti:'first@example.invalid',contact_status:'verified',email_status:'verified'},{id:'Y2',tili_id:'A2',nimi:'Other Last',sahkoposti:'other@example.invalid',contact_status:'verified',email_status:'verified'}];
  emailTemplates=[{id:tid,nimi:'Deadline test',aihe:'Subject',sisalto:'<p>Preview</p>',closesAsLost:false}];
  const src={'Kampanjat!A:N':[headers,[cid,'TEST-kampanja','ETJ+','LUONNOS','owner@example.invalid','sender@example.invalid','2026-12-31','2026-12-31','Subject','<p>Preview</p>','No writes',tid,'T3','T10']],"'Kampanjan vastaanottajat'!A:K":[recipientHeaders,[cid,'A1','Y1','TEST & Co','First Last','CEO','first@example.invalid','LUONNOS','','2026-12-30','TEST'],[cid,'A2','Y2','Held Co','Other Last','CEO','other@example.invalid','PIDOSSA','Reply','2026-12-30','TEST2']],"'Sähköpostimallit'!A:F":[templateHeaders,[tid,'Deadline test','Subject','<p>Preview</p>','2026-12-31','0']],"Tilit!A:AB":[[],['A1','ETJ+','','Teollisuus','TEST & Co'],['A2','ETJ+','','Teollisuus','Held Co']],"'Yhteyshenkilöt'!A:H":[[],['Y1','A1','First Last','CEO','','first@example.invalid'],['Y2','A2','Other Last','CEO','','other@example.invalid']],"'Yhteyshenkilövarmennus'!A:J":[[],['Y1','','','verified','verified'],['Y2','','','verified','verified']],"'CRM-tila'!A:M":[[],['A1','Sovi tapaaminen','','','','','[]'],['A2','Sovi tapaaminen','','','','','[]']],"Muistutusjono!A:S":[[]]};
  window.__deadlineSource=src;sheetGet=async range=>{if(!(range in src))throw Error('Unexpected read '+range);return src[range];};sheetPut=sheetAppend=async()=>{throw Error('Unexpected write');};window.confirm=()=>false;
},{headers:api.campaignHeaders,recipientHeaders:api.recipientHeaders,templateHeaders:api.templateHeaders});
await page.getByRole('button',{name:'Lisää',exact:true}).click();await page.getByRole('button',{name:'Massalähetys'}).click();await page.evaluate(()=>{
  allProspects.push({spara_id:'E1',yritys_nimi:'Early Co',kampanja:'ETJ+',segmentti:'Palvelut',vaihe:'Kontaktoi',aktiviteetit:'[]'},{spara_id:'C1',yritys_nimi:'Closed Co',kampanja:'ETJ+',segmentti:'Palvelut',vaihe:'Sopimus syntynyt',aktiviteetit:'[]'},{spara_id:'O1',yritys_nimi:'Other Project',kampanja:'OTHER',segmentti:'Muu',vaihe:'Kontaktoi',aktiviteetit:'[]'});
  for(const [id,name] of [['E1','Early'],['C1','Closed'],['O1','Other']])allContacts.push({id:'Y'+id,tili_id:id,nimi:name+' Person',sahkoposti:name.toLowerCase()+'@example.invalid',contact_status:'verified',email_status:'verified'});
});
await page.locator('#bulk-sf-btn').click();await page.locator('#bulk-sf-panel').getByText('Valitse kaikki').click();
assert.deepEqual(await page.evaluate(()=>[...bulkSegmenttiFilter].sort()),['Palvelut','Teollisuus']);
assert.equal(await page.evaluate(()=>bulkEmailCandidateSet().eligible.length),1);
await page.locator('#bulk-sf-btn').click();
await page.locator('#bulk-stage-options').getByText('Sovi tapaaminen').click();
assert.equal(await page.evaluate(()=>bulkEmailCandidateSet().eligible.length),3);assert.equal(await page.evaluate(()=>bulkEmailCandidateSet().stageAccountCount),3);
await page.locator('#bulk-stage-options').getByText('Kontaktoi').click();
await page.locator('#bulk-stage-options').getByText('Tietojenkeruu').click();
assert.equal(await page.evaluate(()=>bulkEmailCandidateSet().eligible.length),2);
assert.equal(await page.locator('#bulk-stage-options').getByText('Sopimus syntynyt').count(),0);
await page.locator('#bulk-sf-btn').click();await page.locator('#bulk-sf-panel').getByText('Valitse kaikki').click();
assert.equal(await page.evaluate(()=>bulkEmailCandidateSet().eligible.length),0);
await page.locator('#bulk-sf-btn').click();
await page.evaluate(()=>{
 const src=window.__deadlineSource,cid='ETJ-FOLLOWUP-20261231';
 for(const [id,n,reason,prior] of [['W1','Manual Warning','roolin yhteys energiavastuuseen epäselvä',false],['W2','Prior Warning','varmennus puutteellinen',true]]){
  const company=n+' Co',person=n+' Person',cid2='Y'+id,email=id.toLowerCase()+'@example.invalid',acts=prior?[{tyyppi:'sahkoposti',tila:'Toimitettu',contactId:cid2,teksti:'Lähetetty '+email,created_at:'2026-12-01T10:00:00Z'}]:[];
  allProspects.push({spara_id:id,yritys_nimi:company,kampanja:'ETJ+',segmentti:'Teollisuus',vaihe:'Sovi tapaaminen',aktiviteetit:JSON.stringify(acts)});
  allContacts.push({id:cid2,tili_id:id,nimi:person,sahkoposti:email,contact_status:'probable',email_status:'probable'});
  src["'Kampanjan vastaanottajat'!A:K"].push([cid,id,cid2,company,person,'Manager',email,'PIDOSSA',reason,'2026-12-30','TEST']);
  src['Tilit!A:AB'].push([id,'ETJ+','','Teollisuus',company]);
  src["'Yhteyshenkilöt'!A:H"].push([cid2,id,person,'Manager','',email]);
  src["'CRM-tila'!A:M"].push([id,'Sovi tapaaminen','','','','',JSON.stringify(acts)]);
 }
 window.confirm=message=>message.startsWith('Hyväksytkö vain tähän kampanjaan');
});
await page.locator('#bulk-deadline-mode').check();await page.locator('#bulk-preview').getByText('Lähetykseen valittu 2 / 2 kelvollista vastaanottajaa').waitFor();assert.equal(await page.locator('#bulk-reminders-enabled').isChecked(),false);
await page.locator('#bulk-stage-options').getByText('Sovi tapaaminen').click();
await page.locator('#bulk-preview').getByText('Lähetykseen valittu 0 / 0 kelvollista vastaanottajaa').waitFor();
await page.locator('#bulk-stage-options').getByText('Sovi tapaaminen').click();
await page.locator('#bulk-preview').getByText('Lähetykseen valittu 2 / 2 kelvollista vastaanottajaa').waitFor();assert.equal(await page.locator('#bulk-preview').getByText('Held Co').isVisible(),false);await page.locator('#bulk-preview summary').click();await page.locator('#bulk-preview').getByText('Held Co').waitFor();
const held=page.locator('.bulk-rejected-row').filter({hasText:'Held Co'});assert.equal(await held.getByRole('button',{name:'✓ Hyväksy'}).isDisabled(),true);
const manual=page.locator('.bulk-rejected-row').filter({hasText:'Manual Warning Co'});assert.equal(await manual.getByRole('button',{name:'✓ Hyväksy'}).isEnabled(),true);
await manual.getByRole('button',{name:'✓ Hyväksy'}).click();
await page.locator('#bulk-preview').getByText('Lähetykseen valittu 3 / 3 kelvollista vastaanottajaa').waitFor();
await page.locator('#bulk-start-btn').click();await page.locator('#bulk-preview').getByText('Lähetykseen valittu 3 / 3 kelvollista vastaanottajaa').waitFor();assert.equal(await page.locator('#bulk-progress').isVisible(),false);
// Actual CRM click path, synthetic Graph response only: historical sender
// restriction must stop before any per-recipient claim or real send.
await page.evaluate(()=>{
 window.confirm=()=>true;microsoftAccount={username:'sender@example.invalid'};
 microsoftAccessToken=async()=> 'TEST-TOKEN';updateMicrosoftStatus=()=>{};
 window.__sends=0;window.__writes=0;
 createAndSendGraphMessage=async()=>{__sends++;throw Error('Unexpected send');};
 sheetPut=sheetAppend=async()=>{__writes++;throw Error('Unexpected write');};
 window.fetch=async url=>{if(!String(url).startsWith('https://graph.microsoft.com/v1.0/me/messages?'))throw Error('Unexpected request');return {ok:true,json:async()=>({value:[{subject:'Undeliverable',body:{content:'550 5.1.8 Access denied, bad outbound sender AS(42004)'}}]})};};
});
await page.locator('#bulk-start-btn').click();
await page.locator('#bulk-progress').getByText(/lähettäjätilin rajoitus 550 5.1.8 havaittu/).waitFor();
assert.deepEqual(await page.evaluate(()=>[__sends,__writes,!!localStorage.getItem(bulkSenderHoldKey())]),[0,0,true]);
// Actual reminder worker: a failed original and an old Toimitettu label
// are both held. The original tickets remain unchanged and no call is added.
const hold=await page.evaluate(async()=>{
 const ids=['F','U'];allProspects=ids.map(id=>({spara_id:id,vaihe:'Sovi tapaaminen',aktiviteetit:JSON.stringify([{id:'TK'+id,tyyppi:'sahkoposti',contactId:'Y'+id,tila:id==='F'?'Toimitusvirhe':'Toimitettu',done:true}])}));
 reminderQueue=ids.map((id,i)=>({id:'R'+id,tili_id:id,ticket_id:'TK'+id,contact_id:'Y'+id,recipient_email:'test'+id+'@example.invalid',status:'pending',due_at:'2026-12-30T12:00:00Z',original_sent_at:'2026-12-20T12:00:00Z',baseline_stage:'Sovi tapaaminen',_rowIndex:i+2}));
 sheetGet=async range=>{const r=reminderQueue.find(q=>range.endsWith('!A'+q._rowIndex+':J'+q._rowIndex));if(!r)throw Error('Unexpected read');return [[r.id,r.tili_id,r.ticket_id,r.contact_id,'sender@example.invalid',r.recipient_email,r.due_at,'1','T3',r.status]];};
 sheetPut=async()=>{__writes++;};updateSummary=applyFilters=renderDashboard=()=>{};currentId=null;
 const before=allProspects.map(p=>p.aktiviteetit);
 await processOverdueReminders('TEST-TOKEN');
 return {statuses:reminderQueue.map(r=>r.status),reasons:reminderQueue.map(r=>r.last_error),unchanged:JSON.stringify(before)===JSON.stringify(allProspects.map(p=>p.aktiviteetit)),sends:__sends};
});
assert.deepEqual(hold.statuses,['blocked','blocked']);assert.match(hold.reasons[0],/epäonnistui/);assert.match(hold.reasons[1],/ei ole vahvistettu/);assert.equal(hold.unchanged,true);assert.equal(hold.sends,0);
assert.deepEqual(errors,[]);await page.close();console.log(width+'px actual CRM campaign preview passed');}}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
