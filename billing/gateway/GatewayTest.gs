// Include only in a dedicated synthetic TEST API executable, never PROD.
// Requires the exact shared policy.js copied as GatewayPolicy.gs.
function billingGatewayTestRpc(request) {
  const refused=()=>({environment:'REFUSED'});
  try {
    const p=PropertiesService.getScriptProperties();
    // Refuse misconfigured, disabled or production deployments BEFORE any
    // billing configuration/workbook reads, even if the request is valid.
    if(p.getProperty('BILLING_GATEWAY_TEST_ENABLED')!=='true'||
       p.getProperty('BILLING_ENVIRONMENT')!=='TEST'||
       p.getProperty('BILLING_DELIVERY_ENABLED')!=='false'||
       p.getProperty('BILLING_PROD_MANUAL_ENABLED')==='true')return refused();
    const actor=(Session.getActiveUser().getEmail()||'').toLowerCase();
    const effective=(Session.getEffectiveUser().getEmail()||'').toLowerCase();
    const owner=(p.getProperty('BILLING_TEST_OWNER')||'').toLowerCase();
    if(!owner||actor!==owner||effective!==owner)return refused();
    const error=BillingGatewayPolicy_.validate(request);
    if(error)return {environment:'TEST',response:billingError_(error.code,error.message,request)};
    // billingRpc retains the existing isolated TEST workbook-title/ID,
    // settings, role, lock, idempotency, numbering and audit validations.
    const response=BillingGatewayPolicy_.sanitizeResponse(request,billingRpc(request));
    if(!response)return refused();
    return {environment:'TEST',response};
  }catch(_){return refused();}
}
