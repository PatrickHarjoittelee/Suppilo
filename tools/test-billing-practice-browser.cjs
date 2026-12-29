const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs');
const root=path.join(__dirname,'../billing/practice');
(async()=>{
 const server=http.createServer((req,res)=>{const file=path.basename(new URL(req.url,'http://localhost').pathname);if(!['index.html','practice.css','engine.generated.js','ui.js'].includes(file)){res.writeHead(404).end();return;}
 res.setHeader('content-type',file.endsWith('.html')?'text/html':file.endsWith('.css')?'text/css':'application/javascript');res.end(fs.readFileSync(path.join(root,file)));});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--no-sandbox']});
 try{
 for(const width of [393,1100]){
 const page=await browser.newPage({viewport:{width,height:820}}),errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));page.on('dialog',d=>d.accept());
 await page.goto(origin+'/index.html');await page.getByText('Harjoitusjakso valmis.',{exact:false}).waitFor();
 await page.locator('#saleCustomer').selectOption({label:'TEST Kiinteistö Oy'});await page.locator('#draft').click();await page.getByText('TEST-luonnos luotu.',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Esikatsele ja vahvista TEST-lasku'}).click();await page.getByText('TEST-lasku vahvistettu.',{exact:false}).waitFor();
 await page.getByRole('button',{name:'Hyväksy TEST-kirjaus',exact:true}).click();await page.getByText('TEST-myyntikirjaus hyväksytty.',{exact:true}).waitFor();
 await page.getByText('odottava myynnin ALV 25,50',{exact:false}).waitFor();
 await page.getByRole('button',{name:'Luo täysi TEST-hyvityslaskuluonnos'}).click();await page.getByRole('button',{name:'Esikatsele ja vahvista TEST-lasku'}).click();await page.getByText('TEST-lasku vahvistettu.',{exact:false}).waitFor();
 await page.locator('#salesList button').filter({hasText:'TEST-900001'}).click();
 await page.getByRole('button',{name:'Hyväksy TEST-kirjaus',exact:true}).click();await page.getByText('odottava myynnin ALV 0,00',{exact:false}).waitFor();
 await page.locator('#saleCustomer').selectOption({label:'TEST Tekniikka Oy'});await page.locator('#draft').click();await page.getByText('TEST-luonnos luotu.',{exact:true}).waitFor();await page.locator('#saleDetail').getByText('Ostaja: TEST Tekniikka Oy',{exact:false}).waitFor();
 await page.getByRole('button',{name:'Ostolaskut',exact:true}).click();await page.locator('#samples').click();await page.getByText('Kaksi TEST-esimerkkilaskua saapui vastaanottoon.',{exact:true}).waitFor();assert.equal(await page.locator('#incomingList .box').count(),2);assert.equal(await page.locator('#purchaseList button').count(),0);await page.locator('#incomingList .box').filter({hasText:'TEST Kiinteistö Oy'}).getByRole('button',{name:'Hyväksy saapunut TEST-tosite'}).click();await page.getByText('TEST-ostotosite tallennettu.',{exact:false}).waitFor();
 await page.getByRole('button',{name:'Hyväksy TEST-kirjaus',exact:true}).click();await page.getByText('TEST-ostokirjaus hyväksytty.',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Kirjanpito',exact:true}).click();await page.locator('#daybook table').waitFor();
 await page.reload();await page.getByText('Harjoitusjakso valmis.',{exact:false}).waitFor();await page.getByRole('button',{name:'Ostolaskut',exact:true}).click();await page.locator('#purchaseList button').first().waitFor();assert.equal(await page.locator('#purchaseList button').count(),1);assert.equal(await page.locator('#incomingList .box').count(),2);
 await page.locator('#reset').click();await page.getByText('Harjoitusjakso nollattu.',{exact:true}).waitFor();assert.equal(await page.locator('#purchaseList button').count(),0);assert.equal(await page.locator('#incomingList .box').count(),0);
 assert.ok(requests.every(u=>u.startsWith(origin+'/')),requests.join('\n'));assert.deepEqual(errors,[]);await page.close();
 }
 }finally{await browser.close();await new Promise(r=>server.close(r));}
 console.log('Practice browser passed at 393 and 1100 px; no requests outside static page.');
})().catch(e=>{console.error(e);process.exit(1)});
