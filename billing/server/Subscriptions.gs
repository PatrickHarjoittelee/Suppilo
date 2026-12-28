// #204: calendar-anchored recurring draft generation, test-only and never auto-issue.
const BillingSubscriptions_ = (() => {
  const routes=['contracts.list','contracts.save','subscriptions.generateDue'];
  const fail=(code,message)=>{throw Object.assign(Error(message),{billingCode:code});};
  const need=(c,m='Virheellinen arvo')=>{if(!c)fail('VALIDATION',m);};
  const clone=x=>JSON.parse(JSON.stringify(x));
  const canonical=BillingCore_.canonical;
  const dt=x=>{need(typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x),'Virheellinen päivä');const d=new Date(x+'T00:00:00Z');need(!isNaN(d)&&d.toISOString().slice(0,10)===x,'Virheellinen päivä');return d;};
  const iso=d=>d.toISOString().slice(0,10);
  const int=(x,min,max)=>{need(Number.isSafeInteger(x)&&x>=min&&x<=max);return x;};
  const str=(x,max=500)=>{need(typeof x==='string'&&x.trim()&&x.length<=max);return x.trim();};
  const dateOrNull=x=>x==null?null:iso(dt(x));
  const addDays=(x,n)=>{const d=dt(x);d.setUTCDate(d.getUTCDate()+n);return iso(d);};
  const monthEnd=(y,m)=>new Date(Date.UTC(y,m+1,0)).getUTCDate();
  function anchor(y,m,s){const mid=new Date(Date.UTC(y,m,1)),a=mid.getUTCFullYear(),b=mid.getUTCMonth(),day=monthEnd(a,b);return iso(new Date(Date.UTC(a,b,s.anchor_eom?day:Math.min(day,s.anchor_day))));}
  function nextDate(date,s){const d=dt(date);return anchor(d.getUTCFullYear()+(s.cadence==='ANNUAL'?1:0),d.getUTCMonth()+(s.cadence==='MONTHLY'?1:0),s);}
  function isAnchor(date,s){const d=dt(date),start=dt(s.start_on);return date===anchor(d.getUTCFullYear(),d.getUTCMonth(),s)&&(s.cadence==='MONTHLY'||d.getUTCMonth()===start.getUTCMonth());}
  function validPeriod(s,c,start,end){
    return s.status==='ACTIVE'&&c.status==='ACTIVE'&&start>=s.start_on&&start>=c.start_on&&(!s.resumed_on||start>=s.resumed_on)&&(!s.end_on||addDays(end,-1)<=s.end_on)&&(!c.end_on||addDays(end,-1)<=c.end_on)&&isAnchor(start,s)&&nextDate(start,s)===end;
  }
  function serve(req,e){
    const rid=req?.request_id??null;
    try{
      need(req.api_version===1&&routes.includes(req.method)&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rid)&&req.params&&JSON.stringify(req).length<=250000);
      if(!e.actor)fail('AUTH_REQUIRED','Kirjaudu Google-tilillä');
      const p=req.params,actor=e.actor.toLowerCase(),m=req.method,h=e.hash(canonical(p));
      const data=e.lock(()=>{
        const t=e.load(),now=e.now(),day=e.today(),setting=k=>t.Settings.find(x=>x.key===k)?.value_json;
        if(setting('environment')!=='TEST'||setting('delivery_enabled')!==false)fail('CONFIG_MISMATCH','Vain TEST-ympäristö sallittu');
        const grants=t.BillingAccess.filter(g=>g.identity.toLowerCase()===actor&&g.status==='ACTIVE');
        const permit=(roles,account)=>{if(!grants.some(g=>roles.includes(g.role)&&(g.scope_json?.all_accounts===true||account!=null&&g.scope_json?.account_ids?.includes(account))))fail('FORBIDDEN','Ei laskutusoikeutta');};
        const get=(name,id)=>t[name].find(r=>r[BILLING_SCHEMA_.tables[name].primary_key]===id);
        const save=(name,r)=>{const k=BILLING_SCHEMA_.tables[name].primary_key;t[name]=t[name].filter(x=>x[k]!==r[k]).concat(r);};
        const account=id=>{const a=e.crm.getCrmAccount(str(id));if(!a)fail('NOT_FOUND','CRM-tiliä ei löydy');return a;};
        const old=t.Operations.find(x=>x.request_id===rid);
        if(m==='contracts.list')permit(['viewer','editor','approver'],p.account_id);
        else if(m==='contracts.save')permit(['editor'],p.contract?.account_id);
        else permit(['approver'],null);
        if(old){if(old.actor_id!==actor||old.method!==m||old.payload_hash!==h)fail('CONFLICT','Pyyntötunniste on jo käytössä');if(old.state==='COMMITTED')return old.result_json;fail('UNKNOWN_OUTCOME','Tarkista operaation tila');}
        function audit(type,id,action,prior,next){t.AuditLog.push({event_id:e.uuid(),occurred_at:now,actor_id:actor,request_id:rid,entity_type:type,entity_id:id,action,previous_version:prior,next_version:next,reason_code:null,payload_hash:h});}
        function commit(entity,result){need(JSON.stringify(result).length<=48000,'Vastaus liian suuri');save('Operations',{request_id:rid,actor_id:actor,method:m,payload_hash:h,state:'COMMITTED',entity_id:entity,reserved_number:null,result_json:result,created_at:now,updated_at:now});e.commit(t);return result;}
        if(m==='contracts.list'){const items=t.Contracts.filter(c=>c.account_id===p.account_id).map(c=>({...c,subscriptions:t.Subscriptions.filter(s=>s.contract_id===c.contract_id)}));return {items:clone(items),next_cursor:null};}
        if(m==='contracts.save'){
          const x=p.contract;need(x&&typeof x==='object');const prior=x.contract_id?get('Contracts',x.contract_id):null;
          if(x.contract_id&&!prior)fail('NOT_FOUND','Sopimusta ei löydy');
          if(prior){permit(['editor'],prior.account_id);if(prior.version!==p.expected_version||prior.account_id!==x.account_id)fail('CONFLICT','Sopimus tai asiakas muuttunut');if(prior.status==='ENDED'&&x.status!=='ENDED')fail('CONFLICT','Päättynyttä sopimusta ei avata');}
          account(x.account_id);
          const c={contract_id:prior?.contract_id||e.uuid(),account_id:str(x.account_id),source_account_id:x.source_account_id??null,deal_account_id:x.deal_account_id??null,deal_id:x.deal_id??null,agreement_ref:str(x.agreement_ref),status:x.status,start_on:iso(dt(x.start_on)),end_on:dateOrNull(x.end_on),version:(prior?.version??0)+1,created_at:prior?.created_at||now,updated_at:now};
          need(['DRAFT','ACTIVE','PAUSED','ENDED'].includes(c.status));need(!c.end_on||c.end_on>=c.start_on);
          if(c.source_account_id){const a=account(c.source_account_id);need(a.spara_id===c.account_id||a.parent_tili_id===c.account_id,'Toimipaikka ei kuulu maksajalle');}
          if(c.deal_id||c.deal_account_id)need(c.deal_account_id===c.account_id&&e.crm.getCrmDeal(c.deal_account_id,c.deal_id),'Kauppaa ei löydy');
          need(Array.isArray(p.subscriptions)&&p.subscriptions.length<=40);
          const used=new Set(),subs=p.subscriptions.map(x=>{
            const prev=x.subscription_id?get('Subscriptions',x.subscription_id):null;
            if(x.subscription_id&&(!prev||prev.contract_id!==c.contract_id))fail('NOT_FOUND','Sopimusriviä ei löydy');
            if(prev){need(!used.has(prev.subscription_id),'Sama sopimusrivi kahdesti');used.add(prev.subscription_id);if(x.version!==prev.version)fail('CONFLICT','Sopimusrivin versio muuttunut');}
            const product=get('Products',x.product_id);need(product&&product.active,'Valitse aktiivinen tuote');
            const s={subscription_id:prev?.subscription_id||e.uuid(),contract_id:c.contract_id,product_id:product.product_id,
              quantity_milli:int(x.quantity_milli,1,1000000000),unit_net_cents:int(x.unit_net_cents??product.unit_net_cents,0,1000000000),discount_bps:int(x.discount_bps??0,0,10000),
              vat_bps:int(x.vat_bps??product.vat_bps,1,10000),tax_code:str(x.tax_code??product.tax_code,60),cadence:x.cadence,anchor_day:int(x.anchor_day,1,31),anchor_eom:x.anchor_eom===true,
              start_on:iso(dt(x.start_on)),end_on:dateOrNull(x.end_on),paused_on:dateOrNull(x.paused_on),resumed_on:dateOrNull(x.resumed_on),
              next_charge_on:iso(dt(x.next_charge_on??prev?.next_charge_on??x.start_on)),status:x.status,version:(prev?.version??0)+1,created_at:prev?.created_at||now,updated_at:now};
            need(['MONTHLY','ANNUAL'].includes(s.cadence)&&['ACTIVE','PAUSED','ENDED'].includes(s.status));
            need(s.start_on>=c.start_on&&(!s.end_on||s.end_on>=s.start_on)&&(!c.end_on||!s.end_on||s.end_on<=c.end_on));
            need(isAnchor(s.start_on,s)&&isAnchor(s.next_charge_on,s)&&s.next_charge_on>=s.start_on,'Laskutuspäivä ei vastaa ankkuria');
            need(setting('allowed_tax_rates')?.[s.tax_code]===s.vat_bps,'Verokanta ei ole hyväksytty');
            if(s.status==='PAUSED')need(s.paused_on&&s.paused_on>=s.start_on,'Tauon alkupäivä puuttuu');
            if(s.resumed_on)need(s.paused_on&&s.resumed_on>=s.paused_on,'Paluu tauolta on virheellinen');
            if(prev){
              if(prev.status==='ENDED'&&s.status!=='ENDED')fail('CONFLICT','Päättynyttä sopimusriviä ei avata');
              if(t.InvoiceRows.some(r=>r.subscription_id===s.subscription_id))for(const k of ['cadence','anchor_day','anchor_eom','start_on'])if(s[k]!==prev[k])fail('CONFLICT','Laskutetun rivin ankkuria ei muuteta');
              if(s.next_charge_on!==prev.next_charge_on)need(prev.status==='PAUSED'&&s.status==='ACTIVE'&&s.resumed_on&&s.next_charge_on>=prev.next_charge_on&&s.next_charge_on>=day&&s.next_charge_on>=s.resumed_on,'Laskutuskauden siirto sallittu tauolta palatessa');
            }else need(s.next_charge_on===s.start_on,'Uuden sopimusrivin ensimmäinen kausi alkaa start_on-päivänä');
            return s;
          });
          save('Contracts',c);for(const s of subs)save('Subscriptions',s);
          audit('contract',c.contract_id,'SAVE',prior?.version??null,c.version);
          return commit(c.contract_id,{contract:c,subscriptions:t.Subscriptions.filter(s=>s.contract_id===c.contract_id)});
        }
        // Explicit run, max 25 rows at a time; no actual trigger installed.
        const as=iso(dt(p.as_of??day));need(as===day,'Automaattinen ajo vain nykyiselle Helsinki-päivälle');
        const limit=int(p.limit??25,1,25),cursor=p.batch_cursor==null?'':str(p.batch_cursor);
        const items=t.Subscriptions.filter(x=>x.subscription_id>cursor).sort((a,b)=>a.subscription_id.localeCompare(b.subscription_id));
        const drafts=[],skipped=[],failed=[];let last=null,count=0;
        for(const s of items){
          if(count>=limit)break;count++;last=s.subscription_id;
          const c=get('Contracts',s.contract_id);
          if(!c||s.status!=='ACTIVE'||c.status!=='ACTIVE'||s.next_charge_on>as){skipped.push({subscription_id:s.subscription_id,reason:'NOT_DUE_OR_INACTIVE'});continue;}
          if(s.next_charge_on<as){skipped.push({subscription_id:s.subscription_id,reason:'PAST_DUE_REVIEW'});continue;}
          const start=s.next_charge_on,end=nextDate(start,s),period_key=[s.subscription_id,start,end].join('|');
          if(!validPeriod(s,c,start,end)){skipped.push({subscription_id:s.subscription_id,reason:'PARTIAL_OR_INACTIVE_PERIOD_REVIEW'});continue;}
          const existing=t.InvoiceRows.find(r=>r.period_key===period_key);
          if(existing){skipped.push({subscription_id:s.subscription_id,reason:'EXISTING_PERIOD',invoice_id:existing.invoice_id});continue;}
          try{
            const a=account(c.account_id),product=get('Products',s.product_id);need(product,'Tuote puuttuu');need(setting('allowed_tax_rates')?.[s.tax_code]===s.vat_bps,'Verokanta ei ole hyväksytty');
            const invoice={invoice_id:e.uuid(),kind:'INVOICE',state:'DRAFT',version:1,account_id:c.account_id,source_account_id:c.source_account_id??null,deal_account_id:c.deal_account_id??null,deal_id:c.deal_id??null,recipient_contact_id:null,currency:'EUR',
              seller_snapshot_json:clone(setting('seller')||{}),buyer_snapshot_json:{name:a.juridinen_yhtio||a.yritys_nimi,tax_id:a.y_tunnus,address:a.osoite||'',postal_code:a.postinumero||'',city:a.kaupunki||'',country:'FI'},
              recipient_snapshot_json:null,invoice_number:null,reference:null,issue_date:null,due_date:addDays(as,int(setting('payment_term_days')??14,0,365)),service_from:start,service_through:addDays(end,-1),order_ref:c.agreement_ref,
              dispute_state:'NONE',created_at:now,created_by:actor,updated_at:now};
            const row={row_id:e.uuid(),invoice_id:invoice.invoice_id,row_no:1,product_id:s.product_id,subscription_id:s.subscription_id,period_key,original_row_id:null,description:product.name,unit:product.unit,quantity_milli:s.quantity_milli,unit_net_cents:s.unit_net_cents,discount_bps:s.discount_bps,vat_bps:s.vat_bps,tax_code:s.tax_code,tax_reason:null,period_start:start,period_end_exclusive:end};
            Object.assign(row,BillingCore_.money(row));Object.assign(invoice,BillingCore_.totals([row]));save('Invoices',invoice);save('InvoiceRows',row);
            save('Subscriptions',{...s,next_charge_on:end,version:s.version+1,updated_at:now});audit('invoice',invoice.invoice_id,'RECURRING_DRAFT',null,1);drafts.push({invoice_id:invoice.invoice_id,subscription_id:s.subscription_id,period_key});
          }catch(err){failed.push({subscription_id:s.subscription_id,code:err.billingCode||'INTERNAL'});}
        }
        return commit(null,{drafts,skipped,failed,next_cursor:count<items.length?last:null});
      });
      return {ok:true,data,request_id:rid,api_version:1};
    }catch(err){return {ok:false,error:{code:err.billingCode||'INTERNAL',message:err.billingCode?err.message:'Toistuvaislaskutuksen virhe',field_errors:[],retryable:false},request_id:rid,api_version:1};}
  }
  return {routes,serve,nextDate,validPeriod};
})();
