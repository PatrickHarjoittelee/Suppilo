const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../docs/billing/schema-v1.json');
const F = require('./fixtures/billing/scenarios-v1.json');
const T = F.tables;
const row = (table,id) => T[table].find(r=>r[S.tables[table].primary_key]===id);
const round = (x,y)=>Number((BigInt(x)*2n+BigInt(y))/(2n*BigInt(y)));
const sum = (rs,k)=>rs.reduce((a,r)=>a+r[k],0);
const key = (r,fields)=>JSON.stringify(fields.map(f=>r[f]));
test('version, environment and table keys match contract',()=>{
  assert.equal(S.schema_version,F.schema_version);
  assert.equal(F.environment,'TEST'); assert.equal(F.delivery_enabled,false);
  assert.deepEqual(Object.keys(T).sort(),Object.keys(S.tables).sort());
  for(const [name,def] of Object.entries(S.tables)){
    assert.equal(new Set(def.columns).size,def.columns.length,name);
    assert.ok(def.columns.includes(def.primary_key),name);
    const values=T[name];
    for(const r of values){
      assert.ok(typeof r[def.primary_key]==='string' && r[def.primary_key],name);
      for(const field of Object.keys(r)) assert.ok(def.columns.includes(field),name+'.'+field);
      for(const [field,allowed] of Object.entries(def.enums||{}))
        if(r[field]!=null) assert.ok(allowed.includes(r[field]),name+'.'+field);
      for(const [field,target] of Object.entries(def.foreign_keys||{})){
        if(r[field]==null)continue;
        if(target.startsWith('CRM.')){
          const set=field==='recipient_contact_id'?F.crm.contacts:F.crm.accounts;
          assert.ok(set.some(x=>(x.id||x.spara_id)===r[field]),name+'.'+field);
        } else assert.ok(row(target.split('.')[0],r[field]),name+'.'+field);
      }
    }
    for(const fields of [[def.primary_key],...def.unique]){
      const keys=values.filter(r=>fields.every(f=>r[f]!=null)).map(r=>key(r,fields));
      assert.equal(new Set(keys).size,keys.length,name+': '+fields);
    }
  }
});
test('integer invoice totals, signed credit and references',()=>{
  for(const invoice of T.Invoices){
    const rows=T.InvoiceRows.filter(r=>r.invoice_id===invoice.invoice_id);
    assert.ok(rows.length);
    for(const r of rows){
      const sign=invoice.kind==='CREDIT'?-1:1;
      const base=round(BigInt(r.quantity_milli)*BigInt(r.unit_net_cents),1000);
      assert.equal(r.net_cents,sign*round(BigInt(base)*BigInt(10000-r.discount_bps),10000));
      assert.equal(r.vat_cents,sign*round(BigInt(Math.abs(r.net_cents))*BigInt(r.vat_bps),10000));
      assert.equal(r.gross_cents,r.net_cents+r.vat_cents);
    }
    for(const field of ['net_cents','vat_cents','gross_cents'])assert.equal(invoice[field],sum(rows,field));
    if(invoice.state==='ISSUED'){
      const ref=invoice.reference; const digits=ref.slice(0,-1).split('').reverse().map(Number);
      assert.match(ref,/^\d{4,20}$/);
      const n=digits.reduce((a,d,i)=>a+d*[7,3,1][i%3],0);
      assert.equal(Number(ref.at(-1)),(10-n%10)%10);
    }else assert.equal(invoice.invoice_number,null);
  }
  for(const c of T.CreditNotes){
    assert.ok(!Object.keys(c).some(k=>k.endsWith('_cents')),'no duplicated credit money');
    const credit=row('Invoices',c.credit_invoice_id);
    assert.equal(credit.kind,'CREDIT');
    assert.equal(row('Invoices',c.original_invoice_id).kind,'INVOICE');
    for(const cr of T.InvoiceRows.filter(r=>r.invoice_id===credit.invoice_id)){
      const orig=row('InvoiceRows',cr.original_row_id);
      assert.equal(orig.invoice_id,c.original_invoice_id);
      for(const k of ['net_cents','vat_cents','gross_cents']) assert.ok(-cr[k]<=orig[k]);
    }
  }
});
test('only issued invoices affect receivables; partial payment and credit',()=>{
  const issued=T.Invoices.filter(i=>i.state==='ISSUED');
  const i=row('Invoices','I-TEST');
  const credits=T.CreditNotes.filter(c=>c.original_invoice_id===i.invoice_id).map(c=>row('Invoices',c.credit_invoice_id)).filter(c=>c.state==='ISSUED');
  const allocations=T.PaymentAllocations.filter(p=>p.invoice_id===i.invoice_id);
  const balance=i.gross_cents+sum(credits,'gross_cents')-sum(allocations,'amount_cents');
  assert.equal(balance,F.expected.balance_cents);
  assert.equal(sum(T.Payments,'amount_cents')-sum(T.PaymentAllocations,'amount_cents'),F.expected.unallocated_cents);
  for(const k of ['net_cents','vat_cents','gross_cents'])assert.equal(sum(issued,k),F.expected['issued_'+k]);
  assert.equal(i.due_date<'2027-01-16'?Math.max(0,balance):0,F.expected['overdue_cents_on_2027-01-16']);
});
test('period and import idempotency fixtures; no CRM mutation',()=>{
  const s=T.Subscriptions[0], r=row('InvoiceRows','R-SUB');
  assert.equal(r.period_key,[s.subscription_id,r.period_start,r.period_end_exclusive].join('|'));
  assert.equal(r.period_key,F.expected.period_key);
  assert.deepEqual([r.period_start,r.period_end_exclusive],['2027-01-31','2027-02-28']);
  assert.equal(new Map([r,r].map(x=>[x.period_key,x])).size,F.expected.period_repeat_count);
  const p=T.Payments[0];
  assert.equal(new Map([p,p].map(x=>[key(x,['source','external_account_key','external_transaction_id']),x])).size,F.expected.payment_repeat_count);
  assert.equal(r.net_cents,F.expected.mrr_net_cents);
  assert.equal(12*r.net_cents,F.expected.arr_net_cents);
  assert.equal(F.crm.deals[0].arr,1200); // CRM sales forecast, not derived ledger
});
