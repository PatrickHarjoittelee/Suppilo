// Generated from the canonical TEST billing engine. No Google adapters or credentials.
// Generated from docs/billing/schema-v1.json. Do not edit by hand.
const BILLING_SCHEMA_ = {
  "schema_version": 1,
  "currency": "EUR",
  "zone": "Europe/Helsinki",
  "types": {
    "*_cents": "safe integer",
    "*_bps": "integer basis points",
    "quantity_milli": "positive safe integer",
    "*_json": "JSON string in Sheets; object in service DTO",
    "*_at": "UTC ISO8601",
    "*_on / *_date / period_start / period_end_exclusive": "YYYY-MM-DD",
    "ids": "opaque string",
    "version": "positive integer"
  },
  "unique_nulls": "ignore null for optional keys; period_key only on original charge rows, not credits",
  "tables": {
    "Products": {
      "primary_key": "product_id",
      "columns": [
        "product_id",
        "sku",
        "name",
        "description",
        "unit",
        "unit_net_cents",
        "vat_bps",
        "tax_code",
        "effective_from",
        "active",
        "version",
        "created_at",
        "updated_at"
      ],
      "unique": [
        [
          "sku"
        ]
      ],
      "foreign_keys": {},
      "enums": {}
    },
    "Contracts": {
      "primary_key": "contract_id",
      "columns": [
        "contract_id",
        "account_id",
        "source_account_id",
        "deal_account_id",
        "deal_id",
        "agreement_ref",
        "status",
        "start_on",
        "end_on",
        "version",
        "created_at",
        "updated_at"
      ],
      "unique": [],
      "foreign_keys": {
        "account_id": "CRM.Tilit.spara_id",
        "source_account_id": "CRM.Tilit.spara_id",
        "deal_account_id": "CRM.Tilit.spara_id"
      },
      "enums": {
        "status": [
          "DRAFT",
          "ACTIVE",
          "PAUSED",
          "ENDED"
        ]
      }
    },
    "Subscriptions": {
      "primary_key": "subscription_id",
      "columns": [
        "subscription_id",
        "contract_id",
        "product_id",
        "quantity_milli",
        "unit_net_cents",
        "vat_bps",
        "tax_code",
        "discount_bps",
        "cadence",
        "anchor_day",
        "anchor_eom",
        "start_on",
        "end_on",
        "paused_on",
        "resumed_on",
        "next_charge_on",
        "status",
        "version",
        "created_at",
        "updated_at"
      ],
      "unique": [],
      "foreign_keys": {
        "contract_id": "Contracts.contract_id",
        "product_id": "Products.product_id"
      },
      "enums": {
        "cadence": [
          "MONTHLY",
          "ANNUAL"
        ],
        "status": [
          "ACTIVE",
          "PAUSED",
          "ENDED"
        ]
      }
    },
    "Invoices": {
      "primary_key": "invoice_id",
      "columns": [
        "invoice_id",
        "kind",
        "state",
        "version",
        "account_id",
        "source_account_id",
        "deal_account_id",
        "deal_id",
        "recipient_contact_id",
        "currency",
        "seller_snapshot_json",
        "buyer_snapshot_json",
        "recipient_snapshot_json",
        "invoice_number",
        "reference",
        "issue_date",
        "due_date",
        "service_from",
        "service_through",
        "order_ref",
        "net_cents",
        "vat_cents",
        "gross_cents",
        "tax_breakdown_json",
        "immutable_hash",
        "dispute_state",
        "created_at",
        "created_by",
        "issued_at",
        "issued_by",
        "updated_at"
      ],
      "unique": [
        [
          "invoice_number"
        ],
        [
          "reference"
        ]
      ],
      "foreign_keys": {
        "account_id": "CRM.Tilit.spara_id",
        "source_account_id": "CRM.Tilit.spara_id",
        "deal_account_id": "CRM.Tilit.spara_id",
        "recipient_contact_id": "CRM.Yhteyshenkilöt.id"
      },
      "enums": {
        "kind": [
          "INVOICE",
          "CREDIT"
        ],
        "state": [
          "DRAFT",
          "ISSUING",
          "ISSUED",
          "ABANDONED"
        ],
        "dispute_state": [
          "NONE",
          "DISPUTED",
          "RESOLVED"
        ]
      }
    },
    "InvoiceRows": {
      "primary_key": "row_id",
      "columns": [
        "row_id",
        "invoice_id",
        "row_no",
        "product_id",
        "subscription_id",
        "period_key",
        "original_row_id",
        "description",
        "unit",
        "quantity_milli",
        "unit_net_cents",
        "discount_bps",
        "vat_bps",
        "tax_code",
        "tax_reason",
        "period_start",
        "period_end_exclusive",
        "net_cents",
        "vat_cents",
        "gross_cents"
      ],
      "unique": [
        [
          "invoice_id",
          "row_no"
        ],
        [
          "period_key"
        ]
      ],
      "foreign_keys": {
        "invoice_id": "Invoices.invoice_id",
        "product_id": "Products.product_id",
        "subscription_id": "Subscriptions.subscription_id",
        "original_row_id": "InvoiceRows.row_id"
      },
      "enums": {}
    },
    "CreditNotes": {
      "primary_key": "credit_invoice_id",
      "columns": [
        "credit_invoice_id",
        "original_invoice_id",
        "reason",
        "created_at"
      ],
      "unique": [],
      "foreign_keys": {
        "credit_invoice_id": "Invoices.invoice_id",
        "original_invoice_id": "Invoices.invoice_id"
      },
      "enums": {}
    },
    "Payments": {
      "primary_key": "payment_id",
      "columns": [
        "payment_id",
        "source",
        "external_account_key",
        "external_transaction_id",
        "currency",
        "amount_cents",
        "booking_date",
        "value_date",
        "reference",
        "status",
        "reverses_payment_id",
        "version",
        "created_at"
      ],
      "unique": [
        [
          "source",
          "external_account_key",
          "external_transaction_id"
        ]
      ],
      "foreign_keys": {
        "reverses_payment_id": "Payments.payment_id"
      },
      "enums": {
        "status": [
          "POSTED",
          "REVERSED"
        ]
      }
    },
    "PaymentAllocations": {
      "primary_key": "allocation_id",
      "columns": [
        "allocation_id",
        "payment_id",
        "invoice_id",
        "amount_cents",
        "reverses_allocation_id",
        "created_at",
        "created_by"
      ],
      "unique": [],
      "foreign_keys": {
        "payment_id": "Payments.payment_id",
        "invoice_id": "Invoices.invoice_id",
        "reverses_allocation_id": "PaymentAllocations.allocation_id"
      },
      "enums": {}
    },
    "Dispatches": {
      "primary_key": "dispatch_id",
      "columns": [
        "dispatch_id",
        "invoice_id",
        "request_id",
        "channel",
        "recipient_snapshot_json",
        "state",
        "attempt_no",
        "provider_id",
        "archive_id",
        "archive_hash",
        "created_at",
        "sent_at",
        "updated_at",
        "error_code"
      ],
      "unique": [
        [
          "request_id"
        ]
      ],
      "foreign_keys": {
        "invoice_id": "Invoices.invoice_id",
        "request_id": "Operations.request_id"
      },
      "enums": {
        "channel": [
          "EMAIL",
          "EINVOICE"
        ],
        "state": [
          "PREPARED",
          "SUBMITTING",
          "ACCEPTED",
          "DELIVERED",
          "REJECTED",
          "UNKNOWN",
          "SIMULATED"
        ]
      }
    },
    "Settings": {
      "primary_key": "key",
      "columns": [
        "key",
        "value_json",
        "version",
        "updated_at",
        "updated_by"
      ],
      "unique": [],
      "foreign_keys": {},
      "enums": {}
    },
    "BillingAccess": {
      "primary_key": "access_id",
      "columns": [
        "access_id",
        "identity",
        "role",
        "scope_json",
        "status",
        "version",
        "updated_at",
        "updated_by"
      ],
      "unique": [
        [
          "identity",
          "role",
          "scope_json"
        ]
      ],
      "foreign_keys": {},
      "enums": {
        "role": [
          "viewer",
          "editor",
          "approver",
          "accountant",
          "admin"
        ],
        "status": [
          "ACTIVE",
          "DISABLED"
        ]
      }
    },
    "Operations": {
      "primary_key": "request_id",
      "columns": [
        "request_id",
        "actor_id",
        "method",
        "payload_hash",
        "state",
        "entity_id",
        "reserved_number",
        "result_json",
        "created_at",
        "updated_at"
      ],
      "unique": [],
      "foreign_keys": {},
      "enums": {
        "state": [
          "RESERVED",
          "COMMITTED",
          "FAILED_SAFE",
          "NEEDS_REVIEW"
        ]
      }
    },
    "AuditLog": {
      "primary_key": "event_id",
      "columns": [
        "event_id",
        "occurred_at",
        "actor_id",
        "request_id",
        "entity_type",
        "entity_id",
        "action",
        "previous_version",
        "next_version",
        "reason_code",
        "payload_hash"
      ],
      "unique": [],
      "foreign_keys": {},
      "enums": {}
    },
    "ExportBatches": {
      "primary_key": "export_id",
      "columns": [
        "export_id",
        "period_start",
        "period_end_exclusive",
        "schema_version",
        "created_at",
        "status",
        "file_id",
        "file_hash",
        "manifest_json",
        "ack_at"
      ],
      "unique": [],
      "foreign_keys": {},
      "enums": {}
    }
  }
};


