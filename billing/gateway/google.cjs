'use strict';
const {MAX_RESPONSE_BYTES}=require('./http.cjs');
const DEPLOYMENT_ID=/^[A-Za-z0-9_-]{20,200}$/;
async function boundedResponse(response) {
  const length=response.headers.get('content-length');
  if(length!==null&&(!/^\d+$/.test(length)||Number(length)>MAX_RESPONSE_BYTES))throw new Error('upstream size');
  const reader=response.body?.getReader();
  if(!reader)throw new Error('upstream body');
  let total=0;const parts=[];
  try{
    while(true){
      const {value,done}=await reader.read();
      if(done)break;
      total+=value.byteLength;
      if(total>MAX_RESPONSE_BYTES){await reader.cancel();throw new Error('upstream size');}
      parts.push(Buffer.from(value));
    }
    return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts)));
  }finally{reader.releaseLock();}
}
function createGoogleScriptsRun({deploymentId,getAccessToken,fetchImpl=globalThis.fetch}){
  if(!DEPLOYMENT_ID.test(deploymentId)||typeof getAccessToken!=='function'||typeof fetchImpl!=='function')throw new TypeError('Invalid TEST upstream');
  // Deployment ID is trusted private server configuration, never a request
  // parameter. No generic proxy, URL, script, method or devMode selection.
  const url='https://script.googleapis.com/v1/scripts/'+deploymentId+':run';
  return async (rpc,signal)=>{
    const token=await getAccessToken();
    // A timed-out token refresh must never dispatch a delayed write.
    signal.throwIfAborted();
    if(typeof token!=='string'||!token||/\s/.test(token))throw new Error('no access token');
    const response=await fetchImpl(url,{
      method:'POST',redirect:'error',signal,
      headers:{'Authorization':'Bearer '+token,'Content-Type':'application/json','Accept':'application/json'},
      body:JSON.stringify({function:'billingGatewayTestRpc',parameters:[rpc],devMode:false})
    });
    if(!response.ok)throw new Error('upstream failed');
    const op=await boundedResponse(response);
    if(!op||op.done!==true||op.error||!op.response||!Object.prototype.hasOwnProperty.call(op.response,'result'))
      throw new Error('upstream uncertain');
    return op.response.result;
  };
}
function createGoogleRuntime(config,OAuth2Client,fetchImpl=globalThis.fetch){
  if(typeof OAuth2Client!=='function')throw new TypeError('Google auth library not available');
  // Distinct clients: GIS ID-token verifier is not a Drive/Sheets access grant.
  const identity=new OAuth2Client(config.audience);
  const execution=new OAuth2Client(config.executionClientId,config.executionClientSecret);
  execution.setCredentials({refresh_token:config.executionRefreshToken});
  return {
    verifyIdToken:async (idToken,audience,signal)=>{
      signal.throwIfAborted();
      const ticket=await identity.verifyIdToken({idToken,audience});
      signal.throwIfAborted();
      return ticket.getPayload();
    },
    runScript:createGoogleScriptsRun({deploymentId:config.testDeploymentId,fetchImpl,getAccessToken:async()=>{
      const result=await execution.getAccessToken();
      return result.token;
    }})
  };
}
module.exports={createGoogleRuntime,createGoogleScriptsRun};
