// #207: PDF snapshot archiving and simulation-only dispatch.
// Drive I/O is outside ScriptLock. A persisted reservation precedes every archive write.
const BillingDelivery_ = (() => {
  const fail=(code,message)=>{throw Object.assign(Error(message),{billingCode:code});};
  const need=(c,m='Virheellinen pyyntö')=>{if(!c)fail('VALIDATION',m);};
  const clone=x=>JSON.parse(JSON.stringify(x));
  const canonical=BillingCore_.canonical;
  const routes=['pdf.archive','dispatches.send','dispatches.get','pdf.templatePreview','pdf.templateSample'];
  const keys=(table,row,exclude=[])=>Object.fromEntries(BILLING_SCHEMA_.tables[table].columns.filter(k=>!exclude.includes(k)).map(k=>[k,row[k]??null]));
  const verified=(t,i,e)=>{
    need(i.state==='ISSUED','Laskua ei ole vahvistettu');
    const rows=t.InvoiceRows.filter(r=>r.invoice_id===i.invoice_id).sort((a,b)=>a.row_no-b.row_no);
    const credit=t.CreditNotes.find(r=>r.credit_invoice_id===i.invoice_id)||null;
    const digest=e.hash(canonical({invoice:keys('Invoices',i,['immutable_hash','state','dispute_state','version','updated_at']),rows:rows.map(r=>keys('InvoiceRows',r)),credit:credit?keys('CreditNotes',credit):null}));
    if(digest!==i.immutable_hash)fail('UNKNOWN_OUTCOME','Laskun alkuperäistä sisältöä ei voitu varmistaa');
    return {invoice:clone(i),rows:clone(rows),credit:clone(credit),original_number:credit?t.Invoices.find(x=>x.invoice_id===credit.original_invoice_id)?.invoice_number:null};
  };
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const eur=n=>{need(Number.isSafeInteger(n));const sign=n<0?'−':'';n=Math.abs(n);return sign+Math.floor(n/100)+','+String(n%100).padStart(2,'0')+' €';};
  const party=p=>[p?.name,p?.tax_id,p?.address,[p?.postal_code,p?.city].filter(Boolean).join(' '),p?.country].map(esc).join('<br>');
  function html(s,mode='TEST'){
    const template=s.invoice.seller_snapshot_json?.invoice_template_v1;
    if(template)return styledHtml(s,mode,BillingCore_.invoiceTemplate(template),false);
    return legacyHtml(s,mode);
  }
  // Old snapshots keep their exact v1 renderer; a saved invoice layout is a
  // separate immutable, versioned value inside new invoice seller snapshots.
  function legacyHtml(s,mode='TEST'){
    const i=s.invoice,draft=i.state==='DRAFT';
    const rows=s.rows.map(r=>'<tr><td>'+esc(r.description)+'</td><td>'+esc(r.quantity_milli/1000)+' '+esc(r.unit)+'</td><td>'+eur(r.unit_net_cents)+'</td><td>'+esc(r.discount_bps/100)+' %</td><td>'+esc(r.vat_bps/100)+' %</td><td>'+eur(r.net_cents)+'</td><td>'+eur(r.gross_cents)+'</td></tr>').join('');
    const taxes=(i.tax_breakdown_json||[]).map(t=>'<tr><td>'+esc(t.vat_bps/100)+' %</td><td>'+eur(t.net_cents)+'</td><td>'+eur(t.vat_cents)+'</td></tr>').join('');
    return '<!DOCTYPE html><html lang="fi"><head><meta charset="utf-8"><style>@page{size:A4;margin:16mm}body{font-family:Arial,sans-serif;color:#14243b;font-size:10pt}h1{font-size:22pt;margin-bottom:8px}table{width:100%;border-collapse:collapse;table-layout:auto}thead{display:table-header-group}tr{page-break-inside:avoid}th,td{text-align:left;padding:7px;border-bottom:1px solid #dfe4ea;overflow-wrap:anywhere}th{background:#edf1f6}section{margin:18px 0}.parties td{width:50%;vertical-align:top}.test{color:#982600;font-weight:bold}.total{font-weight:bold;font-size:14pt}</style></head><body><div class="test">'+(mode!=='PROD'?'TESTI – EI MAKSETTAVAKSI':draft?'LUONNOS – EI MAKSETTAVAKSI':'')+(draft&&mode!=='PROD'?' – LUONNOS':'')+'</div><h1>'+ (i.kind==='CREDIT'?'Hyvityslasku':'Lasku')+'</h1><table class="parties"><tr><td><strong>Myyjä</strong><br>'+party(i.seller_snapshot_json)+(mode==='PROD'?'<br>ALV-tunnus '+esc(i.seller_snapshot_json.vat_id):'')+'</td><td><strong>Ostaja</strong><br>'+party(i.buyer_snapshot_json)+'</td></tr></table><section>Laskunumero '+esc(i.invoice_number)+'<br>Laskupäivä '+esc(i.issue_date)+'<br>Eräpäivä '+esc(i.due_date)+'<br>Viite '+esc(i.reference)+'<br>Suoritus '+esc(i.service_from)+' '+esc(i.service_through)+'<br>Alkuperäinen lasku / tilaus '+esc(s.original_number||i.order_ref)+(s.credit?'<br>Hyvityksen syy '+esc(s.credit.reason):'')+'</section><table><thead><tr><th>Selite</th><th>Määrä</th><th>Hinta</th><th>Ale</th><th>ALV</th><th>Netto</th><th>Brutto</th></tr></thead><tbody>'+rows+'</tbody></table><section><table><thead><tr><th>ALV</th><th>Veroton</th><th>Vero</th></tr></thead><tbody>'+taxes+'</tbody></table><p>Veroton '+eur(i.net_cents)+' | ALV '+eur(i.vat_cents)+'</p><p class="total">Yhteensä '+eur(i.gross_cents)+'</p>'+(mode==='PROD'&&i.kind!=='CREDIT'?'<p><strong>Maksutiedot</strong><br>IBAN '+esc(i.seller_snapshot_json.iban)+'<br>BIC '+esc(i.seller_snapshot_json.bic)+'</p>':'')+'</section></body></html>';
  }

  function styledHtml(s,mode,t,sample){
    const i=s.invoice,seller=i.seller_snapshot_json,buyer=i.buyer_snapshot_json,draft=i.state==='DRAFT';
    const title=i.kind==='CREDIT'?'Hyvityslasku':t.title;
    const rows=s.rows.map(r=>'<tr><td>'+esc(r.description)+'</td><td class="num">'+esc(r.quantity_milli/1000)+' '+esc(r.unit)+'</td><td class="num">'+eur(r.unit_net_cents)+'</td><td class="num">'+esc(r.discount_bps/100)+' %</td><td class="num">'+esc(r.vat_bps/100)+' %</td><td class="num">'+eur(r.net_cents)+'</td><td class="num">'+eur(r.gross_cents)+'</td></tr>').join('');
    const taxes=(i.tax_breakdown_json||[]).map(r=>'<tr><td>'+esc(r.vat_bps/100)+' %</td><td class="num">'+eur(r.net_cents)+'</td><td class="num">'+eur(r.vat_cents)+'</td></tr>').join('');
    const sellerCell='<td><strong>Myyjä</strong><br>'+party(seller)+((mode==='PROD'||sample)?'<br>ALV-tunnus '+esc(seller.vat_id):'')+'</td>';
    const buyerCell='<td><strong>Ostaja</strong><br>'+party(buyer)+'</td>';
    const payment=(mode==='PROD'||sample)&&i.kind!=='CREDIT'?'<div class="payment"><strong>Maksutiedot</strong><br>IBAN '+esc(seller.iban)+'<br>BIC '+esc(seller.bic)+'<br>Viitenumero '+esc(i.reference)+'<br>Eräpäivä '+esc(i.due_date)+'</div>':'';
    const info='<div class="metadata"><strong>Laskunumero '+esc(i.invoice_number)+'</strong><br>Laskupäivä '+esc(i.issue_date)+'<br>Eräpäivä '+esc(i.due_date)+'<br>Viite '+esc(i.reference)+'<br>Suoritus '+esc(i.service_from)+' '+esc(i.service_through)+(s.original_number||i.order_ref?'<br>Alkuperäinen lasku / tilaus '+esc(s.original_number||i.order_ref):'')+(s.credit?'<br>Hyvityksen syy '+esc(s.credit.reason):'')+'</div>';
    const rgb=[1,3,5].map(k=>parseInt(t.table_fill.slice(k,k+2),16)/255).map(x=>x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4));
    const textColor=(rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722)>.179?'#111827':'#FFFFFF';
    const mark=mode!=='PROD'?'TESTI – EI MAKSETTAVAKSI':draft?'LUONNOS – EI MAKSETTAVAKSI':'';
    const font={'Arial':'Arial, sans-serif','Verdana':'Verdana, sans-serif','Georgia':'Georgia, serif','Times New Roman':'"Times New Roman", serif'}[t.font];
    const css='@page{size:A4;margin:16mm}*{box-sizing:border-box}body{margin:0;color:#14243b;font-family:'+font+';font-size:'+t.body_pt+'pt;line-height:1.35}h1{font-size:'+t.title_pt+'pt;margin:0 0 2mm;overflow-wrap:anywhere}table{width:100%;border-collapse:collapse;table-layout:auto}thead{display:table-header-group}tr{page-break-inside:avoid}th,td{text-align:left;padding:2mm 1.4mm;border-bottom:1px solid #dfe4ea;vertical-align:top;overflow-wrap:anywhere}th{background:'+t.table_fill+';color:'+textColor+'}.num{text-align:right;white-space:nowrap}.parties td{width:50%;border:0;padding:2mm 1mm;vertical-align:top}.brand{border-top:3mm solid '+t.accent+';padding-top:4mm}.logo{text-align:'+t.logo_position+';padding-bottom:4mm}.logo img{max-width:54mm;max-height:20mm;width:auto;height:auto}.mark{font-weight:bold;color:#982600;margin:0 0 5mm}.metadata,.payment{margin:5mm 0;page-break-inside:avoid;overflow-wrap:anywhere}.payment{border:1px solid '+t.accent+';padding:3mm}.summary{margin-top:5mm;page-break-inside:avoid}.total{font-weight:bold;font-size:14pt;border-top:1mm solid '+t.accent+';padding-top:2mm}.footer{white-space:pre-wrap;overflow-wrap:anywhere;margin-top:8mm;border-top:1px solid #dfe4ea;padding-top:3mm;font-size:9pt}@media screen{body{box-sizing:border-box;width:210mm;min-height:297mm;margin:auto;padding:16mm;background:white}html{background:#e5e9e7}}';
    return '<!DOCTYPE html><html lang="fi"><head><meta charset="utf-8"><style>'+css+'</style></head><body><div class="brand">'+(mark?'<p class="mark">'+mark+'</p>':'')+(t.logo?'<div class="logo"><img alt="Logo" src="'+esc(t.logo)+'"></div>':'')+'<h1>'+esc(title)+'</h1>'+(i.kind==='INVOICE'&&title!=='Lasku'&&title!=='Myyntilasku'?'<p>Myyntilasku</p>':'')+'</div><table class="parties"><tr>'+(t.seller_position==='left'?sellerCell+buyerCell:buyerCell+sellerCell)+'</tr></table>'+info+(t.payment_position==='top'?payment:'')+'<table class="lines"><thead><tr><th>Selite</th><th>Määrä</th><th>Hinta</th><th>Ale</th><th>ALV</th><th>Netto</th><th>Brutto</th></tr></thead><tbody>'+rows+'</tbody></table><div class="summary"><table><thead><tr><th>ALV</th><th>Veroton</th><th>Vero</th></tr></thead><tbody>'+taxes+'</tbody></table><p>Veroton '+eur(i.net_cents)+' | ALV '+eur(i.vat_cents)+'</p><p class="total">Maksettava yhteensä '+eur(i.gross_cents)+'</p></div>'+(t.payment_position==='bottom'?payment:'')+(t.footer?'<div class="footer">'+esc(t.footer)+'</div>':'')+'</body></html>';
  }
  function sampleHtml(template){
    const rows=[['Esimerkkipalvelu',100000],['Esimerkkikatselmus',195000],['Esimerkkitilaus',29900]].map(a=>{
      const r={description:a[0],unit:'kpl',quantity_milli:1000,unit_net_cents:a[1],discount_bps:0,vat_bps:2550,tax_code:'FI_STANDARD'};
      return Object.assign(r,BillingCore_.money(r));
    });
    const partyDemo=name=>({name,tax_id:'TESTI',address:'Esimerkkikatu 1',postal_code:'00000',city:'Esimerkkikaupunki',country:'FI'});
    return styledHtml({rows,invoice:{...BillingCore_.totals(rows),kind:'INVOICE',state:'DRAFT',invoice_number:'TESTINÄYTE (ei laskunumeroa)',issue_date:'2027-01-01',due_date:'2027-01-15',reference:'TESTI (ei maksuviitettä)',service_from:'2027-01-01',seller_snapshot_json:{...partyDemo('Esimerkkimyyjä Oy'),vat_id:'TESTI',iban:'FI00 0000 0000 0000 00 (TESTI)',bic:'TESTI'},buyer_snapshot_json:partyDemo('Esimerkkiostaja Oy')}},'TEST',template,true);
  }
  function serve(req,e){
    const rid=req?.request_id??null;
    try{
      need(req.api_version===1&&routes.includes(req.method)&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rid)&&req.params&&JSON.stringify(req).length<=250000);
      if(!e.actor)fail('AUTH_REQUIRED','Kirjaudu Google-tilillä');
      const p=req.params,actor=e.actor.toLowerCase(),hash=e.hash(canonical(p)),method=req.method;
      if(method==='pdf.templatePreview'||method==='pdf.templateSample'){
        need(Object.keys(p).length===1&&p.template,'Laskupohja puuttuu');
        const template=BillingCore_.invoiceTemplate(p.template);
        e.lock(()=>{
          const t=e.load(),get=k=>t.Settings.find(x=>x.key===k)?.value_json,prod=e.mode==='PROD';
          if(get('environment')!==(prod?'PROD':'TEST')||get('delivery_enabled')!==false||(prod&&get('manual_pdf_enabled')!==true))fail('CONFIG_MISMATCH','Laskutusympäristö ei täsmää');
          if(e.owner!==actor||!t.BillingAccess.some(g=>g.identity.toLowerCase()===actor&&g.status==='ACTIVE'&&g.role==='admin'&&g.scope_json?.all_accounts===true))fail('FORBIDDEN','Vain omistaja voi esikatsella laskupohjaa');
        });
        const preview=sampleHtml(template);
        const data=method==='pdf.templatePreview'?{html:preview,test_only:true}:{pdf_base64:e.previewPdf(preview),test_only:true};
        return {ok:true,data,request_id:rid,api_version:1};
      }
      function context(){
        const t=e.load(),now=e.now(),settings=k=>t.Settings.find(x=>x.key===k)?.value_json;
        const prod=e.mode==='PROD';
        if(settings('environment')!==(prod?'PROD':'TEST')||settings('delivery_enabled')!==false)fail('CONFIG_MISMATCH','Laskutusympäristö ei täsmää');
        if(prod&&(e.owner!==actor||settings('manual_pdf_enabled')!==true||method==='dispatches.send'))fail('FORBIDDEN','Vain omistajan manuaalinen PDF-arkistointi');
        const d=method==='dispatches.get'?t.Dispatches.find(x=>x.dispatch_id===p.dispatch_id):null;
        const i=t.Invoices.find(x=>x.invoice_id===(d?.invoice_id||p.invoice_id));
        if(!i)fail('NOT_FOUND','Laskua ei löydy');
        const roles=method==='dispatches.get'?['viewer','approver']:['approver'];
        if(!t.BillingAccess.some(g=>g.identity.toLowerCase()===actor&&g.status==='ACTIVE'&&roles.includes(g.role)&&(g.scope_json?.all_accounts===true||g.scope_json?.account_ids?.includes(i.account_id))))fail('FORBIDDEN','Ei laskutusoikeutta');
        const old=t.Operations.find(o=>o.request_id===rid);
        if(old&&(old.actor_id!==actor||old.method!==method||old.payload_hash!==hash))fail('CONFLICT','Pyyntötunniste on jo käytössä');
        return {t,i,d,old,now};
      }
      function op(c,state,entity,result){
        const t=c.t,row={request_id:rid,actor_id:actor,method,payload_hash:hash,state,entity_id:entity,reserved_number:null,result_json:result,created_at:c.old?.created_at||c.now,updated_at:c.now};
        t.Operations=t.Operations.filter(x=>x.request_id!==rid).concat(row);
      }
      function audit(c,d,action){c.t.AuditLog.push({event_id:e.uuid(),occurred_at:c.now,actor_id:actor,request_id:rid,entity_type:'dispatch',entity_id:d.dispatch_id,action,previous_version:null,next_version:null,reason_code:null,payload_hash:hash});}
      function archiveData(d){return {archive_id:d.archive_id,archive_hash:d.archive_hash,invoice_id:d.invoice_id,dispatch_id:d.dispatch_id};}
      function dispatch(c,channel,recipient){return {dispatch_id:e.uuid(),invoice_id:c.i.invoice_id,request_id:rid,channel,recipient_snapshot_json:recipient,state:'PREPARED',attempt_no:1,provider_id:null,archive_id:null,archive_hash:null,created_at:c.now,sent_at:null,updated_at:c.now,error_code:null};}
      const prepared=e.lock(()=>{
        const c=context();if(c.old?.state==='COMMITTED')return {data:c.old.result_json};
        if(method==='dispatches.get'){if(!c.d)fail('NOT_FOUND','Toimitusta ei löydy');return {data:c.d};}
        const snapshot=verified(c.t,c.i,e);
        if(method==='dispatches.send'){
          need(p.expected_version===c.i.version&&p.confirm_send===true&&p.channel==='EMAIL','Vahvista testisähköpostin simulaatio');
          const recipient=p.recipient;need(recipient&&typeof recipient.email==='string'&&/^[^\s@]+@[^\s@]+\.invalid$/i.test(recipient.email),'Testivastaanottajalla oltava .invalid-osoite');
          need(c.i.recipient_snapshot_json?.email===recipient.email,'Vastaanottaja ei vastaa vahvistettua laskua');
          const archive=c.t.Dispatches.find(d=>d.invoice_id===c.i.invoice_id&&d.archive_hash===p.archive_hash&&d.archive_id);
          need(archive,'Arkistoi vahvistettu PDF ensin');
          const previous=c.t.Dispatches.find(d=>d.invoice_id===c.i.invoice_id&&d.state==='SIMULATED'&&d.channel===p.channel&&d.recipient_snapshot_json?.email===recipient.email);
          if(previous){op(c,'COMMITTED',previous.dispatch_id,previous);e.commit(c.t);return {data:previous};}
          // No Gmail call is present in this version. Simulation is a single atomic mutation.
          const d=dispatch(c,'EMAIL',{email:recipient.email});Object.assign(d,{state:'SIMULATED',archive_id:archive.archive_id,archive_hash:archive.archive_hash});c.t.Dispatches.push(d);op(c,'COMMITTED',d.dispatch_id,d);audit(c,d,'SIMULATE');e.commit(c.t);return {data:d};
        }
        const existing=c.t.Dispatches.find(d=>d.invoice_id===c.i.invoice_id&&d.archive_id&&d.archive_hash);
        if(existing){const data=archiveData(existing);op(c,'COMMITTED',existing.dispatch_id,data);e.commit(c.t);return {data};}
        const pending=c.t.Dispatches.find(d=>d.invoice_id===c.i.invoice_id&&d.state==='PREPARED'&&!d.archive_id);
        if(pending&&pending.request_id!==rid)fail('UNKNOWN_OUTCOME','PDF-arkistointivaraus on kesken');
        if(c.old&&c.old.state!=='RESERVED')fail('UNKNOWN_OUTCOME','Tarkista arkistointi');
        if(c.old)return {snapshot,dispatch:pending,mayCreate:false};
        const d=dispatch(c,'EMAIL',c.i.recipient_snapshot_json);c.t.Dispatches.push(d);op(c,'RESERVED',d.dispatch_id,null);audit(c,d,'ARCHIVE_RESERVE');e.commit(c.t);
        return {snapshot,dispatch:d,mayCreate:true};
      });
      if(prepared.data)return {ok:true,data:prepared.data,request_id:rid,api_version:1};
      const d=prepared.dispatch;need(d,'Arkistointivaraus puuttuu');
      let archive;
      try{
        archive=e.archive.find(rid);
        if(!archive&&prepared.mayCreate)archive=e.archive.create(rid,html(prepared.snapshot,e.mode));
      }catch(_){fail('UNKNOWN_OUTCOME','Arkiston tilaa ei voitu varmistaa; käytä samaa pyyntötunnistetta');}
      if(!archive)fail('UNKNOWN_OUTCOME','Arkistovaraus vaatii tarkastuksen; ei automaattista uutta tiedostoa');
      const data=e.lock(()=>{
        const c=context();if(c.old?.state==='COMMITTED')return c.old.result_json;
        if(c.old?.state!=='RESERVED'||c.old.entity_id!==d.dispatch_id)fail('UNKNOWN_OUTCOME','Arkistointivaraus muuttui');
        verified(c.t,c.i,e);
        const row=c.t.Dispatches.find(x=>x.dispatch_id===d.dispatch_id);need(row&&row.state==='PREPARED'&&!row.archive_id);
        row.archive_id=archive.id;row.archive_hash=archive.hash;row.updated_at=c.now;
        const data=archiveData(row);op(c,'COMMITTED',row.dispatch_id,data);audit(c,row,'ARCHIVE');e.commit(c.t);return data;
      });
      return {ok:true,data,request_id:rid,api_version:1};
    }catch(e){return {ok:false,error:{code:e.billingCode||'INTERNAL',message:e.billingCode?e.message:'PDF-palvelun virhe',field_errors:[],retryable:false},request_id:rid,api_version:1};}
  }
  return {routes,html,serve};
})();
function billingArchiveAdapter_(){
  const p=PropertiesService.getScriptProperties().getProperties();
  const mode=p.BILLING_ENVIRONMENT;
  const prod=mode==='PROD',id=prod?p.BILLING_PROD_ARCHIVE_FOLDER_ID:p.BILLING_TEST_ARCHIVE_FOLDER_ID;
  if(!['TEST','PROD'].includes(mode)||p.BILLING_DELIVERY_ENABLED!=='false'||!id||(prod&&(p.BILLING_PROD_MANUAL_ENABLED!=='true'||!p.BILLING_PROD_OWNER||id===p.BILLING_TEST_ARCHIVE_FOLDER_ID)))billingFail_('CONFIG_MISMATCH','Erillinen laskutusarkisto puuttuu');
  const folder=DriveApp.getFolderById(id);
  if(folder.getName()!=='SUPPILO BILLING ARCHIVE '+mode)billingFail_('CONFIG_MISMATCH','Väärä laskutusarkisto');
  if(prod)billingRequirePrivate_(folder,p.BILLING_PROD_OWNER.toLowerCase());
  const name=rid=>'suppilo-'+mode+'-'+rid+'.pdf';
  const info=file=>({id:file.getId(),hash:Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,file.getBlob().getBytes()).map(x=>(x&255).toString(16).padStart(2,'0')).join('')});
  return {
    find(rid){const files=folder.getFilesByName(name(rid));if(!files.hasNext())return null;const f=files.next();if(files.hasNext())billingFail_('UNKNOWN_OUTCOME','Testiarkistossa on kaksi tiedostoa');return info(f);},
    create(rid,html){const blob=Utilities.newBlob(html,'text/html','invoice.html').getAs('application/pdf').setName(name(rid));return info(folder.createFile(blob));}
  };
}