// Billing v1: synchronous, transport-independent domain service.
const BillingCore_ = (() => {
  const err = (code, message, retryable=false) => { throw Object.assign(new Error(message), {billingCode:code,retryable}); };
  const require = (condition, message='Virheellinen arvo') => { if (!condition) err('VALIDATION',message); };
  const copy = x => JSON.parse(JSON.stringify(x));
  const canonical = x => x === null || typeof x !== 'object' ? JSON.stringify(x) :
    Array.isArray(x) ? '['+x.map(canonical).join(',')+']' :
    '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
  const string = (x,max=500) => { require(typeof x==='string' && x.trim().length>0 && x.length<=max); return x.trim(); };
  const integer = (x,min=0,max=1000000000) => { require(Number.isSafeInteger(x)&&x>=min&&x<=max); return x; };
  const safe = x => { require(Number.isSafeInteger(x),'Rahamäärä ylittää rajan'); return x; };
  const date = x => { require(typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)); const d=new Date(x+'T00:00:00Z'); require(!isNaN(d)&&d.toISOString().slice(0,10)===x);return x; };
  const addDays = (x,n) => { const d=new Date(date(x)+'T00:00:00Z'); d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10); };
  // Apps Script's editor rejects BigInt literals. Divide the first operand
  // before multiplication, so products stay exactly in the safe integer
  // range even when the undivided a*b would exceed it. Nonnegative inputs.
  const roundedProduct=(a,b,d)=>{
    require(Number.isSafeInteger(a)&&a>=0&&Number.isSafeInteger(b)&&b>=0&&Number.isSafeInteger(d)&&d>0);
    const whole=safe(Math.floor(a/d)*b),rest=safe((a%d)*b);
    return safe(whole+Math.floor(safe(rest+Math.floor(d/2))/d));
  };
  const reference = base => { require(/^\d{3,19}$/.test(base)&&/^\d*[1-9]\d*$/.test(base)); const sum=[...base].reverse().reduce((a,d,i)=>a+Number(d)*[7,3,1][i%3],0);return base+((10-sum%10)%10); };
  const sum = (rs,k) => rs.reduce((a,r)=>safe(a+r[k]),0);
  const money = (r,sign=1) => {
    const q=integer(r.quantity_milli,1),p=integer(r.unit_net_cents),d=integer(r.discount_bps??0,0,10000),v=integer(r.vat_bps,0,10000);
    const base=roundedProduct(q,p,1000),net=roundedProduct(base,10000-d,10000);
    const vat=roundedProduct(net,v,10000);
    return {net_cents:sign*net,vat_cents:sign*vat,gross_cents:safe(sign*(net+vat))};
  };
  const totals = rows => {
    const tax={}; for(const r of rows){const k=r.vat_bps+'|'+r.tax_code;const g=tax[k]||(tax[k]={vat_bps:r.vat_bps,tax_code:r.tax_code,net_cents:0,vat_cents:0,gross_cents:0});for(const f of ['net_cents','vat_cents','gross_cents'])g[f]=safe(g[f]+r[f]);}
    return {net_cents:sum(rows,'net_cents'),vat_cents:sum(rows,'vat_cents'),gross_cents:sum(rows,'gross_cents'),tax_breakdown_json:Object.values(tax)};
  };
  // Immutable presentation snapshot. All fields are bounded, allowlisted or escaped
  // by the renderer. No remote assets, HTML/CSS input or financial settings.
  const defaultInvoiceTemplate=()=>({format:1,title:'Lasku',accent:'#17634D',table_fill:'#E8EFEB',font:'Arial',body_pt:10,title_pt:24,seller_position:'left',payment_position:'bottom',logo_position:'left',logo:null,footer:''});
  function invoiceTemplate(value){
    require(value&&typeof value==='object'&&!Array.isArray(value),'Laskupohja puuttuu');
    const d=defaultInvoiceTemplate();
    require(Object.keys(value).length===Object.keys(d).length&&Object.keys(d).every(k=>Object.prototype.hasOwnProperty.call(value,k)),'Laskupohjan kentät eivät täsmää');
    require(value.format===1,'Tuntematon laskupohjaversio');
    const title=string(value.title,60);require(!/[\x00-\x1F\x7F]/.test(title),'Virheellinen otsikko');
    const color=x=>{require(typeof x==='string'&&/^#[0-9A-Fa-f]{6}$/.test(x),'Virheellinen värikoodi');return x.toUpperCase();};
    require(['Arial','Verdana','Georgia','Times New Roman'].includes(value.font),'Virheellinen fontti');
    require(['left','right'].includes(value.seller_position)&&['top','bottom'].includes(value.payment_position)&&['left','right'].includes(value.logo_position),'Virheellinen sijoittelu');
    require(typeof value.footer==='string'&&value.footer.length<=500&&!/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(value.footer),'Virheellinen alatunniste');
    const logo=value.logo;
    if(logo!==null){
      require(typeof logo==='string'&&logo.length<=10000,'Logo ylittää laskupohjan tallennusrajan');
      const match=/^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(logo);
      require(match&&match[2].length%4===0&&(match[1]==='png'?match[2].startsWith('iVBORw0KGgo'):match[2].startsWith('/9j/')),'Vain PNG- tai JPEG-logo sallittu');
      const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',bytes=[];
      for(let j=0;j<match[2].length;j+=4){
        const chars=match[2].slice(j,j+4),a=alphabet.indexOf(chars[0]),b=alphabet.indexOf(chars[1]),c=alphabet.indexOf(chars[2]),d=alphabet.indexOf(chars[3]);
        require(a>=0&&b>=0&&(c>=0||chars[2]==='='&&chars[3]==='=')&&(d>=0||chars[3]==='='),'Virheellinen logo');
        bytes.push((a<<2)|(b>>4));if(c>=0)bytes.push(((b&15)<<4)|(c>>2));if(d>=0)bytes.push(((c&3)<<6)|d);
      }
      let w=0,h=0;
      if(match[1]==='png'){
        const u32=j=>bytes[j]*16777216+bytes[j+1]*65536+bytes[j+2]*256+bytes[j+3];
        require(bytes.length>=45&&u32(8)===13&&String.fromCharCode(...bytes.slice(12,16))==='IHDR'&&String.fromCharCode(...bytes.slice(-8,-4))==='IEND','Virheellinen PNG-logo');
        w=u32(16);h=u32(20);
      }else{
        require(bytes[0]===255&&bytes[1]===216&&bytes[bytes.length-2]===255&&bytes[bytes.length-1]===217,'Virheellinen JPEG-logo');
        let j=2;
        while(j+4<bytes.length&&bytes[j]===255){
          let marker=bytes[++j];while(marker===255&&j<bytes.length)marker=bytes[++j];j++;
          if(marker===218||marker===217)break;
          const len=bytes[j]*256+bytes[j+1];require(len>=2&&j+len<=bytes.length,'Virheellinen JPEG-logo');
          if([192,193,194].includes(marker)&&len>=8){h=bytes[j+3]*256+bytes[j+4];w=bytes[j+5]*256+bytes[j+6];break;}
          j+=len;
        }
      }
      require(w>0&&w<=400&&h>0&&h<=160,'Logo on pienennettävä enintään 400 × 160 pikseliin');
    }
    return {format:1,title,accent:color(value.accent),table_fill:color(value.table_fill),font:value.font,body_pt:integer(value.body_pt,9,12),title_pt:integer(value.title_pt,18,30),seller_position:value.seller_position,payment_position:value.payment_position,logo_position:value.logo_position,logo,footer:value.footer.trim()};
  }
  const roles={
    'templates.get':['admin'],'templates.save':['admin'],
    'accounts.get':['viewer','editor','approver'],'accounts.search':['viewer','editor','approver'],'products.list':['viewer','editor'],'products.save':['editor'],
    'account.summary':['viewer','editor','approver','accountant'],'reskontra.summary':['viewer','editor','approver','accountant'],
    'payments.import':['accountant'],'payments.allocate':['accountant'],'exports.create':['accountant'],'exports.get':['accountant'],
    'accounting.salesProposal':['accountant'],'accounting.approveSalesProposal':['accountant'],
    'accounting.journalConfig':['accountant'],'accounting.journalList':['accountant'],'accounting.salesJournalSummary':['accountant'],
    'accounting.cashVatPreview':['accountant'],'accounting.cashVatInvoicePreview':['accountant'],
    'accounting.cashVatEventProposals':['accountant'],'accounting.approveCashVatEvent':['accountant'],'accounting.cashVatTestJournal':['accountant'],
    'accounting.purchaseIntakeList':['accountant'],'accounting.purchaseIntakeGet':['accountant'],'accounting.recordPurchaseIntake':['accountant'],'accounting.matchPurchaseIntakeBank':['accountant'],
    'accounting.cashVatPurchaseList':['accountant'],'accounting.recordCashVatPurchase':['accountant'],'accounting.recordCashVatPurchasePayment':['accountant'],'accounting.recordCashVatPurchaseCredit':['accountant'],'accounting.cashVatPurchaseProposals':['accountant'],'accounting.approveCashVatPurchaseEvent':['accountant'],'accounting.cashVatPurchaseJournal':['accountant'],
    'accounting.cashVatBankProposal':['accountant'],'accounting.approveCashVatBank':['accountant'],'accounting.cashVatBankReconciliation':['accountant'],
    'accounting.recordCashVatException':['accountant'],'accounting.cashVatExceptionEvidence':['accountant'],
    'accounting.cashVatMonthlyReconciliation':['accountant'],'accounting.reviewCashVatMonth':['accountant'],'accounting.cashVatProductionPreflight':['accountant'],
    'accounting.recordCashVatOpening':['accountant'],'accounting.cashVatOpeningProposal':['accountant'],'accounting.approveCashVatOpening':['accountant'],'accounting.cashVatOpeningStatus':['accountant'],'accounting.recordCashVatOpeningSettlement':['accountant'],'accounting.recordCashVatOpeningAllocation':['accountant'],'accounting.cashVatOpeningSettlementProposals':['accountant'],'accounting.approveCashVatOpeningSettlement':['accountant'],
    'invoices.list':['viewer','editor','approver','accountant'],'invoices.get':['viewer','editor','approver','accountant'],
    'invoices.preview':['viewer','editor','approver'],'invoices.createDraft':['editor'],'invoices.updateDraft':['editor'],
    'invoices.issue':['approver'],'invoices.creditDraft':['approver'],'invoices.abandonDraft':['editor','approver'],
    'invoices.setDispute':['approver'],'invoices.reminderCheck':['approver'], 'pdf.archive':['approver'], 'dispatches.send':['approver'], 'dispatches.get':['viewer','approver'], 'contracts.list':['viewer','editor','approver'], 'contracts.save':['editor'], 'subscriptions.generateDue':['approver']
  };
  function serve(request,env) {
    const rid=request?.request_id??null;
    const wrap=data=>({ok:true,data,request_id:rid,api_version:1});
    try{
      require(request&&request.api_version===1&&typeof request.method==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rid));
      require(request.params&&typeof request.params==='object'&&!Array.isArray(request.params)&&JSON.stringify(request).length<=250000);
      if(typeof env.actor!=='string'||!env.actor.trim())err('AUTH_REQUIRED','Kirjaudu Google-tilillä');
      return env.lock(()=>wrap(run(request,env)));
    }catch(e){return {ok:false,error:{code:e.billingCode||'INTERNAL',message:e.billingCode?e.message:'Laskutuspalvelun virhe',field_errors:[],retryable:!!e.retryable},request_id:rid,api_version:1};}
  }
  function run(req,e){
    const p=req.params, m=req.method, id=req.request_id, now=e.now(),day=e.today(),actor=e.actor.toLowerCase(),hash=e.hash(canonical(p));
    let t=e.load();
    const rowsFor=i=>t.InvoiceRows.filter(r=>r.invoice_id===i.invoice_id).sort((a,b)=>a.row_no-b.row_no);
    const get=(name,key)=>t[name].find(r=>r[BILLING_SCHEMA_.tables[name].primary_key]===key);
    const must=(name,key)=>{const a=get(name,key);if(!a)err('NOT_FOUND','Tietuetta ei löydy');return a;};
    const settings=k=>get('Settings',k)?.value_json;
    const prod=e.mode==='PROD';
    if(settings('environment')!==(prod?'PROD':'TEST')||settings('delivery_enabled')!==false)err('CONFIG_MISMATCH','Laskutusympäristö ei täsmää');
    if(prod){
      if(e.owner!==actor||settings('manual_pdf_enabled')!==true)err('FORBIDDEN','Tuotannon manuaalinen laskutus ei ole käytössä');
      if(!['templates.get','templates.save','accounts.get','accounts.search','products.list','products.save','account.summary','reskontra.summary','invoices.list','invoices.get','invoices.createDraft','invoices.updateDraft','invoices.preview','invoices.issue','invoices.abandonDraft','invoices.creditDraft','accounting.salesProposal','accounting.approveSalesProposal','accounting.journalConfig','accounting.journalList','accounting.salesJournalSummary','accounting.cashVatProductionPreflight','operations.get','operations.cancelUnseen'].includes(m))err('NOT_READY','Vain manuaalinen PDF-laskutus');
    }
    if(m.startsWith('templates.')&&e.owner!==actor)err('FORBIDDEN','Vain omistaja voi muokata laskupohjaa');
    const grants=t.BillingAccess.filter(r=>r.identity.toLowerCase()===actor&&r.status==='ACTIVE');
    const permit=(method,account)=>{const allowed=roles[method];if(!allowed)err('NOT_READY','Toiminto ei ole vielä käytössä');
      if(!grants.some(g=>allowed.includes(g.role)&&(account==null?g.scope_json?.all_accounts===true:g.scope_json?.all_accounts===true||g.scope_json?.account_ids?.includes(account))))err('FORBIDDEN','Ei laskutusoikeutta');};
    const accountOf=(method,params)=>{
      if(method==='accounts.get'||method==='invoices.createDraft'||method==='account.summary')return string(params.account_id);
      if(method==='invoices.list')return params.account_id==null?null:string(params.account_id);
      if(method==='invoices.creditDraft')return must('Invoices',params.original_invoice_id).account_id;
      if(method.startsWith('invoices.')||['accounting.salesProposal','accounting.approveSalesProposal','accounting.cashVatInvoicePreview','accounting.cashVatEventProposals','accounting.approveCashVatEvent','accounting.cashVatTestJournal','accounting.recordCashVatException','accounting.cashVatExceptionEvidence'].includes(method))return must('Invoices',params.invoice_id).account_id;
      return null;
    };
    const opAccess=op=>{if(op.method==='templates.save'&&e.owner!==actor)err('FORBIDDEN','Vain omistaja');if(['accounting.reviewCashVatMonth','accounting.recordCashVatOpening','accounting.approveCashVatOpening','accounting.recordCashVatOpeningSettlement','accounting.recordCashVatOpeningAllocation','accounting.approveCashVatOpeningSettlement'].includes(op.method)&&e.owner!==actor)err('FORBIDDEN','Vain omistajan TEST-kuukausi');if(prod&&['accounting.approveCashVatEvent','accounting.approveCashVatBank','accounting.recordCashVatException','accounting.recordCashVatPurchase','accounting.recordCashVatPurchasePayment','accounting.recordCashVatPurchaseCredit','accounting.approveCashVatPurchaseEvent','accounting.reviewCashVatMonth','accounting.recordPurchaseIntake','accounting.matchPurchaseIntakeBank','accounting.recordCashVatOpening','accounting.approveCashVatOpening','accounting.recordCashVatOpeningSettlement','accounting.recordCashVatOpeningAllocation','accounting.approveCashVatOpeningSettlement'].includes(op.method))err('NOT_READY','Vain TEST');if(op.actor_id!==actor)err('FORBIDDEN','Ei operaation oikeutta');const dispatch=get('Dispatches',op.entity_id);const inv=get('Invoices',dispatch?.invoice_id||op.entity_id);const contract=get('Contracts',op.entity_id);permit(op.method,/^(payments|exports)\./.test(op.method)?null:(inv?.account_id??contract?.account_id??null));};
    if(m==='operations.get'){const op=must('Operations',p.request_id);opAccess(op);return {request_id:op.request_id,state:op.state, result:op.state==='COMMITTED'?op.result_json:null};}
    if(m==='operations.cancelUnseen'){
      // An explicit cancellation is serialized with the original operation.
      // If the original is already reserved/committed it is NEVER changed.
      const target=string(p.request_id,36),method=string(p.method,80);
      require(target!==id&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(target)&&p.confirm_cancel_unseen===true);
      require(['templates.save','products.save','invoices.createDraft','invoices.updateDraft','invoices.issue','invoices.creditDraft','invoices.abandonDraft','invoices.setDispute',
        'pdf.archive','dispatches.send','contracts.save','subscriptions.generateDue','payments.import','payments.allocate','exports.create','accounting.approveSalesProposal','accounting.approveCashVatEvent','accounting.approveCashVatBank','accounting.recordCashVatException','accounting.recordCashVatPurchase','accounting.recordCashVatPurchasePayment','accounting.recordCashVatPurchaseCredit','accounting.approveCashVatPurchaseEvent','accounting.reviewCashVatMonth','accounting.recordPurchaseIntake','accounting.matchPurchaseIntakeBank','accounting.recordCashVatOpening','accounting.approveCashVatOpening','accounting.recordCashVatOpeningSettlement','accounting.recordCashVatOpeningAllocation','accounting.approveCashVatOpeningSettlement'].includes(method));
      if(prod&&['accounting.approveCashVatEvent','accounting.approveCashVatBank','accounting.recordCashVatException','accounting.recordCashVatPurchase','accounting.recordCashVatPurchasePayment','accounting.recordCashVatPurchaseCredit','accounting.approveCashVatPurchaseEvent','accounting.reviewCashVatMonth','accounting.recordPurchaseIntake','accounting.matchPurchaseIntakeBank','accounting.recordCashVatOpening','accounting.approveCashVatOpening','accounting.recordCashVatOpeningSettlement','accounting.recordCashVatOpeningAllocation','accounting.approveCashVatOpeningSettlement'].includes(method))err('NOT_READY','Vain TEST');
      if(['accounting.recordCashVatPurchase','accounting.recordCashVatPurchasePayment','accounting.recordCashVatPurchaseCredit','accounting.approveCashVatPurchaseEvent','accounting.reviewCashVatMonth','accounting.recordPurchaseIntake','accounting.matchPurchaseIntakeBank','accounting.recordCashVatOpening','accounting.approveCashVatOpening','accounting.recordCashVatOpeningSettlement','accounting.recordCashVatOpeningAllocation','accounting.approveCashVatOpeningSettlement'].includes(method)&&actor!==e.owner)err('FORBIDDEN','Vain omistajan TEST-osto');
      if(method==='templates.save'&&e.owner!==actor)err('FORBIDDEN','Vain omistaja');
      permit(method,null); // initial private TEST owner, not a bypass for scoped users
      const prior=get('Operations',target);
      if(prior){opAccess(prior);if(prior.method!==method)err('CONFLICT','Operaation metodi ei täsmää');return {request_id:target,state:prior.state};}
      t.Operations.push({request_id:target,actor_id:actor,method,payload_hash:e.hash(canonical({cancelled:true,target})),state:'FAILED_SAFE',
        entity_id:null,reserved_number:null,result_json:null,created_at:now,updated_at:now});
      t.AuditLog.push({event_id:e.uuid(),occurred_at:now,actor_id:actor,request_id:id,entity_type:'operation',entity_id:target,action:'CANCEL_UNSEEN',
        previous_version:null,next_version:null,reason_code:'USER_REVIEW',payload_hash:hash});
      e.commit(t);
      return {request_id:target,state:'FAILED_SAFE'};
    }

    if(!roles[m])err('NOT_READY','Toiminto ei ole vielä käytössä');
    if(!grants.some(g=>roles[m].includes(g.role)))err('FORBIDDEN','Ei laskutusoikeutta');
    permit(m,accountOf(m,p));
    let old=get('Operations',id);
    if(old){
      if(old.actor_id!==actor||old.method!==m||old.payload_hash!==hash)err('CONFLICT','Pyyntötunniste on jo käytössä');
      opAccess(old);
      if(old.state==='COMMITTED')return old.result_json;
      if(old.state!=='RESERVED'||m!=='invoices.issue')err('UNKNOWN_OUTCOME','Tarkista operaation tila');
    }
    const save=(table,row)=>{
      const key=BILLING_SCHEMA_.tables[table].primary_key; const idx=t[table].findIndex(x=>x[key]===row[key]);
      if(idx<0)t[table].push(row);else t[table][idx]=row;return row;
    };
    const audit=(i,action,prev,next,reason=null)=>save('AuditLog',{event_id:e.uuid(),occurred_at:now,actor_id:actor,request_id:id,entity_type:'invoice',entity_id:i.invoice_id,action,previous_version:prev,next_version:next,reason_code:reason,payload_hash:hash});
    const result=i=>({invoice:copy(i),rows:copy(rowsFor(i)),version:i.version,totals:totals(rowsFor(i))});
    const operation=(state,entity,number,data)=>{require(JSON.stringify(data).length<=48000,'Laskun koko ylittää tallennusrajan');return save('Operations',{request_id:id,actor_id:actor,method:m,payload_hash:hash,state,entity_id:entity,reserved_number:number,result_json:data,created_at:old?.created_at||now,updated_at:now});};
    const commit=(entity,data,number=null)=>{operation('COMMITTED',entity,number,data);e.commit(t);return data;};
    if(m==='templates.get'||m==='templates.save'){
      const key='invoice_template_v1',prior=get('Settings',key);
      if(m==='templates.get')return {version:prior?.version??0,template:prior?invoiceTemplate(prior.value_json):defaultInvoiceTemplate()};
      require(Object.keys(p).length===2&&Number.isSafeInteger(p.expected_version),'Laskupohjan versio puuttuu');
      if(p.expected_version!==(prior?.version??0))err('CONFLICT','Laskupohja muuttui. Lataa asetukset uudelleen.');
      const template=invoiceTemplate(p.template),next=(prior?.version??0)+1;
      save('Settings',{key,value_json:template,version:next,updated_at:now,updated_by:actor});
      save('AuditLog',{event_id:e.uuid(),occurred_at:now,actor_id:actor,request_id:id,entity_type:'settings',entity_id:key,action:'SAVE_TEMPLATE',previous_version:prior?.version??null,next_version:next,reason_code:null,payload_hash:hash});
      return commit(key,{version:next,template});
    }
    const version=(i,states=['DRAFT'])=>{if(i.version!==p.expected_version||!states.includes(i.state))err('CONFLICT','Laskun versio tai tila muuttunut');};
    const tax=r=>{const rates=settings('allowed_tax_rates');if(!rates||r.vat_bps<=0||rates[r.tax_code]!==r.vat_bps)err('UNSUPPORTED_TAX','Verokanta tai verokoodi ei ole hyväksytty');};
    const account=key=>{const a=e.crm.getCrmAccount(string(key));if(!a)err('NOT_FOUND','CRM-tiliä ei löydy');return a;};
    const links=(i)=>{
      account(i.account_id);
      if(i.source_account_id){const source=account(i.source_account_id);if(source.spara_id!==i.account_id&&source.parent_tili_id!==i.account_id)err('VALIDATION','Maksajan ja toimipaikan yhteys epäselvä');}
      if(i.deal_id||i.deal_account_id){require(i.deal_id&&i.deal_account_id===i.account_id);require(e.crm.getCrmDeal(i.deal_account_id,i.deal_id),'Kauppaa ei löydy');}
      if(i.recipient_contact_id)require(e.crm.getCrmContact(i.source_account_id||i.account_id,i.recipient_contact_id)||e.crm.getCrmContact(i.account_id,i.recipient_contact_id),'Kontaktia ei löydy');
    };
    const party=a=>{require(a&&typeof a==='object');for(const k of ['name','tax_id','address','postal_code','city'])string(a[k],300);require(a.country==='FI','Vain Suomen kotimaan laskutus');if(prod){require(/^\d{5}$/.test(a.postal_code),'Postinumero puuttuu');require(/^\d{7}-\d$/.test(a.tax_id),'Y-tunnus puuttuu');}};
    const seller=a=>{
      party(a);
      if(!prod)return;
      const iban=string(a.iban,40).replace(/\s/g,'').toUpperCase();
      require(/^FI\d{16}$/.test(iban),'Virheellinen suomalainen IBAN');
      const expanded=iban.slice(4)+iban.slice(0,4).replace(/[A-Z]/g,c=>String(c.charCodeAt(0)-55));
      require([...expanded].reduce((r,n)=>(r*10+Number(n))%97,0)===1,'IBAN-tarkiste ei täsmää');
      require(/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(a.bic),'BIC puuttuu');
      require(a.vat_id==='FI'+a.tax_id.replace('-',''),'ALV-tunnus ei täsmää Y-tunnukseen');
    };
    const allowedPatch=['buyer_snapshot_json','recipient_snapshot_json','due_date','service_from','service_through','order_ref','recipient_contact_id'];
    function patch(i,values){
      require(values&&typeof values==='object'&&!Array.isArray(values));
      for(const k of Object.keys(values)){require(allowedPatch.includes(k),'Kenttää ei voi muuttaa');i[k]=copy(values[k]);}
      if(i.due_date)date(i.due_date);if(i.service_from)date(i.service_from);if(i.service_through)date(i.service_through);
      if(i.service_from&&i.service_through)require(i.service_from<=i.service_through);
      if(i.order_ref!=null)string(i.order_ref);
      if(i.buyer_snapshot_json)for(const k of Object.keys(i.buyer_snapshot_json))require(['name','tax_id','address','postal_code','city','country'].includes(k),'Tuntematon ostajatiedon kenttä');
      if(i.recipient_snapshot_json){require(typeof i.recipient_snapshot_json==='object'&&!Array.isArray(i.recipient_snapshot_json));for(const k of Object.keys(i.recipient_snapshot_json)){require(['name','email','channel','einvoice_address','operator_id'].includes(k),'Tuntematon vastaanottajakenttä');string(i.recipient_snapshot_json[k]);}}
    }
    function makeRows(i,input){
      require(Array.isArray(input)&&input.length>0&&input.length<=40,'Laskurivien määrä 1–40');
      const prior=rowsFor(i);
      return input.map((r,n)=>{
        const product=r.product_id?must('Products',r.product_id):null;
        const line={row_id:prior[n]?.row_id||e.uuid(),invoice_id:i.invoice_id,row_no:n+1,product_id:product?.product_id||null,
          subscription_id:null,period_key:null,original_row_id:null,description:string(r.description??product?.name),unit:string(r.unit??product?.unit,40),
          quantity_milli:integer(r.quantity_milli,1),unit_net_cents:integer(r.unit_net_cents??product?.unit_net_cents),
          discount_bps:integer(r.discount_bps??0,0,10000),vat_bps:integer(r.vat_bps??product?.vat_bps,0,10000),
          tax_code:string(r.tax_code??product?.tax_code,60),tax_reason:null,
          period_start:r.period_start?date(r.period_start):null,period_end_exclusive:r.period_end_exclusive?date(r.period_end_exclusive):null};
        require((!line.period_start&&!line.period_end_exclusive)||(line.period_start&&line.period_end_exclusive&&line.period_start<line.period_end_exclusive),'Virheellinen laskutuskausi');require(!r.subscription_id&&!r.period_key&&!r.original_row_id,'Vain tavalliset laskurivit tässä rajapinnassa');tax(line);
        return Object.assign(line,money(line));
      });
    }
    function setRows(i,rs){t.InvoiceRows=t.InvoiceRows.filter(r=>r.invoice_id!==i.invoice_id).concat(rs);Object.assign(i,totals(rs));save('Invoices',i);}
    const sellerSnapshot=()=>{
      const snapshot=copy(settings('seller')||{});
      delete snapshot.invoice_template_v1;
      const template=get('Settings','invoice_template_v1');
      if(template)snapshot.invoice_template_v1=invoiceTemplate(template.value_json);
      return snapshot;
    };
    const initial=(a,kind='INVOICE')=>({invoice_id:e.uuid(),kind,state:'DRAFT',version:1,account_id:a.spara_id,currency:'EUR',
      seller_snapshot_json:sellerSnapshot(),
      buyer_snapshot_json:{name:a.juridinen_yhtio||a.yritys_nimi,tax_id:a.y_tunnus,address:a.osoite||'',postal_code:a.postinumero||'',city:a.kaupunki||'',country:'FI'},
      recipient_snapshot_json:null,invoice_number:null,reference:null,issue_date:null,due_date:addDays(day,integer(settings('payment_term_days')??14,0,365)),
      service_from:null,service_through:null,dispute_state:'NONE',created_at:now,created_by:actor,updated_at:now});
    const page=(items)=>{const limit=integer(p.limit??50,1,100),start=p.cursor==null?0:integer(Number(p.cursor),0,10000000);return {items:copy(items.slice(start,start+limit)),next_cursor:start+limit<items.length?String(start+limit):null};};
    if(m==='accounts.get')return copy(account(p.account_id));
    if(m==='accounts.search'){
      const q=string(p.query,100);require(q.length>=2,'Anna vähintään kaksi merkkiä');
      return {items:copy(e.crm.searchAccounts(q))};
    }
    if(m==='products.list')return page(t.Products.filter(x=>!p.active_only||x.active));
    if(m==='products.save'){
      const x=p.product;require(x&&typeof x==='object');const prior=x.product_id?must('Products',x.product_id):null;
      if(prior&&prior.version!==p.expected_version)err('CONFLICT','Tuotteen versio muuttunut');
      const product={product_id:prior?.product_id||e.uuid(),sku:string(x.sku,80),name:string(x.name),description:x.description==null?null:string(x.description),unit:string(x.unit,40),unit_net_cents:integer(x.unit_net_cents),vat_bps:integer(x.vat_bps,1,10000),tax_code:string(x.tax_code,60),effective_from:date(x.effective_from??day),active:x.active!==false,version:(prior?.version??0)+1,created_at:prior?.created_at||now,updated_at:now};
      tax(product);if(t.Products.some(y=>y.sku===product.sku&&y.product_id!==product.product_id))err('DUPLICATE','Tuotekoodi on jo käytössä');
      save('Products',product);save('AuditLog',{event_id:e.uuid(),occurred_at:now,actor_id:actor,request_id:id,entity_type:'product',entity_id:product.product_id,action:'SAVE',previous_version:prior?.version??null,next_version:product.version,reason_code:null,payload_hash:hash});return commit(product.product_id,{product});
    }
    // Authoritative TEST receivables; no browser-side storage or outbound I/O.
    const outstanding=i=>{
      if(i.kind!=='INVOICE'||i.state!=='ISSUED')return null;
      const credits=t.CreditNotes.filter(c=>c.original_invoice_id===i.invoice_id)
        .map(c=>must('Invoices',c.credit_invoice_id)).filter(c=>c.state==='ISSUED');
      return safe(safe(i.gross_cents+sum(credits,'gross_cents'))-sum(t.PaymentAllocations.filter(a=>a.invoice_id===i.invoice_id),'amount_cents'));
    };
    const remaining=pm=>safe(pm.amount_cents-sum(t.PaymentAllocations.filter(a=>a.payment_id===pm.payment_id),'amount_cents'));
    const accountantAll=grants.some(g=>g.role==='accountant'&&g.scope_json?.all_accounts===true);
    function summary(invoices,contracts,as){
      const issued=invoices.filter(i=>i.state==='ISSUED');
      const originals=issued.filter(i=>i.kind==='INVOICE');
      let open=0,overdue=0,disputed=0,credit=0,count=0;
      const forecast={overdue:0,d30:0,d60:0,d90plus:0};
      for(const inv of originals){
        const b=outstanding(inv);
        if(b<0){credit=safe(credit-b);continue;}
        if(!b)continue;
        count++;
        if(inv.dispute_state==='DISPUTED'){disputed=safe(disputed+b);continue;}
        open=safe(open+b);
        if(!inv.due_date)continue;
        if(inv.due_date<as){overdue=safe(overdue+b);forecast.overdue=safe(forecast.overdue+b);}
        else{
          const days=(Date.parse(inv.due_date)-Date.parse(as))/86400000;
          const key=days<=30?'d30':days<=60?'d60':'d90plus';
          forecast[key]=safe(forecast[key]+b);
        }
      }
      const active=(x)=>x.status==='ACTIVE'&&x.start_on<=as&&(!x.end_on||x.end_on>=as);
      const subs=t.Subscriptions.filter(s=>active(s)&&(!s.resumed_on||s.resumed_on<=as)&&contracts.some(c=>c.contract_id===s.contract_id&&active(c)));
      let mrr=0,arr=0;
      for(const s of subs){const net=money(s).net_cents;mrr=safe(mrr+(s.cadence==='ANNUAL'?roundedProduct(net,1,12):net));arr=safe(arr+(s.cadence==='ANNUAL'?net:safe(net*12)));}
      return {as_of:as,invoiced_net_cents:sum(issued,'net_cents'),invoiced_gross_cents:sum(issued,'gross_cents'),
        open_cents:open,overdue_cents:overdue,disputed_cents:disputed,credit_balance_cents:credit,
        year_net_cents:sum(issued.filter(i=>i.issue_date?.slice(0,4)===as.slice(0,4)),'net_cents'),
        mrr_net_cents:mrr,arr_net_cents:arr,next_charge_on:subs.map(s=>s.next_charge_on).filter(Boolean).sort()[0]||null,
        forecast_cents:forecast,open_invoice_count:count};
    }
    function receiptAudit(type,entity,action,prior,next,reason=null){
      save('AuditLog',{event_id:e.uuid(),occurred_at:now,actor_id:actor,request_id:id,entity_type:type,entity_id:entity,action,previous_version:prior,next_version:next,reason_code:reason,payload_hash:hash});
    }
    // Allocations change only mutable invoice metadata, not issued rows, numbers or hash.
    function allocate(pm,inv,amount,reverses=null){
      const allocation={allocation_id:e.uuid(),payment_id:pm.payment_id,invoice_id:inv.invoice_id,amount_cents:amount,
        reverses_allocation_id:reverses,created_at:now,created_by:actor};
      save('PaymentAllocations',allocation);
      const prior=inv.version;inv.version=safe(prior+1);inv.updated_at=now;save('Invoices',inv);
      receiptAudit('allocation',allocation.allocation_id,reverses?'REVERSE':'ALLOCATE',null,null);
      receiptAudit('invoice',inv.invoice_id,reverses?'PAYMENT_REVERSED':'PAYMENT_ALLOCATED',prior,inv.version);
      return allocation;
    }
    if(m==='account.summary'){
      account(p.account_id);
      const inv=t.Invoices.filter(i=>i.account_id===p.account_id),contracts=t.Contracts.filter(c=>c.account_id===p.account_id);
      return {account_ref:p.account_id,totals:summary(inv,contracts,date(p.as_of??day))};
    }
    if(m==='reskontra.summary'){
      const totals=summary(t.Invoices,t.Contracts,date(p.as_of??day));
      return {...totals,unallocated_payments:accountantAll?t.Payments.filter(pm=>pm.status==='POSTED'&&pm.amount_cents>0&&remaining(pm)>0)
        .map(pm=>({payment_id:pm.payment_id,booking_date:pm.booking_date,reference:pm.reference,amount_cents:pm.amount_cents,remaining_cents:remaining(pm)})):[]};
    }
    if(m==='invoices.list'){
      const selected=t.Invoices.filter(i=>(p.account_id==null||i.account_id===p.account_id)&&(!p.state||i.state===p.state));
      return page(selected.map(i=>({...i,account_name:i.buyer_snapshot_json?.name||i.account_id,balance_cents:outstanding(i)})));
    }
    if(m==='payments.import'){
      const source=string(p.source,80);string(p.batch_id,150);
      require(['SYNTHETIC','MANUAL_TEST','BANK_TEST'].includes(source),'Vain synteettinen testiaineisto sallittu');
      require(Array.isArray(p.transactions)&&p.transactions.length>0&&p.transactions.length<=50,'Tuontierä 1–50 tapahtumaa');
      const accepted=[],duplicates=[],unmatched=[];
      for(const tx of p.transactions){
        require(tx&&typeof tx==='object'&&!Array.isArray(tx));
        const values={source,external_account_key:string(tx.external_account_key,150),external_transaction_id:string(tx.external_transaction_id,150),
          currency:tx.currency??'EUR',amount_cents:integer(tx.amount_cents,-1000000000,1000000000),booking_date:date(tx.booking_date),
          value_date:date(tx.value_date??tx.booking_date),reference:tx.reference==null||tx.reference===''?null:string(tx.reference,80).replace(/\s/g,''),
          reverses_payment_id:tx.reverses_payment_id==null?null:string(tx.reverses_payment_id,150)};
        require(values.currency==='EUR'&&values.amount_cents!==0,'Vain ei-nollainen euromäärä');
        if((t.CashVatOpeningSettlements||[]).some(x=>x.external_account_key&&String(x.external_account_key).toUpperCase()===values.external_account_key.toUpperCase()&&String(x.external_transaction_id).toUpperCase()===values.external_transaction_id.toUpperCase())||(t.CashPurchaseIntakeBank||[]).some(x=>String(x.external_account_key).toUpperCase()===values.external_account_key.toUpperCase()&&String(x.external_transaction_id).toUpperCase()===values.external_transaction_id.toUpperCase())||[...(t.CashVatExceptionEvidence||[]),...(t.CashVatPurchaseEvents||[])].some(x=>x.source===source&&x.external_account_key===values.external_account_key&&x.external_transaction_id===values.external_transaction_id))err('CONFLICT','Pankkitapahtuma on jo käytössä toisessa tositelähteessä');
        const prior=t.Payments.find(pm=>pm.source===source&&pm.external_account_key===values.external_account_key&&pm.external_transaction_id===values.external_transaction_id);
        if(prior){
          if(Object.keys(values).some(k=>(prior[k]??null)!==values[k]))err('CONFLICT','Sama pankkitapahtumatunnus, eri sisältö');
          duplicates.push(prior.payment_id);continue;
        }
        const pm={payment_id:e.uuid(),...values,status:'POSTED',version:1,created_at:now};
        if(pm.amount_cents<0){
          const original=must('Payments',pm.reverses_payment_id);
          require(original.source===source&&original.external_account_key===pm.external_account_key&&original.currency===pm.currency&&
            original.status==='POSTED'&&original.amount_cents>0&&pm.amount_cents===-original.amount_cents&&pm.booking_date>=original.booking_date,
            'Oikaisu edellyttää alkuperäistä vastaavaa positiivista maksua');
          require(!t.Payments.some(x=>x.reverses_payment_id===original.payment_id),'Maksu on jo oikaistu');
          save('Payments',pm);
          const allocations=t.PaymentAllocations.filter(a=>a.payment_id===original.payment_id);
          for(const a of allocations)allocate(pm,must('Invoices',a.invoice_id),-a.amount_cents,a.allocation_id);
          const priorVersion=original.version;original.status='REVERSED';original.version=safe(priorVersion+1);save('Payments',original);
          receiptAudit('payment',original.payment_id,'REVERSED',priorVersion,original.version);
          receiptAudit('payment',pm.payment_id,'REVERSAL',null,1);
        }else{
          require(!pm.reverses_payment_id,'Positiivinen maksu ei ole oikaisu');save('Payments',pm);
          receiptAudit('payment',pm.payment_id,'IMPORT',null,1);
          const matches=t.Invoices.filter(i=>i.state==='ISSUED'&&i.kind==='INVOICE'&&pm.reference&&i.reference===pm.reference);
          if(matches.length===1&&outstanding(matches[0])>0)allocate(pm,matches[0],Math.min(pm.amount_cents,outstanding(matches[0])));
          if(remaining(pm)>0)unmatched.push(pm.payment_id);
        }
        accepted.push(pm.payment_id);
      }
      return commit(null,{accepted,duplicates,unmatched});
    }
    if(m==='payments.allocate'){
      const pm=must('Payments',p.payment_id),inv=must('Invoices',p.invoice_id),amount=integer(p.amount_cents,1,1000000000);
      if(inv.version!==p.expected_version)err('CONFLICT','Laskun versio muuttunut');
      require(pm.status==='POSTED'&&pm.amount_cents>0,'Maksu ei ole kohdistettavissa');
      require(outstanding(inv)>0&&amount<=outstanding(inv)&&amount<=remaining(pm),'Kohdistus ylittää avoimen saldon tai maksun jäännöksen');
      const allocation=allocate(pm,inv,amount);
      return commit(inv.invoice_id,{allocation,balance:outstanding(inv),invoice_version:inv.version});
    }
    if(m==='exports.create'||m==='exports.get'){
      if(m==='exports.get')return copy(must('ExportBatches',p.export_id).manifest_json);
      const from=date(p.period_start),to=date(p.period_end_exclusive);
      require(from<to&&(!p.format||p.format==='csv'),'Virheellinen vientijakso tai muoto');
      const invoices=t.Invoices.filter(i=>i.state==='ISSUED'&&i.issue_date>=from&&i.issue_date<to).sort((a,b)=>a.invoice_id.localeCompare(b.invoice_id));
      // Include both original and separate signed reversal; do not erase history.
      const payments=t.Payments.filter(pm=>['POSTED','REVERSED'].includes(pm.status)&&pm.booking_date>=from&&pm.booking_date<to).sort((a,b)=>a.payment_id.localeCompare(b.payment_id));
      const allocations=t.PaymentAllocations.filter(a=>payments.some(pm=>pm.payment_id===a.payment_id)).sort((a,b)=>a.allocation_id.localeCompare(b.allocation_id));
      const records=[['Tositenumero','Pvm','Tyyppi','Tili','Viite','Netto','ALV','Brutto','Valuutta','TapahtumaID']];
      const euro=n=>(n/100).toFixed(2);
      for(const i of invoices)records.push([i.invoice_number,i.issue_date,i.kind==='CREDIT'?'HYVITYS':'LASKU',i.account_id,i.reference,euro(i.net_cents),euro(i.vat_cents),euro(i.gross_cents),i.currency,i.invoice_id]);
      for(const pm of payments){
        const accounts=[...new Set(allocations.filter(a=>a.payment_id===pm.payment_id).map(a=>must('Invoices',a.invoice_id).account_id))];
        records.push([pm.payment_id,pm.booking_date,pm.amount_cents<0?'MAKSUOIKAISU':'MAKSU',accounts.length===1?accounts[0]:'',pm.reference,'','',euro(pm.amount_cents),pm.currency,pm.payment_id]);
      }
      // Text fields can be opened in spreadsheets. Neutralize formula prefixes;
      // negative money values are generated by the service, never arbitrary text.
      const cell=(value,index)=>{
        let s=String(value??'');
        if(![5,6,7].includes(index)&&/^[\s\u0000-\u0020]*[=+\-@]/.test(s))s="'"+s;
        return /[;"\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;
      };
      const csv=records.map(r=>r.map(cell).join(';')).join('\n');
      const manifest={schema_version:1,period_start:from,period_end_exclusive:to,row_count:records.length-1,csv_text:csv,
        invoice_ids:invoices.map(i=>i.invoice_id),payment_ids:payments.map(pm=>pm.payment_id),
        invoice_tax:invoices.map(i=>({invoice_id:i.invoice_id,net_cents:i.net_cents,vat_cents:i.vat_cents,gross_cents:i.gross_cents,tax_breakdown:copy(i.tax_breakdown_json||[])})),
        allocations:allocations.map(a=>({allocation_id:a.allocation_id,payment_id:a.payment_id,invoice_id:a.invoice_id,amount_cents:a.amount_cents,reverses_allocation_id:a.reverses_allocation_id??null})),
        credit_links:t.CreditNotes.filter(c=>invoices.some(i=>i.invoice_id===c.credit_invoice_id)).map(c=>({credit_invoice_id:c.credit_invoice_id,original_invoice_id:c.original_invoice_id})),
        invoice_gross_cents:sum(invoices,'gross_cents'),payment_cents:sum(payments,'amount_cents'),allocated_cents:sum(allocations,'amount_cents'),
        format:'GENERIC_UTF8_TEST',warning:'Ei Fivaldi-tuontivalmis. Uusi snapshot ei ole lisäkirjaus.'};
      const fingerprint=e.hash(canonical(manifest)),existing=t.ExportBatches.find(x=>x.manifest_json?.fingerprint===fingerprint);
      if(existing)return commit(existing.export_id,copy(existing.manifest_json));
      const exportId=e.uuid();Object.assign(manifest,{export_id:exportId,created_at:now,status:'READY',fingerprint,file_hash:e.hash(csv)});
      require(JSON.stringify(manifest).length<=40000,'Vientierä liian suuri; rajaa ajanjakso');
      save('ExportBatches',{export_id:exportId,period_start:from,period_end_exclusive:to,schema_version:1,created_at:now,status:'READY',file_id:null,file_hash:manifest.file_hash,manifest_json:manifest,ack_at:null});
      receiptAudit('export',exportId,'CREATE',null,null);
      return commit(exportId,copy(manifest));
    }
    if(m==='invoices.createDraft'){
      require(p.currency==='EUR');const i=initial(account(p.account_id));
      for(const k of ['source_account_id','deal_account_id','deal_id','recipient_contact_id'])i[k]=p[k]==null?null:string(p[k]);
      links(i);setRows(i,makeRows(i,p.rows));audit(i,'CREATE',null,1);return commit(i.invoice_id,result(i));
    }
    if(m==='invoices.creditDraft'){
      const orig=must('Invoices',p.original_invoice_id);require(orig.kind==='INVOICE'&&orig.state==='ISSUED');links(orig);
      const i=initial(account(orig.account_id),'CREDIT');for(const k of ['source_account_id','deal_account_id','deal_id','recipient_contact_id','buyer_snapshot_json','seller_snapshot_json','recipient_snapshot_json','service_from','service_through'])i[k]=copy(orig[k]??null);
      i.due_date=day;require(Array.isArray(p.rows)&&p.rows.length>0&&p.rows.length<=40);
      const rs=p.rows.map((r,n)=>{const o=rowsFor(orig).find(x=>x.row_id===r.original_row_id);require(o,'Alkuperäinen rivi puuttuu');const line={...copy(o),row_id:e.uuid(),invoice_id:i.invoice_id,row_no:n+1,original_row_id:o.row_id,subscription_id:null,period_key:null,quantity_milli:integer(r.quantity_milli,1),unit_net_cents:integer(r.unit_net_cents),discount_bps:integer(r.discount_bps??0,0,10000)};return Object.assign(line,money(line,-1));});
      save('CreditNotes',{credit_invoice_id:i.invoice_id,original_invoice_id:orig.invoice_id,reason:string(p.reason),created_at:now});setRows(i,rs);creditLimit(i);audit(i,'CREDIT_DRAFT',null,1);return commit(i.invoice_id,result(i));
    }
    // Canonical source fingerprint deliberately excludes mutable metadata (e.g. payment allocations).
    const canonicalRow=(table,row,exclude=[])=>Object.fromEntries(BILLING_SCHEMA_.tables[table].columns.filter(k=>!exclude.includes(k)).map(k=>[k,row[k]??null]));
    const invoiceDigest=inv=>e.hash(canonical({invoice:canonicalRow('Invoices',inv,['immutable_hash','state','dispute_state','version','updated_at']),rows:rowsFor(inv).map(r=>canonicalRow('InvoiceRows',r)),credit:get('CreditNotes',inv.invoice_id)?canonicalRow('CreditNotes',get('CreditNotes',inv.invoice_id)):null}));
    const journalStatus=prod?'POSTED':'POSTED_TEST';
    const journalEnabled=()=>Array.isArray(t.JournalEntries)&&settings(prod?'accounting_journal_prod_enabled':'accounting_journal_test_enabled')===true;
    function parsePeriods(values,monthly=false){
      require(Array.isArray(values)&&values.length>0&&values.length<=60,'Kirjanpidon kaudet puuttuvat');
      const periods=values.map(q=>({period_id:string(q.period_id,100),starts_on:date(q.starts_on),ends_before:date(q.ends_before),status:q.status}));
      require(new Set(periods.map(q=>q.period_id)).size===periods.length&&periods.every(q=>q.starts_on<q.ends_before&&['OPEN','LOCKED'].includes(q.status)),'Kirjanpitokauden määritys on virheellinen');
      require(periods.every((q,i)=>periods.every((r,j)=>i===j||q.ends_before<=r.starts_on||r.ends_before<=q.starts_on)),'Kaudet ovat päällekkäisiä');
      if(monthly)for(const q of periods){
        const next=new Date(q.starts_on+'T00:00:00Z');next.setUTCMonth(next.getUTCMonth()+1);
        require(q.period_id===q.starts_on.slice(0,7)&&q.starts_on.endsWith('-01')&&q.ends_before===next.toISOString().slice(0,10),'ALV-kauden on oltava kalenterikuukausi');
      }
      return periods;
    }
    function journalConfig(){
      const cfg=settings('accounting_sales_v1');
      if(cfg?.basis==='CASH')err('NOT_READY','Maksuperusteinen ALV vaatii pankki-, osto- ja siirtymäprosessin');
      if(cfg?.enabled!==true||cfg.mapping_verified!==true)err('NOT_READY','Kirjanpitäjän vahvistama tilikartta puuttuu');
      const chart=string(cfg.chart_id,100),fiscal=string(cfg.fiscal_year_id,100);
      const accounts=['receivables','sales_income','output_vat'].map(k=>string(cfg.accounts?.[k],40));
      require(new Set(accounts).size===3,'Tiliöintirooleilla on oltava erilliset tilit');
      const periods=parsePeriods(cfg.periods);
      const explicitVat=prod||cfg.vat_period_mode!=null||cfg.vat_periods!=null;
      let vatPeriods=[];
      if(explicitVat){
        require(cfg.vat_period_mode==='MONTHLY','Vain kuukausittainen ALV-kausi on tuettu');
        vatPeriods=parsePeriods(cfg.vat_periods,true);
      }
      if(prod){
        require(cfg.environment==='PROD'&&cfg.basis==='INVOICE','Vain vahvistettu tuotannon laskuperusteinen kotimaan myynti on tuettu');
        const start=date(cfg.fiscal_year_start),end=date(cfg.fiscal_year_end_exclusive);
        require(start>=date('2027-01-01')&&start<end&&periods.concat(vatPeriods).every(q=>q.starts_on>=start&&q.ends_before<=end),'Tilikausi ja kaudet eivät vastaa hyväksyttyä aloitusta');
        require(Array.isArray(cfg.chart_accounts)&&cfg.chart_accounts.length>0&&cfg.chart_accounts.length<=500,'Vahvistettu tilikartta puuttuu');
        const codes=cfg.chart_accounts.map(q=>({code:string(q.code,40),name:string(q.name,300),active:q.active!==false}));
        require(new Set(codes.map(q=>q.code)).size===codes.length&&accounts.every(code=>codes.some(q=>q.code===code&&q.active)),'Tiliöintitili ei kuulu vahvistettuun tilikarttaan');
      }
      return {chart,fiscal,accounts,periods,vatPeriods,explicitVat};
    }
    function selectedPeriod(periods,id,day){
      const matching=periods.filter(q=>q.starts_on<=day&&day<q.ends_before);
      if(matching.length!==1||matching[0].period_id!==id||matching[0].status!=='OPEN')err('CONFLICT','Kausi puuttuu, on lukittu tai ei vastaa valittua päivää');
      return matching[0];
    }
    function journalEntryVerified(entry){
      const proposal=entry.proposal_json,inv=must('Invoices',entry.source_invoice_id);
      const {fingerprint,...body}=proposal;
      if(fingerprint!==entry.proposal_fingerprint||e.hash(canonical(body))!==fingerprint||inv.state!=='ISSUED'||invoiceDigest(inv)!==inv.immutable_hash||entry.source_hash!==inv.immutable_hash||
        entry.source_key!=='sales_invoice:'+inv.invoice_id||proposal.source?.kind!==inv.kind)err('CONFLICT','Kirjatun tositteen tarkiste ei täsmää');
      if(inv.kind==='CREDIT'){
        const link=must('CreditNotes',inv.invoice_id),orig=must('Invoices',link.original_invoice_id);
        if(proposal.source.original_invoice?.invoice_id!==orig.invoice_id||proposal.source.original_invoice?.immutable_hash!==orig.immutable_hash||invoiceDigest(orig)!==orig.immutable_hash||orig.kind!=='INVOICE')err('CONFLICT','Kirjatun hyvityksen alkuperä ei täsmää');
        const original=(t.JournalEntries||[]).find(j=>j.source_invoice_id===orig.invoice_id&&j.status===entry.status);
        if(!original)err('CONFLICT','Kirjatun hyvityksen alkuperäinen kirjaus puuttuu');
        journalEntryVerified(original);
      }
      const amounts={sales_income:inv.net_cents,output_vat:inv.vat_cents,receivables:-inv.gross_cents};
      require(proposal.lines.every(l=>Object.keys(amounts).includes(l.role))&&Object.entries(amounts).every(([role,amount])=>proposal.lines.filter(l=>l.role===role).reduce((n,l)=>safe(n+l.credit_cents-l.debit_cents),0)===amount),'Kirjatun tositteen summat eivät täsmää');
      if(entry.status==='POSTED'){
        require(proposal.vat_period_id===date(proposal.vat_date).slice(0,7)&&proposal.vat_date>='2027-01-01'&&entry.accounting_date>='2027-01-01','Kirjattu ALV-kausi ei täsmää');
      }
      return entry;
    }
    const cashPolicy=()=>settings('accounting_cash_policy_v1');
    const cashSelected=()=>settings('accounting_sales_v1')?.basis==='CASH';
    const cashEligibilityStatus=()=>{
      const q=cashPolicy(),amount=q?.statutory_calendar_turnover_cents,limit=50000000;
      const verified=q?.eligibility_verified===true&&String(q.eligibility_year)===day.slice(0,4)&&Number.isSafeInteger(amount)&&amount>=0;
      return {calendar_year:day.slice(0,4),verified,threshold_cents:limit,warning_threshold_cents:45000000,
        statutory_calendar_turnover_cents:verified?amount:null,status:!verified?'UNVERIFIED':amount>limit?'LIMIT_EXCEEDED_REVIEW':amount>=45000000?'NEAR_LIMIT_REVIEW':'BELOW_WARNING'};
    };
    const cashPreviewEnabled=()=>!prod&&cashSelected()&&cashPolicy()?.preview_enabled===true;
    const cashPostingEnabled=()=>cashPreviewEnabled()&&e.owner===actor&&cashPolicy()?.journal_test_enabled===true&&Array.isArray(t.CashVatEntries);
    const cashExceptionEnabled=()=>cashPostingEnabled()&&cashPolicy()?.journal_exception_test_enabled===true&&Array.isArray(t.CashVatExceptionEvidence);
    const cashBankEnabled=()=>cashPostingEnabled()&&cashPolicy()?.journal_bank_test_enabled===true&&Array.isArray(t.CashVatBankEntries);
    const cashOpeningEnabled=()=>typeof BillingCashVatOpening_!=='undefined'&&BillingCashVatOpening_.enabled(t,e.mode,e.owner,actor);
    const openingPosted=()=>cashPolicy()?.opening_register_required!==true||(cashOpeningEnabled()&&BillingCashVatOpening_.hasVerifiedOpening(t,e,cashPolicy(),day));
    const cashMonthlyEnabled=()=>cashExceptionEnabled()&&cashBankEnabled()&&cashPolicy()?.monthly_reconciliation_test_enabled===true&&Array.isArray(t.CashVatReviewPackets)&&typeof BillingCashVatPurchases_!=='undefined'&&BillingCashVatPurchases_.enabled(t,e.mode,e.owner,actor);
    function cashPreviewGate(){
      if(!cashPreviewEnabled())err('NOT_READY','Maksuperusteisen ALV:n esikatselu on vain eristetyssä TESTissä');
      return cashPolicy();
    }
    if(m==='accounting.journalConfig'){
      require(Object.keys(p).length===0);
      if(cashSelected())return {enabled:false,basis:'CASH',chart_id:null,fiscal_year_id:null,periods:[],vat_period_mode:'MONTHLY',vat_periods:[],
        cash_activation_ready:false,cash_preview_test_only:cashPreviewEnabled(),cash_event_posting_test_only:cashPostingEnabled(),cash_bank_posting_test_only:cashBankEnabled(),cash_exception_review_test_only:cashExceptionEnabled(),purchase_intake_test_only:typeof BillingPurchaseIntake_!=='undefined'&&BillingPurchaseIntake_.enabled(t,e.mode,e.owner,actor),cash_purchase_test_only:typeof BillingCashVatPurchases_!=='undefined'&&BillingCashVatPurchases_.enabled(t,e.mode,e.owner,actor),cash_eligibility:cashEligibilityStatus(),cash_statutory_turnover:typeof BillingCashVatReconciliation_!=='undefined'?BillingCashVatReconciliation_.turnover(cashPolicy(),day.slice(0,4),day):null,cash_monthly_review_test_only:cashMonthlyEnabled(),cash_opening_test_only:cashOpeningEnabled(),cash_opening_import_preview_test_only:typeof BillingCashVatImportPreview_!=='undefined'&&BillingCashVatImportPreview_.enabled(t,e.mode,e.owner,actor,'opening'),cash_bank_import_preview_test_only:typeof BillingCashVatImportPreview_!=='undefined'&&BillingCashVatImportPreview_.enabled(t,e.mode,e.owner,actor,'bank'),cash_production_preflight_read_only:prod&&e.owner===actor&&typeof BillingCashVatReconciliation_!=='undefined',
        activation_blockers:['AP_PAYMENT_FLOW','BANK_ALLOCATION_FLOW','CUTOVER_REGISTER','ELIGIBILITY_VERIFICATION']};
      if(settings('accounting_sales_v1')?.enabled!==true||settings('accounting_sales_v1')?.mapping_verified!==true)return {enabled:false,basis:null,cash_activation_ready:false,cash_preview_test_only:false,purchase_intake_test_only:typeof BillingPurchaseIntake_!=='undefined'&&BillingPurchaseIntake_.enabled(t,e.mode,e.owner,actor),chart_id:null,fiscal_year_id:null,periods:[],vat_period_mode:'MONTHLY',vat_periods:[]};
      const c=journalConfig();
      return {enabled:journalEnabled(),basis:'INVOICE',cash_activation_ready:false,cash_preview_test_only:false,purchase_intake_test_only:typeof BillingPurchaseIntake_!=='undefined'&&BillingPurchaseIntake_.enabled(t,e.mode,e.owner,actor),chart_id:c.chart,fiscal_year_id:c.fiscal,periods:c.periods,vat_period_mode:'MONTHLY',vat_periods:c.vatPeriods};
    }
    if(m==='accounting.cashVatPreview'){
      const policy=cashPreviewGate();require(Object.keys(p).every(k=>['source','events','as_of'].includes(k)));
      return BillingCashVat_.preview(policy,p.source,p.events,p.as_of);
    }
    if(['accounting.journalList','accounting.salesJournalSummary'].includes(m)){
      const c=journalConfig(),allowed=m==='accounting.journalList'?['fiscal_year_id','period_id','cursor','limit']:['fiscal_year_id','period_id','vat_period_id'];
      require(Object.keys(p).every(k=>allowed.includes(k))&&p.fiscal_year_id===c.fiscal,'Tilikausi ei täsmää');
      if(p.period_id!=null)require(c.periods.some(q=>q.period_id===p.period_id),'Kirjanpitokausi puuttuu');
      const rows=(t.JournalEntries||[]).filter(j=>j.status===journalStatus&&j.fiscal_year_id===c.fiscal).map(journalEntryVerified)
        .sort((a,b)=>a.accounting_date.localeCompare(b.accounting_date)||a.journal_id.localeCompare(b.journal_id));
      const within=(periods,id,day)=>periods.some(q=>q.period_id===id&&q.starts_on<=day&&day<q.ends_before);
      if(rows.some(j=>!within(c.periods,j.period_id,j.accounting_date)||(j.status==='POSTED'&&!within(c.vatPeriods,j.proposal_json.vat_period_id,j.proposal_json.vat_date))))err('CONFLICT','Aiemman kirjauksen kausi puuttuu tai on muuttunut');
      if(m==='accounting.journalList')return page(rows.filter(j=>p.period_id==null||j.period_id===p.period_id));
      require(p.period_id!=null&&c.vatPeriods.some(q=>q.period_id===p.vat_period_id),'Valitse kirjanpito- ja ALV-kausi');
      const accounting=rows.filter(j=>j.period_id===p.period_id),vat=rows.filter(j=>j.proposal_json.vat_period_id===p.vat_period_id);
      const balance=(entries,role)=>entries.flatMap(j=>j.proposal_json.lines).filter(l=>l.role===role).reduce((n,l)=>safe(n+l.credit_cents-l.debit_cents),0);
      return {fiscal_year_id:c.fiscal,period_id:p.period_id,vat_period_id:p.vat_period_id,
        net_sales_cents:balance(accounting,'sales_income'),output_vat_cents:balance(vat,'output_vat'),
        receivables_net_debit_cents:-balance(accounting,'receivables'),accounting_entries:accounting.length,vat_entries:vat.length,
        scope:prod?'POSTED_SALES_ONLY':'POSTED_TEST_SALES_ONLY',official_vat_return:false};
    }
    const cashPaymentEvidence=pm=>Object.fromEntries(['payment_id','source','external_account_key','external_transaction_id','currency','amount_cents','booking_date','value_date','reference','reverses_payment_id'].map(k=>[k,pm[k]??null]));
    function bankProposal(pm){
      const policy=cashPolicy();
      require(policy.basis==='CASH'&&policy.eligibility_verified===true&&policy.consistent_sales_and_purchases===true&&Number.isSafeInteger(policy.statutory_calendar_turnover_cents)&&policy.statutory_calendar_turnover_cents>=0&&policy.statutory_calendar_turnover_cents<=50000000&&String(policy.eligibility_year)===policy.transition_date?.slice(0,4),'Maksuperusteen edellytykset on vahvistettava');
      require(['POSTED','REVERSED'].includes(pm.status)&&pm.currency==='EUR'&&['SYNTHETIC','MANUAL_TEST','BANK_TEST'].includes(pm.source),'Synteettinen pankkitapahtuma vaaditaan');
      require(pm.booking_date===pm.value_date&&date(pm.booking_date)<=day&&pm.booking_date>=date(policy.transition_date),'Pankkitapahtuman päivä vaatii erilliskäsittelyn');
      const amount=integer(pm.amount_cents,-1000000000,1000000000);
      require(amount!==0&&(amount<0)===!!pm.reverses_payment_id,'Pankkitapahtuman suunta tai oikaisulähde puuttuu');
      const {accounts,chart_id}=BillingCashVatJournal_.chart(policy);
      const bank=string(policy.journal_bank_accounts?.[pm.external_account_key],120);
      require(!Object.values(accounts).includes(bank)&&policy.journal_chart_accounts.some(x=>x.code===bank&&x.active!==false),'Pankkitilin on oltava vahvistettu erillinen TEST-tili');
      const lines=[{role:'bank',account_code:bank,debit_cents:Math.max(amount,0),credit_cents:Math.max(-amount,0)},
        {role:'bank_clearing',account_code:accounts.bank_clearing,debit_cents:Math.max(-amount,0),credit_cents:Math.max(amount,0)}];
      const proposal={schema_version:1,test_only:true,status:'PROPOSED',approval_required:true,source_key:'cash-bank:'+pm.payment_id,
        payment_id:pm.payment_id,reverses_payment_id:pm.reverses_payment_id??null,source_hash:e.hash(canonical(cashPaymentEvidence(pm))),
        chart_id,accounting_date:pm.booking_date,period_id:pm.booking_date.slice(0,7),lines,total_debit_cents:Math.abs(amount),total_credit_cents:Math.abs(amount)};
      return {...proposal,fingerprint:e.hash(canonical(proposal))};
    }
    function verifiedBank(pm){
      const row=t.CashVatBankEntries?.find(x=>x.payment_id===pm.payment_id);
      if(!row)return null;
      const proposal=bankProposal(pm);
      if(row.status!=='POSTED_TEST'||row.source_key!==proposal.source_key||row.fingerprint!==proposal.fingerprint||canonical(row.proposal_json)!==canonical(proposal))err('CONFLICT','Aiemman pankkikirjauksen muuttumaton lähde ei täsmää');
      return row;
    }
    if(['accounting.cashVatBankProposal','accounting.approveCashVatBank','accounting.cashVatBankReconciliation'].includes(m)){
      if(!cashBankEnabled())err('NOT_READY','Vain omistajan luvitettu TEST-pankkikirjaus');
      const approve=m==='accounting.approveCashVatBank';
      require(Object.keys(p).every(k=>['payment_id',...(approve?['fingerprint','confirm_post','review_reason']:[])].includes(k)));
      const pm=must('Payments',p.payment_id),proposal=bankProposal(pm),prior=verifiedBank(pm);
      const policy=cashPolicy();
      const periods=policy.journal_periods;
      require(Array.isArray(periods)&&periods.length&&new Set(periods.map(x=>x.period_id)).size===periods.length&&periods.every(x=>/^\d{4}-(0[1-9]|1[0-2])$/.test(x.period_id)&&['OPEN','LOCKED'].includes(x.status)),'TEST-kaudet puuttuvat');
      let original=null;
      if(pm.reverses_payment_id){
        const src=must('Payments',pm.reverses_payment_id);
        require(src.amount_cents===-pm.amount_cents&&src.status==='REVERSED'&&src.external_account_key===pm.external_account_key&&src.source===pm.source,'Pankkioikaisu ei täsmää');
        original=verifiedBank(src);
      }
      const open=periods.some(x=>x.period_id===proposal.period_id&&x.status==='OPEN')&&(proposal.accounting_date.slice(0,4)===String(policy.eligibility_year)||policy.journal_cross_year_reviewed?.includes(proposal.accounting_date.slice(0,4))===true);
      if(m==='accounting.cashVatBankProposal')return {...proposal,status:prior?'POSTED_TEST':'PROPOSED',can_approve:!prior&&open&&openingPosted()&&(!pm.reverses_payment_id||!!original)};
      if(m==='accounting.cashVatBankReconciliation'){
        const allocations=t.PaymentAllocations.filter(x=>x.payment_id===pm.payment_id);
        const approved=allocations.map(a=>({a,row:t.CashVatEntries.find(r=>r.event_id==='allocation:'+a.allocation_id&&r.source_invoice_id===a.invoice_id)})).filter(x=>x.row);
        for(const {a,row} of approved){
          const q=row.proposal_json,expected=e.hash(canonical({allocation:a,payment:cashPaymentEvidence(pm)}));
          const clearing=q.lines.filter(l=>l.role==='bank_clearing').reduce((n,l)=>safe(n+l.debit_cents-l.credit_cents),0);
          const {fingerprint,...body}=q;
          if(row.status!=='POSTED_TEST'||q.source_event_hash!==expected||clearing!==a.amount_cents||fingerprint!==e.hash(canonical(body)))err('CONFLICT','Kohdistuksen kirjaus ei täsmää pankkitapahtumaan');
        }
        const allocated=sum(allocations,'amount_cents'),posted=approved.reduce((n,x)=>safe(n+x.a.amount_cents),0);
        require(Math.abs(allocated)<=Math.abs(pm.amount_cents)&&Math.abs(posted)<=Math.abs(allocated),'Pankkitapahtuman kohdistukset eivät täsmää');
        return {test_only:true,payment_id:pm.payment_id,bank_posted:!!prior,source_amount_cents:pm.amount_cents,allocated_cents:allocated,
          approved_allocated_cents:posted,unallocated_cents:safe(pm.amount_cents-allocated),pending_approval_cents:safe(allocated-posted),
          bank_net_debit_cents:prior?pm.amount_cents:0,clearing_net_credit_cents:safe((prior?pm.amount_cents:0)-posted),reconciled:!!prior&&pm.amount_cents===posted,official_vat_return:false};
      }
      require(p.confirm_post===true,'Kirjanpitäjän vahvistus puuttuu');const reason=string(p.review_reason,500);
      if(p.fingerprint!==proposal.fingerprint)err('CONFLICT','Pankkikirjausehdotus on muuttunut');
      if(prior)return commit(null,{journal:copy(prior),duplicate:true});
      require(open&&openingPosted()&&(!pm.reverses_payment_id||!!original),'Avaus, avoin kausi ja alkuperäinen pankkikirjaus vaaditaan');
      const row={entry_id:e.uuid(),payment_id:pm.payment_id,reverses_payment_id:proposal.reverses_payment_id,source_key:proposal.source_key,source_hash:proposal.source_hash,accounting_date:proposal.accounting_date,period_id:proposal.period_id,
        status:'POSTED_TEST',fingerprint:proposal.fingerprint,proposal_json:proposal,approved_by:actor,approved_at:now,review_reason:reason,total_debit_cents:proposal.total_debit_cents,total_credit_cents:proposal.total_credit_cents};
      t.CashVatBankEntries.push(row);receiptAudit('cash_bank',row.entry_id,'POST_BANK_TEST',null,null,'ACCOUNTANT_APPROVED');
      return commit(null,{journal:copy(row),duplicate:false});
    }
    if(m==='accounting.cashVatProductionPreflight'){
      require(Object.keys(p).length===0);
      if(!prod||e.owner!==actor||!cashSelected()||typeof BillingCashVatReconciliation_==='undefined')err('NOT_READY','Vain omistajan tuotannon maksuperusteen valmiustarkistus');
      return BillingCashVatReconciliation_.productionPreflight(cashPolicy(),settings('accounting_cash_preflight_v1'),day);
    }
    if(['accounting.cashVatMonthlyReconciliation','accounting.reviewCashVatMonth'].includes(m)){
      if(!cashMonthlyEnabled())err('NOT_READY','Vain omistajan luvitettu kuukausittainen TEST-täsmäytys');
      const approve=m==='accounting.reviewCashVatMonth';
      require(Object.keys(p).every(k=>['period_id',...(approve?['fingerprint','confirm_review','review_reason']:[])].includes(k)));
      const policy=cashPolicy();
      const packet=BillingCashVatReconciliation_.build({t,policy,period_id:p.period_id,today:day,hash:e.hash,
        verifySale:(invoice,asOf)=>{const {projection,eventHashes,exceptionMeta}=cashInvoiceProjection(asOf,invoice);return BillingCashVatJournal_.make(policy,projection,invoice,eventHashes,x=>e.hash(canonical(x)),exceptionMeta);},
        verifyPurchase:(purchase,asOf)=>BillingCashVatPurchases_.monthlyProposals(t,e,purchase,policy,asOf,day),
        verifyBank:pm=>verifiedBank(pm),verifyCutover:(row,invoice)=>{
          const r=exceptionEvidenceVerified(row,invoice),normalized=BillingCashVatExceptions_.normalize(r.payload_json,invoice,policy,day);
          require(canonical(normalized)===canonical(r.payload_json),'Siirtymätositteen sisältö ei täsmää');
          require(!t.PaymentAllocations.some(a=>a.invoice_id===invoice.invoice_id&&must('Payments',a.payment_id).booking_date<policy.transition_date)&&
            !t.CreditNotes.some(l=>l.original_invoice_id===invoice.invoice_id&&must('Invoices',l.credit_invoice_id).state==='ISSUED'&&must('Invoices',l.credit_invoice_id).issue_date<policy.transition_date),'Vanhan erän avoin saldo ei täsmää');
          return r;
        },
        verifyIntake:typeof BillingPurchaseIntake_!=='undefined'?row=>BillingPurchaseIntake_.validate(t,e,row,day):null,
        verifyOpening:cashOpeningEnabled()?asOf=>BillingCashVatOpening_.monthlyOpening(t,e,policy,asOf,day):null});
      const prior=t.CashVatReviewPackets.find(x=>x.period_id===packet.period_id);
      if(prior){
        const {fingerprint,...body}=prior.packet_json;
        if(prior.status!=='REVIEWED_TEST'||prior.fingerprint!==fingerprint||e.hash(canonical(body))!==fingerprint)err('CONFLICT','Aiemman TEST-kuukausipaketin tarkiste ei täsmää');
      }
      if(!approve)return {packet,reviewed_packet:prior?{packet_id:prior.packet_id,fingerprint:prior.fingerprint,reviewed_at:prior.reviewed_at,review_matches_current:prior.fingerprint===packet.fingerprint}:null};
      require(p.confirm_review===true,'Omistajan TEST-kuukausitarkastus puuttuu');const reason=string(p.review_reason,500);
      if(p.fingerprint!==packet.fingerprint)err('CONFLICT','Kuukausipaketti on muuttunut');
      if(prior){if(prior.fingerprint!==packet.fingerprint)err('CONFLICT','Tarkastettu kuukausi on muuttunut; vaatii erillisen sovituksen');return commit(null,{packet:copy(prior),duplicate:true});}
      require(packet.review_status==='READY_FOR_OWNER_REVIEW'&&packet.blocker_count===0,'Kuukausitäsmäytyksen esteet on ratkaistava ja kaudet lukittava');
      const row={packet_id:e.uuid(),period_id:packet.period_id,fingerprint:packet.fingerprint,packet_json:packet,status:'REVIEWED_TEST',reviewed_by:actor,reviewed_at:now,review_reason:reason};
      t.CashVatReviewPackets.push(row);receiptAudit('cash_vat_month',row.packet_id,'REVIEW_MONTH_TEST',null,null,'OWNER_REVIEWED_TEST');
      return commit(null,{packet:copy(row),duplicate:false});
    }
    const i=must('Invoices',p.invoice_id);
    function exceptionEvidenceVerified(row,invoice=i){
      const i=invoice;
      const payload=row.payload_json,body={invoice_id:row.invoice_id,source_hash:row.source_hash,payload,recorded_by:row.recorded_by,recorded_at:row.recorded_at,review_reason:row.review_reason};
      require(row.invoice_id===i.invoice_id&&row.source_hash===i.immutable_hash&&row.fingerprint===e.hash(canonical(body))&&row.evidence_kind===payload.kind&&row.document_ref===payload.document_ref&&row.document_hash===payload.document_hash&&row.event_date===payload.date&&row.source===(payload.source??null)&&row.external_account_key===(payload.external_account_key??null)&&row.external_transaction_id===(payload.external_transaction_id??null),'Poikkeustositteen muuttumaton lähde ei täsmää');
      return row;
    }
    function cashInvoiceProjection(asOf,invoice=i){
      const i=invoice;
      const policy=cashPreviewGate();
      require(i.kind==='INVOICE'&&i.state==='ISSUED','Vain alkuperäisen vahvistetun laskun esikatselu');
      const checkSource=inv=>{
        require(inv.state==='ISSUED'&&inv.currency==='EUR'&&inv.seller_snapshot_json?.country==='FI'&&inv.buyer_snapshot_json?.country==='FI'&&rowsFor(inv).length&&rowsFor(inv).every(r=>r.tax_code==='FI_STANDARD'&&r.vat_bps===2550),'Vain tavallinen kotimaan lasku');
        if(!inv.immutable_hash||invoiceDigest(inv)!==inv.immutable_hash)err('CONFLICT','Laskun muuttumaton sisältö ei täsmää');
        const total=totals(rowsFor(inv));require(['net_cents','vat_cents','gross_cents'].every(k=>total[k]===inv[k]),'Laskun summat eivät täsmää');
      };
      checkSource(i);
      require(!rowsFor(i).some(r=>r.subscription_id||r.period_start||r.period_end_exclusive),'Kausipalvelun suoritusajankohta vaatii erilliskäsittelyn');
      const performance=date(i.service_through??i.service_from),transition=performance>=date(policy.transition_date)?'POST_CUTOVER':'LEGACY_ALREADY_REPORTED';
      const evidence=(t.CashVatExceptionEvidence||[]).filter(r=>r.invoice_id===i.invoice_id).map(r=>exceptionEvidenceVerified(r,i));
      if(evidence.length&&!cashExceptionEnabled())err('NOT_READY','Kirjattujen poikkeustodisteiden TEST-portti on suljettu');
      const cutover=evidence.find(r=>r.evidence_kind==='CUTOVER');
      if(cutover)require(transition==='LEGACY_ALREADY_REPORTED','Siirtymätosite ei vastaa laskun päivää');
      const source={source_id:i.invoice_id,kind:'SALE',currency:'EUR',domestic:true,ordinary:true,tax_code:'FI_STANDARD',vat_bps:2550,
        performance_date:performance,gross_cents:i.gross_cents,vat_cents:i.vat_cents,tax_row_count:rowsFor(i).length,transition,
        ...(transition==='LEGACY_ALREADY_REPORTED'?{cutover_review:cutover?{...cutover.payload_json,evidence_id:cutover.evidence_id,approved:true}:policy.legacy_openings?.[i.invoice_id]}:{})};
      const candidates=[],eventHashes={},exceptionMeta={};
      for(const a of t.PaymentAllocations.filter(x=>x.invoice_id===i.invoice_id)){
        const pm=must('Payments',a.payment_id);
        require(['POSTED','REVERSED'].includes(pm.status)&&pm.currency==='EUR'&&['SYNTHETIC','MANUAL_TEST','BANK_TEST'].includes(pm.source),'Vain eristetty testimaksu');
        eventHashes['allocation:'+a.allocation_id]=e.hash(canonical({allocation:a,payment:cashPaymentEvidence(pm)}));
        const reversing=a.amount_cents<0;
        require(reversing===!!a.reverses_allocation_id,'Maksun oikaisulähde puuttuu');
        candidates.push({event_id:'allocation:'+a.allocation_id,type:reversing?'REVERSAL':'PAYMENT',date:date(pm.booking_date),recorded_at:a.created_at,
          payment_id:pm.payment_id,allocation_id:a.allocation_id,reference:pm.reference??null,gross_cents:Math.abs(a.amount_cents),
          evidence_id:a.allocation_id,approved:true,reason:'Synthetic posted payment allocation',
          ...(reversing?{reverses_event_id:'allocation:'+a.reverses_allocation_id}:{})});
      }
      for(const link of t.CreditNotes.filter(x=>x.original_invoice_id===i.invoice_id)){
        const c=must('Invoices',link.credit_invoice_id);if(c.state!=='ISSUED')continue;checkSource(c);
        require(c.kind==='CREDIT'&&c.account_id===i.account_id,'Hyvityksen lähde ei täsmää');
        const allocation=policy.credit_allocations?.[c.invoice_id];
        eventHashes['credit:'+c.invoice_id]=e.hash(canonical({credit_hash:c.immutable_hash,link}));
        candidates.push({event_id:'credit:'+c.invoice_id,type:'CREDIT',date:date(c.issue_date),recorded_at:c.issued_at,
          gross_cents:-c.gross_cents,vat_cents:-c.vat_cents,evidence_id:c.invoice_id,approved:true,reason:'Synthetic issued credit',
          ...(allocation?{allocation:copy(allocation)}:{})});
      }
      for(const row of evidence){
        if(row.evidence_kind==='CUTOVER')continue;
        const ev=BillingCashVatExceptions_.event(row);
        eventHashes[ev.event_id]=row.fingerprint;exceptionMeta[ev.event_id]=row.payload_json;
        candidates.push({...ev,recorded_at:row.recorded_at});
      }
      // Date comes from the source allocation/credit or reviewed immutable evidence; never a browser VAT date.
      // Same-day simultaneous mixed types require a verified synthetic ordering
      // (e.g. importer and credit-note timestamps in tests may be identical).
      candidates.sort((a,b)=>a.date.localeCompare(b.date)||String(a.recorded_at).localeCompare(String(b.recorded_at))||
        ((policy.event_sequence?.[a.event_id]??0)-(policy.event_sequence?.[b.event_id]??0))||a.event_id.localeCompare(b.event_id));
      for(let n=1;n<candidates.length;n++){
        const a=candidates[n-1],b=candidates[n];
        if(a.date===b.date&&a.recorded_at===b.recorded_at&&a.type!==b.type)require(Number.isSafeInteger(policy.event_sequence?.[a.event_id])&&Number.isSafeInteger(policy.event_sequence?.[b.event_id])&&policy.event_sequence[a.event_id]!==policy.event_sequence[b.event_id],'Saman päivän lähdetapahtumien järjestys vaatii tarkistuksen');
      }
      const events=candidates.map(({recorded_at,...event},sequence)=>({...event,sequence}));
      const projection=BillingCashVat_.preview(policy,source,events,asOf);
      if(candidates.some(x=>x.payment_id&&must('Payments',x.payment_id).booking_date!==must('Payments',x.payment_id).value_date))projection.warnings.push('BOOKING_VALUE_DATE_REVIEW');
      return {projection,eventHashes,exceptionMeta};
    }
    if(['accounting.recordCashVatException','accounting.cashVatExceptionEvidence'].includes(m)){
      if(!cashExceptionEnabled())err('NOT_READY','Vain omistajan luvitettu TEST-poikkeustosite');
      const write=m==='accounting.recordCashVatException';
      require(Object.keys(p).every(k=>['invoice_id',...(write?['evidence','confirm_review','review_reason']:[])].includes(k)));
      require(i.kind==='INVOICE'&&i.state==='ISSUED','Vain alkuperäisen vahvistetun laskun tositteet');
      const existing=t.CashVatExceptionEvidence.filter(r=>r.invoice_id===i.invoice_id).map(r=>exceptionEvidenceVerified(r,i));
      if(!write)return {test_only:true,evidence:copy(existing),production_posting:false};
      require(p.confirm_review===true,'Kirjanpitäjän vahvistus puuttuu');
      const policy=cashPolicy(),reason=string(p.review_reason,500),payload=BillingCashVatExceptions_.normalize(p.evidence,i,policy,day);
      const fingerprint=e.hash(canonical({invoice_id:i.invoice_id,source_hash:i.immutable_hash,payload,recorded_by:actor,recorded_at:now,review_reason:reason}));
      const old=t.CashVatExceptionEvidence.find(r=>r.document_ref===payload.document_ref||r.document_hash===payload.document_hash);
      if(old){if(canonical(old.payload_json)!==canonical(payload)||old.invoice_id!==i.invoice_id||old.review_reason!==reason)err('CONFLICT','Tositetunnus on jo käytössä eri sisällöllä');return commit(i.invoice_id,{evidence:copy(exceptionEvidenceVerified(old)),duplicate:true});}
      if(payload.kind==='CUTOVER'){
        require(!existing.some(r=>r.evidence_kind==='CUTOVER'),'Siirtymätosite on jo vahvistettu');
        const priorPayments=t.PaymentAllocations.filter(a=>a.invoice_id===i.invoice_id).some(a=>must('Payments',a.payment_id).booking_date<policy.transition_date);
        const priorCredits=t.CreditNotes.filter(x=>x.original_invoice_id===i.invoice_id).some(x=>{const c=must('Invoices',x.credit_invoice_id);return c.state==='ISSUED'&&c.issue_date<policy.transition_date;});
        require(!priorPayments&&!priorCredits,'Osittain avoin vanha erä vaatii erillistä siirtymäsovitusta');
      }else{require(date(i.service_through??i.service_from)>=date(policy.transition_date),'Vanha erä vaatii erillisen siirtymäsovituksen');require(!(t.JournalEntries||[]).some(x=>x.source_invoice_id===i.invoice_id||x.original_invoice_id===i.invoice_id),'Lasku on jo kirjattu toisella perusteella');}
      if(payload.external_transaction_id){
        require(!(t.CashVatOpeningSettlements||[]).some(x=>x.external_account_key&&String(x.external_account_key).toUpperCase()===payload.external_account_key.toUpperCase()&&String(x.external_transaction_id).toUpperCase()===payload.external_transaction_id.toUpperCase())&&!(t.CashPurchaseIntakeBank||[]).some(x=>String(x.external_account_key).toUpperCase()===payload.external_account_key.toUpperCase()&&String(x.external_transaction_id).toUpperCase()===payload.external_transaction_id.toUpperCase())&&![...t.Payments,...t.CashVatExceptionEvidence,...(t.CashVatPurchaseEvents||[])].some(x=>x.source===payload.source&&x.external_account_key===payload.external_account_key&&x.external_transaction_id===payload.external_transaction_id),'Pankkitapahtuma on jo toisessa tositteessa');
        const bank=string(policy.journal_bank_accounts?.[payload.external_account_key],120),chart=BillingCashVatJournal_.chart(policy);
        require(!Object.values(chart.accounts).includes(bank)&&policy.journal_chart_accounts.some(x=>x.code===bank&&x.active!==false),'Poikkeuksen pankkitili vaatii vahvistetun TEST-kartan');
      }
      const row={evidence_id:e.uuid(),invoice_id:i.invoice_id,source_hash:i.immutable_hash,evidence_kind:payload.kind,event_date:payload.date,
        document_ref:payload.document_ref,document_hash:payload.document_hash,source:payload.source??null,external_account_key:payload.external_account_key??null,
        external_transaction_id:payload.external_transaction_id??null,payload_json:payload,fingerprint,recorded_by:actor,recorded_at:now,review_reason:reason};
      t.CashVatExceptionEvidence.push(row);
      const {projection,eventHashes,exceptionMeta}=cashInvoiceProjection(day);
      if(payload.kind!=='CUTOVER'){
        const proposed=BillingCashVatJournal_.make(policy,projection,i,eventHashes,x=>e.hash(canonical(x)),exceptionMeta),posted=t.CashVatEntries.filter(x=>x.source_invoice_id===i.invoice_id);
        if(posted.some((r,n)=>!proposed[n]||r.source_key!==proposed[n].source_key||r.fingerprint!==proposed[n].fingerprint||canonical(r.proposal_json)!==canonical(proposed[n])))err('CONFLICT','Poikkeustosite muuttaisi aiempaa kirjausta');
      }
      receiptAudit('cash_vat_evidence',row.evidence_id,'RECORD_TEST_EVIDENCE',null,null,'ACCOUNTANT_REVIEWED');
      return commit(i.invoice_id,{evidence:copy(row),duplicate:false});
    }
    if(m==='accounting.cashVatInvoicePreview'){
      require(Object.keys(p).every(k=>['invoice_id','as_of'].includes(k)));
      return cashInvoiceProjection(p.as_of).projection;
    }
    if(['accounting.cashVatEventProposals','accounting.approveCashVatEvent','accounting.cashVatTestJournal'].includes(m)){
      if(!cashPostingEnabled())err('NOT_READY','Vain omistajan luvitettu TEST-kirjaus');
      const approve=m==='accounting.approveCashVatEvent',policy=cashPolicy();
      require(Object.keys(p).every(k=>['invoice_id','as_of',...(approve?['source_key','fingerprint','confirm_post','review_reason']:[])].includes(k)));
      const asOf=date(p.as_of??day);require(asOf<=day,'Tulevaa tapahtumaa ei voi kirjata');
      const {projection,eventHashes,exceptionMeta}=cashInvoiceProjection(asOf);
      require(i.service_from===i.issue_date,'Monipäiväinen palvelu vaatii erilliskäsittelyn');
      require(!projection.warnings.includes('BOOKING_VALUE_DATE_REVIEW'),'Maksun kirjaus- ja arvopäivä vaativat tarkistuksen');
      const proposals=BillingCashVatJournal_.make(policy,projection,i,eventHashes,x=>e.hash(canonical(x)),exceptionMeta);
      const rows=t.CashVatEntries.filter(x=>x.source_invoice_id===i.invoice_id);
      // Original invoice-basis journal and cash journal are mutually exclusive.
      require(!(t.JournalEntries||[]).some(x=>x.source_invoice_id===i.invoice_id||x.original_invoice_id===i.invoice_id),'Lasku on jo kirjattu toisella perusteella');
      require(rows.length<=proposals.length,'Aiempi kirjaus puuttuu esikatselusta');
      for(let n=0;n<rows.length;n++){
        const row=rows[n],proposal=proposals[n];
        if(row.status!=='POSTED_TEST'||row.source_key!==proposal.source_key||row.fingerprint!==proposal.fingerprint||canonical(row.proposal_json)!==canonical(proposal))err('CONFLICT','Aiemman kirjauksen lähde tai järjestys on muuttunut');
      }
      const periods=policy.journal_periods;
      require(Array.isArray(periods)&&periods.length&&new Set(periods.map(x=>x.period_id)).size===periods.length&&periods.every(x=>/^\d{4}-(0[1-9]|1[0-2])$/.test(x.period_id)&&['OPEN','LOCKED'].includes(x.status)),'TEST-kaudet puuttuvat');
      const bankReady=q=>{if(policy.journal_bank_required!==true||!['PAYMENT','REVERSAL'].includes(q.entry_type))return true;if(!cashBankEnabled())return false;const a=must('PaymentAllocations',q.event_id.slice('allocation:'.length));return !!verifiedBank(must('Payments',a.payment_id));};
      const open=q=>bankReady(q)&&periods.some(x=>x.period_id===q.vat_period_id&&x.status==='OPEN')&&(q.accounting_date.slice(0,4)===String(policy.eligibility_year)||policy.journal_cross_year_reviewed?.includes(q.accounting_date.slice(0,4))===true);
      const balance=(rs,role)=>rs.flatMap(x=>x.proposal_json.lines).filter(l=>l.role===role).reduce((n,l)=>safe(n+l.credit_cents-l.debit_cents),0);
      if(rows.length){
        const prev=rows.at(-1).proposal_json;
        if(balance(rows,'output_vat')!==prev.reportable_vat_after_cents||balance(rows,'deferred_output_vat')!==prev.deferred_vat_after_cents)err('CONFLICT','Kirjatut ALV-saldot eivät täsmää');
      }
      if(m==='accounting.cashVatEventProposals')return {test_only:true,proposals:proposals.map((q,n)=>({...q,status:n<rows.length?'POSTED_TEST':'PROPOSED',review_required:n>=rows.length,can_approve:n===rows.length&&open(q)&&openingPosted()}))};
      if(m==='accounting.cashVatTestJournal'){
        const ids=[...new Set(rows.map(r=>r.vat_period_id))].sort();
        return {test_only:true,scope:'POSTED_TEST_CASH_SALES_ONLY',official_vat_return:false,entries:copy(rows),
          output_vat_cents:balance(rows,'output_vat'),deferred_output_vat_cents:balance(rows,'deferred_output_vat'),
          receivables_net_debit_cents:-balance(rows,'receivables'),net_sales_cents:balance(rows,'sales_income'),
          bank_clearing_net_debit_cents:-balance(rows,'bank_clearing'),bad_debt_expense_net_debit_cents:-balance(rows,'bad_debt_expense'),exception_bank_net_debit_cents:-balance(rows,'bank'),
          periods:ids.map(period_id=>({period_id,output_vat_cents:balance(rows.filter(r=>r.vat_period_id===period_id),'output_vat')}))};
      }
      require(p.confirm_post===true,'Kirjanpitäjän vahvistus puuttuu');
      const reason=string(p.review_reason,500),proposal=proposals.find(q=>q.source_key===p.source_key);
      if(!proposal||proposal.fingerprint!==p.fingerprint)err('CONFLICT','Tiliöintiehdotus on muuttunut');
      const existing=rows.find(x=>x.source_key===proposal.source_key);
      if(existing)return commit(i.invoice_id,{journal:copy(existing),duplicate:true});
      require(proposals[rows.length]===proposal&&open(proposal)&&openingPosted(),'Kirjaa ensin avaustase ja aiemmat tapahtumat avoimelle kaudelle');
      const entry={entry_id:e.uuid(),source_key:proposal.source_key,source_invoice_id:i.invoice_id,source_hash:i.immutable_hash,event_id:proposal.event_id,
        entry_type:proposal.entry_type,accounting_date:proposal.accounting_date,vat_period_id:proposal.vat_period_id,status:'POSTED_TEST',fingerprint:proposal.fingerprint,
        proposal_json:proposal,approved_by:actor,approved_at:now,review_reason:reason,total_debit_cents:proposal.total_debit_cents,total_credit_cents:proposal.total_credit_cents};
      t.CashVatEntries.push(entry);receiptAudit('cash_vat',entry.entry_id,'POST_CASH_TEST',null,null,'ACCOUNTANT_APPROVED');
      return commit(i.invoice_id,{journal:copy(entry),duplicate:false});
    }
    function salesProposal(){
      // Derived preview only. Never write ledger, operations, counters or audit rows here.
      // Fiscal periods and account mapping are trusted configuration, not browser inputs.
      require(Object.keys(p).every(k=>['invoice_id','accounting_date','period_id','vat_date','vat_period_id',...(m==='accounting.approveSalesProposal'?['fingerprint','confirm_post','review_reason']:[])].includes(k)),'Tuntematon tiliöintikenttä');
      if(i.state!=='ISSUED')err('CONFLICT','Vain vahvistetusta laskusta voi tehdä tiliöintiehdotuksen');
      const {chart,fiscal,accounts,periods,vatPeriods,explicitVat}=journalConfig();
      const periodId=string(p.period_id,100),accountingDate=date(p.accounting_date);
      selectedPeriod(periods,periodId,accountingDate);
      let vatDate=null,vatPeriodId=null;
      if(explicitVat){
        vatDate=date(p.vat_date);vatPeriodId=string(p.vat_period_id,100);selectedPeriod(vatPeriods,vatPeriodId,vatDate);
      }else require(p.vat_date==null&&p.vat_period_id==null,'ALV-kaudet eivät ole käytössä');
      if(prod){
        let start;try{start=date(e.earliestIssueDate);}catch(_){err('CONFIG_MISMATCH','Tuotannon ensimmäinen sallittu laskupäivä on määriteltävä');}
        require(start>='2027-01-01'&&day>=start&&date(i.issue_date)>=start&&accountingDate>=start&&vatDate>=start&&accountingDate<=day&&vatDate<=day,'Kirjauspäivä tai ALV-päivä ei ole hyväksytyllä tuotantoajalla');
      }
      const verified=inv=>{
        require(inv.state==='ISSUED'&&['INVOICE','CREDIT'].includes(inv.kind)&&inv.currency==='EUR'&&inv.seller_snapshot_json?.country==='FI'&&inv.buyer_snapshot_json?.country==='FI','Vain vahvistettu kotimaan eurolasku');
        if(!inv.immutable_hash||invoiceDigest(inv)!==inv.immutable_hash)err('CONFLICT','Laskun muuttumattoman sisällön tarkiste ei täsmää');
        const sign=inv.kind==='CREDIT'?-1:1,rs=rowsFor(inv);
        require(rs.length>0&&rs.every(r=>r.tax_code==='FI_STANDARD'&&r.vat_bps===2550),'Vain tavallisen kotimaan 25,5 % verokannan laskut tässä vaiheessa');
        for(const r of rs){const expected=money(r,sign);require(Object.keys(expected).every(k=>expected[k]===r[k]),'Laskurivin rahamäärä ei täsmää');}
        const total=totals(rs);
        require(['net_cents','vat_cents','gross_cents'].every(k=>total[k]===inv[k])&&sign*total.gross_cents>0,'Laskun summa ei täsmää tai on nolla');
        return total;
      };
      const total=verified(i);
      let original=null;
      if(i.kind==='CREDIT'){
        const link=must('CreditNotes',i.invoice_id),orig=must('Invoices',link.original_invoice_id);
        require(orig.kind==='INVOICE'&&orig.account_id===i.account_id,'Hyvityksen alkuperäinen lasku ei täsmää');
        verified(orig);creditLimit(i);
        require(rowsFor(i).every(r=>rowsFor(orig).some(o=>o.row_id===r.original_row_id&&o.tax_code===r.tax_code&&o.vat_bps===r.vat_bps)),'Hyvitysrivin alkuperäinen rivi puuttuu');
        original={invoice_id:orig.invoice_id,invoice_number:orig.invoice_number,immutable_hash:orig.immutable_hash};
      }
      const issue=date(i.issue_date),serviceFrom=date(i.service_from),serviceThrough=date(i.service_through??serviceFrom);
      const reasons=[];
      if(accountingDate!==issue||[serviceFrom,serviceThrough].some(d=>d.slice(0,7)!==accountingDate.slice(0,7)))reasons.push('CHECK_RECOGNITION_AND_VAT_PERIOD');
      if(explicitVat&&(vatDate!==issue||[serviceFrom,serviceThrough].some(d=>d.slice(0,7)!==vatDate.slice(0,7))))reasons.push('CHECK_VAT_PERIOD');
      if(original)reasons.push('CHECK_ORIGINAL_POSTING_ACCOUNTS_AND_PERIOD');
      const signed=[total.gross_cents,-total.net_cents,-total.vat_cents];
      const lines=['receivables','sales_income','output_vat'].map((role,n)=>({role,account_code:accounts[n],debit_cents:Math.max(signed[n],0),credit_cents:Math.max(-signed[n],0)})).filter(l=>l.debit_cents||l.credit_cents);
      const debit=sum(lines,'debit_cents'),credit=sum(lines,'credit_cents');
      require(debit===credit,'Tiliöinti ei täsmää');
      const proposal={schema_version:1,status:'PROPOSED',approval_required:true,ledger_posted:false,review_reasons:reasons,
        source_key:'sales_invoice:'+i.invoice_id,source:{invoice_id:i.invoice_id,invoice_number:i.invoice_number,immutable_hash:i.immutable_hash,kind:i.kind,original_invoice:original},
        fiscal_year_id:fiscal,chart_id:chart,period_id:periodId,accounting_date:accountingDate,invoice_date:issue,
        ...(explicitVat?{vat_date:vatDate,vat_period_id:vatPeriodId}:{}),
        service_from:serviceFrom,service_through:serviceThrough,currency:'EUR',lines,total_debit_cents:debit,total_credit_cents:credit};
      return {...proposal,fingerprint:e.hash(canonical(proposal))};
    }
    if(m==='accounting.salesProposal')return salesProposal();
    if(m==='accounting.approveSalesProposal'){
      if(!journalEnabled())err('NOT_READY','Kirjanpitokirjauksia ei ole otettu käyttöön');
      require(p.confirm_post===true,'Kirjanpitäjän vahvistus puuttuu');
      const reason=string(p.review_reason,500),proposal=salesProposal();
      require(!(t.CashVatEntries||[]).some(x=>x.source_invoice_id===i.invoice_id||x.source_invoice_id===proposal.source.original_invoice?.invoice_id),'Lasku on jo kirjattu maksuperusteisena');
      if(proposal.fingerprint!==p.fingerprint)err('CONFLICT','Tiliöintiehdotus on muuttunut');
      const existing=t.JournalEntries.find(x=>x.source_key===proposal.source_key);
      if(existing){
        if(existing.status!==journalStatus||existing.proposal_fingerprint!==proposal.fingerprint)err('CONFLICT','Lasku on jo kirjattu; käytä oikaisutositetta');
        journalEntryVerified(existing);
        return commit(i.invoice_id,{journal:copy(existing),duplicate:true});
      }
      if(proposal.source.original_invoice){
        const original=t.JournalEntries.find(x=>x.source_invoice_id===proposal.source.original_invoice.invoice_id);
        require(original&&original.status===journalStatus&&original.source_hash===proposal.source.original_invoice.immutable_hash,'Kirjaa alkuperäinen lasku ensin');
        journalEntryVerified(original);
        const prior=Object.fromEntries(original.proposal_json.lines.map(l=>[l.role,l.account_code]));
        const current=Object.fromEntries(proposal.lines.map(l=>[l.role,l.account_code]));
        require(Object.entries(current).every(([role,code])=>prior[role]===code),'Alkuperäisen tilit muuttuneet; oikaisu vaatii erillisen käsittelyn');
      }
      const journal={journal_id:e.uuid(),source_key:proposal.source_key,source_invoice_id:i.invoice_id,source_hash:i.immutable_hash,
        original_invoice_id:proposal.source.original_invoice?.invoice_id??null,
        accounting_date:proposal.accounting_date,period_id:proposal.period_id,fiscal_year_id:proposal.fiscal_year_id,
        proposal_fingerprint:proposal.fingerprint,proposal_json:proposal,status:journalStatus,approved_by:actor,approved_at:now,
        review_reason:reason,total_debit_cents:proposal.total_debit_cents,total_credit_cents:proposal.total_credit_cents};
      t.JournalEntries.push(journal);receiptAudit('journal',journal.journal_id,prod?'POST':'POST_TEST',null,null,'ACCOUNTANT_APPROVED');
      return commit(i.invoice_id,{journal:copy(journal),duplicate:false});
    }
    function creditLimit(invoice){
      if(invoice.kind!=='CREDIT')return;
      const link=must('CreditNotes',invoice.invoice_id),orig=must('Invoices',link.original_invoice_id);
      require(orig.state==='ISSUED'&&orig.kind==='INVOICE'&&orig.account_id===invoice.account_id);
      const active=t.CreditNotes.filter(c=>c.original_invoice_id===orig.invoice_id).map(c=>must('Invoices',c.credit_invoice_id)).filter(c=>c.invoice_id===invoice.invoice_id||['ISSUED','ISSUING'].includes(c.state));
      for(const o of rowsFor(orig)){
        const rs=active.flatMap(rowsFor).filter(r=>r.original_row_id===o.row_id);
        for(const k of ['net_cents','vat_cents','gross_cents'])require(-sum(rs,k)<=o[k],'Hyvitys ylittää alkuperäisen rivin jäljellä olevan summan');
      }
    }
    const validate=()=>{links(i);seller(i.seller_snapshot_json);party(i.buyer_snapshot_json);date(i.service_from);date(i.service_through??i.service_from);require(!i.service_through||i.service_through>=i.service_from);date(i.due_date);require(i.due_date>=day||i.kind==='CREDIT','Eräpäivä on menneisyydessä');require(rowsFor(i).length>0);for(const r of rowsFor(i)){if(r.subscription_id){const sub=must('Subscriptions',r.subscription_id),contract=must('Contracts',sub.contract_id);require(contract.account_id===i.account_id&&BillingSubscriptions_.validPeriod(sub,contract,r.period_start,r.period_end_exclusive),'Laskutuskausi tai sopimus ei ole voimassa');require(i.service_from===r.period_start&&i.service_through===addDays(r.period_end_exclusive,-1),'Palvelupäivien on vastattava laskutuskautta');}tax(r);const a=money(r,i.kind==='CREDIT'?-1:1);for(const k of Object.keys(a))require(a[k]===r[k],'Rivisumma ei täsmää');}creditLimit(i);};
    const digest=()=>invoiceDigest(i);
    if(m==='invoices.get'){const out=result(i),credit_links=t.CreditNotes.filter(c=>c.original_invoice_id===i.invoice_id||c.credit_invoice_id===i.invoice_id);return {...out,credit_links,dispatches:t.Dispatches.filter(d=>d.invoice_id===i.invoice_id),balance:outstanding(i)};}
    if(m==='invoices.reminderCheck'){
      const b=outstanding(i);
      const reason=b==null?'NOT_ISSUED':b<=0?'NO_BALANCE':i.dispute_state==='DISPUTED'?'DISPUTED':!i.due_date||i.due_date>=day?'NOT_OVERDUE':null;
      return {eligible:reason===null,reason,balance:b,as_of:day,simulated:true,delivery_count:0};
    }
    if(m==='invoices.preview'){if(i.version!==p.expected_version)err('CONFLICT','Versio muuttunut');let validation=[];if(i.state==='DRAFT'){try{validate();}catch(e){validation=[{code:e.billingCode||'INTERNAL',message:e.billingCode?e.message:'Virhe'}];}}return {snapshot:result(i),totals:totals(rowsFor(i)),draft_label:i.state==='DRAFT'?'LUONNOS':null,validation};}
    if(m==='invoices.updateDraft'){version(i);patch(i,p.patch||{});links(i);if(rowsFor(i).some(r=>r.subscription_id))require(p.rows==null,'Kausilaskun rivejä ei voi vaihtaa');if(i.kind==='CREDIT'){require(p.rows==null,'Hyvitysrivit lukittu; luo uusi luonnos');require(!Object.keys(p.patch||{}).some(k=>k!=='due_date'),'Hyvityksen tiedot tulevat alkuperäisestä laskusta');}const rs=p.rows==null?rowsFor(i):makeRows(i,p.rows);i.version++;i.updated_at=now;setRows(i,rs);audit(i,'UPDATE',i.version-1,i.version);return commit(i.invoice_id,result(i));}
    if(m==='invoices.abandonDraft'){version(i);string(p.reason);i.state='ABANDONED';i.version++;i.updated_at=now;save('Invoices',i);audit(i,'ABANDON',i.version-1,i.version,'USER_REQUEST');return commit(i.invoice_id,result(i));}
    if(m==='invoices.setDispute'){version(i,['ISSUED']);require(['DISPUTED','RESOLVED'].includes(p.dispute_state));string(p.reason);i.dispute_state=p.dispute_state;i.version++;i.updated_at=now;save('Invoices',i);audit(i,'DISPUTE',i.version-1,i.version,p.dispute_state);return commit(i.invoice_id,result(i));}
    if(m==='invoices.issue'){
      if(!old){
        if(prod){
          let start;try{start=date(e.earliestIssueDate);}catch(_){err('CONFIG_MISMATCH','Tuotannon ensimmäinen sallittu laskupäivä on määriteltävä');}
          if(day<start)err('NOT_READY','Vahvistaminen sallitaan aikaisintaan '+start+' (Suomen aika)');
        }
        version(i);validate();
        const seq=integer(settings('next_invoice_number'),100,prod?999999999999999:999999999), prefix=string(settings('invoice_prefix'),20);
        require(prod?/^SP-[A-Z0-9]{0,8}$/.test(prefix):prefix.startsWith('TEST-'),'Laskunumerosarja ei täsmää ympäristöön');
        const number=prefix+seq, ref=reference(String(seq));if(t.Invoices.some(x=>x.invoice_number===number||x.reference===ref)||t.Operations.some(o=>o.reserved_number===number))err('DUPLICATE','Laskunumero on jo varattu');
        const setting=must('Settings','next_invoice_number');setting.value_json=seq+1;setting.version++;setting.updated_at=now;setting.updated_by=actor;
        Object.assign(i,totals(rowsFor(i)),{state:'ISSUING',invoice_number:number,reference:ref,issue_date:day,issued_at:now,issued_by:actor,updated_at:now,version:i.version+1});i.immutable_hash=digest();
        require(JSON.stringify(result(i)).length<=47500,'Laskun koko ylittää tallennusrajan');
        save('Invoices',i);operation('RESERVED',i.invoice_id,number,null);audit(i,'RESERVE',i.version-1,i.version);
        // Durable atomic number reservation; retry with the SAME request ID after a timeout.
        e.commit(t);
      }
      require(i.state==='ISSUING'&&(!old||old.entity_id===i.invoice_id&&old.reserved_number===i.invoice_number));if(i.immutable_hash!==digest())err('UNKNOWN_OUTCOME','Varattu lasku ei täsmää');
      i.state='ISSUED';i.updated_at=now;save('Invoices',i);audit(i,'ISSUE',i.version,i.version);return commit(i.invoice_id,result(i),i.invoice_number);
    }
    err('NOT_READY','Toiminto ei ole vielä käytössä');
  }
  return {serve,money,totals,reference,canonical,invoiceTemplate,defaultInvoiceTemplate};
})();


