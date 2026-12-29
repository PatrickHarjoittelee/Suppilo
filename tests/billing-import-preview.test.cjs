const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=fs.readFileSync(path.join(__dirname,'../billing/server/Core.gs'),'utf8')+'\n'+fs.readFileSync(path.join(__dirname,'../billing/server/CashVatImportPreview.gs'),'utf8');
const api=vm.runInNewContext(src+'\n;BillingCashVatImportPreview_');
const copy=x=>JSON.parse(JSON.stringify(x));
test('strict opening JSON rejects duplicate nested keys, unsafe/fractional numbers, prototype keys and trailing content',()=>{
 assert.deepEqual(copy(api.strictJson('{"a":[1,true,null,{"b":"x"}]}')),{a:[1,true,null,{b:'x'}]});
 for(const x of ['{"a":1,"a":2}','{"a":{"b":1,"b":2}}','{"a":9007199254740992}','{"a":1.5}','{"a":1e3}','{"a":01}','{"__proto__":{}}','{"a":1} trailing','{"a":"unterminated}'])assert.throws(()=>api.strictJson(x),x);
});
test('canonical CSV handles explicit separators and escaped quotes but rejects malformed, multiline and duplicate headers',()=>{
 assert.deepEqual(copy(api.csv('\uFEFFid;ref\r\n"one;two";"x""y"\r\n',';',['id','ref'],5)),[{id:'one;two',ref:'x"y'}]);
 for(const x of ['id;id\n1;2','id;ref\n1;2;3','id;ref\n"1\n2";3','id;ref\n"1"x;2','id;ref\n"unterminated;2','id;ref\n1;2\r3;4'])assert.throws(()=>api.csv(x,';',['id','ref'],5),x);
});
test('narrow CAMT fixture rejects non-EUR, non-booked, batch, fees, external entities and mixed namespaces',()=>{
 const raw=fs.readFileSync(path.join(__dirname,'fixtures/billing/import-preview/bank-statement.camt053.xml'),'utf8');
 const x=copy(api.camt(raw));assert.equal(x.format,'camt.053.001.08');assert.equal(x.statement.opening_balance_cents,20000);assert.equal(x.statement.closing_balance_cents,23510);assert.deepEqual(x.transactions.map(r=>r.amount_cents),[5020,-2510,1000]);
 for(const bad of [
   raw.replace('Ccy="EUR">50.20','Ccy="USD">50.20'),
   raw.replace('<Cd>BOOK</Cd>','<Cd>PDNG</Cd>'),
   raw.replace('<NtryDtls>','<NtryDtls><Btch/>'),
   raw.replace('<Ntry>','<Ntry><Chrgs/>'),
   raw.replace('<Ntry>','<Ntry><AmtDtls/>'),
   raw.replace('<Document','<!DOCTYPE x [<!ENTITY x SYSTEM "file:///test">]><Document'),
   raw.replace('<Ntry>','<other:Ntry>'),
   raw.replace('<Id>SYNTHETIC-STATEMENT-2027-01</Id>','<Id>&external;</Id>'),
   raw.replace('<Amt Ccy="EUR">50.20','<Amt Ccy="EUR">50.201')
 ])assert.throws(()=>api.camt(bad));
});
