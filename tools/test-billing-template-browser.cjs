// Real browser test of the protected owner's layout editor, with only synthetic
// data and a PDF response fixture. Google HtmlService conversion is an additional
// deployment acceptance check, not claimed by this browser UI test.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const crypto=require('node:crypto'),http=require('node:http'),{chromium}=require('playwright');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const env=vm.createContext({});
const api=vm.runInContext(['Schema','Core','Delivery'].map(n=>read('billing/server/'+n+'.gs')).join('\n')+'\n;({schema:BILLING_SCHEMA_,core:BillingCore_,delivery:BillingDelivery_})',env);
const clone=x=>JSON.parse(JSON.stringify(x));
// Valid one-page fixture for the download transport, never an actual invoice.
function pdfFixture(){
 const parts=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R >>','<< /Length 0 >>\nstream\n\nendstream'];
 let s='%PDF-1.4\n',offsets=[0];for(let i=0;i<parts.length;i++){offsets.push(Buffer.byteLength(s));s+=(i+1)+' 0 obj\n'+parts[i]+'\nendobj\n';}
 const xref=Buffer.byteLength(s);s+='xref\n0 5\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';return Buffer.from(s);
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,headless:true,args:['--no-sandbox']});
 try{
  for(const viewport of [{width:1280,height:950},{width:375,height:812}]){
   const context=await browser.newContext({viewport,acceptDownloads:true}),page=await context.newPage();
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   let tables=Object.fromEntries(Object.keys(api.schema.tables).map(n=>[n,[]])),commits=0,lastHtml=null;
   const actor='owner@example.invalid';
   tables.Settings=[{key:'environment',value_json:'TEST',version:1},{key:'delivery_enabled',value_json:false,version:1},{key:'next_invoice_number',value_json:900001,version:1}];
   tables.BillingAccess=[{access_id:'admin',identity:actor,role:'admin',status:'ACTIVE',scope_json:{all_accounts:true},version:1}];
   const e={mode:'TEST',actor,owner:actor,lock:f=>f(),load:()=>clone(tables),commit:t=>{tables=clone(t);commits++;},now:()=> '2027-01-01T10:00:00Z',today:()=> '2027-01-01',uuid:crypto.randomUUID,hash:s=>crypto.createHash('sha256').update(s).digest('hex'),
    previewPdf:html=>{assert.equal(html,lastHtml);return pdfFixture().toString('base64');}};
   const fixtureHtml='<!doctype html><meta charset="utf-8"><style>body{font-family:system-ui;max-width:1000px;margin:auto;padding:16px;background:#f4f7f6}*{box-sizing:border-box}label{display:block;font-weight:600}input,select,textarea{width:100%;padding:8px}button{padding:10px}[hidden]{display:none!important}</style><script>window.billingClient={call:(method,params)=>fetch("/rpc",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({method,params})}).then(r=>r.json())}</script>'+read('billing/server/InvoiceTemplateEditor.html');
   const server=http.createServer(async(req,res)=>{
    if(req.url==='/'&&req.method==='GET'){res.setHeader('content-type','text/html; charset=utf-8');res.end(fixtureHtml);return;}
    if(req.url!=='/rpc'||req.method!=='POST'){res.writeHead(404).end();return;}
    try{
      const chunks=[];for await(const chunk of req)chunks.push(chunk);
      const {method,params}=JSON.parse(Buffer.concat(chunks).toString('utf8')),rpc={api_version:1,method,params,request_id:crypto.randomUUID()};
      const result=clone((api.delivery.routes.includes(method)?api.delivery:api.core).serve(rpc,e));
      if(method==='pdf.templatePreview'&&result.ok)lastHtml=result.data.html;
      res.setHeader('content-type','application/json');res.end(JSON.stringify(result));
    }catch(err){res.writeHead(500).end(JSON.stringify({ok:false,error:{code:'INTERNAL',message:'fixture error'}}));}
   });
   await new Promise(r=>server.listen(0,'127.0.0.1',r));
   try{
   await page.goto('http://127.0.0.1:'+server.address().port+'/');
   await page.locator('#templateEditor>summary').click();
   await page.waitForFunction(()=>document.querySelector('#templateFields').hidden===false);
   await page.waitForFunction(()=>document.querySelector('#templatePreview').srcdoc.includes('<h1>Lasku</h1>'));
   await page.locator('#templateTitle').fill('Spara TEST - Myyntilasku');
   await page.locator('#templateFont').selectOption('Georgia');
   await page.locator('#templateSellerPosition').selectOption('right');
   await page.locator('#templatePaymentPosition').selectOption('top');
   await page.locator('#templateFooter').fill('TEST - Kiitos yhteistyöstä!');
   await page.locator('#templateAccent').evaluate(el=>{el.value='#006644';el.dispatchEvent(new Event('input',{bubbles:true}));});
   const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0voAAAAASUVORK5CYII=','base64');
   await page.locator('#templateLogoFile').setInputFiles({name:'logo.png',mimeType:'image/png',buffer:png});
   await page.waitForFunction(()=>!document.querySelector('#templateLogoThumb').hidden);
   await page.waitForFunction(()=>{const h=document.querySelector('#templatePreview').srcdoc;return h.includes('<h1>Spara TEST - Myyntilasku</h1>')&&h.includes('TEST - Kiitos yhteistyöstä!')&&h.includes('src="data:image/')&&h.includes('solid #006644');});
   const html=await page.locator('#templatePreview').getAttribute('srcdoc');assert.match(html,/TESTI – EI MAKSETTAVAKSI/);
   assert.equal(await page.locator('#templatePreview').getAttribute('sandbox'),'');
   await page.locator('#templateSave').click();
   await page.waitForFunction(()=>document.querySelector('#templateStatus').textContent.includes('Versio 1'));
   assert.equal(commits,1);assert.equal(tables.Settings.find(x=>x.key==='next_invoice_number').value_json,900001);
   // Wait until the preview has generated the exact HTML for the PDF adapter.
   await page.waitForFunction(()=>document.querySelector('#templatePreviewStatus').textContent.startsWith('Synteettinen A4'));
   const downloaded=page.waitForEvent('download');
   await page.locator('#templatePdf').click();
   const d=await downloaded;
   assert.equal(d.suggestedFilename(),'laskupohja-TESTI.pdf');
   const file=await d.path();assert.ok(fs.readFileSync(file).subarray(0,4).equals(Buffer.from('%PDF')));
   await page.waitForFunction(()=>document.querySelector('#templateStatus').textContent.includes('Testi-PDF valmis'));
   assert.equal(tables.Invoices.length,0);assert.equal(commits,1);assert.equal(tables.Operations.length,1);
   await page.locator('#templateLogoRemove').click();
   await page.waitForFunction(()=>document.querySelector('#templateLogoThumb').hidden);
   page.once('dialog',d=>d.accept());await page.locator('#templateReset').click();
   await page.waitForFunction(()=>!document.querySelector('#templateLogoThumb').hidden);
   assert.equal(await page.locator('#templateTitle').inputValue(),'Spara TEST - Myyntilasku');
   assert.equal(errors.length,0,errors.join('\n'));
   console.log('Invoice template editor '+viewport.width+'px: preview, logo, save, PDF download, reset OK');
   }finally{await context.close();await new Promise(r=>server.close(r));}
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