// Cash-basis VAT v1: deterministic, pure TEST projection only.
// No Sheets, network, journal write or production activation from this module.
const BillingCashVat_=(()=>{
 const fail=(msg,code='VALIDATION')=>{throw Object.assign(new Error(msg),{billingCode:code});};
 const need=(c,msg)=>{if(!c)fail(msg);};
 const int=(v,min=0)=>{need(Number.isSafeInteger(v)&&v>=min,'Virheellinen senttimäärä');return v;};
 const add=(a,b)=>{const n=a+b;need(Number.isSafeInteger(n),'Rahamäärä ylittää rajan');return n;};
 const str=(v,max=160)=>{need(typeof v==='string'&&v.trim().length>0&&v.length<=max,'Puuttuva lähdetunniste tai perustelu');return v;};
 const date=v=>{need(typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v),'Virheellinen päivä');const d=new Date(v+'T00:00:00Z');need(!isNaN(d)&&d.toISOString().slice(0,10)===v,'Virheellinen päivä');return v;};
 const yearLater=v=>{const d=new Date(date(v)+'T00:00:00Z'),y=d.getUTCFullYear()+1,m=d.getUTCMonth(),last=new Date(Date.UTC(y,m+1,0)).getUTCDate();return new Date(Date.UTC(y,m,Math.min(d.getUTCDate(),last))).toISOString().slice(0,10);};
 const canonical=x=>x===null||typeof x!=='object'?JSON.stringify(x):Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
 const box=(g=0,v=0)=>{need(Number.isSafeInteger(g)&&Number.isSafeInteger(v)&&g>=0&&v>=0&&v<=g,'ALV-erän saldo virheellinen');return {g,v};};
 const include=(a,b)=>{a.g=add(a.g,b.g);a.v=add(a.v,b.v);box(a.g,a.v);};
 const remainingVat=(b,g)=>{
   if(g===b.g)return b.v;if(!g)return 0;
   const product=g*b.v;need(Number.isSafeInteger(product),'Rahamäärä liian suuri suhteutettavaksi');
   return Math.floor(add(product,Math.floor(b.g/2))/b.g);
 };
 const take=(b,g,v=undefined)=>{
   int(g);need(g<=b.g,'Tapahtuma ylittää lähteen jäljellä olevan määrän');
   const n=v===undefined?remainingVat(b,g):int(v);
   need(n<=b.v&&n<=g&&(g!==b.g||n===b.v),'ALV-osuus ei täsmää lähde-erään');
   b.g-=g;b.v-=n;box(b.g,b.v);return box(g,n);
 };
 const takePair=(b,x)=>take(b,x.g,x.v);
 const clone=x=>JSON.parse(JSON.stringify(x));
 const practiceTaxCode=(policy,bps)=>!Number.isInteger(bps)?undefined:policy?.journal_chart_id==='TEST-PRACTICE'?({2550:'FI_STANDARD',1350:'FI_PRACTICE_REDUCED_135',1000:'FI_PRACTICE_REDUCED_10',0:'FI_PRACTICE_NO_VAT'})[bps]:bps===2550?'FI_STANDARD':undefined;
 function preview(policy,source,events,asOf){
   need(policy&&policy.basis==='CASH'&&policy.eligibility_verified===true&&policy.consistent_sales_and_purchases===true,'Maksuperusteen edellytyksiä ei ole vahvistettu');
   need(int(policy.statutory_calendar_turnover_cents)<=50000000,'Maksuperusteen liikevaihtoraja ylittyy');
   const cutoff=date(policy.transition_date),as_of=date(asOf);
   need(String(policy.eligibility_year)===cutoff.slice(0,4)&&as_of>=cutoff,'Maksuperusteen kalenterivuosi tai aloitus ei täsmää');
   const rate=source?.vat_bps,code=source?.kind==='PURCHASE'?practiceTaxCode(policy,rate):rate===2550?'FI_STANDARD':undefined;
   need(source&&['SALE','PURCHASE'].includes(source.kind)&&source.currency==='EUR'&&source.domestic===true&&source.ordinary===true&&code&&source.tax_code===code,'Vain tavallinen kotimaan tapahtuma hyväksytyllä TEST-verokannalla');
   const source_id=str(source.source_id),performance=date(source.performance_date),gross=int(source.gross_cents,1),vat=int(source.vat_cents);
   need((rate===0?vat===0:vat>0)&&vat<gross&&as_of>=performance,'Tositteen ALV tai suorituspäivä ei täsmää');
   const rowCount=int(source.tax_row_count??1,1);
   need(rowCount<=40&&Number.isSafeInteger(vat*10000)&&Number.isSafeInteger((gross-vat)*rate)&&Math.abs(vat*10000-(gross-vat)*rate)<=rowCount*5000,'Tositteen ALV ei vastaa hyväksyttyä verokantaa');
   // Amounts are the validated source-document cents, not VAT recomputed
   // from rounded gross. Rounding of invoice rows is preserved.
   const sale=source.kind==='SALE';if(!sale)need(source.fully_deductible===true,'Oston vähennysoikeus on tarkistettava erikseen');
   const pending=box(),due=box(),paid=box(),credited=box(),losses=new Map(),refunds=new Map(),payments=new Map();
   let opening=0,reported=0,revision=0;
   const warnings=[];
   if(as_of.slice(0,4)!==cutoff.slice(0,4))warnings.push('CROSS_YEAR_ELIGIBILITY_REVIEW');
   if(source.transition==='POST_CUTOVER'){
     need(performance>=cutoff,'Ennen siirtymää suoritettu palvelu vaatii siirtymäselvityksen');include(pending,box(gross,vat));
   }else if(source.transition==='LEGACY_ALREADY_REPORTED'){
     const x=source.cutover_review;
     need(performance<cutoff&&x?.approved===true&&x.reported_gross_cents===gross&&x.reported_vat_cents===vat,'Vanhan avoimen erän ilmoitettu ALV on vahvistettava');
     str(x.evidence_id);need(/^\d{4}-\d{2}$/.test(x.prior_period||'')&&date(x.prior_period+'-01')<(cutoff.slice(0,7)+'-01'),'Vanhan erän verokausi puuttuu');
     include(due,box(gross,vat));opening=vat;warnings.push('LEGACY_OPENING_REVIEWED');
   }else fail('Vanha tai tuntematon erä vaatii siirtymäselvityksen');
   const backstop_date=sale&&source.transition==='POST_CUTOVER'?yearLater(performance):null;
   const rows=[],eventIds=new Map();
   need(Array.isArray(events)&&events.length<=1000,'Liian monta tapahtumaa');
   for(const e of events){
     str(e?.event_id);need(!e.event_id.startsWith('backstop:'),'Varattu tapahtumatunniste');const d=date(e.date);need(d>=cutoff&&d>=performance,'Ennakkomaksu tai vanhan kauden tapahtuma vaatii erilliskäsittelyn');
     need(Number.isSafeInteger(e.sequence)&&e.sequence>=0,'Tapahtumajärjestys puuttuu');
     const prior=eventIds.get(e.event_id);
     if(prior)need(canonical(prior)===canonical(e),'Sama tapahtumatunniste, eri sisältö');
     else eventIds.set(e.event_id,clone(e));
   }
   const ordered=[...eventIds.values()].filter(e=>e.date<=as_of).sort((a,b)=>a.date.localeCompare(b.date)||a.sequence-b.sequence||a.event_id.localeCompare(b.event_id));
   need(ordered.every((e,n)=>n===0||e.date!==ordered[n-1].date||e.sequence!==ordered[n-1].sequence),'Saman päivän tapahtumajärjestys on epäselvä');
   let backstopDone=false;
   const invariants=()=>{
     const all=[pending,due,paid,credited,...losses.values()];
     need(all.reduce((n,x)=>add(n,x.g),0)===gross&&all.reduce((n,x)=>add(n,x.v),0)===vat,'Lähde-erän täsmäytys epäonnistui');
     need(add(due.v,paid.v)===add(opening,reported),'Tunnistetun ALV:n täsmäytys epäonnistui');
   };
   const record=(e,delta,review=false,details={})=>{
     reported=add(reported,delta);invariants();
     rows.push({event_id:e.event_id,type:e.type,date:e.date,period_id:e.date.slice(0,7),source_id,
       payment_id:e.payment_id??null,allocation_id:e.allocation_id??null,reference:e.reference??null,evidence_id:e.evidence_id??null,
       recognized_vat_delta_cents:delta,deferred_vat_after_cents:pending.v,reportable_vat_after_cents:reported,
       review_required:review,...details});
   };
   const applyBackstop=()=>{
     if(backstopDone||!backstop_date||backstop_date>as_of)return;
     backstopDone=true;const x=take(pending,pending.g);include(due,x);
     record({event_id:'backstop:'+source_id+':'+backstop_date,type:'BACKSTOP',date:backstop_date},x.v,false,{gross_cents:x.g});
   };
   // Use exact verified splits for credits/write-offs. Automatic attribution
   // is allowed only if exactly one eligible bucket remains (no ambiguity).
   const adjustment=(e,eligible)=>{
     const g=int(e.gross_cents,1),v=int(e.vat_cents),available=Object.entries(eligible).filter(([,b])=>b.g>0);
     let split=e.allocation;
     if(!split){need(available.length===1,'Hyvityksen tai luottotappion ALV-jako on vahvistettava');split={[available[0][0]]:{gross_cents:g,vat_cents:v}};}
     need(split&&typeof split==='object'&&!Array.isArray(split)&&Object.keys(split).every(k=>Object.prototype.hasOwnProperty.call(eligible,k)),'Virheellinen kohdistus');
     const out={};let sumG=0,sumV=0;
     for(const [k,x] of Object.entries(split)){out[k]=take(eligible[k],int(x.gross_cents),int(x.vat_cents));sumG=add(sumG,out[k].g);sumV=add(sumV,out[k].v);}
     need(sumG===g&&sumV===v,'Hyvityksen tai luottotappion ALV-jako ei täsmää');
     return out;
   };
   function approved(e){need(e.approved===true,'Tapahtuma vaatii hyväksynnän');str(e.evidence_id);str(e.reason,500);}
   for(const e of ordered){
     if(backstop_date&&e.date>backstop_date)applyBackstop();
     if(e.type==='PAYMENT'){
       approved(e);const g=int(e.gross_cents,1);
       need(g<=add(due.g,pending.g),'Maksu ylittää avoimen lähde-erän; liikamaksu erilliskäsittelyyn');
       const a=take(due,Math.min(g,due.g)),b=take(pending,g-a.g);include(paid,a);include(paid,b);
       payments.set(e.event_id,{a,b,g,revision,reversed:false});
       record(e,b.v,true,{gross_cents:g,already_recognized_gross_cents:a.g});
     }else if(e.type==='REVERSAL'){
       approved(e);const p=payments.get(str(e.reverses_event_id));
       need(p&&!p.reversed&&p.revision===revision&&int(e.gross_cents,1)===p.g,'Peruutus vaatii sellaisenaan alkuperäisen maksukohdistuksen, jota ei ole myöhemmin oikaistu');
       takePair(paid,p.a);takePair(paid,p.b);include(due,p.a);
       const afterBackstop=!!(backstop_date&&e.date>=backstop_date);
       include(afterBackstop?due:pending,p.b);p.reversed=true;
       record(e,afterBackstop?0:-p.b.v,true,{gross_cents:p.g,reverses_event_id:e.reverses_event_id});
     }else if(e.type==='CREDIT'){
       approved(e);revision++;
       const parts=adjustment(e,{pending,due,paid});Object.values(parts).forEach(x=>include(credited,x));
       if(parts.paid?.g)refunds.set(e.event_id,parts.paid.g);
       record(e,-add(parts.due?.v||0,parts.paid?.v||0),true,{gross_cents:e.gross_cents,deferred_credit_vat_cents:parts.pending?.v||0,refund_due_gross_cents:parts.paid?.g||0});
     }else if(e.type==='BAD_DEBT'){
       approved(e);need(sale,'Oston luottotappio ei kuulu tähän malliin');revision++;
       const parts=adjustment(e,{pending,due}),l=box();Object.values(parts).forEach(x=>include(l,x));losses.set(e.event_id,l);
       record(e,-(parts.due?.v||0),true,{gross_cents:e.gross_cents,deferred_loss_vat_cents:parts.pending?.v||0});
     }else if(e.type==='RECOVERY'){
       approved(e);need(sale,'Oston luottotappion palautus ei kuulu tähän malliin');revision++;
       const loss=losses.get(str(e.loss_event_id));need(loss,'Alkuperäinen hyväksytty luottotappio puuttuu');
       const amount=take(loss,int(e.gross_cents,1));include(paid,amount);
       record(e,amount.v,true,{gross_cents:amount.g,loss_event_id:e.loss_event_id});
     }else if(e.type==='REFUND'){
       approved(e);revision++;
       const creditId=str(e.credit_event_id),dueRefund=refunds.get(creditId)||0,g=int(e.gross_cents,1);
       need(g<=dueRefund,'Palautus ylittää hyväksytyn hyvityksen palautusvelan');refunds.set(creditId,dueRefund-g);
       // VAT was adjusted by the credit. Refunding the money is not a
       // second tax event.
       record(e,0,true,{gross_cents:g,credit_event_id:creditId});
     }else fail('Tapahtumatyyppi vaatii erilliskäsittelyn');
   }
   applyBackstop();invariants();
   const refund_due_gross_cents=[...refunds.values()].reduce((n,g)=>add(n,g),0);
   const net=gross-vat,roles=sale?[['receivables',gross,0],['sales_income',0,net],['deferred_output_vat',0,vat]]:
     [['expense',net,0],['deferred_input_vat',vat,0],['payables',0,gross]];
   const monthly=new Map();
   for(const event of rows)monthly.set(event.period_id,add(monthly.get(event.period_id)||0,event.recognized_vat_delta_cents));
   return {test_only:true,source_id,source_kind:source.kind,as_of,performance_date:performance,backstop_date,deferred_vat_cents:pending.v,reportable_vat_cents:reported,
     vat_direction:sale?'OUTPUT':'DEDUCTIBLE_INPUT',periods:[...monthly].sort(([a],[b])=>a.localeCompare(b)).map(([period_id,recognized_vat_delta_cents])=>({period_id,recognized_vat_delta_cents})),
     opening_reported_vat_cents:opening,open_gross_cents:add(pending.g,due.g),refund_due_gross_cents,
     accrual_proposal:source.transition==='POST_CUTOVER'?roles.filter(([,d,c])=>d||c).map(([role,debit_cents,credit_cents])=>({role,debit_cents,credit_cents})):null,
     events:rows,warnings,official_vat_return:false,production_posting:false};
 }
 return {preview,practiceTaxCode};
})();


