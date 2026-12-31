'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {randomBytes}=require('node:crypto');
const {createProviders,oauthRequest,scopesExact}=require('../billing/intake/providers.cjs');
const {createSetupServer}=require('../billing/intake/server.cjs');
const {createStore}=require('../billing/intake/store.cjs');
const config={
  origin:'https://synthetic.example.invalid',company:'TEST-company',ownerSub:'123456789',
  googleClientId:'TEST.apps.googleusercontent.com',googleClientSecret:'TEST-secret',
  pickerKey:'TEST-picker',pickerAppId:'1234',
  graphTenant:'11111111-1111-4111-8111-111111111111',graphClientId:'22222222-2222-4222-8222-222222222222',
  graphClientSecret:'TEST-graph-secret',deniedMailbox:'33333333-3333-4333-8333-333333333333',
  mailboxes:{receipts:{id:'44444444-4444-4444-8444-444444444444',label:'TEST receipts'},invoices:{id:'55555555-5555-4555-8555-555555555555',label:'TEST invoices'}},
  archiveParent:'TEST-parent-folder',folders:{receipts:'TEST-receipts-folder',invoices:'TEST-invoices-folder'}
};
const scope='openid email https://www.googleapis.com/auth/drive.file';
function mockedProvider({denied=403,folderParent=config.archiveParent,owner=config.ownerSub,grantScope=scope}={}){
  const calls=[];
  let nonce;
  const fetchImpl=async(url,options)=>{
    const u=new URL(url);calls.push({url,method:options.method,body:options.body,auth:options.headers?.Authorization});
    if(u.hostname==='oauth2.googleapis.com'){
      const b=options.body;
      if(b.get('grant_type')==='authorization_code')return Response.json({scope:grantScope,access_token:'TEST-access',refresh_token:'TEST-refresh',id_token:'TEST-id-token',expires_in:3600,token_type:'Bearer'});
      assert.equal(b.get('refresh_token'),'TEST-refresh');
      return Response.json({scope,access_token:'TEST-refreshed-access',token_type:'Bearer'});
    }
    if(u.hostname==='login.microsoftonline.com')return Response.json({access_token:'TEST-graph',token_type:'Bearer'});
    if(u.hostname==='graph.microsoft.com'){
      if(u.pathname.includes(config.deniedMailbox))return new Response(null,{status:denied});
      assert.match(url,/\/mailFolders\/inbox\?\$select=id$/);
      assert.equal(options.headers.Authorization,'Bearer TEST-graph');
      return Response.json({id:'TEST-inbox'});
    }
    if(u.hostname==='www.googleapis.com'){
      const id=u.pathname.split('/').pop();
      assert.equal(options.headers.Authorization,'Bearer TEST-refreshed-access');
      return Response.json({id,name:'TEST selected folder',mimeType:'application/vnd.google-apps.folder',trashed:false,parents:[folderParent],capabilities:{canAddChildren:true}});
    }
    throw Error('Unexpected request');
  };
  return {calls,setNonce:n=>nonce=n,providers:createProviders(config,{fetchImpl,verifyIdToken:async()=>({sub:owner,nonce,email_verified:true})})};
}
test('OAuth scopes exact, state nonce and PKCE; no client secret on auth URL',()=>{
  const flow=oauthRequest(config),u=new URL(flow.url);
  assert.equal(u.hostname,'accounts.google.com');
  assert.equal(u.searchParams.get('scope'),scope);
  assert.equal(u.searchParams.get('code_challenge_method'),'S256');
  assert.ok(flow.state&&flow.nonce&&flow.verifier);
  assert.ok(!u.search.includes(config.googleClientSecret));
  assert.equal(scopesExact(scope+' https://www.googleapis.com/auth/drive'),false);
});
test('Graph isolation checks negative before positive and never reads messages',async()=>{
  const m=mockedProvider();
  assert.equal((await m.providers.verifyMailboxes()).length,2);
  assert.ok(m.calls[1].url.includes(config.deniedMailbox));
  assert.ok(m.calls.every(c=>!c.url.includes('/messages')&&!c.url.includes('/sendMail')));
  const bad=mockedProvider({denied:200});
  await assert.rejects(bad.providers.verifyMailboxes(),/isolation/);
  assert.equal(bad.calls.length,2);
});
test('OAuth identity and scopes fail closed',async()=>{
  const flow=oauthRequest(config);
  for(const opts of [{owner:'stranger'},{grantScope:scope+' https://www.googleapis.com/auth/drive'}]){
    const m=mockedProvider(opts);m.setNonce(flow.nonce);
    await assert.rejects(m.providers.exchangeGoogle('TEST-code',flow));
  }
});
test('real HTTP flow with simulated providers verifies selections, refuses replay and CSRF, never exposes refresh token',async t=>{
  const m=mockedProvider(),saved=[];
  const server=createSetupServer(config,{providers:m.providers,store:{save:async v=>saved.push(v)}});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const base='http://127.0.0.1:'+server.address().port;
  const unauth=await fetch(base+'/api/session');assert.equal(unauth.status,401);
  const a=await fetch(base+'/auth/start',{redirect:'manual'}), u=new URL(a.headers.get('location'));
  const cookie=a.headers.get('set-cookie').split(';')[0];
  m.setNonce(u.searchParams.get('nonce'));
  const callback='/auth/callback?state='+u.searchParams.get('state')+'&code=TEST-code';
  const b=await fetch(base+callback,{headers:{Cookie:cookie},redirect:'manual'});
  assert.equal(b.status,303);
  const authCookie=b.headers.get('set-cookie').split(';')[0];
  assert.notEqual(cookie,authCookie);
  assert.equal((await fetch(base+callback,{headers:{Cookie:cookie},redirect:'manual'})).status,403);
  const c=await fetch(base+'/api/session',{headers:{Cookie:authCookie}});
  const s=await c.json();assert.equal(s.accessToken,'TEST-access');assert.ok(s.csrf);
  assert.ok(!JSON.stringify(s).includes('TEST-refresh'));
  const verify=(body,csrf=s.csrf,origin=config.origin)=>fetch(base+'/api/verify',{method:'POST',headers:{Cookie:authCookie,'X-Intake-CSRF':csrf,Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)});
  assert.equal((await verify(config.folders,'bad')).status,403);
  assert.equal((await verify(config.folders,s.csrf,'https://evil.invalid')).status,403);
  assert.equal((await verify({...config.folders,receipts:'TEST-foreign-folder'})).status,502);
  assert.equal(saved.length,0);
  const done=await verify(config.folders);assert.equal(done.status,200);
  const result=await done.json();assert.equal(result.resources.length,4);assert.equal(result.intakeEnabled,false);
  assert.equal(saved.length,1);assert.equal(saved[0].refreshToken,'TEST-refresh');
  assert.ok(!JSON.stringify(result).includes('TEST-refresh'));
});
test('Drive rejects wrong parent and non-approved folder ID',async()=>{
  const m=mockedProvider({folderParent:'other-company'});
  await assert.rejects(m.providers.verifyFolder('receipts',config.folders.receipts,'TEST-refreshed-access'));
  const n=mockedProvider();
  await assert.rejects(n.providers.verifyFolder('receipts',config.folders.invoices,'TEST-refreshed-access'));
  assert.equal(n.calls.length,0);
});
test('vault encrypted, private, cannot be loaded with another company binding',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'suppilo-intake-test-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const key=randomBytes(32),store=createStore(dir,key,'TEST-a');
  assert.equal(await store.load(),null);
  const secret={refreshToken:'TEST-private-refresh-token'};
  await store.save(secret);
  assert.deepEqual(await store.load(),secret);
  assert.ok(!(await fs.readFile(path.join(dir,'intake.enc'))).includes(Buffer.from(secret.refreshToken)));
  assert.equal((await fs.stat(path.join(dir,'intake.enc'))).mode&0o077,0);
  await assert.rejects(createStore(dir,key,'TEST-b').load());
});
