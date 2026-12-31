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
 await page.locator('#expenseChart summary').click();await page.locator('#newExpenseName').fill('Vakuutuskulut');await page.locator('#addExpense').click();await page.getByText('TEST-kulutili lisätty: Vakuutuskulut',{exact:false}).waitFor();await page.locator('#expenseChart').getByText('Vakuutuskulut',{exact:true}).waitFor();
 await page.locator('#purchaseSupplier').selectOption({label:'TEST Tekniikka Oy'});await page.locator('#purchaseKind').selectOption('RECEIPT');await page.locator('#purchaseVat').selectOption('1350');await page.locator('#purchaseTotals').filter({hasText:'ALV 13,50'}).waitFor();await page.locator('#purchase').click();await page.getByText('TEST-ostotosite saapui vastaanottoon.',{exact:false}).waitFor();
 const receipt=page.locator('#incomingList .box').filter({hasText:'TEST Tekniikka Oy · Kuitti'});
 await receipt.getByRole('combobox').selectOption('TEST-KULU-MATERIAALI');await receipt.getByRole('button',{name:'Hyväksy saapunut TEST-tosite'}).click();await page.getByText('TEST-ostotosite tallennettu.',{exact:false}).waitFor();
 await page.locator('#purchaseDetail').getByText('ALV 13,5 %',{exact:false}).waitFor();
 await page.locator('#detailExpense').selectOption('TEST-KULU-OMA-001');await page.getByRole('button',{name:'Tallenna kulutili'}).click();await page.getByText('TEST-kulutili tallennettu.',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Hyväksy TEST-kirjaus',exact:true}).click();await page.getByText('TEST-ostokirjaus hyväksytty.',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Simuloi tämän summan TEST-pankkiveloitus'}).click();await page.getByText('TEST-pankkiveloitus luotu.',{exact:false}).waitFor();
 await page.getByRole('button',{name:'Täsmäytä valittu pankkitapahtuma'}).click();await page.getByText('TEST-pankkitapahtuma täsmäytetty.',{exact:false}).waitFor();
 await page.getByRole('button',{name:'Hyväksy TEST-kirjaus',exact:true}).click();await page.getByText('TEST-ostokirjaus hyväksytty.',{exact:true}).waitFor();
 await page.locator('#purchaseDetail').getByText('vähennettävä ALV (laskennallinen TEST) 13,50',{exact:false}).waitFor();
 await page.getByRole('button',{name:'Kirjanpito',exact:true}).click();await page.locator('#daybook table').waitFor();await page.locator('#ledger').getByText('Vakuutuskulut · TEST-KULU-OMA-001',{exact:true}).waitFor();
 assert.match(await page.locator('#monthlySummary').innerText(),/Kirjattu myynti \(netto\)[\s\S]*0,00/);
 assert.match(await page.locator('#monthlySummary').innerText(),/Kirjatut kulut \(netto\)[\s\S]*200,00/);
 await page.goto(origin+'/index.html#journal');await page.reload();await page.getByText('Harjoitusjakso valmis.',{exact:false}).waitFor();assert.equal(await page.locator('#journal').isVisible(),true);assert.equal(await page.locator('#monthlySummary').isVisible(),true);
 await page.goto(origin+'/index.html#buy');await page.reload();await page.getByText('Harjoitusjakso valmis.',{exact:false}).waitFor();assert.equal(await page.locator('#buy').isVisible(),true);

 await page.reload();await page.getByText('Harjoitusjakso valmis.',{exact:false}).waitFor();await page.getByRole('button',{name:'Ostolaskut',exact:true}).click();await page.locator('#purchaseList button').first().waitFor();assert.equal(await page.locator('#purchaseList button').count(),2);assert.equal(await page.locator('#incomingList .box').count(),3);
 await page.locator('#reset').click();await page.getByText('Harjoitusjakso nollattu.',{exact:true}).waitFor();assert.equal(await page.locator('#purchaseList button').count(),0);assert.equal(await page.locator('#incomingList .box').count(),0);
 // Manual statement with deliberate mismatch, explicit save, receipt link
 // and persisted month-to-month balances. All inputs are invented locally.
 await page.locator('#purchaseSupplier').selectOption({label:'TEST Tekniikka Oy'});await page.locator('#purchaseKind').selectOption('RECEIPT');await page.locator('#purchaseVat').selectOption('1350');await page.locator('#purchase').click();await page.getByText('TEST-ostotosite saapui vastaanottoon.',{exact:false}).waitFor();await page.getByRole('button',{name:'Hyväksy saapunut TEST-tosite'}).click();await page.getByText('TEST-ostotosite tallennettu.',{exact:false}).waitFor();
 await page.locator('#date').fill('2027-01-31');await page.locator('#advance').click();await page.getByText('Harjoituspäivä päivitetty.',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Tiliotteet',exact:true}).click();await page.locator('#statementStatus').filter({hasText:'Uusi TEST-tiliote.'}).waitFor();
 await page.locator('#bankOpening').fill('1000,00');await page.locator('#bankClosing').fill('1007,01');await page.locator('#statementExample').click();
 assert.equal(await page.locator('#statementRows tr').count(),3);
 assert.match(await page.locator('#statementRows tr').last().locator('td').nth(5).innerText(),/1.?007,00/);
 await page.locator('#statementPreview').click();await page.locator('#statementStatus').filter({hasText:'Saldo ei täsmää:'}).waitFor();assert.equal(await page.getByRole('button',{name:'Kohdista TEST-tapahtuma'}).count(),0);
 await page.locator('#bankClosing').fill('1007,00');await page.locator('#statementSave').click();await page.getByText('TEST-tiliote tallennettu. Ei kirjanpitokirjausta.',{exact:true}).waitFor();
 await page.locator('#statementStatus').filter({hasText:'Saldo täsmää.'}).waitFor();
 const match=page.locator('#statementReview .box').filter({hasText:'TEST-palveluosto'});
 await match.getByRole('combobox').selectOption({index:1});await match.getByRole('button',{name:'Kohdista TEST-tapahtuma'}).click();await page.getByText('TEST-tapahtuma kohdistettu.',{exact:false}).waitFor();
 await page.locator('#statementReview').getByText('Jo tunnistettu TEST-lähde',{exact:false}).waitFor();
 assert.equal(await page.locator('#bankOpening').isDisabled(),true);
 assert.equal(await page.locator('#statementAdd').isVisible(),false);
 const journalCounts=await page.evaluate(()=>{const x=JSON.parse(localStorage.getItem('suppilo.finance.practice.v1'));return [x.tables.CashVatPurchaseEntries.length,x.tables.CashVatPurchaseEvents.length,x.practiceStatements.length];});
 assert.deepEqual(journalCounts,[0,1,1]);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
 await page.locator('#date').fill('2027-02-28');await page.locator('#advance').click();await page.getByText('Harjoituspäivä päivitetty.',{exact:true}).waitFor();
 await page.locator('#bankMonth').fill('2027-02');await page.locator('#bankContinuity').filter({hasText:'Edellisen kuukauden TEST-loppusaldo:'}).waitFor();
 assert.equal(await page.locator('#bankOpening').inputValue(),'1007,00');
 await page.locator('#bankClosing').fill('1006,99');await page.locator('#statementCsv summary').click();await page.locator('#statementText').fill('external_transaction_id;booking_date;value_date;amount_cents;reference;booking_status;reversal_indicator\nSYNTHETIC-FEB-1;2027-02-01;2027-02-01;-1;;BOOK;false');
 await page.locator('#statementImport').click();await page.locator('#statementStatus').filter({hasText:'Vain esikatselu.'}).waitFor();assert.equal(await page.locator('#statementRows tr').count(),1);
 await page.locator('#statementSave').click();await page.getByText('TEST-tiliote tallennettu. Ei kirjanpitokirjausta.',{exact:true}).waitFor();
 await page.goto(origin+'/index.html#bank');await page.reload();await page.getByText('Harjoitusjakso valmis.',{exact:false}).waitFor();
 await page.locator('#bank').waitFor();assert.equal(await page.locator('#bankOpening').inputValue(),'1007,00');assert.equal(await page.locator('#bankClosing').inputValue(),'1006,99');
 await page.locator('#reset').click();await page.getByText('Harjoitusjakso nollattu.',{exact:true}).waitFor();assert.equal(await page.locator('#statementRows tr').count(),0);
 assert.ok(requests.every(u=>u.startsWith(origin+'/')),requests.join('\n'));assert.deepEqual(errors,[]);await page.close();
 }
 }finally{await browser.close();await new Promise(r=>server.close(r));}
 console.log('Practice browser passed at 393 and 1100 px; no requests outside static page.');
})().catch(e=>{console.error(e);process.exit(1)});