// Cash-basis sales journal proposals for isolated TEST. Core performs source
// verification, owner/role/period guards, locking and atomic persistence.
const BillingCashVatJournal_=(()=>{
 const fail=msg=>{throw Object.assign(new Error(msg),{billingCode:'VALIDATION'});};
 const need=(c,msg)=>{if(!c)fail(msg);};
 const safe=n=>{need(Number.isSafeInteger(n),'Kirjauksen rahamäärä ylittää rajan');return n;};
 const money=n=>{need(Number.isSafeInteger(n)&&n>=0,'Virheellinen kirjaussumma');return n;};
 const str=v=>{need(typeof v==='string'&&v.trim()&&v.length<=120,'Kirjaustili tai tilikartta puuttuu');return v;};
 function chart(policy){
   need(policy?.journal_chart_verified===true,'TEST-tilikartta on vahvistettava');
   const roles=['receivables','sales_income','deferred_output_vat','output_vat','bank_clearing'];
   const accounts=Object.fromEntries(roles.map(role=>[role,str(policy.journal_accounts?.[role])]));
   need(new Set(Object.values(accounts)).size===roles.length,'Kirjausrooleilla on oltava erilliset tilit');
   const known=policy.journal_chart_accounts;
   need(Array.isArray(known)&&known.length>0&&known.length<=500,'Vahvistettu TEST-tilikartta puuttuu');
   const codes=known.map(x=>str(x.code));
   need(new Set(codes).size===codes.length&&Object.values(accounts).every(code=>known.some(x=>x.code===code&&x.active!==false)),'TEST-tili ei kuulu tilikarttaan');
   return {accounts,chart_id:str(policy.journal_chart_id)};
 }
 function make(policy,projection,invoice,eventHashes,hash,exceptionMeta={}){
   need(projection?.test_only===true&&projection.source_kind==='SALE'&&projection.accrual_proposal&&invoice.issue_date===projection.performance_date,
     'Eri suoritus- ja laskupäivä tai vanha avoin erä vaatii erilliskäsittelyn ennen TEST-kirjausta');
   const {accounts,chart_id}=chart(policy),verifiedExtra=(code)=>{code=str(code);need(!Object.values(accounts).includes(code)&&policy.journal_chart_accounts.some(x=>x.code===code&&x.active!==false),'Poikkeustilin on oltava vahvistettu erillinen TEST-tili');return code;};
   const knownExtra=new Set(),extraLine=(role,code,d,c)=>{knownExtra.add(code);return {role,account_code:code,debit_cents:money(d),credit_cents:money(c)};};
   const roleLine=(role,d,c)=>({role,account_code:accounts[role],debit_cents:money(d),credit_cents:money(c)});
   const transfer=(delta)=>{
     safe(delta);
     if(delta>0)return [roleLine('deferred_output_vat',delta,0),roleLine('output_vat',0,delta)];
     if(delta<0)return [roleLine('output_vat',-delta,0),roleLine('deferred_output_vat',0,-delta)];
     return [];
   };
   const source_invoice_id=str(invoice.invoice_id),source_hash=str(invoice.immutable_hash);
   const build=(event_id,entry_type,accounting_date,lines,state,source_event_hash)=>{
     for(const l of lines)need((Object.values(accounts).includes(l.account_code)||knownExtra.has(l.account_code))&&((l.debit_cents===0)!==(l.credit_cents===0)),'Virheellinen TEST-vienti');
     const total_debit_cents=lines.reduce((n,l)=>safe(n+l.debit_cents),0),total_credit_cents=lines.reduce((n,l)=>safe(n+l.credit_cents),0);
     need(total_debit_cents===total_credit_cents&&(total_debit_cents>0||entry_type==='BACKSTOP'),'TEST-vienti ei täsmää');
     const p={schema_version:1,test_only:true,status:'PROPOSED',approval_required:true,source_key:'cash-vat:'+source_invoice_id+':'+event_id,
       source_invoice_id,source_hash,event_id,entry_type,source_event_hash,chart_id,accounting_date,vat_period_id:accounting_date.slice(0,7),
       recognized_vat_delta_cents:state.recognized_vat_delta_cents,deferred_vat_after_cents:state.deferred_vat_after_cents,reportable_vat_after_cents:state.reportable_vat_after_cents,
       lines,total_debit_cents,total_credit_cents};
     return {...p,fingerprint:hash(p)};
   };
   const out=[build('ACCRUAL','ACCRUAL',invoice.issue_date,projection.accrual_proposal.filter(l=>l.debit_cents||l.credit_cents).map(l=>roleLine(l.role,l.debit_cents,l.credit_cents)),
       {recognized_vat_delta_cents:0,deferred_vat_after_cents:invoice.vat_cents,reportable_vat_after_cents:0},source_hash)];
   for(const event of projection.events){
     const delta=safe(event.recognized_vat_delta_cents),g=money(event.gross_cents||0);
     let lines;
     if(event.type==='PAYMENT'){
       need(g>0&&delta>=0,'Virheellinen maksukirjaus');
       // Bank event itself will debit the actual bank and credit clearing once.
       // Per allocation only clear receivables against the clearing role.
       lines=[roleLine('bank_clearing',g,0),roleLine('receivables',0,g),...transfer(delta)];
     }else if(event.type==='REVERSAL'){
       need(g>0&&delta<=0,'Virheellinen maksun peruutus');
       lines=[roleLine('receivables',g,0),roleLine('bank_clearing',0,g),...transfer(delta)];
     }else if(event.type==='CREDIT'){
       const deferred=money(event.deferred_credit_vat_cents||0),reported=money(-delta),net=money(g-deferred-reported);
       need(g>0,'Virheellinen hyvityskirjaus');
       // One credit entry handles both revenue/AR and its VAT split.
       lines=[roleLine('sales_income',net,0),roleLine('deferred_output_vat',deferred,0),roleLine('output_vat',reported,0),roleLine('receivables',0,g)].filter(l=>l.debit_cents||l.credit_cents);
     }else if(event.type==='BACKSTOP'){
       need(delta>=0,'Virheellinen takarajakirjaus');lines=transfer(delta);
     }else if(['BAD_DEBT','RECOVERY','REFUND'].includes(event.type)){
       const evidence=exceptionMeta[event.event_id];need(evidence?.kind===event.type&&evidence.gross_cents===g,'Poikkeus vaatii pysyvän tositelähteen');
       if(event.type==='BAD_DEBT'){
         const expense=verifiedExtra(policy.journal_bad_debt_expense_account),deferred=money(event.deferred_loss_vat_cents||0),reported=money(-delta),net=money(g-deferred-reported);
         lines=[extraLine('bad_debt_expense',expense,net,0),roleLine('deferred_output_vat',deferred,0),roleLine('output_vat',reported,0),roleLine('receivables',0,g)].filter(l=>l.debit_cents||l.credit_cents);
       }else{
         const bank=verifiedExtra(policy.journal_bank_accounts?.[evidence.external_account_key]);need(bank!==policy.journal_bad_debt_expense_account,'Pankki- ja luottotappiotilit eivät voi olla sama tili');
         if(event.type==='RECOVERY'){
           const expense=verifiedExtra(policy.journal_bad_debt_expense_account),vat=money(delta),net=money(g-vat);
           lines=[extraLine('bank',bank,g,0),extraLine('bad_debt_expense',expense,0,net),roleLine('output_vat',0,vat)].filter(l=>l.debit_cents||l.credit_cents);
         }else{
           need(delta===0,'Palautus ei saa kirjata ALV:tä uudelleen');
           lines=[roleLine('receivables',g,0),extraLine('bank',bank,0,g)];
         }
       }
     }else fail('Poikkeus vaatii pysyvän tositelähteen ennen kirjausta');
     const evidence=event.type==='BACKSTOP'?hash({source_hash,event_id:event.event_id,date:event.date}):eventHashes[event.event_id];
     need(typeof evidence==='string'&&evidence.length>0,'Tapahtuman muuttumaton lähde puuttuu');
     out.push(build(event.event_id,event.type,event.date,lines,event,evidence));
   }
   return out;
 }
 return {make,chart};
})();


// Reviewed, immutable synthetic exception evidence. No live document/bank
// retrieval, production mutation, or automatic credit-loss decision.
const BillingCashVatExceptions_=(()=>{
 const need=(c,m)=>{if(!c)throw Object.assign(new Error(m),{billingCode:'VALIDATION'});};
 const str=(s,max=150)=>{need(typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=max,'Tositetunnus puuttuu');return s;};
 const int=(n,min=0)=>{need(Number.isSafeInteger(n)&&n>=min&&n<=1000000000,'Virheellinen rahamäärä');return n;};
 const date=s=>{need(typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s),'Virheellinen tositepäivä');const d=new Date(s+'T00:00:00Z');need(!isNaN(d)&&d.toISOString().slice(0,10)===s,'Virheellinen tositepäivä');return s;};
 const doc=s=>{need(/^SYNTHETIC-[A-Za-z0-9._:-]{1,120}$/.test(str(s)),'Vain synteettinen tositetunnus');return s;};
 const digest=s=>{need(typeof s==='string'&&/^[a-f0-9]{64}$/.test(s),'Tositteen synteettinen SHA-256 puuttuu');return s;};
 function normalize(x,invoice,policy,today){
   need(x&&typeof x==='object'&&!Array.isArray(x)&&['BAD_DEBT','RECOVERY','REFUND','CUTOVER'].includes(x.kind),'Tuntematon tositelaji');
   const common=['kind','document_ref','document_hash','date'];
   const allowed={BAD_DEBT:['gross_cents','vat_cents','allocation'],RECOVERY:['gross_cents','related_event_id','source','external_account_key','external_transaction_id','value_date'],
     REFUND:['gross_cents','related_event_id','source','external_account_key','external_transaction_id','value_date'],CUTOVER:['prior_period','reported_gross_cents','reported_vat_cents','open_gross_cents']};
   need(Object.keys(x).every(k=>common.includes(k)||allowed[x.kind].includes(k)),'Tuntematon tositetietokenttä');
   const d=date(x.date),cutoff=date(policy.transition_date),base={kind:x.kind,document_ref:doc(x.document_ref),document_hash:digest(x.document_hash),date:d};
   need(d<=date(today),'Tulevaa tositetta ei voi hyväksyä');
   if(x.kind==='CUTOVER'){
     need(d===cutoff&&date(invoice.service_through??invoice.service_from)<cutoff&&typeof x.prior_period==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(x.prior_period)&&x.prior_period<cutoff.slice(0,7),
       'Siirtymätosite ei täsmää');
     need(x.reported_gross_cents===invoice.gross_cents&&x.reported_vat_cents===invoice.vat_cents&&x.open_gross_cents===invoice.gross_cents,'Vain kokonaan avoin, aiemmin ilmoitettu lasku');
     return {...base,prior_period:x.prior_period,reported_gross_cents:x.reported_gross_cents,reported_vat_cents:x.reported_vat_cents,open_gross_cents:x.open_gross_cents};
   }
   need(d>=cutoff&&d>=date(invoice.service_through??invoice.service_from),'Tosite edeltää suorite- tai siirtymäpäivää');
   const gross=int(x.gross_cents,1);need(gross<=invoice.gross_cents,'Tosite ylittää laskun summan');
   if(x.kind==='BAD_DEBT'){
     const vat=int(x.vat_cents),product=gross*invoice.vat_cents;need(vat<=gross&&vat<=invoice.vat_cents&&Number.isSafeInteger(product)&&Math.abs(vat-Math.round(product/invoice.gross_cents))<=1,'Luottotappion ALV-osuus ei täsmää laskuun');
     let allocation;
     if(x.allocation!==undefined){
       need(x.allocation&&typeof x.allocation==='object'&&!Array.isArray(x.allocation)&&Object.keys(x.allocation).length&&Object.keys(x.allocation).every(k=>['pending','due'].includes(k)),'Virheellinen luottotappiojako');
       allocation=Object.fromEntries(Object.entries(x.allocation).map(([k,v])=>{need(v&&Object.keys(v).every(k=>['gross_cents','vat_cents'].includes(k)),'Virheellinen luottotappiojako');return [k,{gross_cents:int(v.gross_cents),vat_cents:int(v.vat_cents)}];}));
     }
     return {...base,gross_cents:gross,vat_cents:vat,...(allocation?{allocation}:{})};
   }
   need(x.source==='SYNTHETIC'&&date(x.value_date)===d,'Vain synteettinen, täsmäävä pankkitodiste');
   return {...base,gross_cents:gross,related_event_id:str(x.related_event_id),source:x.source,external_account_key:doc(x.external_account_key),
     external_transaction_id:doc(x.external_transaction_id),value_date:x.value_date};
 }
 function event(row){
   const x=row.payload_json,base={event_id:'exception:'+row.evidence_id,type:x.kind,date:x.date,evidence_id:row.evidence_id,approved:true,reason:row.review_reason,gross_cents:x.gross_cents};
   if(x.kind==='BAD_DEBT')return {...base,vat_cents:x.vat_cents,...(x.allocation?{allocation:x.allocation}:{})};
   if(x.kind==='RECOVERY')return {...base,loss_event_id:x.related_event_id};
   if(x.kind==='REFUND')return {...base,credit_event_id:x.related_event_id};
   throw Object.assign(new Error('Siirtymätosite ei ole ALV-tapahtuma'),{billingCode:'VALIDATION'});
 }
 return {normalize,event};
})();


