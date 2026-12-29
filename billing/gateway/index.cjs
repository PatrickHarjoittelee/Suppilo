'use strict';
const {createBillingGateway,exactHttpsOrigin}=require('./http.cjs');
const {createGoogleRuntime}=require('./google.cjs');
function configuration(env){
  if(env.BILLING_GATEWAY_ENVIRONMENT!=='TEST'||env.BILLING_GATEWAY_TEST_ENABLED!=='true')
    throw new Error('TEST gateway disabled');
  const required=(key)=>{
    const value=env[key];
    if(typeof value!=='string'||!value||value!==value.trim()||/[\r\n]/.test(value))throw new Error('Missing private TEST configuration');
    return value;
  };
  const origin=required('BILLING_GATEWAY_ORIGIN');
  const audience=required('BILLING_GATEWAY_WEB_CLIENT_ID');
  const ownerSub=required('BILLING_GATEWAY_OWNER_SUB');
  const testDeploymentId=required('BILLING_GATEWAY_TEST_API_DEPLOYMENT_ID');
  const executionClientId=required('BILLING_GATEWAY_TEST_OAUTH_CLIENT_ID');
  const executionClientSecret=required('BILLING_GATEWAY_TEST_OAUTH_CLIENT_SECRET');
  const executionRefreshToken=required('BILLING_GATEWAY_TEST_OAUTH_REFRESH_TOKEN');
  const clientPattern=/^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/;
  if(!exactHttpsOrigin(origin)||!clientPattern.test(audience)||!clientPattern.test(executionClientId)||
    audience===executionClientId||!/^[A-Za-z0-9_-]{20,200}$/.test(testDeploymentId)||
    !/^[A-Za-z0-9._:-]{1,255}$/.test(ownerSub))throw new Error('Invalid TEST gateway configuration');
  const port=Number(env.PORT||8080);
  if(!Number.isSafeInteger(port)||port<1||port>65535)throw new Error('Invalid port');
  return {origin,audience,ownerSub,testDeploymentId,executionClientId,executionClientSecret,executionRefreshToken,port};
}
function main(){
  try{
    const config=configuration(process.env);
    const {OAuth2Client}=require('google-auth-library');
    const runtime=createGoogleRuntime(config,OAuth2Client);
    const server=createBillingGateway({...runtime,...config});
    server.on('error',()=>{process.stderr.write('TEST gateway could not listen.\n');process.exitCode=1;});
    server.listen(config.port,'0.0.0.0',()=>process.stdout.write('Synthetic TEST billing gateway started.\n'));
  }catch(_){
    // No stack, credential, account, deployment, origin or request data.
    process.stderr.write('TEST gateway configuration/startup failed.\n');
    process.exitCode=1;
  }
}
if(require.main===module)main();
module.exports={configuration};
