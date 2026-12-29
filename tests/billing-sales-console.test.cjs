const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../billing/server/SalesConsole.html'),'utf8');
const script=html.slice(html.lastIndexOf('<script>')+8,html.lastIndexOf('</script>'));
const source=script.slice(script.indexOf('function creditRemaining'),script.indexOf('async function openInvoice'));
const ctx=vm.createContext({});
const api=vm.runInContext(source+'\n;({creditRemaining,creditPayload})',ctx);
const json=x=>JSON.parse(JSON.stringify(x));
const row={row_id:'one',quantity_milli:2000,unit_net_cents:5000,discount_bps:1000,vat_bps:2550,net_cents:9000,vat_cents:2295,gross_cents:11295};
const prior=(state,net,vat)=>({invoice:{state},rows:[{original_row_id:'one',net_cents:-net,vat_cents:-vat,gross_cents:-(net+vat)}]});
test('full and partial credit forms preserve source row and validate cents',()=>{
 const full=api.creditRemaining({rows:[row]},[]);
 assert.deepEqual(json(api.creditPayload(full,['90.00'])),[{original_row_id:'one',quantity_milli:2000,unit_net_cents:5000,discount_bps:1000}]);
 assert.deepEqual(json(api.creditPayload(full,['20.50'])),[{original_row_id:'one',quantity_milli:1000,unit_net_cents:2050,discount_bps:0}]);
 assert.throws(()=>api.creditPayload(full,['90.01']),/ylittää/);
 assert.throws(()=>api.creditPayload(full,['0']),/vähintään/);
});
test('prior issued and issuing credit rows count; abandoned and drafts do not',()=>{
 const plan=api.creditRemaining({rows:[row]},[prior('ISSUED',1000,255),prior('ISSUING',2000,510),prior('DRAFT',1000,255),prior('ABANDONED',1000,255)]);
 assert.equal(plan[0].max,6000);
 assert.throws(()=>api.creditPayload(plan,['60.01']),/ylittää/);
 const rounded=api.creditRemaining({rows:[{...row,net_cents:4,vat_cents:1,gross_cents:5}]},[prior('ISSUED',2,1)]);
 assert.equal(rounded[0].max,1);
});
test('served owner page compiles, exposes credit and abandon controls and versioned backend operations',()=>{
 new vm.Script(script);
 assert.match(html,/id="creditForm" hidden/);
 assert.match(html,/id="credit"/);assert.match(html,/id="abandon"/);
 assert.match(script,/call\('invoices.creditDraft',\{original_invoice_id:/);
 assert.match(script,/call\('invoices.abandonDraft',\{invoice_id:current.invoice.invoice_id,expected_version:current.version,reason:/);
 assert.match(script,/call\('invoices.preview'/);
 assert.match(script,/call\('pdf.archive'/);
});