// Isolated owner-approved TEST cash-basis purchases. No real documents,
// provider calls, production routes, direct bank movements or VAT filing.
const BillingCashVatPurchases_=(()=>{
 const routes=['accounting.cashVatPurchaseList','accounting.recordCashVatPurchase','accounting.recordCashVatPurchasePayment','accounting.recordCashVatPurchaseCredit','accounting.cashVatPurchaseProposals','accounting.approveCashVatPurchaseEvent','accounting.cashVatPurchaseJournal'];
 const writes=['accounting.recordCashVatPurchase','accounting.recordCashVatPurchasePayment','accounting.recordCashVatPurchaseCredit','accounting.approveCashVatPurchaseEvent'];
 const fail=(message,code='VALIDATION')=>{throw Object.assign(Error(message),{billingCode:code});};
 const need=(c,m='Virheellinen TEST-ostotapahtuma')=>{if(!c)fail(m);};
 const copy=x=>JSON.parse(JSON.stringify(x));
 const canonical=x=>BillingCore_.canonical(x);
 const date=x=>{need(typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x),'Virheellinen päivä');const d=new Date(x+'T00:00:00Z');need(!isNaN(d)&&d.toISOString().slice(0,10)===x,'Virheellinen päivä');return x;};
 const int=(v,min=0,max=1000000000)=>{need(Number.isSafeInteger(v)&&v>=min&&v<=max,'Virheellinen senttimäärä');return v;};
 const safe=v=>{need(Number.isSafeInteger(v),'Rahamäärä ylittää rajan');return v;};
 const str=(v,max=160)=>{need(typeof v==='string'&&v.trim().length>0&&v.length<=max,'TEST-lähdetunniste tai perustelu puuttuu');return v.trim();};
 const synthetic=v=>{v=str(v);need(/^(?:SYNTHETIC|TEST|BANK_TEST)[-_][A-Z0-9._:-]+$/i.test(v),'Vain synteettinen TEST-lähdetunniste sallitaan');return v;};
 const digest=v=>{need(typeof v==='string'&&/^[a-f0-9]{64}$/.test(v),'Synteettisen todisteen SHA-256 puuttuu');return v;};
 const keys=(v,allowed)=>{need(v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>allowed.includes(k)),'Tuntematon TEST-kenttä');};
 const settings=(t,k)=>t.Settings.find(x=>x.key===k)?.value_json;
 const roles=['expense','payables','deferred_input_vat','deductible_input_vat'];
 const active=(policy)=>{
   need(policy?.basis==='CASH'&&policy.preview_enabled===true&&policy.purchase_journal_test_enabled===true&&policy.journal_chart_verified===true&&policy.eligibility_verified===true&&policy.consistent_sales_and_purchases===true,'TEST-ostojen valmius, tilikartta tai maksuperusteen edellytykset puuttuvat');
   need(int(policy.statutory_calendar_turnover_cents)<=50000000&&String(policy.eligibility_year)===date(policy.transition_date).slice(0,4),'Maksuperusteen liikevaihto tai aloitus ei täsmää');
   const chart_id=str(policy.journal_chart_id,120),accounts=Object.fromEntries(roles.map(r=>[r,str(policy.purchase_accounts?.[r],120)]));
   const known=policy.journal_chart_accounts;
   need(Array.isArray(known)&&known.length>0&&known.length<=500,'Vahvistettu TEST-tilikartta puuttuu');
   const codes=known.map(x=>str(x.code,120)),valid=code=>known.some(x=>x.code===code&&x.active!==false);
   need(new Set(codes).size===codes.length&&new Set(Object.values(accounts)).size===roles.length&&Object.values(accounts).every(valid),'TEST-tilikartan roolit eivät täsmää');
   const bankMap=policy.journal_bank_accounts;
   need(bankMap&&typeof bankMap==='object'&&!Array.isArray(bankMap)&&Object.keys(bankMap).length>0,'TEST-pankkitilikartta puuttuu');
   for(const [key,code] of Object.entries(bankMap)){synthetic(key);str(code,120);need(valid(code)&&!Object.values(accounts).includes(code),'Pankkitili ei kuulu erilliseen TEST-tilikarttaan');}
   const periods=policy.journal_periods;
   need(Array.isArray(periods)&&periods.length&&periods.length<=60&&new Set(periods.map(x=>x.period_id)).size===periods.length&&periods.every(x=>/^\d{4}-(0[1-9]|1[0-2])$/.test(x.period_id)&&['OPEN','LOCKED'].includes(x.status)),'TEST-kaudet puuttuvat');
   return {chart_id,accounts,bankMap,periods};
 };
 function enabled(t,mode,owner,actor){
   try{return mode==='TEST'&&!!owner&&owner===actor&&settings(t,'environment')==='TEST'&&settings(t,'delivery_enabled')===false&&settings(t,'accounting_sales_v1')?.basis==='CASH'&&['CashVatPurchases','CashVatPurchaseEvents','CashVatPurchaseEntries'].every(k=>Array.isArray(t[k]))&&!!active(settings(t,'accounting_cash_policy_v1'));}catch(_){return false;}
 }
 function purchaseSource(raw,day,policy){
   keys(raw,['document_kind','supplier_key','document_number','evidence_id','evidence_sha256','invoice_date','performance_date','gross_cents','vat_cents','currency','domestic','ordinary','fully_deductible','tax_code','vat_bps']);
   need(['INVOICE','RECEIPT'].includes(raw.document_kind),'Vain synteettinen lasku tai kuitti');
   const gross=int(raw.gross_cents,1),vat=int(raw.vat_cents),invoice=date(raw.invoice_date),performance=date(raw.performance_date),rate=raw.vat_bps,code=BillingCashVat_.practiceTaxCode(policy,rate);
   need(code&&(rate===0?vat===0:vat>0)&&vat<gross&&Math.floor(((gross-vat)*rate+5000)/10000)===vat,'ALV ei vastaa hyväksyttyä verokantaa');
   need(invoice===performance&&invoice>=date(policy.transition_date)&&invoice<=day,'Eri suorituspäivä, tuleva tai vanha erä vaatii erilliskäsittelyn');
   need(raw.currency==='EUR'&&raw.domestic===true&&raw.ordinary===true&&raw.fully_deductible===true&&raw.tax_code===code,'Vain tavallinen kotimaan TEST-osto, jonka ALV-käsittely on hyväksytty');
   return {document_kind:raw.document_kind,supplier_key:synthetic(raw.supplier_key),document_number:synthetic(raw.document_number),evidence_id:synthetic(raw.evidence_id),evidence_sha256:digest(raw.evidence_sha256),invoice_date:invoice,performance_date:performance,gross_cents:gross,vat_cents:vat,currency:'EUR',domestic:true,ordinary:true,fully_deductible:true,tax_code:code,vat_bps:rate};
 }
 function paymentSource(raw,day,policy,chart){
   keys(raw,['source','external_account_key','external_transaction_id','amount_cents','booking_date','value_date','reference','evidence_id','evidence_sha256','reverses_payment_id','refunds_credit_id']);
   const amount=int(raw.amount_cents,-1000000000,1000000000);need(amount!==0,'Nollamaksu ei ole sallittu');
   const booking=date(raw.booking_date),value=date(raw.value_date);need(booking===value&&booking<=day&&booking>=date(policy.transition_date),'Kirjaus- ja arvopäivä tai vanha/tuleva tapahtuma vaatii erilliskäsittelyn');
   const source=raw.source??'SYNTHETIC';need(['SYNTHETIC','BANK_TEST'].includes(source),'Vain synteettinen pankkitapahtuma sallitaan');
   const account=synthetic(raw.external_account_key);need(!!chart.bankMap[account]&&Object.prototype.hasOwnProperty.call(chart.bankMap,account),'Pankkitili on vahvistettava TEST-tilikartalta');
   const rev=raw.reverses_payment_id==null?null:str(raw.reverses_payment_id),refund=raw.refunds_credit_id==null?null:str(raw.refunds_credit_id);
   need(amount>0?!rev&&!refund:!!rev!==!!refund,'Negatiivinen tapahtuma vaatii täsmällisen peruutus- tai palautuslähteen');
   return {source,external_account_key:account,external_transaction_id:synthetic(raw.external_transaction_id),amount_cents:amount,booking_date:booking,value_date:value,reference:raw.reference==null||raw.reference===''?null:synthetic(raw.reference),evidence_id:synthetic(raw.evidence_id),evidence_sha256:digest(raw.evidence_sha256),reverses_payment_id:rev,refunds_credit_id:refund};
 }
 function creditSource(raw,day,policy,rate=2550){
   keys(raw,['document_number','evidence_id','evidence_sha256','issue_date','gross_cents','vat_cents','allocation']);
   const gross=int(raw.gross_cents,1),vat=int(raw.vat_cents),issue=date(raw.issue_date);need((rate===0?vat===0:vat>0)&&vat<gross&&Math.floor(((gross-vat)*rate+5000)/10000)===vat,'Hyvityksen ALV ei vastaa alkuperäistä verokantaa');
   need(issue>=date(policy.transition_date)&&issue<=day,'Hyvityspäivä ei ole hyväksytty TEST-ajalla');
   let allocation=null;if(raw.allocation!=null){keys(raw.allocation,['pending','paid']);allocation={};for(const [k,v] of Object.entries(raw.allocation)){keys(v,['gross_cents','vat_cents']);allocation[k]={gross_cents:int(v.gross_cents),vat_cents:int(v.vat_cents)};}}
   return {document_number:synthetic(raw.document_number),evidence_id:synthetic(raw.evidence_id),evidence_sha256:digest(raw.evidence_sha256),issue_date:issue,gross_cents:gross,vat_cents:vat,allocation};
 }
 const lookup=(t,id)=>{const a=t.CashVatPurchases.find(x=>x.purchase_id===id);if(!a)fail('TEST-osto puuttuu','NOT_FOUND');return a;};
 const naturalBank=(a,b)=>a.source===b.source&&a.external_account_key===b.external_account_key&&a.external_transaction_id===b.external_transaction_id;
 function validateSource(e,row,policy,day){
   const source=purchaseSource(row.source_json,day,policy);
   need(row.source_hash===e.hash(canonical(source))&&row.status==='APPROVED_TEST'&&['supplier_key','document_number','evidence_id','evidence_sha256','invoice_date','performance_date','gross_cents','vat_cents'].every(k=>row[k]===source[k]),'Ostotositteen muuttumaton lähde ei täsmää');
   str(row.review_reason,500);str(row.approved_by);str(row.approved_at);return source;
 }
 function validateEvent(e,row,policy,day,chart,purchase){
   const s=row.event_type==='CREDIT'?creditSource(row.source_json,day,policy,purchase.source_json.vat_bps):paymentSource(row.source_json,day,policy,chart);
   const fields=row.event_type==='CREDIT'?['evidence_id','evidence_sha256']:['source','external_account_key','external_transaction_id','evidence_id','evidence_sha256'];
   need(row.source_hash===e.hash(canonical(s))&&row.status==='APPROVED_TEST'&&fields.every(k=>row[k]===s[k]),'Oston tapahtumalähteen tarkiste ei täsmää');
   const eventType=row.event_type==='CREDIT'?'CREDIT':s.amount_cents>0?'PAYMENT':s.reverses_payment_id?'REVERSAL':'REFUND';
   need(row.event_type===eventType&&row.event_date===(s.issue_date||s.booking_date)&&row.gross_cents===(s.gross_cents??Math.abs(s.amount_cents))&&
     (row.reverses_event_id??null)===(s.reverses_payment_id??null)&&(row.refunds_credit_id??null)===(s.refunds_credit_id??null),'Ostotapahtuman lähde ja päivä eivät täsmää');
   str(row.review_reason,500);str(row.approved_by);str(row.approved_at);return s;
 }
 function project(t,e,purchase,policy,chart,asOf,day){
   const s=validateSource(e,purchase,policy,day);
   const entries=t.CashVatPurchaseEvents.filter(x=>x.purchase_id===purchase.purchase_id).sort((a,b)=>a.sequence_no-b.sequence_no);
   need(entries.every((r,n)=>r.sequence_no===n&&(!n||r.event_date>=entries[n-1].event_date)),'Ostotapahtumien järjestys ei täsmää');
   const events=entries.map(r=>{
     const x=validateEvent(e,r,policy,day,chart,purchase);return {event_id:r.event_id,type:r.event_type,date:r.event_date,sequence:r.sequence_no,gross_cents:r.gross_cents,
       evidence_id:r.evidence_id,approved:true,reason:r.review_reason,...(r.event_type==='CREDIT'?{vat_cents:x.vat_cents,...(x.allocation?{allocation:x.allocation}:{})}:{payment_id:r.event_id,reference:x.reference??null}),
       ...(r.reverses_event_id?{reverses_event_id:r.reverses_event_id}:{}),...(r.refunds_credit_id?{credit_event_id:r.refunds_credit_id}:{})};
   });
   const projection=BillingCashVat_.preview(policy,{source_id:purchase.purchase_id,kind:'PURCHASE',currency:s.currency,domestic:s.domestic,ordinary:s.ordinary,fully_deductible:s.fully_deductible,tax_code:s.tax_code,vat_bps:s.vat_bps,performance_date:s.performance_date,gross_cents:s.gross_cents,vat_cents:s.vat_cents,transition:'POST_CUTOVER'},events,asOf);
   return {projection,entries};
 }
 function proposals(t,e,purchase,policy,chart,asOf,day){
   const {projection,entries}=project(t,e,purchase,policy,chart,asOf,day);
   // The disposable browser practice chart can select a distinct expense account
   // per purchase. Never modify the original document or a posted fingerprint.
   let expense=chart.accounts.expense;
   if(policy.journal_chart_id==='TEST-PRACTICE'&&policy.practice_expense_by_purchase?.[purchase.purchase_id]){
     expense=policy.practice_expense_by_purchase[purchase.purchase_id];
     need(/^TEST-KULU-(?:[A-Z]+|OMA-[0-9]{3})$/.test(expense)&&policy.journal_chart_accounts.some(a=>a.code===expense&&a.active!==false)&&
       ![...Object.values(chart.accounts),...Object.values(chart.bankMap),...Object.values(policy.journal_accounts||{})].includes(expense),'Virheellinen harjoituksen kulutili');
   }
   const line=(role,d,c,account_code=role==='expense'?expense:chart.accounts[role])=>{int(d);int(c);need(typeof account_code==='string'&&((d===0)!==(c===0)),'Virheellinen TEST-ostovienti');return {role,account_code,debit_cents:d,credit_cents:c};};
   const transfer=delta=>delta>0?[line('deductible_input_vat',delta,0),line('deferred_input_vat',0,delta)]:delta<0?[line('deferred_input_vat',-delta,0),line('deductible_input_vat',0,-delta)]:[];
   const build=(id,type,dt,hash,lines,state)=>{
     const d=lines.reduce((n,l)=>safe(n+l.debit_cents),0),c=lines.reduce((n,l)=>safe(n+l.credit_cents),0);need(d===c&&d>0,'TEST-ostovienti ei täsmää');
     const p={schema_version:1,test_only:true,status:'PROPOSED',approval_required:true,source_key:'cash-purchase:'+purchase.purchase_id+':'+id,purchase_id:purchase.purchase_id,
       source_hash:purchase.source_hash,event_id:id,entry_type:type,source_event_hash:hash,chart_id:chart.chart_id,accounting_date:dt,vat_period_id:dt.slice(0,7),
       recognized_vat_delta_cents:state.recognized_vat_delta_cents,deferred_vat_after_cents:state.deferred_vat_after_cents,reportable_vat_after_cents:state.reportable_vat_after_cents,
       lines,total_debit_cents:d,total_credit_cents:c};return {...p,fingerprint:e.hash(canonical(p))};
   };
   const out=[build('ACCRUAL','ACCRUAL',purchase.invoice_date,purchase.source_hash,projection.accrual_proposal.map(l=>line(l.role,l.debit_cents,l.credit_cents)),{recognized_vat_delta_cents:0,deferred_vat_after_cents:purchase.vat_cents,reportable_vat_after_cents:0})];
   for(const ev of projection.events){
     const r=entries.find(x=>x.event_id===ev.event_id),d=ev.recognized_vat_delta_cents,g=ev.gross_cents;
     need(!!r,'Ostotapahtuman lähde puuttuu');let lines;
     if(ev.type==='PAYMENT')lines=[line('payables',g,0),line('bank',0,g,chart.bankMap[r.external_account_key]),...transfer(d)];
     else if(ev.type==='REVERSAL')lines=[line('bank',g,0,chart.bankMap[r.external_account_key]),line('payables',0,g),...transfer(d)];
     else if(ev.type==='CREDIT'){const deferred=ev.deferred_credit_vat_cents||0,reported=-d,net=g-deferred-reported;need(reported>=0&&net>=0,'Hyvityksen erittely ei täsmää');lines=[line('payables',g,0),...(net?[line('expense',0,net)]:[]),...(deferred?[line('deferred_input_vat',0,deferred)]:[]),...(reported?[line('deductible_input_vat',0,reported)]:[])];}
     else if(ev.type==='REFUND')lines=[line('bank',g,0,chart.bankMap[r.external_account_key]),line('payables',0,g)];
     else fail('Oston poikkeustapahtuma vaatii erilliskäsittelyn');
     out.push(build(r.event_id,r.event_type,r.event_date,r.source_hash,lines,ev));
   }
   return {projection,proposals:out};
 }
 const balance=(rows,role)=>rows.flatMap(r=>r.proposal_json.lines).filter(l=>l.role===role).reduce((n,l)=>safe(n+l.debit_cents-l.credit_cents),0);
 function postedRows(t,purchase,proposals){
   const rows=t.CashVatPurchaseEntries.filter(r=>r.purchase_id===purchase.purchase_id);
   need(rows.length<=proposals.length,'Aiempi TEST-kirjaus puuttuu esikatselusta');
   for(let n=0;n<rows.length;n++){const q=proposals[n],r=rows[n];if(r.status!=='POSTED_TEST'||r.source_key!==q.source_key||r.fingerprint!==q.fingerprint||canonical(r.proposal_json)!==canonical(q))fail('Aiemman TEST-ostokirjauksen lähde tai järjestys on muuttunut','CONFLICT');}
   if(rows.length){const last=rows.at(-1).proposal_json;need(balance(rows,'deductible_input_vat')===last.reportable_vat_after_cents&&balance(rows,'deferred_input_vat')===last.deferred_vat_after_cents,'Kirjatut osto-ALV-saldot eivät täsmää');}
   return rows;
 }
 function serve(req,e){
   const rid=req?.request_id??null;
   try{
     need(req?.api_version===1&&routes.includes(req.method)&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rid)&&req.params&&JSON.stringify(req).length<=250000);
     if(!e.actor)fail('Kirjaudu Google-tilillä','AUTH_REQUIRED');
     const m=req.method,p=req.params,actor=e.actor.toLowerCase();if(e.mode!=='TEST'||actor!==e.owner)fail('Vain omistajan luvitettu TEST-osto','NOT_READY');
     const now=e.now(),day=e.today(),hash=e.hash(canonical(p));
     const data=e.lock(()=>{
       const t=e.load();if(!enabled(t,e.mode,e.owner,actor))fail('Vain omistajan luvitettu TEST-osto','NOT_READY');
       if(!t.BillingAccess.some(g=>g.identity.toLowerCase()===actor&&g.status==='ACTIVE'&&g.role==='accountant'&&g.scope_json?.all_accounts===true))fail('Ei kirjanpito-oikeutta','FORBIDDEN');
       const policy=settings(t,'accounting_cash_policy_v1'),chart=active(policy),old=t.Operations.find(x=>x.request_id===rid);
       if(old){if(old.method!==m||old.actor_id!==actor||old.payload_hash!==hash)fail('Pyyntötunniste on jo käytössä','CONFLICT');if(old.state==='COMMITTED')return copy(old.result_json);fail('Tarkista operaation tila','UNKNOWN_OUTCOME');}
       const commit=(entity,result,action)=>{need(writes.includes(m)&&JSON.stringify(result).length<=48000,'TEST-operaation tulos liian suuri');
         t.Operations.push({request_id:rid,actor_id:actor,method:m,payload_hash:hash,state:'COMMITTED',entity_id:entity,reserved_number:null,result_json:copy(result),created_at:now,updated_at:now});
         t.AuditLog.push({event_id:e.uuid(),occurred_at:now,actor_id:actor,request_id:rid,entity_type:'purchase_test',entity_id:entity,action,previous_version:null,next_version:null,reason_code:'OWNER_REVIEWED_TEST',payload_hash:hash});
         e.commit(t);return copy(result);};
       const review=()=>{need(p.confirm_review===true,'Omistajan TEST-tarkastus puuttuu');return str(p.review_reason,500);};
       if(m==='accounting.cashVatPurchaseList'){
         keys(p,['limit','cursor']);const limit=int(p.limit??30,1,100),sorted=[...t.CashVatPurchases].sort((a,b)=>a.invoice_date.localeCompare(b.invoice_date)||a.purchase_id.localeCompare(b.purchase_id));let start=0;
         if(p.cursor!=null){start=sorted.findIndex(x=>x.purchase_id===p.cursor)+1;need(start>0,'TEST-ostosivun tunniste ei täsmää');}
         const rows=sorted.slice(start,start+limit);for(const r of rows)validateSource(e,r,policy,day);
         return {test_only:true,purchases:copy(rows),next_cursor:start+limit<sorted.length?rows.at(-1).purchase_id:null};
       }
       if(m==='accounting.recordCashVatPurchase'){
         keys(p,['source','confirm_review','review_reason']);const reason=review(),source=purchaseSource(p.source,day,policy),source_hash=e.hash(canonical(source));
         const dup=t.CashVatPurchases.find(x=>x.supplier_key===source.supplier_key&&x.document_number===source.document_number);
         if(dup){validateSource(e,dup,policy,day);if(dup.source_hash!==source_hash)fail('Sama ostolasku, eri sisältö','CONFLICT');if(typeof BillingPurchaseIntake_!=='undefined')BillingPurchaseIntake_.linkPurchase(t,e,source,dup,day);return commit(dup.purchase_id,{purchase:dup,duplicate:true},'DUPLICATE_PURCHASE');}
         need(!t.CashVatPurchases.some(x=>x.evidence_id===source.evidence_id||x.evidence_sha256===source.evidence_sha256)&&!t.CashVatPurchaseEvents.some(x=>x.event_type==='CREDIT'&&(x.evidence_id===source.evidence_id||x.evidence_sha256===source.evidence_sha256)),'Sama ostotosite on jo tallennettu');
         const purchase={purchase_id:e.uuid(),supplier_key:source.supplier_key,document_number:source.document_number,evidence_id:source.evidence_id,evidence_sha256:source.evidence_sha256,invoice_date:source.invoice_date,performance_date:source.performance_date,gross_cents:source.gross_cents,vat_cents:source.vat_cents,source_hash,source_json:source,status:'APPROVED_TEST',approved_by:actor,approved_at:now,review_reason:reason};
         t.CashVatPurchases.push(purchase);if(typeof BillingPurchaseIntake_!=='undefined')BillingPurchaseIntake_.linkPurchase(t,e,source,purchase,day);return commit(purchase.purchase_id,{purchase,duplicate:false},'RECORD_PURCHASE');
       }
       const purchase=lookup(t,str(p.purchase_id));validateSource(e,purchase,policy,day);
       if(m==='accounting.recordCashVatPurchasePayment'||m==='accounting.recordCashVatPurchaseCredit'){
         const credit=m==='accounting.recordCashVatPurchaseCredit';keys(p,['purchase_id',credit?'credit':'payment','confirm_review','review_reason']);
         const reason=review(),s=credit?creditSource(p.credit,day,policy,purchase.source_json.vat_bps):paymentSource(p.payment,day,policy,chart),source_hash=e.hash(canonical(s));
         const evs=t.CashVatPurchaseEvents.filter(x=>x.purchase_id===purchase.purchase_id),type=credit?'CREDIT':s.amount_cents>0?'PAYMENT':s.reverses_payment_id?'REVERSAL':'REFUND',event_date=s.issue_date||s.booking_date;
         const dup=credit?evs.find(x=>x.event_type==='CREDIT'&&x.source_json.document_number===s.document_number):t.CashVatPurchaseEvents.find(x=>naturalBank(x,s));
         if(dup){validateEvent(e,dup,policy,day,chart,lookup(t,dup.purchase_id));if(dup.purchase_id!==purchase.purchase_id||dup.source_hash!==source_hash)fail('Sama tapahtumatunnus, eri sisältö tai ostolasku','CONFLICT');return commit(purchase.purchase_id,{event:dup,duplicate:true},'DUPLICATE_PURCHASE_EVENT');}
         if(credit){
           need(!t.CashVatPurchases.some(x=>x.evidence_id===s.evidence_id||x.evidence_sha256===s.evidence_sha256||x.supplier_key===purchase.supplier_key&&x.document_number===s.document_number)&&
             !t.CashVatPurchaseEvents.some(x=>x.event_type==='CREDIT'&&(x.evidence_id===s.evidence_id||x.evidence_sha256===s.evidence_sha256||lookup(t,x.purchase_id).supplier_key===purchase.supplier_key&&x.source_json.document_number===s.document_number)),'Sama hyvitystositteeseen liittyvä lähde on jo tallennettu');
         }else{
           if(typeof BillingPurchaseIntake_!=='undefined')BillingPurchaseIntake_.guardPayment(t,purchase,s);
           need(!(t.CashVatOpeningSettlements||[]).some(x=>typeof BillingCashVatOpening_!=='undefined'&&BillingCashVatOpening_.bankKey(x,s))&&!t.Payments.some(x=>naturalBank(x,s))&&!(t.CashVatExceptionEvidence||[]).some(x=>naturalBank(x,s)),'Pankkitapahtuma on jo käytetty toiseen kirjaukseen');
         }
         if(s.reverses_payment_id){const orig=evs.find(x=>x.event_id===s.reverses_payment_id);need(orig?.event_type==='PAYMENT'&&orig.gross_cents===-s.amount_cents&&orig.external_account_key===s.external_account_key&&!evs.some(x=>x.reverses_event_id===orig.event_id),'Peruutuksen on vastattava alkuperäistä ostomaksua täsmälleen');}
         if(s.refunds_credit_id){const orig=evs.find(x=>x.event_id===s.refunds_credit_id);need(orig?.event_type==='CREDIT','Palautus vaatii alkuperäisen hyvityslähteen');}
         need(evs.every(x=>x.event_date<=event_date),'Aiemman päivän tapahtuma vaatii erillisen tarkistuksen');
         const r={event_id:e.uuid(),purchase_id:purchase.purchase_id,event_type:type,event_date,sequence_no:evs.length,gross_cents:s.gross_cents??Math.abs(s.amount_cents),source:s.source??null,
           external_account_key:s.external_account_key??null,external_transaction_id:s.external_transaction_id??null,evidence_id:s.evidence_id,evidence_sha256:s.evidence_sha256,reverses_event_id:s.reverses_payment_id??null,refunds_credit_id:s.refunds_credit_id??null,
           source_hash,source_json:s,status:'APPROVED_TEST',approved_by:actor,approved_at:now,review_reason:reason};
         t.CashVatPurchaseEvents.push(r);const q=proposals(t,e,purchase,policy,chart,day,day);postedRows(t,purchase,q.proposals);
         return commit(purchase.purchase_id,{event:r,duplicate:false},'RECORD_PURCHASE_EVENT');
       }
       const approve=m==='accounting.approveCashVatPurchaseEvent';keys(p,['purchase_id','as_of',...(approve?['source_key','fingerprint','confirm_post','review_reason']:[])]);
       const asOf=date(p.as_of??day);need(asOf<=day,'Tulevaa tapahtumaa ei voi kirjata');
       const result=proposals(t,e,purchase,policy,chart,asOf,day),qs=result.proposals,rows=postedRows(t,purchase,qs);
       const openingPosted=()=>policy.opening_register_required!==true||(typeof BillingCashVatOpening_!=='undefined'&&BillingCashVatOpening_.enabled(t,e.mode,e.owner,actor)&&BillingCashVatOpening_.hasVerifiedOpening(t,e,policy,day));
       const open=q=>openingPosted()&&chart.periods.some(x=>x.period_id===q.vat_period_id&&x.status==='OPEN')&&(q.accounting_date.slice(0,4)===String(policy.eligibility_year)||policy.journal_cross_year_reviewed?.includes(q.accounting_date.slice(0,4))===true);
       if(m==='accounting.cashVatPurchaseProposals')return {test_only:true,purchase_id:purchase.purchase_id,as_of:asOf,projection:result.projection,proposals:qs.map((q,n)=>({...q,status:n<rows.length?'POSTED_TEST':'PROPOSED',review_required:n>=rows.length,can_approve:n===rows.length&&open(q)}))};
       if(m==='accounting.cashVatPurchaseJournal'){
         const ids=[...new Set(rows.map(r=>r.vat_period_id))].sort();
         return {test_only:true,scope:'POSTED_TEST_CASH_PURCHASES_ONLY',official_vat_return:false,purchase_id:purchase.purchase_id,as_of:asOf,entries:copy(rows),
           deductible_input_vat_cents:balance(rows,'deductible_input_vat'),deferred_input_vat_cents:balance(rows,'deferred_input_vat'),expense_net_debit_cents:balance(rows,'expense'),payables_net_credit_cents:-balance(rows,'payables'),bank_net_debit_cents:balance(rows,'bank'),
           periods:ids.map(period_id=>({period_id,deductible_input_vat_cents:balance(rows.filter(r=>r.vat_period_id===period_id),'deductible_input_vat')}))};
       }
       need(approve&&p.confirm_post===true,'Kirjanpitäjän TEST-hyväksyntä puuttuu');
       const reason=str(p.review_reason,500),q=qs.find(x=>x.source_key===p.source_key);if(!q||q.fingerprint!==p.fingerprint)fail('Tiliöintiehdotus on muuttunut','CONFLICT');
       const existing=rows.find(x=>x.source_key===q.source_key);if(existing)return commit(purchase.purchase_id,{journal:existing,duplicate:true},'DUPLICATE_PURCHASE_ENTRY');
       need(qs[rows.length]===q&&open(q),'Kirjaa ensin aiemmat tapahtumat avoimelle TEST-kaudelle');
       const row={entry_id:e.uuid(),source_key:q.source_key,purchase_id:purchase.purchase_id,event_id:q.event_id,source_hash:q.source_hash,entry_type:q.entry_type,accounting_date:q.accounting_date,vat_period_id:q.vat_period_id,status:'POSTED_TEST',fingerprint:q.fingerprint,proposal_json:q,approved_by:actor,approved_at:now,review_reason:reason,total_debit_cents:q.total_debit_cents,total_credit_cents:q.total_credit_cents};
       t.CashVatPurchaseEntries.push(row);postedRows(t,purchase,qs);
       return commit(purchase.purchase_id,{journal:row,duplicate:false},'POST_PURCHASE_TEST');
     });
     return {ok:true,data,request_id:rid,api_version:1};
   }catch(e){return {ok:false,error:{code:e.billingCode||'INTERNAL',message:e.billingCode?e.message:'TEST-ostopalvelun virhe',field_errors:[],retryable:!!e.retryable},request_id:rid,api_version:1};}
 }
 return {routes,writes,enabled,serve,monthlyProposals:(t,e,purchase,policy,asOf,day)=>proposals(t,e,purchase,policy,active(policy),asOf,day).proposals};
})();

