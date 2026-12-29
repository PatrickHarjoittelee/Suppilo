'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const {BUYER}=require('../../billing/gateway/policy.js');
const clone=x=>JSON.parse(JSON.stringify(x));
function scriptWrapper(billingRpc){
  const owner='synthetic@example.invalid';
  const props={BILLING_GATEWAY_TEST_ENABLED:'true',BILLING_ENVIRONMENT:'TEST',BILLING_DELIVERY_ENABLED:'false',BILLING_TEST_OWNER:owner};
  let active=owner,effective=owner;
  const ctx=vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]})},
    Session:{getActiveUser:()=>({getEmail:()=>active}),getEffectiveUser:()=>({getEmail:()=>effective})},
    billingError_:(code,message,r)=>({api_version:1,request_id:r?.request_id??null,ok:false,error:{code,message}}),billingRpc});
  const code=['policy.js','GatewayTest.gs'].map(n=>fs.readFileSync(path.join(__dirname,'../../billing/gateway',n),'utf8')).join('\n');
  const api=vm.runInContext(code+'\n;({run:billingGatewayTestRpc,policy:BillingGatewayPolicy_})',ctx);
  return {run:r=>clone(api.run(r)),policy:api.policy,props,setActive:v=>active=v,setEffective:v=>effective=v};
}

function createSyntheticGatewayCore(){
  const source=['Schema.gs','Core.gs'].map(n=>fs.readFileSync(path.join(__dirname,'../../billing/server',n),'utf8')).join('\n');
  const api=vm.runInContext(source+'\n;({schema:BILLING_SCHEMA_,core:BillingCore_})',vm.createContext({}));
  let tables=Object.fromEntries(Object.keys(api.schema.tables).map(n=>[n,[]]));
  const actor='synthetic@example.invalid';
  const settings={environment:'TEST',delivery_enabled:false,next_invoice_number:900001,invoice_prefix:'TEST-',payment_term_days:14,
    allowed_tax_rates:{FI_STANDARD:2550},seller:{name:'Synteettinen Myyjä Oy',tax_id:'TEST-ONLY',address:'Testikatu 2',postal_code:'00000',city:'Testikaupunki',country:'FI'}};
  tables.Settings=Object.entries(settings).map(([key,value_json])=>({key,value_json,version:1}));
  tables.BillingAccess=['viewer','editor','approver','accountant'].map(role=>({identity:actor,role,scope_json:{all_accounts:true},status:'ACTIVE'}));
  const synthetic={spara_id:'ID99990001',yritys_nimi:BUYER.name,juridinen_yhtio:BUYER.name,y_tunnus:BUYER.tax_id,osoite:BUYER.address,postinumero:BUYER.postal_code,kaupunki:BUYER.city};
  const e={mode:'TEST',actor,owner:actor,uuid:crypto.randomUUID,hash:s=>crypto.createHash('sha256').update(s).digest('hex'),
    now:()=> '2027-01-01T10:00:00Z',today:()=> '2027-01-01',lock:f=>f(),load:()=>clone(tables),commit:next=>{tables=clone(next);},
    crm:{getCrmAccount:id=>id===synthetic.spara_id?synthetic:null,getCrmContact:()=>null,getCrmDeal:()=>null,searchAccounts:q=>[synthetic.spara_id,synthetic.yritys_nimi,synthetic.y_tunnus].some(value=>value.toLowerCase().includes(q.toLowerCase()))?[{account_id:synthetic.spara_id,name:synthetic.juridinen_yhtio||synthetic.yritys_nimi,tax_id:synthetic.y_tunnus}]:[]}};
  const w=scriptWrapper(r=>api.core.serve(r,e));
  return {wrapper:w,synthetic,get tables(){return tables;}};
}
module.exports={scriptWrapper,createSyntheticGatewayCore};
