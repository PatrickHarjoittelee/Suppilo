'use strict';
const http=require('node:http');
const {random,oauthRequest,uuid,folderId}=require('./providers.cjs');
const COOKIE='__Host-suppilo-intake';
const ttl=10*60*1000;
const exactOrigin=s=>{try{return new URL(s).origin===s&&s.startsWith('https://');}catch(_){return false;}};
function configuration(env){
  if(env.INTAKE_SETUP_ENABLED!=='true')throw Error('Intake setup disabled');
  const get=k=>{const s=env[k];if(typeof s!=='string'||!s||s.trim()!==s||/[\r\n]/.test(s))throw Error('Missing private setup configuration');return s;};
  const config={
    origin:get('INTAKE_ORIGIN'), company:get('INTAKE_COMPANY_KEY'), ownerSub:get('INTAKE_GOOGLE_OWNER_SUB'),
    googleClientId:get('INTAKE_GOOGLE_OAUTH_CLIENT_ID'),googleClientSecret:get('INTAKE_GOOGLE_OAUTH_CLIENT_SECRET'),
    pickerKey:get('INTAKE_PICKER_API_KEY'),pickerAppId:get('INTAKE_GOOGLE_PROJECT_NUMBER'),
    graphTenant:get('INTAKE_GRAPH_TENANT'),graphClientId:get('INTAKE_GRAPH_CLIENT_ID'),graphClientSecret:get('INTAKE_GRAPH_CLIENT_SECRET'),
    deniedMailbox:get('INTAKE_GRAPH_DENIED_MAILBOX_ID'),archiveParent:get('INTAKE_DRIVE_PARENT_ID'),
    folders:{receipts:get('INTAKE_DRIVE_RECEIPTS_ID'),invoices:get('INTAKE_DRIVE_INVOICES_ID')},
    mailboxes: Object.fromEntries(['receipts','invoices'].map(p=>[p,{id:get('INTAKE_GRAPH_'+p.toUpperCase()+'_ID'),label:get('INTAKE_GRAPH_'+p.toUpperCase()+'_LABEL')}])),
    directory:get('INTAKE_PRIVATE_DIRECTORY'),storeKey:Buffer.from(get('INTAKE_STORE_KEY_BASE64'),'base64'),port:Number(env.PORT||8080)
  };
  if(!exactOrigin(config.origin)||!/^\d{5,30}$/.test(config.ownerSub)||!/^\d+$/.test(config.pickerAppId)||!/^[-\w]+\.apps\.googleusercontent\.com$/.test(config.googleClientId)||
     ![config.graphTenant,config.graphClientId,config.deniedMailbox,config.mailboxes.receipts.id,config.mailboxes.invoices.id].every(x=>uuid.test(x))||
     new Set([config.deniedMailbox,config.mailboxes.receipts.id,config.mailboxes.invoices.id].map(x=>x.toLowerCase())).size!==3||
     ![config.archiveParent,...Object.values(config.folders)].every(x=>folderId.test(x))||new Set([config.archiveParent,...Object.values(config.folders)]).size!==3||
     config.storeKey.length!==32||!Number.isInteger(config.port)||config.port<1||config.port>65535||
     !/^[a-zA-Z0-9_-]{1,100}$/.test(config.company))throw Error('Invalid private setup configuration');
  return config;
}
function createSetupServer(config,{providers,store,now=Date.now}){
  const sessions=new Map();
  function newSession(value){for(const [k,v] of sessions)if(v.until<=now())sessions.delete(k);if(sessions.size>=64)throw Error('Busy');const id=random();sessions.set(id,{...value,until:now()+ttl});return id;}
  const cookie=id=>COOKIE+'='+id+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=600';
  function session(req){const values=(req.headers.cookie||'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(COOKIE+'=')).map(s=>s.slice(COOKIE.length+1));if(values.length!==1)return {};const id=values[0],value=sessions.get(id);if(!value||value.until<=now()){sessions.delete(id);return {};}return {id,value};}
  function respond(res,status,body,type='application/json; charset=utf-8'){res.statusCode=status;res.setHeader('Content-Type',type);res.end(type.startsWith('application/json')?JSON.stringify(body):body);}
  function redirect(res,url,id){res.setHeader('Location',url);if(id)res.setHeader('Set-Cookie',cookie(id));res.statusCode=303;res.end();}
  function protectedPost(req,value){return value?.auth===true&&req.headers.origin===config.origin&&req.headers['x-intake-csrf']===value.csrf&&/^application\/json(?:;|$)/i.test(req.headers['content-type']||'');}
  async function body(req){let length=0,parts=[];for await(const chunk of req){length+=chunk.length;if(length>4096)throw Error('Request too large');parts.push(chunk);}return JSON.parse(Buffer.concat(parts).toString('utf8'));}
  const page=require('node:fs').readFileSync(require('node:path').join(__dirname,'setup.html'),'utf8');
  const js=require('node:fs').readFileSync(require('node:path').join(__dirname,'setup.js'),'utf8');
  async function handle(req,res){
    res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self' https://apis.google.com https://*.gstatic.com; connect-src 'self' https://*.googleapis.com https://*.google.com; frame-src https://*.google.com; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self' https://accounts.google.com");
    const u=new URL(req.url,config.origin);
    if(u.origin!==config.origin)return respond(res,400,{ok:false});
    const {id,value}=session(req);
    if(req.method==='GET'&&u.pathname==='/')return respond(res,200,page,'text/html; charset=utf-8');
    if(req.method==='GET'&&u.pathname==='/setup.js')return respond(res,200,js,'application/javascript; charset=utf-8');
    if(req.method==='GET'&&u.pathname==='/auth/start'){
      const flow=oauthRequest(config);
      if(id)sessions.delete(id);
      return redirect(res,flow.url,newSession({flow}));
    }
    if(req.method==='GET'&&u.pathname==='/auth/callback'){
      if(!value?.flow||u.searchParams.getAll('state').length!==1||u.searchParams.get('state')!==value.flow.state||u.searchParams.getAll('code').length!==1||u.searchParams.has('error'))return respond(res,403,{ok:false,error:'Kirjautuminen ei onnistunut.'});
      sessions.delete(id);
      const grant=await providers.exchangeGoogle(u.searchParams.get('code'),value.flow);
      if(grant.expiresAt<=now())throw Error('Expired grant');
      return redirect(res,'/',newSession({auth:true,grant,csrf:random()}));
    }
    if(req.method==='GET'&&u.pathname==='/api/session'){
      if(!value?.auth||value.grant.expiresAt<=now())return respond(res,401,{ok:false});
      // This short-lived access token is the deliberately scoped drive.file
      // token Google Picker requires. Never send refresh token or app secrets.
      return respond(res,200,{ok:true,csrf:value.csrf,accessToken:value.grant.accessToken,pickerAppId:config.pickerAppId,pickerKey:config.pickerKey});
    }
    if(req.method==='POST'&&u.pathname==='/api/verify'){
      if(!protectedPost(req,value)||value.grant.expiresAt<=now())return respond(res,403,{ok:false});
      const selected=await body(req);
      if(!selected||Object.keys(selected).sort().join(',')!=='invoices,receipts'||selected.invoices===selected.receipts)throw Error('Invalid selections');
      // Recheck the grant with its refresh token, not with browser assertions.
      const fresh=await providers.googleRefresh(value.grant.refreshToken);
      const folders=await Promise.all(['invoices','receipts'].map(p=>providers.verifyFolder(p,selected[p],fresh)));
      const mailboxes=await providers.verifyMailboxes();
      await store.save({company:config.company,ownerSub:config.ownerSub,refreshToken:value.grant.refreshToken,selected:{invoices:selected.invoices,receipts:selected.receipts},verifiedAt:new Date(now()).toISOString()});
      return respond(res,200,{ok:true,environment:'SETUP',resources:[...mailboxes,...folders],intakeEnabled:false,message:'Yhteydet varmennettu. Automaattinen vastaanotto ei vielä ole käytössä.'});
    }
    return respond(res,404,{ok:false});
  }
  const server=http.createServer((req,res)=>handle(req,res).catch(()=>{if(!res.headersSent)respond(res,502,{ok:false,error:'Yhteyden tai kansion varmennus epäonnistui. Mitään tuontia ei käynnistetty.'});else res.destroy();}));
  server.requestTimeout=45000;server.headersTimeout=10000;
  return server;
}
module.exports={configuration,createSetupServer};
if(require.main===module){
  try{
    const config=configuration(process.env);
    const {OAuth2Client}=require('../gateway/node_modules/google-auth-library');
    const identity=new OAuth2Client(config.googleClientId);
    const providers=require('./providers.cjs').createProviders(config,{verifyIdToken:async(idToken,audience)=>(await identity.verifyIdToken({idToken,audience})).getPayload()});
    const store=require('./store.cjs').createStore(config.directory,config.storeKey,config.company);
    const server=createSetupServer(config,{providers,store});
    server.on('error',()=>{process.stderr.write('Intake service listen failed.\n');process.exitCode=1;});
    server.listen(config.port,'0.0.0.0',()=>process.stdout.write('Intake setup service started.\n'));
  }catch(_){process.stderr.write('Intake setup configuration failed.\n');process.exitCode=1;}
}