// Synthetic TEST intake is separate from VAT posting. Immutable documents and evidence
// converge on reviewed legal supplier identity + document number; no actual uploads.
const BillingPurchaseIntake_=(()=>{
 const routes=['accounting.purchaseIntakeList','accounting.purchaseIntakeGet','accounting.recordPurchaseIntake','accounting.matchPurchaseIntakeBank'];
 const writes=routes.slice(2);
 const fail=(m,code='VALIDATION')=>{throw Object.assign(Error(m),{billingCode:code});};
 const need=(c,m='Virheellinen TEST-ostotosite')=>{if(!c)fail(m);};
 const copy=x=>JSON.parse(JSON.stringify(x)),canonical=x=>BillingCore_.canonical(x);
 const obj=(p,keys)=>need(p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).every(k=>keys.includes(k)),'Tuntematon TEST-kenttä');
 const str=(v,max=160)=>{need(typeof v==='string'&&v.trim().length>0&&v.length<=max,'TEST-tunniste tai perustelu puuttuu');return v.trim();};
 const synthetic=v=>{v=str(v);need(/^SYNTHETIC-[A-Z0-9._:-]+$/i.test(v),'Vain synteettinen TEST-lähdetunniste sallitaan');return v.toUpperCase();};
 const hashValue=v=>{need(typeof v==='string'&&/^[a-f0-9]{64}$/.test(v),'TEST-todisteen SHA-256 puuttuu');return v;};
 const int=(v,min=0,max=1000000000)=>{need(Number.isSafeInteger(v)&&v>=min&&v<=max,'Virheellinen senttimäärä');return v;};
 const date=v=>{need(typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v),'Virheellinen päivä');const d=new Date(v+'T00:00:00Z');need(!isNaN(d)&&d.toISOString().slice(0,10)===v,'Virheellinen päivä');return v;};
 const getSetting=(t,k)=>t.Settings.find(x=>x.key===k)?.value_json;
 const enabled=(t,mode,owner,actor)=>mode==='TEST'&&!!owner&&owner===actor&&getSetting(t,'environment')==='TEST'&&getSetting(t,'delivery_enabled')===false&&getSetting(t,'purchase_intake_v1')?.test_enabled===true&&['CashPurchaseIntake','CashPurchaseIntakeEvidence','CashPurchaseIntakeBank'].every(k=>Array.isArray(t[k]));
 const profile=(raw,day)=>{
   obj(raw,['supplier_legal_key','supplier_country','supplier_identity_verified','document_number','document_kind','document_date','performance_date','currency','gross_cents','supplier_vat_cents','reverse_charge','deduction','ordinary','tax_lines']);
   need(raw.supplier_identity_verified===true,'Toimittajan oikeushenkilön tunnistus tarkistettava');
   const country=str(raw.supplier_country,2).toUpperCase(),currency=str(raw.currency,3).toUpperCase();need(/^[A-Z]{2}$/.test(country)&&/^[A-Z]{3}$/.test(currency),'Maa tai valuutta virheellinen');
   need(['INVOICE','RECEIPT','CREDIT'].includes(raw.document_kind)&&['FULL','PARTIAL','NONE','UNKNOWN'].includes(raw.deduction)&&typeof raw.reverse_charge==='boolean'&&typeof raw.ordinary==='boolean','Tarkista tositelaji ja verokäsittely');
   const document_date=date(raw.document_date),performance_date=raw.performance_date==null?null:date(raw.performance_date);need(document_date<=day&&(!performance_date||performance_date<=day),'Tuleva TEST-tosite ei ole sallittu');
   const gross=int(raw.gross_cents,1),vat=int(raw.supplier_vat_cents);need(vat<=gross,'Toimittajan ALV ei täsmää');
   need(Array.isArray(raw.tax_lines)&&raw.tax_lines.length>0&&raw.tax_lines.length<=30,'Tarvitaan toimittajan tositteen erittely');
   const lines=raw.tax_lines.map(x=>{obj(x,['gross_cents','supplier_vat_cents','vat_bps']);const g=int(x.gross_cents,1),v=int(x.supplier_vat_cents),bps=x.vat_bps==null?null:int(x.vat_bps,0,10000);need(v<=g,'Tositteen erittely ei täsmää');return {gross_cents:g,supplier_vat_cents:v,vat_bps:bps};}).sort((a,b)=>a.gross_cents-b.gross_cents||a.supplier_vat_cents-b.supplier_vat_cents||(a.vat_bps??-1)-(b.vat_bps??-1));
   need(lines.reduce((n,x)=>n+x.gross_cents,0)===gross&&lines.reduce((n,x)=>n+x.supplier_vat_cents,0)===vat,'Tositteen erittelyn summat eivät täsmää');
   return {supplier_legal_key:synthetic(raw.supplier_legal_key),supplier_country:country,supplier_identity_verified:true,document_number:synthetic(raw.document_number),document_kind:raw.document_kind,document_date,performance_date,currency,gross_cents:gross,supplier_vat_cents:vat,reverse_charge:raw.reverse_charge,deduction:raw.deduction,ordinary:raw.ordinary,tax_lines:lines};
 };
 const reasons=(s,policy)=>{
   const codes=[];
   if(s.supplier_country!=='FI')codes.push('FOREIGN_SUPPLIER');
   if(s.reverse_charge)codes.push('REVERSE_CHARGE_REVIEW');
   if(s.currency!=='EUR')codes.push('FOREIGN_CURRENCY_REVIEW');
   if(s.deduction!=='FULL')codes.push('DEDUCTION_REVIEW');
   if(!s.ordinary)codes.push('NON_ORDINARY_TAX_REVIEW');
   if(s.document_kind==='CREDIT')codes.push('CREDIT_LINK_REVIEW');
   if(new Set(s.tax_lines.map(x=>x.vat_bps)).size>1)codes.push('MULTI_RATE_REVIEW');
   if(policy?.journal_chart_id==='TEST-PRACTICE'){
     const rate=s.tax_lines[0].vat_bps;
     if(s.tax_lines.some(x=>!BillingCashVat_.practiceTaxCode(policy,x.vat_bps)||(x.vat_bps===0?x.supplier_vat_cents!==0:x.supplier_vat_cents===0)))codes.push('SUPPLIER_VAT_REVIEW');
     if(s.tax_lines.some(x=>Math.floor(((x.gross_cents-x.supplier_vat_cents)*x.vat_bps+5000)/10000)!==x.supplier_vat_cents)||Math.floor(((s.gross_cents-s.supplier_vat_cents)*rate+5000)/10000)!==s.supplier_vat_cents)codes.push('VAT_ARITHMETIC_REVIEW');
   }else{
     if(s.supplier_vat_cents===0||s.tax_lines.some(x=>x.vat_bps!==2550||x.supplier_vat_cents===0))codes.push('SUPPLIER_VAT_REVIEW');
     if(s.tax_lines.some(x=>x.vat_bps===2550&&Math.floor(((x.gross_cents-x.supplier_vat_cents)*2550+5000)/10000)!==x.supplier_vat_cents)||Math.floor(((s.gross_cents-s.supplier_vat_cents)*2550+5000)/10000)!==s.supplier_vat_cents)codes.push('VAT_ARITHMETIC_REVIEW');
   }
   if(!s.performance_date||s.performance_date!==s.document_date)codes.push('PERFORMANCE_DATE_REVIEW');
   return codes;
 };
 const evidence=raw=>{
   obj(raw,['channel','evidence_id','evidence_sha256','override_reason']);need(['ORIGINAL','FORWARDED','REVIEWED_OVERRIDE'].includes(raw.channel),'Tarkista lähdekanava');
   const id=synthetic(raw.evidence_id),sha=raw.evidence_sha256==null?null:hashValue(raw.evidence_sha256);
   const override=raw.channel==='REVIEWED_OVERRIDE'?str(raw.override_reason,500):null;
   need(raw.channel==='REVIEWED_OVERRIDE'?!sha:!!sha,'Alkuperäinen tai välitetty liite vaatii SHA-256:n; poikkeus on perusteltava');
   need(raw.channel==='REVIEWED_OVERRIDE'||raw.override_reason==null,'Perusteltu poikkeus käyttää omaa kanavaa');
   return {channel:raw.channel,evidence_id:id,evidence_sha256:sha,override_reason:override};
 };
 const bankEvidence=(raw,day)=>{
   obj(raw,['source','external_account_key','external_transaction_id','amount_cents','booking_date','value_date','reference','evidence_id','evidence_sha256']);
   need(['SYNTHETIC','BANK_TEST'].includes(raw.source),'Vain synteettinen pankkitapahtuma');
   const booking=date(raw.booking_date),value=date(raw.value_date);need(booking===value&&booking<=day,'Pankkipäivä vaatii erilliskäsittelyn');
   return {source:raw.source,external_account_key:synthetic(raw.external_account_key),external_transaction_id:synthetic(raw.external_transaction_id),amount_cents:int(raw.amount_cents,1),booking_date:booking,value_date:value,reference:raw.reference==null?null:synthetic(raw.reference),evidence_id:synthetic(raw.evidence_id),evidence_sha256:hashValue(raw.evidence_sha256)};
 };
 const bankKey=(a,b)=>a.external_account_key?.toUpperCase()===b.external_account_key?.toUpperCase()&&a.external_transaction_id?.toUpperCase()===b.external_transaction_id?.toUpperCase();
 const sameDoc=(a,b)=>a.supplier_legal_key?.toUpperCase()===(b.supplier_key??b.supplier_legal_key)?.toUpperCase()&&a.document_number?.toUpperCase()===b.document_number?.toUpperCase();
 const sameAP=(s,p)=>sameDoc(s,p)&&s.document_kind===p.document_kind&&s.document_date===p.invoice_date&&s.performance_date===p.performance_date&&s.currency===p.currency&&s.gross_cents===p.gross_cents&&s.supplier_vat_cents===p.vat_cents&&s.tax_lines.every(l=>l.vat_bps===p.vat_bps);
 const status=(t,r)=>{if(r.tax_review_reason_codes_json.length)return 'QUARANTINED';if(!t.CashPurchaseIntakeEvidence.some(x=>x.intake_id===r.intake_id&&x.channel==='ORIGINAL'))return 'DOMESTIC_REVIEW';return r.purchase_id?'LINKED_AP_TEST':'READY_FOR_AP_TEST';};
 const lookup=(t,id)=>{const r=t.CashPurchaseIntake.find(x=>x.intake_id===id);if(!r)fail('TEST-ostotosite puuttuu','NOT_FOUND');return r;};
 function validate(t,e,r,day){
   const s=profile(r.source_json,day);need(e.hash(canonical(s))===r.source_hash&&sameDoc(r,s)&&r.document_date===s.document_date&&r.document_kind===s.document_kind,'TEST-ostotositteen muuttumaton lähde ei täsmää');
   const codes=reasons(s,getSetting(t,'accounting_cash_policy_v1'));need(canonical(codes)===canonical(r.tax_review_reason_codes_json)&&r.review_status===status(t,r),'TEST-ostotositteen verotarkistus ei täsmää');
   if(r.purchase_id){const p=(t.CashVatPurchases||[]).find(x=>x.purchase_id===r.purchase_id);need(r.review_status==='LINKED_AP_TEST'&&p&&sameAP(s,p.source_json),'TEST-ostokirjauksen linkki ei täsmää');}
   for(const v of t.CashPurchaseIntakeEvidence.filter(x=>x.intake_id===r.intake_id)){const x=evidence(v.evidence_json);need(v.source_hash===e.hash(canonical(x))&&x.channel===v.channel&&x.evidence_id===v.evidence_id&&x.evidence_sha256===v.evidence_sha256,'TEST-liitteen lähde ei täsmää');}
   for(const v of t.CashPurchaseIntakeBank.filter(x=>x.intake_id===r.intake_id)){const x=bankEvidence(v.evidence_json,day);need(v.source_hash===e.hash(canonical(x))&&bankKey(v,x)&&x.source===v.source&&x.evidence_id===v.evidence_id&&x.evidence_sha256===v.evidence_sha256&&x.amount_cents===v.amount_cents&&x.booking_date===v.booking_date,'TEST-pankkitodisteen lähde ei täsmää');}
 }
 // Existing narrow AP engine remains compatible with its independent TEST rehearsals;
 // a staged identity, once present, must pass intake review before AP can use it.
 function linkPurchase(t,e,source,purchase,day){
   if(!Array.isArray(t.CashPurchaseIntake))return;
   const r=t.CashPurchaseIntake.find(x=>sameDoc(x,source));if(!r)return;
   validate(t,e,r,day);
   need(r.review_status==='READY_FOR_AP_TEST'||r.review_status==='LINKED_AP_TEST','Ostotosite on manuaalisessa verotarkistuksessa');
   need(sameAP(r.source_json,source)&&(!r.purchase_id||r.purchase_id===purchase.purchase_id),'Ostotositteen tiliöinnin lähde ei täsmää');
   need(t.CashPurchaseIntakeEvidence.some(x=>x.intake_id===r.intake_id&&x.channel==='ORIGINAL'&&x.evidence_sha256===source.evidence_sha256),'Tiliöinti tarvitsee tarkistetun alkuperäisen liitteen');
   r.purchase_id=purchase.purchase_id;r.review_status='LINKED_AP_TEST';
 }
 function guardPayment(t,purchase,s){
   const b=(t.CashPurchaseIntakeBank||[]).find(x=>bankKey(x,s));if(!b)return;
   const r=t.CashPurchaseIntake.find(x=>x.intake_id===b.intake_id);
   need(r?.purchase_id===purchase.purchase_id&&r.review_status==='LINKED_AP_TEST'&&b.source===s.source&&b.amount_cents===s.amount_cents&&b.booking_date===s.booking_date&&b.evidence_sha256===s.evidence_sha256,'Pankkitapahtuma on tarkistettu toiselle ostotositteelle tai eri lähteellä');
 }
 function serve(req,e){
   const rid=req?.request_id??null;
   try{
     need(req?.api_version===1&&routes.includes(req.method)&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rid)&&req.params&&JSON.stringify(req).length<=250000);
     if(!e.actor)fail('Kirjaudu Google-tilillä','AUTH_REQUIRED');
     const actor=e.actor.toLowerCase(),m=req.method,p=req.params;
     if(e.mode!=='TEST'||actor!==e.owner)fail('Vain omistajan luvitettu TEST-ostotosite','NOT_READY');
     const day=e.today(),now=e.now(),h=e.hash(canonical(p));
     const data=e.lock(()=>{
       const t=e.load();if(!enabled(t,e.mode,e.owner,actor))fail('Vain omistajan luvitettu TEST-ostotosite','NOT_READY');
       if(!t.BillingAccess.some(g=>g.identity.toLowerCase()===actor&&g.status==='ACTIVE'&&g.role==='accountant'&&g.scope_json?.all_accounts===true))fail('Ei kirjanpito-oikeutta','FORBIDDEN');
       const old=t.Operations.find(x=>x.request_id===rid);
       if(old){if(old.method!==m||old.actor_id!==actor||old.payload_hash!==h)fail('Pyyntötunniste on jo käytössä','CONFLICT');if(old.state==='COMMITTED')return copy(old.result_json);fail('Tarkista operaation tila','UNKNOWN_OUTCOME');}
       const commit=(entity,result,action)=>{need(writes.includes(m)&&JSON.stringify(result).length<=48000,'TEST-operaation tulos liian suuri');t.Operations.push({request_id:rid,actor_id:actor,method:m,payload_hash:h,state:'COMMITTED',entity_id:entity,reserved_number:null,result_json:copy(result),created_at:now,updated_at:now});t.AuditLog.push({event_id:e.uuid(),occurred_at:now,actor_id:actor,request_id:rid,entity_type:'purchase_intake_test',entity_id:entity,action,previous_version:null,next_version:null,reason_code:'OWNER_REVIEWED_TEST',payload_hash:h});e.commit(t);return copy(result);};
       const review=()=>{need(p.confirm_review===true,'Omistajan TEST-tarkastus puuttuu');return str(p.review_reason,500);};
       const detail=r=>{validate(t,e,r,day);return {test_only:true,intake:copy(r),evidence:copy(t.CashPurchaseIntakeEvidence.filter(x=>x.intake_id===r.intake_id)),bank_matches:copy(t.CashPurchaseIntakeBank.filter(x=>x.intake_id===r.intake_id)),official_vat_return:false};};
       if(m==='accounting.purchaseIntakeList'){
         obj(p,['limit','cursor']);const limit=int(p.limit??30,1,100),sorted=[...t.CashPurchaseIntake].sort((a,b)=>a.document_date.localeCompare(b.document_date)||a.intake_id.localeCompare(b.intake_id));let start=0;if(p.cursor!=null){start=sorted.findIndex(x=>x.intake_id===p.cursor)+1;need(start>0,'TEST-sivutunniste ei täsmää');}const rows=sorted.slice(start,start+limit);for(const r of rows)validate(t,e,r,day);return {test_only:true,items:copy(rows),next_cursor:start+limit<sorted.length?rows.at(-1).intake_id:null,official_vat_return:false};
       }
       if(m==='accounting.purchaseIntakeGet'){obj(p,['intake_id']);return detail(lookup(t,str(p.intake_id)));}
       if(m==='accounting.recordPurchaseIntake'){
         obj(p,['source','evidence','confirm_review','review_reason']);const reason=review(),s=profile(p.source,day),ev=evidence(p.evidence),sh=e.hash(canonical(s)),eh=e.hash(canonical(ev));
         let r=t.CashPurchaseIntake.find(x=>sameDoc(x,s));const duplicate=!!r;
         if(r){validate(t,e,r,day);if(r.source_hash!==sh)fail('Sama oikeushenkilö ja tositenumero, eri sisältö. Tarkista käsin.','CONFLICT');}
         else {r={intake_id:e.uuid(),supplier_legal_key:s.supplier_legal_key,document_number:s.document_number,document_date:s.document_date,document_kind:s.document_kind,source_hash:sh,source_json:s,review_status:'DOMESTIC_REVIEW',tax_review_reason_codes_json:reasons(s,getSetting(t,'accounting_cash_policy_v1')),purchase_id:null,recorded_by:actor,recorded_at:now,review_reason:reason};t.CashPurchaseIntake.push(r);}
         const prior=t.CashPurchaseIntakeEvidence.find(x=>x.evidence_id===ev.evidence_id);
         if(prior){if(prior.intake_id!==r.intake_id||prior.source_hash!==eh)fail('Sama liitetunniste, eri sisältö tai tositelähde','CONFLICT');return commit(r.intake_id,{test_only:true,intake:r,duplicate:true,evidence_duplicate:true},'DUPLICATE_INTAKE_EVIDENCE');}
         if(ev.evidence_sha256&&t.CashPurchaseIntakeEvidence.some(x=>x.intake_id!==r.intake_id&&x.evidence_sha256===ev.evidence_sha256))fail('Sama liite kuuluu toiseen ostotositteeseen','CONFLICT');
         t.CashPurchaseIntakeEvidence.push({evidence_row_id:e.uuid(),intake_id:r.intake_id,channel:ev.channel,evidence_id:ev.evidence_id,evidence_sha256:ev.evidence_sha256,source_hash:eh,evidence_json:ev,recorded_by:actor,recorded_at:now,review_reason:reason});
         r.review_status=status(t,r);
         const ap=(t.CashVatPurchases||[]).find(x=>sameDoc(r,x));
         if(ap&&r.review_status==='READY_FOR_AP_TEST'){need(sameAP(s,ap.source_json),'Aiemman TEST-oston tiedot eivät täsmää');linkPurchase(t,e,ap.source_json,ap,day);}
         if(ap&&r.review_status==='QUARANTINED')fail('Saman TEST-tositteen aiempi kotimaan kirjaus vaatii erillisen oikaisun','CONFLICT');
         validate(t,e,r,day);
         return commit(r.intake_id,{test_only:true,intake:r,duplicate,evidence_duplicate:false},duplicate?'ADD_INTAKE_EVIDENCE':'RECORD_INTAKE');
       }
       obj(p,['intake_id','bank','confirm_review','review_reason']);const reason=review(),r=lookup(t,str(p.intake_id)),s=bankEvidence(p.bank,day),sh=e.hash(canonical(s));validate(t,e,r,day);
       const prior=t.CashPurchaseIntakeBank.find(x=>bankKey(x,s));
       if(prior){if(prior.intake_id!==r.intake_id||prior.source_hash!==sh)fail('Sama pankkitapahtuma, eri tositelähde tai sisältö','CONFLICT');return commit(r.intake_id,{test_only:true,bank_match:prior,duplicate:true},'DUPLICATE_INTAKE_BANK');}
       need(r.source_json.currency==='EUR'&&r.document_kind!=='CREDIT'&&t.CashPurchaseIntakeBank.filter(x=>x.intake_id===r.intake_id).reduce((a,x)=>a+x.amount_cents,0)+s.amount_cents<=r.source_json.gross_cents,'Maksun kohdistus ylittää tositteen tai vaatii erilliskäsittelyn');
       need(!(t.CashVatOpeningSettlements||[]).some(x=>bankKey(x,s))&&!t.Payments.some(x=>bankKey(x,s))&&!(t.CashVatExceptionEvidence||[]).some(x=>bankKey(x,s)),'Sama pankkitapahtuma on toisessa tositelähteessä');
       const apEvent=(t.CashVatPurchaseEvents||[]).find(x=>bankKey(x,s));
       if(apEvent)need(r.purchase_id===apEvent.purchase_id&&apEvent.event_type==='PAYMENT'&&apEvent.gross_cents===s.amount_cents&&apEvent.source===s.source&&apEvent.event_date===s.booking_date&&apEvent.evidence_sha256===s.evidence_sha256,'Sama pankkitapahtuma on toisessa ostossa');
       need(!t.CashPurchaseIntakeBank.some(x=>x.evidence_id===s.evidence_id||x.evidence_sha256===s.evidence_sha256),'Sama pankkitodiste on jo käytetty');
       const b={bank_match_id:e.uuid(),intake_id:r.intake_id,source:s.source,external_account_key:s.external_account_key,external_transaction_id:s.external_transaction_id,amount_cents:s.amount_cents,booking_date:s.booking_date,evidence_id:s.evidence_id,evidence_sha256:s.evidence_sha256,source_hash:sh,evidence_json:s,recorded_by:actor,recorded_at:now,review_reason:reason};
       t.CashPurchaseIntakeBank.push(b);validate(t,e,r,day);
       return commit(r.intake_id,{test_only:true,bank_match:b,duplicate:false},'MATCH_INTAKE_BANK_TEST');
     });return {ok:true,data,request_id:rid,api_version:1};
   }catch(x){return {ok:false,error:{code:x.billingCode||'INTERNAL',message:x.billingCode?x.message:'TEST-ostotositteen virhe',field_errors:[],retryable:!!x.retryable},request_id:rid,api_version:1};}
 }
 return {routes,writes,enabled,serve,linkPurchase,guardPayment,validate};
})();


