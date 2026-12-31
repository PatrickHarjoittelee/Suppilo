// Local, isolated browser test; never contacts Google, live CRM or production.
const {chromium}=require('playwright');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const server=http.createServer((req,res)=>{
 let rel=new URL(req.url,'http://localhost').pathname.replace(/^\//,'')||'crm.html';
 const p=path.join(root,rel);if(!p.startsWith(root)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);res.end();return;}
 res.setHeader('content-type',p.endsWith('.html')?'text/html':p.endsWith('.js')?'text/javascript':'text/plain');res.end(fs.readFileSync(p));
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 let passed=false;
 try{
  for(const viewport of [{width:393,height:873},{width:1100,height:850}]){
   const page=await browser.newPage({viewport});
   const errors=[],rpc=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
   await page.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
   await page.goto(origin+'/crm.html');
   await page.evaluate(()=>{
     document.getElementById('login-screen').style.display='none';
     document.getElementById('app').style.display='block';
   });
   await page.evaluate(()=>{currentUserEmail='owner@example.invalid';restoreWorkspacePreference();});
   assert.equal(await page.locator('#hero-area').isVisible(),true);
   assert.equal(await page.locator('#finance-workspace-tabs').isVisible(),false);
   await page.locator('#user-menu-btn').click();
   await page.getByRole('button',{name:'Kirjanpito',exact:true}).click();
   assert.equal(await page.locator('#hero-area').isVisible(),false);
   assert.equal(await page.locator('#sales-workspace-tabs').isVisible(),false);
   assert.equal(await page.locator('.quick-add-wrap').isVisible(),false);
   assert.equal(await page.locator('#finance-workspace-tabs').isVisible(),true);
   assert.equal(await page.evaluate(()=>localStorage.getItem(workspacePreferenceKey('owner@example.invalid'))),'finance');
   await page.locator('#user-menu-btn').click();
   await page.getByRole('button',{name:'Asetukset',exact:true}).click();
   assert.equal(await page.locator('[data-settings-section="finance"]').isVisible(),true);
   assert.equal(await page.locator('[data-settings-section="sales"]').isVisible(),false);
   await page.getByRole('button',{name:'Yleiset asetukset'}).click();
   assert.equal(await page.locator('#set-nimi').isVisible(),true);
   assert.equal(await page.locator('#set-billing-prod-url').isVisible(),false);
   await page.getByRole('button',{name:'Myynnin asetukset'}).click();
   assert.equal(await page.locator('#set-ms-client-id').isVisible(),true);
   assert.equal(await page.locator('#set-billing-prod-url').isVisible(),false);
   await page.evaluate(()=>closeSettings());
   await page.locator('#user-menu-btn').click();
   await page.getByRole('button',{name:'Myynti',exact:true}).click();
   assert.equal(await page.locator('#hero-area').isVisible(),true);
   assert.equal(await page.locator('#sales-workspace-tabs').isVisible(),true);
   assert.equal(await page.locator('#finance-workspace-tabs').isVisible(),false);
   await page.locator('#user-menu-btn').click();
   await page.getByRole('button',{name:'Kirjanpito',exact:true}).click();
   await page.evaluate(()=>{resetWorkspaceSession();currentUserEmail='other@example.invalid';restoreWorkspacePreference();});
   assert.equal(await page.locator('#sales-workspace-tabs').isVisible(),true);
   await page.evaluate(()=>{resetWorkspaceSession();currentUserEmail='owner@example.invalid';restoreWorkspacePreference();});
   assert.equal(await page.locator('#finance-workspace-tabs').isVisible(),true);
   await page.getByRole('tab',{name:'Myyntilaskut'}).waitFor();
   assert.match(await page.locator('[data-native-finance] .status').innerText(),/TEST-rajapintaa ei ole vielä julkaistu/);
   assert.equal(await page.locator('[data-native-finance] input#search').count(),0);
   assert.match(await page.locator('[data-native-finance] .offline').innerText(),/Tallennetut laskut/);
   await page.getByRole('tab',{name:'Ostolaskut'}).click();
   assert.match(await page.locator('[data-native-finance] .offline').innerText(),/Tarkista synteettiset ostolaskut/);
   await page.getByRole('tab',{name:'Kirjanpito'}).click();
   assert.match(await page.locator('[data-native-finance] .offline').innerText(),/Tarkista päiväkirja/);
   await page.evaluate(()=>{
     globalThis.suppiloNativeFinance.logout();
     globalThis.suppiloBillingGatewayConfig={environment:'TEST',origin:'https://synthetic.example.invalid',googleClientId:'synthetic.apps.googleusercontent.com'};
     let loginCallback;
     globalThis.google={accounts:{id:{initialize(o){loginCallback=o.callback;},renderButton(el){
       const b=document.createElement('button');b.textContent='Synthetic sign-in';
       b.onclick=()=>loginCallback({credential:'test.'+btoa(JSON.stringify({exp:Math.floor(Date.now()/1000)+600}))+'.test'});el.append(b);
     },disableAutoSelect(){}}}};
     globalThis.__rpc=[];
     const originalFetch=globalThis.fetch;
     const a={spara_id:'ID99990001',yritys_nimi:'Synteettinen Asiakas Oy',juridinen_yhtio:'Synteettinen Asiakas Oy',y_tunnus:'TEST-ONLY',osoite:'Testikatu 1',postinumero:'00000',kaupunki:'Testikaupunki'};
     const buyer={name:a.yritys_nimi,tax_id:a.y_tunnus,address:a.osoite,postal_code:a.postinumero,city:a.kaupunki,country:'FI'};
     let invoice=null,rows=[];
     const totals=()=>({net_cents:10000,vat_cents:2550,gross_cents:12550});
     const detail=()=>({invoice,rows,totals:totals(),version:invoice.version,dispatches:[],credit_links:[]});
     const cfg={basis:'CASH',cash_purchase_test_only:true,purchase_intake_test_only:true,cash_monthly_review_test_only:true,cash_opening_test_only:false};
     globalThis.fetch=async (url,opt)=>{
       if(typeof url!=='string'||!url.startsWith('https://synthetic.example.invalid/'))return originalFetch(url,opt);
       if(url.endsWith('/health'))return {ok:true,json:async()=>({ok:true,environment:'TEST',api_version:1})};
       const req=JSON.parse(opt.body);globalThis.__rpc.push(req);
       if(!opt.headers.Authorization.startsWith('Bearer test.'))throw Error('Missing synthetic test auth');
       const p=req.params;let data;
       switch(req.method){
         case 'accounts.get':data=a;break;
         case 'accounts.search':data={items:[{account_id:a.spara_id,name:a.yritys_nimi,tax_id:a.y_tunnus}]};break;
         case 'invoices.list':data={items:invoice?[{...invoice,account_name:buyer.name}]:[],next_cursor:null};break;
         case 'invoices.createDraft':rows=p.rows.map(x=>({...x,net_cents:10000,vat_cents:2550,gross_cents:12550,row_id:'R1'}));invoice={invoice_id:'I-SYNTHETIC',account_id:a.spara_id,state:'DRAFT',kind:'INVOICE',buyer_snapshot_json:buyer,invoice_number:null,version:1};data=detail();break;
         case 'invoices.updateDraft':invoice={...invoice,...p.patch,version:2};data=detail();break;
         case 'invoices.preview':data={snapshot:detail(),validation:[]};break;
         case 'invoices.issue':invoice={...invoice,state:'ISSUED',invoice_number:'TEST-900123',version:3};data=detail();break;
         case 'accounting.journalConfig':data=cfg;break;
         case 'accounting.cashVatPurchaseList':data={test_only:true,purchases:[],next_cursor:null};break;
         case 'accounting.purchaseIntakeList':data={test_only:true,official_vat_return:false,items:[],next_cursor:null};break;
         default:return {ok:true,json:async()=>({ok:false,api_version:1,request_id:req.request_id,error:{code:'NOT_READY',message:'TEST harness'}})};
       }
       return {ok:true,json:async()=>({ok:true,api_version:1,request_id:req.request_id,data})};
     };
   });
   await page.locator('.tab[data-tab="reskontra"]').click();
   await page.getByText('Synthetic sign-in',{exact:true}).click();
   await page.getByText('Omistajan TEST-yhteys vahvistettu.',{exact:false}).waitFor();
   await page.locator('[data-native-finance] #find').click();
   await page.locator('[data-native-finance] #accounts').selectOption('ID99990001');
   await page.waitForFunction(()=>document.querySelector('[data-native-finance]').shadowRoot.querySelector('#name').value==='Synteettinen Asiakas Oy');
   assert.equal(await page.locator('[data-native-finance] #name').getAttribute('readonly'),'');
   await page.locator('[data-native-finance] [data-field="unit_net_cents"]').fill('100');
   await page.locator('[data-native-finance] #service_from').fill('2027-01-03');
   await page.locator('[data-native-finance] #due_date').fill('2027-01-17');
   await page.locator('[data-native-finance] #create').click();
   await page.locator('[data-native-finance] #save').click();
   await page.locator('[data-native-finance] #preview').click();
   await page.locator('[data-native-finance] #issue').click();
   await page.getByText('Synteettinen TEST-lasku vahvistettu.',{exact:false}).waitFor();
   assert.equal(await page.locator('[data-native-finance] #archive').isVisible(),false);
   await page.getByRole('tab',{name:'Ostolaskut'}).click();
   await page.locator('[data-native-finance] #openPurchases').click();
   await page.locator('[data-native-finance] #purchaseSelect').waitFor();
   assert.equal(await page.locator('[data-native-finance] #purchaseRecord').isVisible(),false);
   await page.locator('[data-native-finance] #openIntake').click();
   await page.locator('[data-native-finance] #intakeTest').waitFor();
   assert.equal(await page.locator('[data-native-finance] #recordIntake').isVisible(),false);
   await page.getByRole('tab',{name:'Kirjanpito'}).click();
   await page.locator('[data-native-finance] #openCashReview').click();
   await page.locator('[data-native-finance] #cashMonthlyTest').waitFor();
   assert.equal(await page.locator('[data-native-finance] #reviewCashMonth').isVisible(),false);
   const widths=await page.locator('[data-native-finance]').evaluate(host=>({client:host.clientWidth,scroll:host.scrollWidth}));
   assert.ok(widths.scroll<=widths.client+1,JSON.stringify(widths));
   const methods=await page.evaluate(()=>globalThis.__rpc.map(r=>r.method));
   assert.deepEqual(methods.filter(m=>m==='invoices.issue'),['invoices.issue']);
   assert.equal(await page.evaluate(async()=> (await billingClient.call('account.summary',{account_id:'REAL'})).error.code),'NOT_READY');
   await page.getByRole('button',{name:'Katkaise TEST-yhteys'}).click();
   assert.equal(await page.locator('[data-native-finance] #name').count(),0);
   assert.equal((await page.locator('[data-native-finance] .offline').innerText()).includes('TEST-900123'),false);
   console.log(viewport.width+' px native CRM route, synthetic sales flow + read-only purchases/accounting + disconnect passed',methods.join(', '));
   assert.deepEqual(errors,[]);
   await page.close();
  }
  passed=true;
 }finally{await browser.close();server.close();}
 if(!passed)process.exitCode=1;
})().catch(err=>{console.error(err);server.close();process.exitCode=1;});