// Reviewed monthly TEST packet only. No official VAT return, payment,
// production posting or inference of statutory turnover from ledger receipts.
const BillingCashVatReconciliation_=(()=>{
 const LIMIT=50000000,WARN=45000000,canonical=x=>BillingCore_.canonical(x);
 const need=(c,m)=>{if(!c)throw Object.assign(Error(m),{billingCode:'VALIDATION'});};
 const safe=n=>{need(Number.isSafeInteger(n),'ALV-täsmäytyksen senttiraja ylittyy');return n;};
 const validDate=s=>{if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return !isNaN(d)&&d.toISOString().slice(0,10)===s;};
 const period=s=>typeof s==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(s);
 const digest=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
 const evidence=x=>x?.verified===true&&typeof x.evidence_id==='string'&&x.evidence_id.length>0&&x.evidence_id.length<=200&&digest(x.evidence_sha256)&&validDate(x.reviewed_on);
 function selectTurnover(policy,year,asOf,today){
   const raw=policy?.statutory_turnover_registers?.[year],all=Array.isArray(raw)?raw:raw?[raw]:[];
   const eligible=all.filter(r=>evidence(r)&&r.calendar_year===year&&r.method==='STATUTORY_CALENDAR_YEAR'&&r.includes_outside_suppilo===true&&
     Number.isSafeInteger(r.total_cents)&&r.total_cents>=0&&validDate(r.reviewed_through)&&r.reviewed_through.slice(0,4)===year&&r.reviewed_through>=asOf&&r.reviewed_on>=r.reviewed_through&&r.reviewed_on<=today)
     .sort((a,b)=>a.reviewed_through.localeCompare(b.reviewed_through)||a.reviewed_on.localeCompare(b.reviewed_on));
   if(!eligible.length)return null;
   // Historical packets retain their earliest sufficient reviewed snapshot.
   // Competing declarations for the same coverage date require resolution.
   const first=eligible[0],same=eligible.filter(x=>x.reviewed_through===first.reviewed_through);
   return same.every(x=>canonical(x)===canonical(first))?first:null;
 }
 function turnover(policy,year,asOf,today=asOf){
   const r=selectTurnover(policy,year,asOf,today),verified=!!r,amount=verified?r.total_cents:null;
   return {calendar_year:year,verified,reviewed_through:verified?r.reviewed_through:null,statutory_turnover_cents:amount,threshold_cents:LIMIT,warning_threshold_cents:WARN,
     remaining_to_threshold_cents:verified?safe(LIMIT-amount):null,status:!verified?'UNVERIFIED':amount>LIMIT?'LIMIT_EXCEEDED_REVIEW':amount>=WARN?'NEAR_LIMIT_REVIEW':'BELOW_WARNING',
     evidence_hash:verified?r.evidence_sha256:null,method:'VERIFIED_EXTERNAL_CALENDAR_REGISTER_NOT_BANK_OR_REVENUE_LEDGER'};
 }
 function months(from,to){
   need(period(from)&&period(to)&&from<=to,'Virheellinen ALV-kausi');const out=[],d=new Date(from+'-01T00:00:00Z');
   while(d.toISOString().slice(0,7)<=to){out.push(d.toISOString().slice(0,7));need(out.length<=60,'Liian monta ALV-kautta');d.setUTCMonth(d.getUTCMonth()+1);}return out;
 }
 function bounds(id,today){
   need(period(id)&&validDate(today),'Virheellinen ALV-kausi');const start=id+'-01',d=new Date(start+'T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+1);
   const end=d.toISOString().slice(0,10);d.setUTCDate(d.getUTCDate()-1);const last=d.toISOString().slice(0,10);
   need(start<=today,'Tuleva ALV-kausi');return {start,end,last,as_of:today<last?today:last,ended:today>=end};
 }
 function build({t,policy,period_id,today,hash,verifySale,verifyPurchase,verifyBank,verifyCutover,verifyIntake,verifyOpening}){
   const b=bounds(period_id,today),asOf=b.as_of,cutoff=policy.transition_date;
   need(validDate(cutoff)&&period_id>=cutoff.slice(0,7),'ALV-kausi edeltää siirtymää');
   const blockers=[],warnings=[],manifest=[],sales=[],ap=[],bank=[],priorOpenings=[],openingSettlements=[];let opening=null;
   const add=(code,id=null,detail_codes=undefined)=>blockers.push({code,source_id:id,...(detail_codes?{detail_codes}:{})});
   const note=(lane,rows)=>{for(const r of rows)manifest.push([lane,r.source_key,r.fingerprint]);};
   const existing=(rows,idKey,id)=>rows.filter(r=>r[idKey]===id&&r.accounting_date<=asOf);
   const verifyPrefix=(rows,qs,id)=>{
     if(rows.some((r,n)=>!qs[n]||r.status!=='POSTED_TEST'||r.source_key!==qs[n].source_key||r.fingerprint!==qs[n].fingerprint||canonical(r.proposal_json)!==canonical(qs[n])))throw Error('posted prefix');
     if(rows.length<qs.length)for(const q of qs.slice(rows.length)){add('UNPOSTED_'+q.entry_type,q.source_key);manifest.push(['unposted',q.source_key,q.fingerprint]);}
     return rows;
   };
   const configured=policy.journal_periods||[];
   const mapped=[...Object.values(policy.journal_accounts||{}),...Object.values(policy.purchase_accounts||{}),...Object.values(policy.journal_bank_accounts||{})];
   if(mapped.length<10||new Set(mapped).size!==mapped.length)add('CHART_MAPPING_OVERLAP',period_id);
   manifest.push(['chart',hash(canonical({id:policy.journal_chart_id,accounts:policy.journal_accounts,purchase:policy.purchase_accounts,bank:policy.journal_bank_accounts}))]);
   const locks=months(cutoff.slice(0,7),period_id).map(id=>({period_id:id,status:configured.find(x=>x.period_id===id)?.status??'MISSING'}));
   if(!b.ended)add('MONTH_NOT_ENDED',period_id);
   for(const p of locks)if(p.status!=='LOCKED')add('PERIOD_NOT_LOCKED',p.period_id);
   const register=policy.monthly_review_registers?.[period_id];
   for(const [key,code] of [['bank_statement','BANK_STATEMENT_COVERAGE_UNVERIFIED'],['receipt_register','RECEIPT_REGISTER_COVERAGE_UNVERIFIED'],['opening_register','OPENING_REGISTER_UNVERIFIED'],['unsupported_cases','UNSUPPORTED_CASE_REGISTER_UNVERIFIED']]){
     const r=register?.[key];if(!evidence(r)||r.reviewed_on<b.last||r.reviewed_on>today)add(code,period_id);else manifest.push(['review-register',key,hash(canonical(r))]);
   }
   const tr=turnover(policy,period_id.slice(0,4),asOf,today);
   if(tr.verified)manifest.push(['turnover-register',hash(canonical(selectTurnover(policy,period_id.slice(0,4),asOf,today)))]);
   if(!tr.verified)add('STATUTORY_TURNOVER_UNVERIFIED',period_id.slice(0,4));
   if(tr.status==='LIMIT_EXCEEDED_REVIEW')add('STATUTORY_TURNOVER_LIMIT_EXCEEDED',period_id.slice(0,4));
   if(tr.status==='NEAR_LIMIT_REVIEW')warnings.push('STATUTORY_TURNOVER_NEAR_LIMIT');
   if(verifyOpening){
     try{
       const candidate=verifyOpening(asOf);
       if(candidate){
         if(!candidate.opening_entry)add('OPENING_VOUCHER_UNPOSTED',candidate.register.opening_id);
         else{
           opening=candidate;manifest.push(['opening',opening.register.source_hash,opening.opening_entry.fingerprint]);
           openingSettlements.push(...opening.posted);note('opening-settlement',opening.posted);
           for(const q of opening.proposals.slice(opening.posted.length)){add('OPENING_SETTLEMENT_UNPOSTED',q.source_key);manifest.push(['unposted-opening-settlement',q.source_key,q.fingerprint]);}
           for(const i of opening.source.open_items.filter(x=>x.kind==='AR'))priorOpenings.push({invoice_id:i.source_invoice_id,prior_period:i.prior_tax_period,reported_vat_cents:i.open_vat_cents,open_gross_cents:i.open_gross_cents});
         }
       }
     }catch(_){add('OPENING_SOURCE_VERIFICATION_FAILED',period_id);}
   }
   if(policy.opening_register_required===true&&!opening)add('VERIFIED_OPENING_REQUIRED',period_id);
   if(!verifyOpening&&(t.CashVatOpeningRegisters||[]).some(x=>x.cutover_date<=asOf))add('OPENING_GATE_DISABLED',period_id);
   for(const i of t.Invoices.filter(x=>x.kind==='INVOICE'&&x.state==='ISSUED'&&x.issue_date<=asOf)){
     const rows=existing(t.CashVatEntries,'source_invoice_id',i.invoice_id);
     if((i.service_through??i.service_from)<cutoff){
       const linked=opening?.source.open_items.find(x=>x.source_invoice_id===i.invoice_id);
       if(opening&&!linked&&typeof BillingCashVatOpening_!=='undefined'&&BillingCashVatOpening_.legacyOpenGross(t,i,cutoff)===0&&
         !t.PaymentAllocations.some(a=>a.invoice_id===i.invoice_id&&t.Payments.some(pm=>pm.payment_id===a.payment_id&&pm.booking_date>=cutoff&&pm.booking_date<=asOf))&&
         !t.CreditNotes.some(l=>l.original_invoice_id===i.invoice_id&&t.Invoices.some(c=>c.invoice_id===l.credit_invoice_id&&c.state==='ISSUED'&&c.issue_date>=cutoff&&c.issue_date<=asOf)))continue;

       if(linked){
         if(t.CreditNotes.some(l=>l.original_invoice_id===i.invoice_id&&t.Invoices.some(c=>c.invoice_id===l.credit_invoice_id&&c.state==='ISSUED'&&c.issue_date>=cutoff&&c.issue_date<=asOf)))add('LEGACY_CREDIT_REVIEW',i.invoice_id);
         const pending=t.PaymentAllocations.filter(a=>a.invoice_id===i.invoice_id&&t.Payments.some(pm=>pm.payment_id===a.payment_id&&pm.booking_date>=cutoff&&pm.booking_date<=asOf));
         if(pending.some(a=>!openingSettlements.some(x=>x.proposal_json.allocation_id===a.allocation_id)))add('LEGACY_SETTLEMENT_UNPOSTED',i.invoice_id);
         continue;
       }
       const cut=(t.CashVatExceptionEvidence||[]).find(x=>x.invoice_id===i.invoice_id&&x.evidence_kind==='CUTOVER');
       if(!cut){add('LEGACY_OPENING_UNVERIFIED',i.invoice_id);continue;}
       try{const r=verifyCutover(cut,i);priorOpenings.push({invoice_id:i.invoice_id,prior_period:r.payload_json.prior_period,reported_vat_cents:r.payload_json.reported_vat_cents,open_gross_cents:r.payload_json.open_gross_cents});manifest.push(['cutover',r.evidence_id,r.fingerprint]);}
       catch(_){add('LEGACY_OPENING_SOURCE_CONFLICT',i.invoice_id);continue;}
       // The current legacy adapter never creates opening journals. Do not
       // mark this packet ready merely because prior VAT was reviewed.
       add('LEGACY_OPENING_JOURNAL_NOT_IMPLEMENTED',i.invoice_id);continue;
     }
     if((t.JournalEntries||[]).some(j=>j.source_invoice_id===i.invoice_id||j.original_invoice_id===i.invoice_id)){add('INVOICE_BASIS_SOURCE_REVIEW',i.invoice_id);continue;}
     try{const qs=verifySale(i,asOf),verified=verifyPrefix(rows,qs,i.invoice_id);sales.push(...verified);note('sales',verified);}
     catch(_){add('SALES_SOURCE_VERIFICATION_FAILED',i.invoice_id);}
   }
   for(const i of t.Invoices.filter(x=>x.state==='ISSUING'))add('ISSUING_INVOICE_REVIEW',i.invoice_id);
   for(const c of t.Invoices.filter(x=>x.kind==='CREDIT'&&x.state==='ISSUED'&&x.issue_date<=asOf)){
     if(!t.CreditNotes.some(l=>l.credit_invoice_id===c.invoice_id&&t.Invoices.some(i=>i.invoice_id===l.original_invoice_id&&i.kind==='INVOICE'&&i.state==='ISSUED')))add('CREDIT_LINEAGE_MISSING',c.invoice_id);
   }
   for(const p of t.CashVatPurchases.filter(x=>x.invoice_date<=asOf)){
     const rows=existing(t.CashVatPurchaseEntries,'purchase_id',p.purchase_id);
     try{const qs=verifyPurchase(p,asOf),verified=verifyPrefix(rows,qs,p.purchase_id);ap.push(...verified);note('purchase',verified);}
     catch(_){add('PURCHASE_SOURCE_VERIFICATION_FAILED',p.purchase_id);}
   }
   for(const pm of t.Payments.filter(x=>x.booking_date<=asOf&&x.booking_date>=cutoff)){
     try{
       const allocations=t.PaymentAllocations.filter(x=>x.payment_id===pm.payment_id);
       const allocated=allocations.reduce((n,a)=>safe(n+a.amount_cents),0);
       const posted=allocations.filter(a=>(sales.some(r=>r.event_id==='allocation:'+a.allocation_id&&r.source_invoice_id===a.invoice_id)||openingSettlements.some(r=>r.proposal_json.allocation_id===a.allocation_id&&r.proposal_json.source_invoice_id===a.invoice_id))).reduce((n,a)=>safe(n+a.amount_cents),0);
       if(allocated!==pm.amount_cents)add('UNMATCHED_BANK_AMOUNT',pm.payment_id);
       if(posted!==allocated)add('ALLOCATION_NOT_APPROVED',pm.payment_id);
       const row=verifyBank(pm);if(!row)add('BANK_ENTRY_UNPOSTED',pm.payment_id);else{bank.push(row);note('bank',[row]);}
     }catch(_){add('BANK_SOURCE_VERIFICATION_FAILED',pm.payment_id);}
   }
   if(!Array.isArray(t.CashPurchaseIntake)||t.Settings?.find(x=>x.key==='purchase_intake_v1')?.value_json?.test_enabled!==true)add('RECEIPT_INTAKE_NOT_CONFIGURED',period_id);
   for(const r of t.CashPurchaseIntake||[]){
     if(r.document_date<=asOf){
       try{if(!verifyIntake)throw Error('validator missing');verifyIntake(r);}catch(_){add('RECEIPT_SOURCE_VERIFICATION_FAILED',r.intake_id);}
       if(r.review_status!=='LINKED_AP_TEST'||!r.purchase_id||!t.CashVatPurchases.some(p=>p.purchase_id===r.purchase_id))add('RECEIPT_REVIEW_PENDING',r.intake_id,Array.isArray(r.tax_review_reason_codes_json)?r.tax_review_reason_codes_json.slice(0,20):[]);
       manifest.push(['intake',r.intake_id,r.source_hash,r.review_status,r.purchase_id??null,r.tax_review_reason_codes_json??[]]);
     }
   }
   for(const r of t.CashPurchaseIntakeEvidence||[]){
     if((t.CashPurchaseIntake||[]).some(x=>x.intake_id===r.intake_id&&x.document_date<=asOf))manifest.push(['intake-evidence',r.evidence_row_id,r.source_hash]);
   }
   for(const r of t.CashPurchaseIntakeBank||[]){
     if(r.booking_date>asOf)continue;
     const stage=(t.CashPurchaseIntake||[]).find(x=>x.intake_id===r.intake_id),event=(t.CashVatPurchaseEvents||[]).find(x=>x.source===r.source&&x.external_account_key?.toUpperCase()===r.external_account_key?.toUpperCase()&&x.external_transaction_id?.toUpperCase()===r.external_transaction_id?.toUpperCase());
     manifest.push(['intake-bank',r.bank_match_id,r.source_hash,event?.event_id??null]);
     if(!stage?.purchase_id||!event||event.purchase_id!==stage.purchase_id||event.event_type!=='PAYMENT'||event.gross_cents!==r.amount_cents||event.event_date!==r.booking_date||event.evidence_sha256!==r.evidence_sha256||
       !ap.some(x=>x.purchase_id===event.purchase_id&&x.event_id===event.event_id))add('INTAKE_BANK_MATCH_UNPOSTED',r.bank_match_id);
   }
   // Any persisted row not included in its verified source group cannot
   // disappear from the packet silently. Excluded amounts are not summed.
   for(const [name,rows,accepted] of [['sales',t.CashVatEntries,sales],['purchase',t.CashVatPurchaseEntries,ap],['bank',t.CashVatBankEntries,bank]]){
     for(const r of rows.filter(x=>x.accounting_date<=asOf))if(!accepted.some(x=>x.entry_id===r.entry_id))add('UNVERIFIED_POSTED_'+name.toUpperCase(),r.entry_id);
   }
   const balance=(rs,role,sign)=>rs.flatMap(r=>r.proposal_json.lines).filter(l=>l.role===role).reduce((n,l)=>safe(n+sign*(l.credit_cents-l.debit_cents)),0);
   const current=rs=>rs.filter(r=>r.accounting_date>=b.start&&r.accounting_date<b.end);
   const beforePeriod=rs=>rs.filter(r=>r.accounting_date<b.start),deltas=(rs,role,sign)=>({opening_cents:balance(beforePeriod(rs),role,sign),movement_cents:balance(current(rs),role,sign),closing_cents:balance(rs,role,sign)});
   const output=balance(current(sales),'output_vat',1),input=balance(current(ap),'deductible_input_vat',-1),deferredOutput=deltas(sales,'deferred_output_vat',1),deferredInput=deltas(ap,'deferred_input_vat',-1);
   const bankMovement=Object.fromEntries([...new Set(Object.values(policy.journal_bank_accounts||{}))].sort().map(code=>[code,
     current([...sales,...ap,...bank,...openingSettlements]).flatMap(r=>r.proposal_json.lines).filter(l=>l.role==='bank'&&l.account_code===code).reduce((n,l)=>safe(n+l.debit_cents-l.credit_cents),0)]));
   const statement=register?.bank_statement?.accounts;
   if(!Array.isArray(statement)||statement.length!==Object.keys(bankMovement).length||new Set(statement.map(x=>x.account_code)).size!==statement.length||
     statement.some(x=>!Object.prototype.hasOwnProperty.call(bankMovement,x.account_code)||![x.opening_cents,x.closing_cents,x.net_movement_cents].every(Number.isSafeInteger)||
       x.closing_cents-x.opening_cents!==x.net_movement_cents||x.net_movement_cents!==bankMovement[x.account_code]))add('BANK_STATEMENT_MOVEMENT_MISMATCH',period_id);
   else{
     manifest.push(['bank-statement-accounts',hash(canonical(statement))]);
     if(opening){
       const prior=openingRows=>openingRows.filter(x=>x.accounting_date<b.start),all=[...sales,...ap,...bank,...openingSettlements];
       for(const st of statement){
         const bankKey=Object.keys(policy.journal_bank_accounts).find(k=>policy.journal_bank_accounts[k]===st.account_code),initial=opening.source.bank_balances.find(x=>x.external_account_key===bankKey);
         const before=prior(all).flatMap(r=>r.proposal_json.lines).filter(l=>l.role==='bank'&&l.account_code===st.account_code).reduce((n,l)=>safe(n+l.debit_cents-l.credit_cents),0);
         if(!initial||st.opening_cents!==safe(initial.statement_balance_cents+before))add('BANK_OPENING_BALANCE_MISMATCH',st.account_code);
       }
     }
   }
   const clearing=safe(balance(bank,'bank_clearing',1)+balance(sales,'bank_clearing',1)+balance(openingSettlements,'bank_clearing',1));
   if(clearing!==0)add('BANK_CLEARING_BALANCE_NONZERO',period_id);
   if(deferredOutput.closing_cents<0||deferredInput.closing_cents<0)add('DEFERRED_VAT_NEGATIVE',period_id);
   blockers.sort((a,b)=>a.code.localeCompare(b.code)||String(a.source_id).localeCompare(String(b.source_id)));
   manifest.sort((a,b)=>canonical(a).localeCompare(canonical(b)));
   const body={schema_version:1,test_only:true,scope:'POSTED_TEST_CASH_VAT_RECONCILIATION',official_vat_return:false,production_posting:false,
     period_id,period_start:b.start,period_end_exclusive:b.end,as_of:asOf,period_locks:locks,
     output_vat_cents:output,deductible_input_vat_cents:input,net_vat_cents:safe(output-input),deferred_output_vat:deferredOutput,deferred_input_vat:deferredInput,
     prior_reported_opening_vat_cents:priorOpenings.reduce((n,r)=>safe(n+r.reported_vat_cents),0),prior_reported_opening_count:priorOpenings.length,
     ...(opening||policy.opening_register_required===true?{
       prior_deducted_opening_vat_cents:opening?opening.source.open_items.filter(x=>x.kind==='AP').reduce((n,x)=>safe(n+x.open_vat_cents),0):0,
       prior_deducted_opening_count:opening?opening.source.open_items.filter(x=>x.kind==='AP').length:0,
       opening_trial_balance:opening?{opening_id:opening.register.opening_id,total_debit_cents:opening.opening_entry.total_debit_cents,total_credit_cents:opening.opening_entry.total_credit_cents,
         receivables_opening_cents:opening.source.open_items.filter(x=>x.kind==='AR').reduce((n,x)=>safe(n+x.open_gross_cents),0),payables_opening_cents:opening.source.open_items.filter(x=>x.kind==='AP').reduce((n,x)=>safe(n+x.open_gross_cents),0),
         legacy_receivables_remaining_cents:opening.source.open_items.filter(x=>x.kind==='AR').reduce((n,x)=>safe(n+x.open_gross_cents-openingSettlements.filter(s=>s.item_key===x.item_key).reduce((a,s)=>safe(a+s.proposal_json.amount_cents),0)),0),
         legacy_payables_remaining_cents:opening.source.open_items.filter(x=>x.kind==='AP').reduce((n,x)=>safe(n+x.open_gross_cents-openingSettlements.filter(s=>s.item_key===x.item_key).reduce((a,s)=>safe(a+s.proposal_json.amount_cents),0)),0),
         bank_opening_cents:opening.source.bank_balances.reduce((n,x)=>safe(n+x.statement_balance_cents),0),
         prior_tax_control_balances:opening.source.tax_opening_balances,prior_tax_control_net_credit_cents:safe(opening.source.tax_opening_balances.output_vat_net_credit_cents-opening.source.tax_opening_balances.deductible_input_vat_net_debit_cents),vat_effect_cents:0}:null}:{}),
     bank_clearing_net_credit_cents:clearing,bank_movement_cents:Object.values(bankMovement).reduce((n,v)=>safe(n+v),0),posted_counts:{sales:current(sales).length,purchases:current(ap).length,bank:current(bank).length,...(opening||policy.opening_register_required===true?{opening_settlements:current(openingSettlements).length}:{})},
     statutory_turnover:tr,amounts_complete:blockers.length===0,review_status:blockers.length?'BLOCKED':'READY_FOR_OWNER_REVIEW',blocker_count:blockers.length,blockers:blockers.slice(0,100),warnings,
     source_manifest_hash:hash(canonical(manifest)),blocker_manifest_hash:hash(canonical(blockers))};
   return {...body,fingerprint:hash(canonical(body))};
 }
 function productionPreflight(policy,register,today){
   const gates=['verified_chart','opening_receivables','opening_payables','verified_bank_mapping','unsupported_cases_review','cash_vat_election','monthly_packet_review','owner_approval'];
   const statuses=gates.map(key=>({key,verified:evidence(register?.[key])&&register[key].reviewed_on<=today}));
   const tr=turnover(policy,today.slice(0,4),today),blockers=statuses.filter(x=>!x.verified).map(x=>x.key.toUpperCase());
   if(!tr.verified||tr.status==='LIMIT_EXCEEDED_REVIEW')blockers.push('STATUTORY_TURNOVER_VERIFICATION');
   // Evidence declarations are not a production posting implementation.
   return {basis:'CASH',production_posting_enabled:false,activation_ready:false,evidence_ready:false,declared_evidence_ready:blockers.length===0,actual_records_verified:false,evidence_gates:statuses,statutory_turnover:tr,
     blockers:[...blockers,'ACTUAL_PRODUCTION_EVIDENCE_NOT_VALIDATED','PRODUCTION_RUNTIME_DISABLED'],official_vat_return:false};
 }
 return {build,turnover,productionPreflight};
})();


// Source-independent, read-only synthetic TEST import previews.
// No storage of input bytes, bank connection, actual payment or PROD route.
const BillingCashVatImportPreview_=(()=>{
 const routes=['accounting.previewCashVatOpeningImport','accounting.previewCashVatBankStatement'];
 const fail=(m,code='VALIDATION')=>{throw Object.assign(Error(m),{billingCode:code});};
 const need=(c,m)=>{if(!c)fail(m);},canonical=x=>BillingCore_.canonical(x);
 const copy=x=>JSON.parse(JSON.stringify(x));
 const safe=n=>{need(Number.isSafeInteger(n),'Tuonnin senttiraja ylittyy');return n;};
 const int=(n,min=-1000000000,max=1000000000)=>{need(Number.isSafeInteger(n)&&n>=min&&n<=max,'Virheellinen senttimäärä');return n;};
 const cents=s=>{need(typeof s==='string'&&/^-?(0|[1-9]\d*)$/.test(s)&&s!=='-0','Vain tarkka kokonaislukusentti');return int(Number(s));};
 const euCents=s=>{need(typeof s==='string'&&/^(0|[1-9]\d*)(\.\d{1,2})?$/.test(s),'Vain tarkka EUR-summa, enintään kaksi desimaalia');const [a,b='']=s.split('.');return int(safe(Number(a)*100+Number(b.padEnd(2,'0'))),0);};
 const str=(s,max=160)=>{need(typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=max&&!/[\x00-\x1f]/.test(s),'Virheellinen lähdetunniste');return s;};
 const synth=s=>{s=str(s);need(/^SYNTHETIC-[A-Za-z0-9._:-]+$/.test(s),'Vain synteettinen TEST-lähdetunniste');return s;};
 const digest=s=>{need(typeof s==='string'&&/^[a-f0-9]{64}$/.test(s),'Todisteen SHA-256 puuttuu');return s;};
 const keys=(x,allowed)=>need(x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(k=>allowed.includes(k)),'Tuntematon tuontikenttä');
 const date=s=>{need(typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s),'Virheellinen päivämäärä');const d=new Date(s+'T00:00:00Z');need(!isNaN(d)&&d.toISOString().slice(0,10)===s,'Virheellinen päivämäärä');return s;};
 const priorDay=s=>{const d=new Date(date(s)+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-1);return d.toISOString().slice(0,10);};
 const rawText=s=>{need(typeof s==='string'&&s.length>0&&s.length<=150000&&!s.includes('\u0000'),'Tuontiteksti puuttuu tai on liian suuri');return s;};
 // JSON parsing rejects duplicate object keys (JSON.parse alone silently
 // keeps the last one), unsafe numbers, excessive nesting and object traps.
 function strictJson(raw){
   const s=rawText(raw).replace(/^\uFEFF/,''),space=()=>{while(i<s.length&&/[ \t\r\n]/.test(s[i]))i++;};let i=0,nodes=0;
   function string(){
     need(s[i]==='"','JSON-merkkijono puuttuu');const start=i++;
     while(i<s.length){const c=s[i++];if(c==='\\'){need(i<s.length,'Virheellinen JSON-pako');i++;}else if(c==='"'){try{return JSON.parse(s.slice(start,i));}catch(_){fail('Virheellinen JSON-merkkijono');}}}
     fail('JSON-merkkijono on kesken');
   }
   function value(depth=0){
     need(depth<=30&&++nodes<=10000,'JSON-rakenne on liian suuri');space();const c=s[i];
     if(c==='"')return string();
     if(c==='{'){
       i++;space();const out=Object.create(null),seen=new Set();if(s[i]==='}'){i++;return out;}
       while(true){space();const k=string();need(!seen.has(k)&&!['__proto__','prototype','constructor'].includes(k),'JSON-avain on kahdesti tai kielletty');seen.add(k);space();need(s[i++]===':','JSON-kenttä on virheellinen');out[k]=value(depth+1);space();const end=s[i++];if(end==='}')return out;need(end===',','JSON-objekti on virheellinen');}
     }
     if(c==='['){
       i++;space();const out=[];if(s[i]===']'){i++;return out;}
       while(true){out.push(value(depth+1));space();const end=s[i++];if(end===']')return out;need(end===',','JSON-lista on virheellinen');}
     }
     for(const [literal,v] of [['true',true],['false',false],['null',null]])if(s.startsWith(literal,i)){i+=literal.length;return v;}
     const m=s.slice(i).match(/^-?(?:0|[1-9]\d*)/);need(m&&m[0]!=='-0','JSON-lukujen on oltava tarkkoja kokonaislukuja');
     i+=m[0].length;return safe(Number(m[0]));
   }
   const result=value();space();need(i===s.length,'JSON-tiedostossa on ylimääräistä tai ei-kokonaislukuista sisältöä');return result;
 }
 function csv(raw,delimiter,headers,maxRows){
   const s=rawText(raw).replace(/^\uFEFF/,'');need([',',';'].includes(delimiter),'Valitse CSV-erotin');
   const rows=[];let row=[],field='',quoted=false,closed=false,started=false;
   const cell=()=>{row.push(field);field='';closed=false;started=false;need(row.length<=headers.length,'CSV: ylimääräisiä sarakkeita');};
   const end=()=>{cell();need(row.length===headers.length,'CSV: sarakemäärä ei täsmää');rows.push(row);row=[];need(rows.length<=maxRows+1,'CSV: liian monta riviä');};
   for(let i=0;i<s.length;i++){
     const c=s[i];
     if(quoted){if(c==='"'){if(s[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else{need(c!=='\n'&&c!=='\r','CSV: monirivinen kenttä ei ole sallittu');field+=c;}continue;}
     if(c===delimiter){cell();continue;}
     if(c==='\n'||c==='\r'){if(c==='\r'){need(s[i+1]==='\n','CSV: virheellinen rivinvaihto');i++;}end();continue;}
     need(!closed,'CSV: merkkijonon jälkeen ylimääräistä sisältöä');
     if(c==='"'){need(!started&&!field,'CSV: lainausmerkki väärässä kohdassa');quoted=true;started=true;}else{field+=c;started=true;}
   }
   need(!quoted,'CSV: lainaus on kesken');if(row.length||field||closed||started)end();
   need(rows.length&&canonical(rows[0])===canonical(headers),'CSV: otsikot eivät vastaa mallia');
   return rows.slice(1).map(r=>Object.fromEntries(headers.map((h,n)=>[h,r[n]])));
 }
 const TRIAL=['account_code','debit_cents','credit_cents'];
 const ITEMS=['item_key','kind','counterparty_key','document_number','document_date','performance_date','source_sha256','source_invoice_id','original_gross_cents','original_vat_cents','open_gross_cents','open_vat_cents','prior_tax_period','prior_tax_treatment','tax_evidence_id','tax_evidence_sha256','currency','domestic','ordinary','tax_code','vat_bps','fully_deductible'];
 const BANKS=['external_account_key','statement_balance_cents','evidence_id','evidence_sha256'];
 const bool=s=>{need(['true','false'].includes(s),'CSV: käytä true/false');return s==='true';};
 function openingBundle(p){
   if(p.format==='JSON'){
     keys(p,['format','text','expected_sha256']);return {source:strictJson(p.text),texts:{opening_json:p.text}};
   }
   need(p.format==='CSV_BUNDLE','Tuntematon avaustuontimuoto');keys(p,['format','delimiter','metadata_json','trial_csv','open_items_csv','bank_balances_csv','expected_sha256']);
   const metadata=strictJson(p.metadata_json);keys(metadata,['cutover_date','previous_close_date','closing_evidence_id','closing_evidence_sha256','coverage','tax_opening_balances']);
   const trial=csv(p.trial_csv,p.delimiter,TRIAL,120).map(x=>({...x,debit_cents:cents(x.debit_cents),credit_cents:cents(x.credit_cents)}));
   const items=csv(p.open_items_csv,p.delimiter,ITEMS,60).map(x=>{
     const v={...x,source_invoice_id:x.source_invoice_id||null,original_gross_cents:cents(x.original_gross_cents),original_vat_cents:cents(x.original_vat_cents),open_gross_cents:cents(x.open_gross_cents),open_vat_cents:cents(x.open_vat_cents),vat_bps:cents(x.vat_bps),domestic:bool(x.domestic),ordinary:bool(x.ordinary)};
     if(x.fully_deductible==='')delete v.fully_deductible;else v.fully_deductible=bool(x.fully_deductible);return v;
   });
   const bank=csv(p.bank_balances_csv,p.delimiter,BANKS,60).map(x=>({...x,statement_balance_cents:cents(x.statement_balance_cents)}));
   return {source:{...metadata,trial_balance:trial,open_items:items,bank_balances:bank},texts:{metadata_json:p.metadata_json,trial_csv:p.trial_csv,open_items_csv:p.open_items_csv,bank_balances_csv:p.bank_balances_csv}};
 }
 function evidenceHashes(texts,expected,hash){
   const hashes=Object.fromEntries(Object.entries(texts).map(([k,v])=>[k,hash(rawText(v))]));
   if(expected!==undefined){keys(expected,Object.keys(hashes));need(Object.keys(expected).length===Object.keys(hashes).length,'Kaikkien tuontitiedostojen tarkisteet vaaditaan');for(const [k,v] of Object.entries(expected))need(digest(v)===hashes[k],'Tuontitiedoston tarkiste ei täsmää');}
   return hashes;
 }
 // Deliberately narrow XML parser: no DTD, external entities, processing
 // instructions, mixed namespaces, CDATA or multi-statement/paged input.
 function xml(raw){
   let s=rawText(raw).replace(/^\uFEFF/,'').trim();s=s.replace(/^<\?xml\s+[^?]*\?>\s*/,'');
   need(!s.includes('<!')&&!s.includes('<?'),'XML: DTD, entiteetit ja käsittelyohjeet eivät ole sallittuja');
   const decode=v=>{need(!/&(?!amp;|lt;|gt;|quot;|apos;)/.test(v),'XML: tuntematon entiteetti');return v.replace(/&(amp|lt|gt|quot|apos);/g,(_,k)=>({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}[k]));};
   let i=0,root=null,prefix=null,nodes=0;const stack=[];
   while(i<s.length){
     if(s[i]!=='<'){const end=s.indexOf('<',i),j=end<0?s.length:end,v=decode(s.slice(i,j));if(stack.length)stack.at(-1).text+=v;else need(!v.trim(),'XML: juuren ulkopuolista sisältöä');i=j;continue;}
     let j=i+1,quote=null;for(;j<s.length;j++){const c=s[j];if(quote){if(c===quote)quote=null;}else if(c==='"'||c==="'")quote=c;else if(c==='>')break;}
     need(j<s.length&&!quote,'XML: tagi on kesken');let tag=s.slice(i+1,j).trim();i=j+1;
     if(tag.startsWith('/')){need(stack.length&&stack.at(-1).name===tag.slice(1).trim(),'XML: sulkeva tagi ei täsmää');stack.pop();continue;}
     const self=tag.endsWith('/');if(self)tag=tag.slice(0,-1).trim();
     const m=tag.match(/^([A-Za-z][A-Za-z0-9._:-]*)([\s\S]*)$/);need(m,'XML: virheellinen tagi');
     const name=m[1],parts=name.split(':');need(parts.length<=2,'XML: virheellinen nimiavaruus');const p=parts.length===2?parts[0]:'';
     if(prefix===null)prefix=p;need(p===prefix,'XML: sekoitettu nimiavaruus');
     const attrs=Object.create(null);let rem=m[2];
     while(rem.trim()){
       const a=rem.match(/^\s+([A-Za-z][A-Za-z0-9._:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')([\s\S]*)$/);
       need(a&&!Object.prototype.hasOwnProperty.call(attrs,a[1]),'XML: virheellinen tai toistuva attribuutti');attrs[a[1]]=decode(a[2]??a[3]);rem=a[4];
     }
     if(root)need(!Object.keys(attrs).some(k=>k==='xmlns'||k.startsWith('xmlns:')),'XML: nimiavaruuden vaihto ei ole sallittu');
     need(++nodes<=6000&&stack.length<40,'XML: rakenne on liian suuri');
     const node={name,local:parts.at(-1),attrs,children:[],text:''};
     if(stack.length)stack.at(-1).children.push(node);else{need(root===null,'XML: useita juuria');root=node;}
     if(!self)stack.push(node);
   }
   need(root&&!stack.length,'XML: rakenne on kesken');return {root,prefix};
 }
 const children=(n,k)=>n.children.filter(x=>x.local===k);
 function one(n,k,required=true){const a=children(n,k);need(a.length<2&&(!required||a.length===1),'XML: odotetaan yhtä '+k+'-kenttää');return a[0]??null;}
 function leaf(n){need(n&&n.children.length===0&&n.text.trim(),'XML: puuttuva tekstikenttä');return n.text.trim();}
 const val=(n,k)=>leaf(one(n,k));
 function optional(n,k){const v=one(n,k,false);return v?leaf(v):null;}
 function signedAmt(n){const amt=one(n,'Amt');need(amt.attrs.Ccy==='EUR','Vain EUR-tiliote');const d=val(n,'CdtDbtInd');need(['CRDT','DBIT'].includes(d),'XML: tilitapahtuman suunta puuttuu');return safe((d==='CRDT'?1:-1)*euCents(leaf(amt)));}
 function dayChoice(n,k){const x=one(n,k),dt=one(x,'Dt',false);need(dt&&!one(x,'DtTm',false),'XML: tässä muodossa vaaditaan päivämäärä ilman kellonaikaa');return date(leaf(dt));}
 function dateRange(n,prefix){const a=one(n,prefix+'Dt',false),b=one(n,prefix+'DtTm',false);need(!!a!==!!b,'XML: tiliotteen aikaväli puuttuu');if(a)return date(leaf(a));const s=leaf(b);need(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?$/.test(s)&&!isNaN(new Date(s)),'XML: virheellinen aikaväli');return date(s.slice(0,10));}
 function camt(raw){
   const {root,prefix}=xml(raw),ns=root.attrs[prefix?'xmlns:'+prefix:'xmlns'];
   need(root.local==='Document'&&['urn:iso:std:iso:20022:tech:xsd:camt.053.001.02','urn:iso:std:iso:20022:tech:xsd:camt.053.001.08'].includes(ns),'Vain määritelty camt.053.001.02/.08 TEST-osajoukko');
   const body=one(root,'BkToCstmrStmt'),stmt=one(body,'Stmt'),header=one(body,'GrpHdr',false);
   need(root.children.length===1&&body.children.every(x=>['GrpHdr','Stmt'].includes(x.local)),'XML: ylimääräinen viesti tai lausunto');
   need(!one(stmt,'StmtPgntn',false)&&!(header&&one(header,'MsgPgntn',false)),'Sivutettu tai keskeneräinen tiliote vaatii erilliskäsittelyn');
   const acct=one(stmt,'Acct'),id=one(acct,'Id');need(!one(id,'IBAN',false),'Vain synteettinen TEST-tilitunnus, ei oikeaa IBANia');
   const account=synth(val(one(id,'Othr'),'Id'));need(val(acct,'Ccy')==='EUR','Vain EUR-tiliote');
   const range=one(stmt,'FrToDt'),start=dateRange(range,'Fr'),end=dateRange(range,'To');
   const balances=children(stmt,'Bal').map(b=>({type:val(one(one(b,'Tp'),'CdOrPrtry'),'Cd'),amount:signedAmt(b),date:dayChoice(b,'Dt')}));
   const op=balances.filter(x=>x.type==='OPBD'),cl=balances.filter(x=>x.type==='CLBD'),pr=balances.filter(x=>x.type==='PRCD');
   need(op.length===1&&cl.length===1&&pr.length<=1&&balances.every(x=>['OPBD','CLBD','PRCD'].includes(x.type)),'Vain yksi alku- ja loppukirjaussaldo');
   need([start,priorDay(start)].includes(op[0].date)&&cl[0].date===end&&(!pr.length||pr[0].amount===op[0].amount&&pr[0].date===priorDay(start)),'XML: saldopäivät tai edellinen saldo eivät täsmää');
   const transactions=children(stmt,'Ntry').map(n=>{
     const st=one(n,'Sts');need(st.children.length<=1,'XML: virheellinen tapahtumatila');const status=st.children.length?val(st,'Cd'):leaf(st);need(status==='BOOK','Vain kirjatut pankkitapahtumat');
     const nd=one(n,'NtryDtls',false),tx=nd?children(nd,'TxDtls'):[];need(tx.length<=1&&!(nd&&one(nd,'Btch',false)),'Kooste- tai erätapahtuma vaatii erilliskäsittelyn');
     need(!['AmtDtls','Chrgs'].some(k=>one(n,k,false)||(tx[0]&&one(tx[0],k,false))),'Valuutanvaihto, erittelysumma tai kuluerä vaatii erilliskäsittelyn');
     const rem=tx[0]?one(tx[0],'RmtInf',false):null,strd=rem?one(rem,'Strd',false):null,ref=strd?one(strd,'CdtrRefInf',false):null;
     const reversal=optional(n,'RvslInd');need(reversal===null||['true','false','1','0'].includes(reversal),'XML: virheellinen peruutusmerkintä');
     return {external_transaction_id:synth(val(n,'AcctSvcrRef')),booking_date:dayChoice(n,'BookgDt'),value_date:dayChoice(n,'ValDt'),amount_cents:signedAmt(n),reference:ref?str(val(ref,'Ref'),80):null,
       booking_status:'BOOK',reversal_indicator:reversal==='true'||reversal==='1',unstructured_reference_present:!!(rem&&children(rem,'Ustrd').length)};
   });
   return {statement:{statement_id:synth(val(stmt,'Id')),external_account_key:account,currency:'EUR',period_start:start,period_end:end,opening_balance_cents:op[0].amount,closing_balance_cents:cl[0].amount},transactions,format:ns.split(':').at(-1)};
 }
 const BANK_COLS=['external_transaction_id','booking_date','value_date','amount_cents','reference','booking_status','reversal_indicator'];
 function bankBundle(p){
   if(p.format==='CAMT053'){keys(p,['format','text','expected_sha256']);return camt(p.text);}
   need(p.format==='CSV','Tuntematon tiliotemuoto');keys(p,['format','text','delimiter','statement','expected_sha256']);
   const x=p.statement;keys(x,['statement_id','external_account_key','currency','period_start','period_end','opening_balance_cents','closing_balance_cents']);
   const statement={statement_id:synth(x.statement_id),external_account_key:synth(x.external_account_key),currency:x.currency,period_start:date(x.period_start),period_end:date(x.period_end),opening_balance_cents:int(x.opening_balance_cents),closing_balance_cents:int(x.closing_balance_cents)};
   const transactions=csv(p.text,p.delimiter,BANK_COLS,200).map(r=>({external_transaction_id:synth(r.external_transaction_id),booking_date:date(r.booking_date),value_date:date(r.value_date),amount_cents:cents(r.amount_cents),reference:r.reference?str(r.reference,80):null,booking_status:r.booking_status,reversal_indicator:bool(r.reversal_indicator),unstructured_reference_present:false}));
   return {statement,transactions,format:'CSV'};
 }
 const bankKey=(a,b)=>a.external_account_key&&b.external_account_key&&String(a.external_account_key).toUpperCase()===String(b.external_account_key).toUpperCase()&&String(a.external_transaction_id).toUpperCase()===String(b.external_transaction_id).toUpperCase();
 function existingBank(t,key){
   const rows=[];
   for(const p of t.Payments||[])if(bankKey(p,key)){
     const allocations=(t.PaymentAllocations||[]).filter(a=>a.payment_id===p.payment_id),posting_entry_present=(t.CashVatBankEntries||[]).some(x=>x.payment_id===p.payment_id&&x.status==='POSTED_TEST');
     const allocation_review_pending=allocations.reduce((n,a)=>safe(n+a.amount_cents),0)!==p.amount_cents||allocations.some(a=>!(t.CashVatEntries||[]).some(x=>x.event_id==='allocation:'+a.allocation_id&&x.status==='POSTED_TEST')&&!(t.CashVatOpeningSettlementEntries||[]).some(x=>x.proposal_json?.allocation_id===a.allocation_id&&x.status==='POSTED_TEST'));
     rows.push({lane:'SALES_PAYMENT',id:p.payment_id,amount:p.amount_cents,date:p.booking_date,value:p.value_date,ref:p.reference??null,refKnown:true,reversal:!!p.reverses_payment_id,posting_entry_present,allocation_review_pending});
   }
   for(const p of t.CashVatPurchaseEvents||[])if(bankKey(p,key))rows.push({lane:'PURCHASE_PAYMENT',id:p.event_id,purchase_id:p.purchase_id,amount:-p.source_json.amount_cents,date:p.event_date,value:p.source_json.value_date,ref:p.source_json.reference??null,refKnown:true,reversal:p.event_type==='REVERSAL',evidence:p.evidence_sha256,posting_entry_present:(t.CashVatPurchaseEntries||[]).some(x=>x.event_id===p.event_id&&x.status==='POSTED_TEST')});
   for(const p of t.CashVatExceptionEvidence||[])if(bankKey(p,key))rows.push({lane:'EXCEPTION_PAYMENT',id:p.evidence_id,amount:(p.evidence_kind==='RECOVERY'?1:-1)*p.payload_json.gross_cents,date:p.event_date,value:p.payload_json.value_date,ref:null,refKnown:false,reversal:false,posting_entry_present:(t.CashVatEntries||[]).some(x=>x.event_id==='exception:'+p.evidence_id&&x.status==='POSTED_TEST')});
   for(const p of t.CashVatOpeningSettlements||[])if(bankKey(p,key)){
     const item=(t.CashVatOpeningRegisters||[]).find(x=>x.opening_id===p.opening_id)?.source_json?.open_items?.find(x=>x.item_key===p.item_key);
     rows.push({lane:'OPENING_SETTLEMENT',id:p.settlement_id,amount:item?(item.kind==='AR'?1:-1)*p.amount_cents:null,date:p.event_date,value:p.event_date,ref:null,refKnown:false,reversal:p.amount_cents<0,posting_entry_present:(t.CashVatOpeningSettlementEntries||[]).some(x=>x.settlement_id===p.settlement_id&&x.status==='POSTED_TEST')});
   }
   for(const p of t.CashPurchaseIntakeBank||[])if(bankKey(p,key)){
     const linked=(t.CashPurchaseIntake||[]).find(x=>x.intake_id===p.intake_id),event=(t.CashVatPurchaseEvents||[]).find(x=>bankKey(x,p)&&x.purchase_id===linked?.purchase_id);
     rows.push({lane:'INTAKE_BANK_PROOF',id:p.bank_match_id,purchase_id:linked?.purchase_id??null,amount:-p.amount_cents,date:p.booking_date,value:p.evidence_json.value_date,ref:p.evidence_json.reference??null,refKnown:true,reversal:false,evidence:p.evidence_sha256,posting_entry_present:!!event&&(t.CashVatPurchaseEntries||[]).some(x=>x.event_id===event.event_id&&x.status==='POSTED_TEST')});
   }
   return rows;
 }
 function bankPreview(t,e,policy,p,day){
   const {statement:s,transactions:rows,format}=bankBundle(p),cutoff=date(policy.transition_date);
   need(s.currency==='EUR'&&policy.journal_bank_accounts?.[s.external_account_key]&&s.period_start<=s.period_end&&s.period_end<=day,'Tiliote, valuutta tai TEST-tilikartta ei täsmää');
   const chart=policy.journal_chart_accounts;
   need(policy.journal_chart_verified===true&&Array.isArray(chart)&&chart.some(x=>x.code===policy.journal_bank_accounts[s.external_account_key]&&x.active!==false),'TEST-pankkitili ei ole vahvistettu');
   need(rows.length<=200&&rows.every(r=>r.booking_status==='BOOK'&&r.amount_cents!==0&&r.booking_date>=s.period_start&&r.booking_date<=s.period_end&&r.value_date<=day),'Tiliotteen tapahtuma ei ole kirjattu tai on kauden ulkopuolella');
   const evidence_sha256=e.hash(rawText(p.text));if(p.expected_sha256!==undefined)need(digest(p.expected_sha256)===evidence_sha256,'Tiliotteen tarkiste ei täsmää');
   const seen=new Set(),result=[];
   for(const r of rows){
     const key={external_account_key:s.external_account_key,external_transaction_id:r.external_transaction_id},id=r.external_transaction_id.toUpperCase();
     need(!seen.has(id),'Sama pankkitapahtumatunnus kahdesti tiliotteella');seen.add(id);
     const matches=existingBank(t,key),reasons=[];
     const normRef=v=>v==null?null:String(v).replace(/\s/g,'');
     const exact=matches.every(x=>x.amount===r.amount_cents&&x.date===r.booking_date&&x.value===r.value_date&&(!x.refKnown||normRef(x.ref)===normRef(r.reference))&&x.reversal===r.reversal_indicator);
     const linkedPair=matches.length===2&&matches.some(x=>x.lane==='PURCHASE_PAYMENT')&&matches.some(x=>x.lane==='INTAKE_BANK_PROOF')&&matches[0].purchase_id&&matches[0].purchase_id===matches[1].purchase_id&&matches[0].evidence===matches[1].evidence;
     const conflict=matches.length>0&&(!exact||(matches.length>1&&!linkedPair));
     const status=conflict?'CONFLICT':matches.length?'EXACT_DUPLICATE':'NEW_REVIEW';
     if(conflict)reasons.push('EXISTING_BANK_SOURCE_CONFLICT');
     if(status==='EXACT_DUPLICATE'&&matches.some(x=>!x.posting_entry_present||x.allocation_review_pending))reasons.push('EXISTING_SOURCE_POSTING_REVIEW');
     if(r.booking_date!==r.value_date)reasons.push('BOOKING_VALUE_DATE_REVIEW');
     if(r.booking_date<cutoff)reasons.push('BEFORE_TRANSITION_REVIEW');
     if(r.reversal_indicator)reasons.push('REVERSAL_LINEAGE_REVIEW');
     if(r.amount_cents<0)reasons.push('OUTGOING_AP_OR_REFUND_REVIEW');
     if(r.amount_cents>0&&!r.reference)reasons.push('UNMATCHED_REFERENCE_REVIEW');
     if(r.unstructured_reference_present)reasons.push('UNSTRUCTURED_REFERENCE_REVIEW');
     const source={...key,...r};result.push({...source,status,review_reasons:reasons,matches:matches.map(x=>({lane:x.lane,id:x.id,posting_entry_present:x.posting_entry_present===true,...(x.allocation_review_pending?{allocation_review_pending:true}:{})})),source_hash:e.hash(canonical(source))});
   }
   const movement_cents=result.reduce((n,r)=>safe(n+r.amount_cents),0),expectedClosing=safe(s.opening_balance_cents+movement_cents),difference=safe(s.closing_balance_cents-expectedClosing);
   const blockers=[];if(difference!==0)blockers.push('STATEMENT_BALANCE_MISMATCH');if(result.some(r=>r.status==='CONFLICT'))blockers.push('BANK_SOURCE_CONFLICT');
   return {test_only:true,format,evidence_sha256,metadata_source:p.format==='CSV'?'OPERATOR_SUPPLIED_CANONICAL':'PARSED_STATEMENT',statement_metadata_hash:e.hash(canonical(s)),statement:s,statement_hash:e.hash(canonical({statement:s,rows:result.map(r=>r.source_hash).sort()})),movement_cents,calculated_closing_cents:expectedClosing,balance_difference_cents:difference,
     balance_reconciled:difference===0,new_count:result.filter(r=>r.status==='NEW_REVIEW').length,duplicate_count:result.filter(r=>r.status==='EXACT_DUPLICATE').length,conflict_count:result.filter(r=>r.status==='CONFLICT').length,
     ready_for_owner_review:blockers.length===0,review_required_count:result.filter(r=>r.status==='NEW_REVIEW'||r.review_reasons.length).length,blockers,transactions:result,can_apply:false,production_posting:false};
 }
 function enabled(t,mode,owner,actor,kind){
   const policy=t.Settings.find(x=>x.key==='accounting_cash_policy_v1')?.value_json;
   return mode==='TEST'&&!!owner&&owner===actor&&t.Settings.find(x=>x.key==='environment')?.value_json==='TEST'&&t.Settings.find(x=>x.key==='delivery_enabled')?.value_json===false&&
     t.Settings.find(x=>x.key==='accounting_sales_v1')?.value_json?.basis==='CASH'&&policy?.basis==='CASH'&&(kind==='opening'?policy.opening_import_preview_test_enabled===true&&BillingCashVatOpening_.enabled(t,mode,owner,actor):policy.bank_import_preview_test_enabled===true&&policy.journal_chart_verified===true&&!!policy.journal_bank_accounts&&Object.keys(policy.journal_bank_accounts).length>0);
 }
 function serve(req,e){
   const rid=req?.request_id??null;
   try{
     need(req?.api_version===1&&routes.includes(req.method)&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rid)&&req.params&&JSON.stringify(req).length<=250000,'Virheellinen TEST-tuontipyyntö');
     const actor=(e.actor||'').toLowerCase();if(e.mode!=='TEST'||actor!==e.owner)fail('Vain omistajan luvitettu TEST-tuontiesikatselu','NOT_READY');
     const data=e.lock(()=>{
       const t=e.load(),kind=req.method==='accounting.previewCashVatOpeningImport'?'opening':'bank';if(!enabled(t,e.mode,e.owner,actor,kind))fail('Vain omistajan luvitettu TEST-tuontiesikatselu','NOT_READY');
       if(!t.BillingAccess.some(g=>g.identity.toLowerCase()===actor&&g.status==='ACTIVE'&&g.role==='accountant'&&g.scope_json?.all_accounts===true))fail('Ei kirjanpito-oikeutta','FORBIDDEN');
       const p=req.params,policy=t.Settings.find(x=>x.key==='accounting_cash_policy_v1').value_json,day=e.today();
       if(kind==='bank')return bankPreview(t,e,policy,p,day);
       const {source,texts}=openingBundle(p),input_hashes=evidenceHashes(texts,p.expected_sha256,e.hash);
       const result=BillingCashVatOpening_.previewImport(t,e,source,policy,day);
       return {...result,format:p.format,input_hashes,test_only:true,can_apply:false,production_posting:false};
     });
     return {ok:true,data,request_id:rid,api_version:1};
   }catch(e){return {ok:false,error:{code:e.billingCode||'INTERNAL',message:e.billingCode?e.message:'TEST-tuontiesikatselun virhe',field_errors:[],retryable:!!e.retryable},request_id:rid,api_version:1};}
 }
 return {routes,enabled,serve,strictJson,csv,camt,bankPreview};
})();

const BILLING_JOURNAL_DEF_={primary_key:'journal_id',columns:['journal_id','source_key','source_invoice_id','source_hash','original_invoice_id','accounting_date','period_id','fiscal_year_id','proposal_fingerprint','proposal_json','status','approved_by','approved_at','review_reason','total_debit_cents','total_credit_cents'],unique:[['source_key'],['source_invoice_id']],foreign_keys:{source_invoice_id:'Invoices.invoice_id',original_invoice_id:'Invoices.invoice_id'},enums:{status:['POSTED_TEST','POSTED']}};
const BILLING_CASH_VAT_DEF_={primary_key:'entry_id',columns:['entry_id','source_key','source_invoice_id','source_hash','event_id','entry_type','accounting_date','vat_period_id','status','fingerprint','proposal_json','approved_by','approved_at','review_reason','total_debit_cents','total_credit_cents'],unique:[['source_key'],['source_invoice_id','event_id']],foreign_keys:{source_invoice_id:'Invoices.invoice_id'},enums:{status:['POSTED_TEST'],entry_type:['ACCRUAL','PAYMENT','REVERSAL','CREDIT','BACKSTOP','BAD_DEBT','RECOVERY','REFUND']}};
const BILLING_CASH_BANK_DEF_={primary_key:'entry_id',columns:['entry_id','payment_id','reverses_payment_id','source_key','source_hash','accounting_date','period_id','status','fingerprint','proposal_json','approved_by','approved_at','review_reason','total_debit_cents','total_credit_cents'],unique:[['source_key'],['payment_id']],foreign_keys:{payment_id:'Payments.payment_id',reverses_payment_id:'Payments.payment_id'},enums:{status:['POSTED_TEST']}};
const BILLING_CASH_EXCEPTION_DEF_={primary_key:'evidence_id',columns:['evidence_id','invoice_id','source_hash','evidence_kind','event_date','document_ref','document_hash','source','external_account_key','external_transaction_id','payload_json','fingerprint','recorded_by','recorded_at','review_reason'],unique:[['document_ref'],['document_hash'],['source','external_account_key','external_transaction_id']],foreign_keys:{invoice_id:'Invoices.invoice_id'},enums:{evidence_kind:['BAD_DEBT','RECOVERY','REFUND','CUTOVER']}};
const BILLING_CASH_PURCHASE_DEFS_={
  CashVatPurchases:{primary_key:'purchase_id',columns:['purchase_id','supplier_key','document_number','evidence_id','evidence_sha256','invoice_date','performance_date','gross_cents','vat_cents','source_hash','source_json','status','approved_by','approved_at','review_reason'],unique:[['supplier_key','document_number'],['evidence_id'],['evidence_sha256']],foreign_keys:{},enums:{status:['APPROVED_TEST']}},
  CashVatPurchaseEvents:{primary_key:'event_id',columns:['event_id','purchase_id','event_type','event_date','sequence_no','gross_cents','source','external_account_key','external_transaction_id','evidence_id','evidence_sha256','reverses_event_id','refunds_credit_id','source_hash','source_json','status','approved_by','approved_at','review_reason'],unique:[['purchase_id','sequence_no'],['source','external_account_key','external_transaction_id'],['reverses_event_id']],foreign_keys:{purchase_id:'CashVatPurchases.purchase_id',reverses_event_id:'CashVatPurchaseEvents.event_id',refunds_credit_id:'CashVatPurchaseEvents.event_id'},enums:{status:['APPROVED_TEST'],event_type:['PAYMENT','REVERSAL','CREDIT','REFUND']}},
  CashVatPurchaseEntries:{primary_key:'entry_id',columns:['entry_id','source_key','purchase_id','event_id','source_hash','entry_type','accounting_date','vat_period_id','status','fingerprint','proposal_json','approved_by','approved_at','review_reason','total_debit_cents','total_credit_cents'],unique:[['source_key'],['purchase_id','event_id']],foreign_keys:{purchase_id:'CashVatPurchases.purchase_id'},enums:{status:['POSTED_TEST'],entry_type:['ACCRUAL','PAYMENT','REVERSAL','CREDIT','REFUND']}}
};
const BILLING_PURCHASE_INTAKE_DEFS_={
 CashPurchaseIntake:{primary_key:'intake_id',columns:['intake_id','supplier_legal_key','document_number','document_date','document_kind','source_hash','source_json','review_status','tax_review_reason_codes_json','purchase_id','recorded_by','recorded_at','review_reason'],unique:[['supplier_legal_key','document_number'],['purchase_id']],foreign_keys:{purchase_id:'CashVatPurchases.purchase_id'},enums:{review_status:['DOMESTIC_REVIEW','QUARANTINED','READY_FOR_AP_TEST','LINKED_AP_TEST'],document_kind:['INVOICE','RECEIPT','CREDIT']}},
 CashPurchaseIntakeEvidence:{primary_key:'evidence_row_id',columns:['evidence_row_id','intake_id','channel','evidence_id','evidence_sha256','source_hash','evidence_json','recorded_by','recorded_at','review_reason'],unique:[['evidence_id']],foreign_keys:{intake_id:'CashPurchaseIntake.intake_id'},enums:{channel:['ORIGINAL','FORWARDED','REVIEWED_OVERRIDE']}},
 CashPurchaseIntakeBank:{primary_key:'bank_match_id',columns:['bank_match_id','intake_id','source','external_account_key','external_transaction_id','amount_cents','booking_date','evidence_id','evidence_sha256','source_hash','evidence_json','recorded_by','recorded_at','review_reason'],unique:[['external_account_key','external_transaction_id'],['evidence_id'],['evidence_sha256']],foreign_keys:{intake_id:'CashPurchaseIntake.intake_id'},enums:{source:['SYNTHETIC','BANK_TEST']}}
};
const BILLING_CASH_MONTH_DEF_={primary_key:'packet_id',columns:['packet_id','period_id','fingerprint','packet_json','status','reviewed_by','reviewed_at','review_reason'],unique:[['period_id']],foreign_keys:{},enums:{status:['REVIEWED_TEST']}};
const BILLING_CASH_OPENING_DEFS_={
 CashVatOpeningRegisters:{primary_key:'opening_id',columns:['opening_id','cutover_date','chart_id','chart_hash','source_hash','review_fingerprint','source_json','status','reviewed_by','reviewed_at','review_reason'],unique:[['cutover_date']],foreign_keys:{},enums:{status:['REVIEWED_TEST']}},
 CashVatOpeningEntries:{primary_key:'entry_id',columns:['entry_id','opening_id','source_key','source_hash','accounting_date','period_id','status','fingerprint','proposal_json','approved_by','approved_at','review_reason','total_debit_cents','total_credit_cents'],unique:[['opening_id'],['source_key']],foreign_keys:{opening_id:'CashVatOpeningRegisters.opening_id'},enums:{status:['POSTED_TEST']}},
 CashVatOpeningSettlements:{primary_key:'settlement_id',columns:['settlement_id','opening_id','item_key','source_type','source','external_account_key','external_transaction_id','allocation_id','payment_id','event_date','amount_cents','reverses_settlement_id','evidence_json','source_hash','recorded_by','recorded_at','review_reason'],unique:[['source','external_account_key','external_transaction_id'],['allocation_id'],['reverses_settlement_id']],foreign_keys:{opening_id:'CashVatOpeningRegisters.opening_id',allocation_id:'PaymentAllocations.allocation_id',payment_id:'Payments.payment_id',reverses_settlement_id:'CashVatOpeningSettlements.settlement_id'},enums:{source_type:['DIRECT_BANK','ALLOCATION']}},
 CashVatOpeningSettlementEntries:{primary_key:'entry_id',columns:['entry_id','opening_id','settlement_id','item_key','source_key','source_hash','accounting_date','period_id','status','fingerprint','proposal_json','approved_by','approved_at','review_reason','total_debit_cents','total_credit_cents'],unique:[['settlement_id'],['source_key']],foreign_keys:{opening_id:'CashVatOpeningRegisters.opening_id',settlement_id:'CashVatOpeningSettlements.settlement_id'},enums:{status:['POSTED_TEST']}}
};

// Disposable browser-only exercise. Never import this into real CRM billingClient.
const Practice=(()=>{
'use strict';
const KEY='suppilo.finance.practice.v1',ACTOR='practice@example.invalid',ACCOUNT='ID99990001',BANK='SYNTHETIC-PRACTICE-BANK';
const seller={name:'Spara TEST Oy',tax_id:'TEST-ONLY-SPARA',address:'Harjoituskatu 1',postal_code:'00000',city:'Testikaupunki',country:'FI'};
const legacyBuyer={name:'Synteettinen Asiakas Oy',tax_id:'TEST-ONLY',address:'Testikatu 1',postal_code:'00000',city:'Testikaupunki',country:'FI'};
const companies=[
 {account_id:ACCOUNT,supplier_key:'SYNTHETIC-TEST-KIINTEISTO',buyer:{name:'TEST Kiinteistö Oy',tax_id:'TEST-ONLY',address:'Testikatu 1',postal_code:'00000',city:'Testikaupunki',country:'FI'}},
 {account_id:'ID99990002',supplier_key:'SYNTHETIC-TEST-TEKNIIKKA',buyer:{name:'TEST Tekniikka Oy',tax_id:'TEST-ONLY-2',address:'Testikatu 3',postal_code:'00000',city:'Testikaupunki',country:'FI'}}
];
const buyer=companies[0].buyer,company=id=>companies.find(c=>c.account_id===id);
const supplierName=k=>companies.find(c=>c.supplier_key===k)?.buyer.name||'Aiempi TEST-toimittaja';
const clone=x=>JSON.parse(JSON.stringify(x));
const expenseAccounts=[
 {code:'TEST-OSTOKULU',name:'Yleiset ostokulut'},
 {code:'TEST-KULU-VUOKRA',name:'Vuokrat ja toimitilat'},
 {code:'TEST-KULU-MATERIAALI',name:'Tarvikkeet ja materiaalit'},
 {code:'TEST-KULU-PALVELU',name:'Ostopalvelut'},
 {code:'TEST-KULU-OHJELMISTO',name:'Ohjelmistot ja lisenssit'},
 {code:'TEST-KULU-MATKA',name:'Matkakulut'},
 {code:'TEST-KULU-INFRA',name:'Infrakulut'},
 {code:'TEST-KULU-PALAVERI',name:'Palaverikulut'},
 {code:'TEST-KULU-MARKKINOINTI',name:'Markkinointikulut'},
 {code:'TEST-KULU-ALIHANKINTA',name:'Alihankinta'},
 {code:'TEST-KULU-ATK-PIEN',name:'ATK-laitteiden pienhankinnat'},
 {code:'TEST-KULU-TUOTANTO-OHJELMISTO',name:'Ohjelmistot tuotannossa'},
 {code:'TEST-KULU-AJONEUVO',name:'Ajoneuvokulut'},
 {code:'TEST-KULU-AJONEUVOLEASING',name:'Ajoneuvoleasing'},
 {code:'TEST-KULU-AJONEUVOVERO',name:'Ajoneuvovero'},
 {code:'TEST-KULU-AUTOHUOLTO',name:'Autohuolto, korjaus ja hinaus'},
 {code:'TEST-KULU-AUTOPAIKKA',name:'Autotalli- ja autopaikkavuokrat'},
 {code:'TEST-KULU-POLTTOAINE',name:'Polttoaine- ja sähköauton latauskulut'},
 {code:'TEST-KULU-TAKSI',name:'Taksi- ja kuljetuskulut'},
 {code:'TEST-KULU-VALITYS',name:'Välityskulut'},
 {code:'TEST-KULU-KATSASTUS',name:'Katsastukset'},
 {code:'TEST-KULU-HALLINTO',name:'Hallintopalvelut'},
 {code:'TEST-KULU-KOULUTUS',name:'Henkilökunnan koulutus'},
 {code:'TEST-KULU-HUOLTO',name:'Huollot, korjaukset ja asennukset'},
 {code:'TEST-KULU-KALUSTO',name:'Kone- ja kalustokulut'},
 {code:'TEST-KULU-KORKO',name:'Korkokulut'},
 {code:'TEST-KULU-KASITTELY',name:'Käsittelykulut ja palvelumaksut'},
 {code:'TEST-KULU-KAYTTOVUOKRA',name:'Käyttövuokrat'},
 {code:'TEST-KULU-LUPA',name:'Lupamaksut'},
 {code:'TEST-KULU-NEUVOTTELU',name:'Neuvottelukulut'},
 {code:'TEST-KULU-PIENHANKINTA',name:'Pienhankinnat'},
 {code:'TEST-KULU-PUHELIN',name:'Puhelin- ja tietoliikennekulut'},
 {code:'TEST-KULU-PESULA',name:'Pesulapalvelut'},
 {code:'TEST-KULU-TUTKIMUS',name:'Tutkimus- ja kehityskulut'},
 {code:'TEST-KULU-TYOVAATE',name:'Työvaatteet ja suojavälineet'},
 {code:'TEST-KULU-VAKUUTUS',name:'Vakuutukset'},
 {code:'TEST-KULU-VARASTO',name:'Varastovuokrat'},
 {code:'TEST-KULU-MUUT',name:'Muut liikekulut'}
];
// These are review labels, not expense accounts. Never turn tax, financing,
 // payroll or potentially restricted-deduction items into ordinary FULL-VAT
 // purchase postings simply because a bank transaction matches an amount.
const reviewLabels=['ALV ja verosuoritukset','Ennakkovero','Ennakonpidätysvelka','Laina, pääomalaina ja lainanlyhennys','Velan takaisinmaksu','Hyvitys / palautus','Myyntiraportti','Liittymismaksu / mahdollinen käyttöomaisuus','Edustuskulut','Henkilökunnan virkistys','Palkkiot ja palkat','TyEL-, YEL- ja työttömyysvakuutusmaksut','Työtapaturma- ja ryhmähenkivakuutus','Työterveyshuolto','Lahjoitukset','Ulosottokulut'];
const getExpenseAccounts=state=>[...expenseAccounts,...(state?.practiceExpenseAccounts||[])];
const expenseName=(code,state)=>getExpenseAccounts(state).find(a=>a.code===code)?.name||code;
const cashPolicy=x=>x.tables.Settings.find(r=>r.key==='accounting_cash_policy_v1').value_json;
const selectedExpense=(x,id)=>cashPolicy(x).practice_expense_by_purchase?.[id]||'TEST-OSTOKULU';
const K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
function hash(s){
 const input=new TextEncoder().encode(s),len=input.length,size=Math.ceil((len+9)/64)*64,b=new Uint8Array(size);b.set(input);b[len]=128;
 const v=new DataView(b.buffer);v.setUint32(size-8,Math.floor(len/0x20000000));v.setUint32(size-4,(len*8)>>>0);
 const H=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19],w=new Uint32Array(64),r=(x,n)=>(x>>>n)|(x<<(32-n));
 for(let off=0;off<size;off+=64){
  for(let i=0;i<16;i++)w[i]=v.getUint32(off+i*4);
  for(let i=16;i<64;i++){const a=w[i-15],z=w[i-2];w[i]=(w[i-16]+(r(a,7)^r(a,18)^(a>>>3))+w[i-7]+(r(z,17)^r(z,19)^(z>>>10)))>>>0;}
  let [a,c,d,e,f,g,h,j]=H;
  for(let i=0;i<64;i++){const t1=(j+(r(f,6)^r(f,11)^r(f,25))+((f&g)^(~f&h))+K[i]+w[i])>>>0,t2=((r(a,2)^r(a,13)^r(a,22))+((a&c)^(a&d)^(c&d)))>>>0;j=h;h=g;g=f;f=(e+t1)>>>0;e=d;d=c;c=a;a=(t1+t2)>>>0;}
  [a,c,d,e,f,g,h,j].forEach((x,i)=>H[i]=(H[i]+x)>>>0);
 }
 return H.map(x=>x.toString(16).padStart(8,'0')).join('');
}
function initial(){
 const t=Object.fromEntries([...Object.keys(BILLING_SCHEMA_.tables),'JournalEntries','CashVatEntries','CashVatBankEntries','CashVatExceptionEvidence','CashVatReviewPackets',...Object.keys(BILLING_CASH_PURCHASE_DEFS_),...Object.keys(BILLING_PURCHASE_INTAKE_DEFS_)].map(n=>[n,[]]));
 const accounts={receivables:'TEST-1700',sales_income:'TEST-3000',deferred_output_vat:'TEST-ODOTTAVA-MYYNTIALV',output_vat:'TEST-2939',bank_clearing:'TEST-SELVITYS'},purchase={expense:'TEST-OSTOKULU',payables:'TEST-OSTOVELKA',deferred_input_vat:'TEST-ODOTTAVA-OSTOALV',deductible_input_vat:'TEST-VAHENNETTAVA-ALV'};
 const policy={basis:'CASH',preview_enabled:true,eligibility_verified:true,consistent_sales_and_purchases:true,statutory_calendar_turnover_cents:0,eligibility_year:'2027',transition_date:'2027-01-01',journal_test_enabled:true,journal_bank_test_enabled:true,journal_bank_required:true,journal_exception_test_enabled:true,purchase_journal_test_enabled:true,journal_chart_verified:true,journal_chart_id:'TEST-PRACTICE',journal_accounts:accounts,purchase_accounts:purchase,journal_chart_accounts:[...Object.values(accounts),...Object.values(purchase),'TEST-PANKKI','TEST-LUOTTOTAPPIO'].map(code=>({code,active:true})),journal_bank_accounts:{[BANK]:'TEST-PANKKI'},journal_bad_debt_expense_account:'TEST-LUOTTOTAPPIO',journal_periods:Array.from({length:12},(_,i)=>({period_id:'2027-'+String(i+1).padStart(2,'0'),status:'OPEN'})),monthly_reconciliation_test_enabled:true};
 const settings={environment:'TEST',delivery_enabled:false,next_invoice_number:900001,invoice_prefix:'TEST-',payment_term_days:14,allowed_tax_rates:{FI_STANDARD:2550},seller:clone(seller),accounting_sales_v1:{basis:'CASH'},accounting_cash_policy_v1:policy,purchase_intake_v1:{test_enabled:true}};
 t.Settings=Object.entries(settings).map(([key,value_json])=>({key,value_json,version:1,updated_at:'2027-01-01T10:00:00Z',updated_by:ACTOR}));
 t.BillingAccess=['viewer','editor','approver','accountant'].map((role,i)=>({access_id:'TEST-ACCESS-'+i,identity:ACTOR,role,scope_json:{all_accounts:true},status:'ACTIVE'}));
 return upgrade({version:2,date:'2027-01-01',tables:t});
}
function upgrade(x){
 const policy=cashPolicy(x);
 if(policy.journal_chart_id!=='TEST-PRACTICE')throw Error('Väärä harjoitustilikartta.');
 x.practiceExpenseAccounts??=[];
 if(!Array.isArray(x.practiceExpenseAccounts)||x.practiceExpenseAccounts.length>100||x.practiceExpenseAccounts.some(a=>!/^TEST-KULU-OMA-[0-9]{3}$/.test(a.code)||typeof a.name!=='string'||a.name.length<2||a.name.length>80))throw Error('Harjoituksen omat kulutilit eivät kelpaa.');
 for(const a of getExpenseAccounts(x))if(!policy.journal_chart_accounts.some(c=>c.code===a.code))policy.journal_chart_accounts.push({code:a.code,active:true});
 policy.practice_expense_by_purchase??={};
 x.practiceBank??=[];
 x.practiceStatements??=[];
 if(!Array.isArray(x.practiceStatements)||x.practiceStatements.length>12)throw Error('TEST-tiliotteet eivät kelpaa.');
 policy.bank_import_preview_test_enabled=true;
 return x;
}
const validDate=d=>/^2027-\d\d-\d\d$/.test(d)&&!isNaN(Date.parse(d))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
function create(storage,uuid,locks){
 const accounts=companies.map(c=>({spara_id:c.account_id,yritys_nimi:c.buyer.name,juridinen_yhtio:c.buyer.name,y_tunnus:c.buyer.tax_id,osoite:c.buyer.address,postinumero:c.buyer.postal_code,kaupunki:c.buyer.city}));
 function read(){
  const raw=storage.getItem(KEY);if(raw===null)return initial();
  const x=JSON.parse(raw);
  if(![1,2].includes(x.version)||!validDate(x.date)||!x.tables||!Object.keys(initial().tables).every(k=>Array.isArray(x.tables[k]))||x.tables.Settings.find(r=>r.key==='environment')?.value_json!=='TEST'||x.tables.Settings.find(r=>r.key==='invoice_prefix')?.value_json!=='TEST-')throw Error('Harjoitustieto ei kelpaa. Nollaa vain harjoitusdata.');
  // Upgrade only the practice configuration; existing immutable invoice snapshots,
  // hashes, purchase sources, numbering, events and journal entries are not changed.
  const setting=x.tables.Settings.find(r=>r.key==='seller');
  if(!setting)throw Error('Harjoitusyrityksen asetukset puuttuvat.');
  if(x.version===1){const previous=setting.value_json;
   if(previous?.name!=='Synteettinen Myyjä Oy'||previous.tax_id!=='TEST-ONLY')throw Error('Vanhan harjoitusyrityksen asetukset eivät täsmää.');
   setting.value_json=clone(seller);setting.version++;x.version=2;
  }
  if(BillingCore_.canonical(setting.value_json)!==BillingCore_.canonical(seller))throw Error('Vain Spara TEST Oy:n harjoitustila sallitaan.');
  return upgrade(x);
 }
 const save=x=>storage.setItem(KEY,JSON.stringify(x));
 const serial=fn=>locks.request(KEY,fn);
 const allow=/^(accounts\.(get|search)|invoices\.(list|get|createDraft|updateDraft|preview|issue|creditDraft|abandonDraft)|account\.summary|reskontra\.summary|payments\.import|operations\.get|accounting\.(journalConfig|cashVatEventProposals|approveCashVatEvent|cashVatTestJournal|cashVatBankProposal|approveCashVatBank|cashVatBankReconciliation|cashVatPurchaseList|recordCashVatPurchase|recordCashVatPurchasePayment|recordCashVatPurchaseCredit|cashVatPurchaseProposals|approveCashVatPurchaseEvent|cashVatPurchaseJournal|cashVatMonthlyReconciliation|purchaseIntakeList|purchaseIntakeGet|recordPurchaseIntake|matchPurchaseIntakeBank|previewCashVatBankStatement))$/;
 function perform(method,params={},x=read(),persist=true){
   if(!allow.test(method))throw Error('Toiminto ei kuulu paikalliseen harjoitukseen.');
   const request={api_version:1,request_id:uuid(),method,params},env={mode:'TEST',actor:ACTOR,owner:ACTOR,uuid,hash,now:()=>x.date+'T10:00:00Z',today:()=>x.date,lock:f=>f(),load:()=>clone(x.tables),commit:t=>{x.tables=clone(t);if(persist)save(x);},crm:{getCrmAccount:id=>clone(accounts.find(a=>a.spara_id===id)||null),getCrmContact:()=>null,getCrmDeal:()=>null,searchAccounts:q=>accounts.filter(a=>[a.yritys_nimi,a.spara_id,a.y_tunnus].some(v=>v.toLowerCase().includes(q.toLowerCase()))).map(a=>({account_id:a.spara_id,name:a.yritys_nimi,tax_id:a.y_tunnus}))}};
   if(params.account_id&&!company(params.account_id))throw Error('Vain harjoitusasiakas.');
   if(method==='invoices.updateDraft'&&params.patch?.buyer_snapshot_json){
    const i=x.tables.Invoices.find(i=>i.invoice_id===params.invoice_id),c=company(i?.account_id);
    const allowed=c?[c.buyer,...(i.account_id===ACCOUNT?[legacyBuyer]:[])]:[];
    if(!allowed.some(b=>BillingCore_.canonical(params.patch.buyer_snapshot_json)===BillingCore_.canonical(b)))throw Error('Vain laskun oma harjoitusasiakas.');
   }
   const result=method==='accounting.previewCashVatBankStatement'?BillingCashVatImportPreview_.serve(request,env):BillingCashVatPurchases_.routes.includes(method)?BillingCashVatPurchases_.serve(request,env):BillingPurchaseIntake_.routes.includes(method)?BillingPurchaseIntake_.serve(request,env):BillingCore_.serve(request,env);
   if(!result.ok)throw Error(result.error.message+' ('+result.error.code+')');
   return result.data;
 }
 const rpc=(method,params={})=>serial(()=>perform(method,params));
 // Simulate an incoming original document from a fixed fictional counterparty.
 // The canonical intake engine persists its identity, evidence hash and review state.
 function receiveState(x,account_id,net,kind,rate,day,statementRef=null){
   const c=company(account_id);if(!c)throw Error('Vain harjoitustoimittaja.');
   if(!Number.isSafeInteger(net)||net<2||net>700000000||!['INVOICE','RECEIPT'].includes(kind))throw Error('Virheellinen TEST-tositesumma tai laji.');
   if(!BillingCashVat_.practiceTaxCode(cashPolicy(x),rate))throw Error('Valitse harjoituksen ALV-kanta.');
   const vat=Math.floor((net*rate+5000)/10000);
   if(rate>0&&vat===0)throw Error('Anna suurempi harjoitussumma.');
   const count=x.tables.CashPurchaseIntake.filter(i=>i.supplier_legal_key===c.supplier_key).length;
   const ref=statementRef??(c.supplier_key+'-'+String(count+1).padStart(4,'0')),evidence_id=ref+'-ORIGINAL';
   const source={supplier_legal_key:c.supplier_key,supplier_country:'FI',supplier_identity_verified:true,document_number:ref,document_kind:kind,document_date:day,performance_date:day,currency:'EUR',gross_cents:net+vat,supplier_vat_cents:vat,reverse_charge:false,deduction:'FULL',ordinary:true,tax_lines:[{gross_cents:net+vat,supplier_vat_cents:vat,vat_bps:rate}]};
   const evidence_sha256=hash(BillingCore_.canonical({source,sender:c.buyer,recipient:seller}));
   if(statementRef){
    const old=x.tables.CashPurchaseIntake.find(i=>i.document_number===statementRef);
    if(old){
     if(BillingCore_.canonical(old.source_json)!==BillingCore_.canonical(source))throw Error('Tapahtumalle on jo luotu erilainen TEST-tosite. Tarkista saapuneet tositteet.');
     return {intake:clone(old),duplicate:true};
    }
   }
   return perform('accounting.recordPurchaseIntake',{source,evidence:{channel:'ORIGINAL',evidence_id,evidence_sha256},confirm_review:true,review_reason:'Synteettinen vastaanottosimulaatio; ei oikea liite'},x);
 }
 function receive(account_id,net,kind='INVOICE',rate=2550){return serial(()=>{const x=read();return receiveState(x,account_id,net,kind,rate,x.date);});}
 function accept(intake_id,expense='TEST-OSTOKULU'){
  return serial(()=>{
   const x=read(),r=perform('accounting.purchaseIntakeGet',{intake_id},x),i=r.intake;
   if(!companies.some(c=>c.supplier_key===i.supplier_legal_key)||!['READY_FOR_AP_TEST','LINKED_AP_TEST'].includes(i.review_status))throw Error('TEST-tosite vaatii tarkastuksen.');
   const original=r.evidence.find(e=>e.channel==='ORIGINAL');if(!original)throw Error('Alkuperäinen TEST-tosite puuttuu.');
   const z=i.source_json;
   const source={document_kind:z.document_kind,supplier_key:i.supplier_legal_key,document_number:i.document_number,evidence_id:original.evidence_id,evidence_sha256:original.evidence_sha256,invoice_date:z.document_date,performance_date:z.performance_date,gross_cents:z.gross_cents,vat_cents:z.supplier_vat_cents,currency:'EUR',domestic:true,ordinary:true,fully_deductible:true,tax_code:BillingCashVat_.practiceTaxCode(cashPolicy(x),z.tax_lines[0].vat_bps),vat_bps:z.tax_lines[0].vat_bps};
   if(!getExpenseAccounts(x).some(a=>a.code===expense))throw Error('Valitse harjoituksen kulutili.');
   const result=perform('accounting.recordCashVatPurchase',{source,confirm_review:true,review_reason:'Synteettinen saapunut TEST-tosite hyväksytty'},x,false);
   if(!result.duplicate)setExpense(x,result.purchase.purchase_id,expense);
   save(x);return result;
  });
 }
 function setExpense(x,id,code){
  if(!getExpenseAccounts(x).some(a=>a.code===code)||!x.tables.CashVatPurchases.some(p=>p.purchase_id===id))throw Error('Valitse harjoituksen kulutili.');
  if(x.tables.CashVatPurchaseEntries.some(p=>p.purchase_id===id))throw Error('Kirjattua kulutiliä ei voi muuttaa. Harjoittele uudella tositteella.');
  if(code==='TEST-OSTOKULU')delete cashPolicy(x).practice_expense_by_purchase[id];
  else cashPolicy(x).practice_expense_by_purchase[id]=code;
 }
 function addExpense(name){
  return serial(()=>{const x=read();
   if(typeof name!=='string')throw Error('Anna kulutilin nimi.');
   name=name.trim().replace(/\s+/g,' ');
   if(name.length<2||name.length>80||/[\x00-\x1f\x7f]/.test(name))throw Error('Anna 2–80 merkin kulutilin nimi.');
   if(getExpenseAccounts(x).some(a=>a.name.toLocaleLowerCase('fi-FI')===name.toLocaleLowerCase('fi-FI')))throw Error('Samanniminen TEST-kulutili on jo olemassa.');
   if(x.practiceExpenseAccounts.length>=100)throw Error('Harjoitukseen mahtuu 100 omaa kulutiliä.');
   const code='TEST-KULU-OMA-'+String(x.practiceExpenseAccounts.length+1).padStart(3,'0');
   const a={code,name};x.practiceExpenseAccounts.push(a);cashPolicy(x).journal_chart_accounts.push({code,active:true});save(x);return clone(a);
  });
 }
 function chooseExpense(id,code){return serial(()=>{const x=read();setExpense(x,id,code);save(x);});}
 // Bank entries are simulated independently of documents; only matching creates
 // a purchase payment. Both canonical evidence and payment commit together.
 function simulateBank(amount){
  return serial(()=>{const x=read();if(!Number.isSafeInteger(amount)||amount<=0||amount>1000000000)throw Error('Virheellinen TEST-pankkisumma.');
   const ref='SYNTHETIC-'+uuid().toUpperCase(),b={source:'SYNTHETIC',external_account_key:BANK,external_transaction_id:ref,amount_cents:amount,booking_date:x.date,value_date:x.date,reference:null,evidence_id:ref,evidence_sha256:hash(ref)};
   x.practiceBank.push(b);save(x);return clone(b);
  });
 }
 function matchBankState(x,intake_id,transaction_id){
   const b=x.practiceBank.find(v=>v.external_transaction_id===transaction_id),i=x.tables.CashPurchaseIntake.find(v=>v.intake_id===intake_id);
   if(!b||!i?.purchase_id||i.review_status!=='LINKED_AP_TEST')throw Error('Hyväksy ensin ostotosite ja valitse TEST-pankkitapahtuma.');
   const existing=x.tables.CashPurchaseIntakeBank.find(v=>v.external_transaction_id===transaction_id);
   if(existing&&existing.intake_id!==intake_id)throw Error('Pankkitapahtuma on jo täsmäytetty toiseen tositteeseen.');
   const paid=x.tables.CashVatPurchaseEvents.filter(v=>v.purchase_id===i.purchase_id&&v.event_type==='PAYMENT'&&v.external_transaction_id!==transaction_id).reduce((n,v)=>n+v.gross_cents,0),open=i.source_json.gross_cents-paid;
   if(b.amount_cents>open||i.document_kind==='RECEIPT'&&b.amount_cents!==open)throw Error('Pankkisumma ei täsmää avoimeen kuittiin tai laskuun.');
   const m=perform('accounting.matchPurchaseIntakeBank',{intake_id,bank:b,confirm_review:true,review_reason:'Synteettinen kohdistus'},x,false);
   const p=perform('accounting.recordCashVatPurchasePayment',{purchase_id:i.purchase_id,payment:b,confirm_review:true,review_reason:'Synteettinen täsmäytetty ostomaksu'},x,false);
   return {match:m.bank_match,event:p.event,duplicate:m.duplicate&&p.duplicate};
 }
 function matchBank(intake_id,transaction_id){return serial(()=>{const x=read(),r=matchBankState(x,intake_id,transaction_id);save(x);return r;});}
 // Statement records are only local, unposted synthetic source drafts. The
 // exact canonical engine remains the authority for balance and identity.
 const header='external_transaction_id;booking_date;value_date;amount_cents;reference;booking_status;reversal_indicator';
 const monthOK=m=>/^2027-(0[1-9]|1[0-2])$/.test(m);
 function lastDay(month){if(!monthOK(month))throw Error('Valitse harjoituskuukausi.');return new Date(Date.UTC(2027,Number(month.slice(5)),0)).toISOString().slice(0,10);}
 function previousMonth(month){return month==='2027-01'?null:'2027-'+String(Number(month.slice(5))-1).padStart(2,'0');}
 function statementMeta(x,meta){
  const {month,end,opening_cents,closing_cents}=meta;
  if(!monthOK(month)||!validDate(end)||end.slice(0,7)!==month||end>x.date)throw Error('Tiliotteen päättymispäivä ei saa olla harjoituspäivän jälkeen.');
  return {statement_id:'SYNTHETIC-STATEMENT-'+month,external_account_key:BANK,currency:'EUR',period_start:month+'-01',period_end:end,opening_balance_cents:opening_cents,closing_balance_cents:closing_cents};
 }
 const quote=s=>'"'+String(s??'').replace(/"/g,'""')+'"';
 function statementCSV(rows){
  if(!Array.isArray(rows)||rows.length>200)throw Error('Tiliotteelle mahtuu enintään 200 TEST-tapahtumaa.');
  return [header,...rows.map(r=>[r.external_transaction_id,r.booking_date,r.value_date,r.amount_cents,r.reference||'', 'BOOK',String(r.reversal_indicator===true)].map(quote).join(';'))].join('\n');
 }
 function statementPreview(x,meta,rows,raw=null,delimiter=';'){
  const statement=statementMeta(x,meta),text=raw??statementCSV(rows);
  const result=perform('accounting.previewCashVatBankStatement',{format:'CSV',text,delimiter,statement},x,false);
  const prior=x.practiceStatements.find(s=>s.month===previousMonth(meta.month)),previousClosing=prior&&prior.end===lastDay(prior.month)&&prior.reconciled?prior.closing_cents:null;
  const openingMatches=prior?previousClosing!=null&&previousClosing===meta.opening_cents:true;
  const foreign=new Set(x.practiceStatements.filter(s=>s.month!==meta.month).flatMap(s=>s.rows.map(r=>r.external_transaction_id.toUpperCase())));
  const old=x.practiceStatements.find(s=>s.month===meta.month);
  const locked=!!old&&(x.practiceStatements.some(s=>s.month>meta.month)||old.rows.some(r=>x.tables.Payments.some(p=>p.external_transaction_id.toUpperCase()===r.external_transaction_id.toUpperCase())||x.tables.CashPurchaseIntakeBank.some(p=>p.external_transaction_id.toUpperCase()===r.external_transaction_id.toUpperCase())));
  if(result.transactions.some(r=>foreign.has(r.external_transaction_id.toUpperCase())))throw Error('Sama pankkitapahtumatunnus on jo toisen kuukauden tiliotteella.');
  if(result.transactions.some(r=>x.practiceBank.some(b=>b.external_transaction_id.toUpperCase()===r.external_transaction_id.toUpperCase()&&(b.external_transaction_id!==r.external_transaction_id||b.amount_cents!==-r.amount_cents||b.booking_date!==r.booking_date||b.value_date!==r.value_date||(b.reference??null)!==(r.reference??null)))))throw Error('Sama TEST-pankkitapahtuma on jo eri sisällöllä.');
  return {...result,previousClosing,priorIncomplete:!!prior&&previousClosing==null,openingMatches,locked,reviewReady:result.ready_for_owner_review&&openingMatches};
 }
 function normalizedRows(result,rows){
  return result.transactions.map((r,n)=>{
   const description=rows?.[n]?.description||'';
   if(typeof description!=='string'||description.length>160||/[\x00-\x1f]/.test(description))throw Error('TEST-selitteen enimmäispituus on 160 merkkiä.');
   return {external_transaction_id:r.external_transaction_id,booking_date:r.booking_date,value_date:r.value_date,amount_cents:r.amount_cents,reference:r.reference??'',reversal_indicator:r.reversal_indicator,description};
  });
 }
 function statementStatus(month){return serial(()=>{const x=read();if(!monthOK(month))throw Error('Valitse harjoituskuukausi.');const saved=x.practiceStatements.find(s=>s.month===month),prior=x.practiceStatements.find(s=>s.month===previousMonth(month)),previousClosing=prior&&prior.reconciled&&prior.end===lastDay(prior.month)?prior.closing_cents:null;return {saved:clone(saved??null),previousClosing,priorIncomplete:!!prior&&previousClosing==null,latestEnd:[lastDay(month),x.date].sort()[0],preview:saved?statementPreview(x,saved,saved.rows):null};});}
 function previewStatement(meta,rows){return serial(()=>statementPreview(read(),meta,rows));}
 function importStatement(meta,text,delimiter){return serial(()=>{const result=statementPreview(read(),meta,null,text,delimiter);return {rows:normalizedRows(result),preview:result};});}
 function saveStatement(meta,rows){return serial(()=>{
  const x=read(),p=statementPreview(x,meta,rows),old=x.practiceStatements.find(s=>s.month===meta.month),clean=normalizedRows(p,rows),data={month:meta.month,end:meta.end,opening_cents:meta.opening_cents,closing_cents:meta.closing_cents,rows:clean,reconciled:p.reviewReady,source_hash:p.statement_hash};
  if(!old&&x.practiceStatements.some(s=>s.month>meta.month))throw Error('Myöhempi TEST-tiliote on jo tallennettu. Harjoittele aikajärjestyksessä.');
  if(p.priorIncomplete)throw Error('Täydennä ja täsmäytä ensin edellisen kuukauden TEST-tiliote.');
  if(!p.openingMatches)throw Error('Alkusaldo ei täsmää edelliseen TEST-loppusaldoon.');
  if(p.locked&&BillingCore_.canonical(old)!==BillingCore_.canonical(data))throw Error('Tiliote on lukittu kohdistusten tai myöhempien kuukausien vuoksi. Käytä erillistä oikaisua.');
  x.practiceStatements=x.practiceStatements.filter(s=>s.month!==meta.month);x.practiceStatements.push(data);save(x);return p;
 });}
 // Creating a missing practice receipt does not accept, match or post it.
 // The booking date and gross amount are fixed by the saved synthetic source.
 function receiveStatementReceipt(month,transaction_id,account_id,rate){
  return serial(()=>{const x=read(),s=x.practiceStatements.find(v=>v.month===month);
   if(!s)throw Error('Tallenna TEST-tiliote ensin.');
   const p=statementPreview(x,s,s.rows),r=p.transactions.find(v=>v.external_transaction_id===transaction_id);
   if(!p.reviewReady||!r||r.status!=='NEW_REVIEW'||r.amount_cents>=0||r.reversal_indicator||r.booking_date!==r.value_date||r.reference&&!/^SYNTHETIC-[A-Za-z0-9._:-]+$/.test(r.reference))throw Error('Tapahtuma ei kelpaa TEST-kuitin luontiin.');
   if(!Number.isInteger(rate)||!BillingCashVat_.practiceTaxCode(cashPolicy(x),rate))throw Error('Valitse harjoituksen ALV-kanta.');
   const gross=-r.amount_cents,net=Math.round(gross*10000/(10000+rate));
   if(net+Math.floor((net*rate+5000)/10000)!==gross)throw Error('Summaa ei voi jakaa valitulla ALV-kannalla sentilleen. Tarkista tosite.');
   const ref='SYNTHETIC-RECEIPT-'+hash(transaction_id.toUpperCase()).slice(0,32).toUpperCase();
   return receiveState(x,account_id,net,'RECEIPT',rate,r.booking_date,ref);
  });
 }
 function matchStatement(month,transaction_id,{intake_id,invoice_id}={}){
  return serial(()=>{const x=read(),s=x.practiceStatements.find(v=>v.month===month);if(!s)throw Error('Tallenna TEST-tiliote ensin.');
   const p=statementPreview(x,s,s.rows),r=p.transactions.find(v=>v.external_transaction_id===transaction_id);
   if(!p.reviewReady||!r||r.status!=='NEW_REVIEW'||r.reversal_indicator||r.booking_date!==r.value_date)throw Error('Tapahtuma ei ole valmis tavalliseen TEST-kohdistukseen. Tarkista saldo ja tapahtuma.');
   if(r.amount_cents<0&&intake_id&&!invoice_id){
    if(r.reference&&!/^SYNTHETIC-[A-Za-z0-9._:-]+$/.test(r.reference))throw Error('Ostomaksun viitteen on oltava synteettinen TEST-viite.');
    const b={source:'SYNTHETIC',external_account_key:BANK,external_transaction_id:r.external_transaction_id,amount_cents:-r.amount_cents,booking_date:r.booking_date,value_date:r.value_date,reference:r.reference,evidence_id:r.external_transaction_id,evidence_sha256:r.source_hash};
    if(!x.practiceBank.some(v=>v.external_transaction_id===r.external_transaction_id))x.practiceBank.push(b);
    const result=matchBankState(x,intake_id,r.external_transaction_id);save(x);return result;
   }
   if(r.amount_cents>0&&invoice_id&&!intake_id){
    const i=x.tables.Invoices.find(v=>v.invoice_id===invoice_id),ref=String(r.reference||'').replace(/\s/g,'');
    if(!i||i.state!=='ISSUED'||i.kind!=='INVOICE'||!ref||ref!==i.reference||r.booking_date<i.issue_date)throw Error('Valitse viitteeltään vastaava vahvistettu TEST-myyntilasku.');
    const open=perform('invoices.list',{account_id:i.account_id},x,false).items.find(v=>v.invoice_id===invoice_id)?.balance_cents;
    if(!Number.isSafeInteger(open)||open<r.amount_cents)throw Error('Maksu ylittää avoimen saatavan.');
    const result=perform('payments.import',{source:'SYNTHETIC',batch_id:'TEST-STATEMENT-'+month,transactions:[{external_account_key:BANK,external_transaction_id:r.external_transaction_id,amount_cents:r.amount_cents,booking_date:r.booking_date,value_date:r.value_date,reference:ref}]},x,false);
    if(result.accepted.length!==1||result.unmatched.length||!x.tables.PaymentAllocations.some(a=>a.payment_id===result.accepted[0]&&a.invoice_id===invoice_id&&a.amount_cents===r.amount_cents))throw Error('Maksu ei kohdistunut yksiselitteisesti.');
    save(x);return result;
   }
   throw Error('Valitse tapahtuman suuntaa vastaava TEST-tosite.');
  });
 }
 return {rpc,receive,receiveStatementReceipt,accept,chooseExpense,addExpense,simulateBank,matchBank,statementStatus,previewStatement,importStatement,saveStatement,matchStatement,read:()=>serial(()=>clone(read())),setDate:d=>serial(()=>{if(!validDate(d))throw Error('Valitse päivä vuodelta 2027.');const x=read();if(d<x.date)throw Error('Harjoituspäivää ei siirretä taaksepäin; nollaa jakso tarvittaessa.');x.date=d;save(x);}),reset:()=>serial(()=>{storage.removeItem(KEY);})};
}
return {create,key:KEY,account:ACCOUNT,bank:BANK,buyer:clone(buyer),seller:clone(seller),companies:clone(companies),supplierName,expenseAccounts:clone(expenseAccounts),reviewLabels:clone(reviewLabels),getExpenseAccounts,expenseName,selectedExpense,hash};
})();

;globalThis.Practice=Practice;
