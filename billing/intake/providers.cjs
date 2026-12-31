'use strict';
const {createHash,randomBytes}=require('node:crypto');
const DRIVE='https://www.googleapis.com/auth/drive.file';
const SCOPES=['openid','email',DRIVE];
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const folderId=/^[A-Za-z0-9_-]{10,200}$/;
const tokenString=v=>typeof v==='string'&&v.length>0&&v.length<16384&&!/\s/.test(v);
function scopesExact(raw){
  const scopes=new Set(String(raw||'').split(/\s+/).filter(Boolean).map(s=>s==='https://www.googleapis.com/auth/userinfo.email'?'email':s));
  return scopes.size===3&&SCOPES.every(s=>scopes.has(s));
}
const random=()=>randomBytes(32).toString('base64url');
function oauthRequest(config){
  const state=random(),nonce=random(),verifier=random();
  const url=new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search=new URLSearchParams({client_id:config.googleClientId,redirect_uri:config.origin+'/auth/callback',response_type:'code',scope:SCOPES.join(' '),access_type:'offline',prompt:'consent select_account',include_granted_scopes:'false',state,nonce,code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256'}).toString();
  return {state,nonce,verifier,url:url.href};
}
async function request(fetchImpl,url,options={}){
  const response=await fetchImpl(url,{...options,redirect:'error',signal:AbortSignal.timeout(15000)});
  return response;
}
async function json(response){
  if(!response.ok)throw Error('Provider request failed');
  const data=await response.text();
  if(Buffer.byteLength(data)>512*1024)throw Error('Provider response too large');
  return JSON.parse(data);
}
function bearer(token){if(!tokenString(token))throw Error('Invalid token');return {Authorization:'Bearer '+token,Accept:'application/json'};}
function createProviders(config,{fetchImpl=globalThis.fetch,verifyIdToken}={}){
  if(typeof verifyIdToken!=='function')throw TypeError('Identity verifier required');
  async function exchangeGoogle(code,flow){
    if(!tokenString(code))throw Error('Invalid code');
    const body=new URLSearchParams({code,client_id:config.googleClientId,client_secret:config.googleClientSecret,redirect_uri:config.origin+'/auth/callback',grant_type:'authorization_code',code_verifier:flow.verifier});
    const result=await json(await request(fetchImpl,'https://oauth2.googleapis.com/token',{method:'POST',body}));
    if(!scopesExact(result.scope)||!tokenString(result.refresh_token)||!tokenString(result.access_token)||!tokenString(result.id_token)||result.token_type?.toLowerCase()!=='bearer')throw Error('Unexpected Google grant');
    const identity=await verifyIdToken(result.id_token,config.googleClientId);
    if(!identity||identity.sub!==config.ownerSub||identity.nonce!==flow.nonce||identity.email_verified!==true)throw Error('Owner mismatch');
    return {accessToken:result.access_token,refreshToken:result.refresh_token,expiresAt:Date.now()+Math.min(Number(result.expires_in)||0,3600)*1000};
  }
  async function googleRefresh(refreshToken){
    if(!tokenString(refreshToken))throw Error('Invalid grant');
    const body=new URLSearchParams({client_id:config.googleClientId,client_secret:config.googleClientSecret,refresh_token:refreshToken,grant_type:'refresh_token'});
    const result=await json(await request(fetchImpl,'https://oauth2.googleapis.com/token',{method:'POST',body}));
    if(result.scope&&!scopesExact(result.scope)||!tokenString(result.access_token)||result.token_type?.toLowerCase()!=='bearer')throw Error('Unexpected Google grant');
    return result.access_token;
  }
  async function verifyFolder(purpose,id,accessToken){
    if(!['receipts','invoices'].includes(purpose)||!folderId.test(id)||config.folders[purpose]!==id)throw Error('Folder outside company');
    const url='https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(id)+'?fields=id,name,mimeType,trashed,parents,capabilities(canAddChildren)';
    const result=await json(await request(fetchImpl,url,{headers:bearer(accessToken)}));
    if(result.id!==id||result.mimeType!=='application/vnd.google-apps.folder'||result.trashed!==false||result.capabilities?.canAddChildren!==true||!Array.isArray(result.parents)||result.parents.length!==1||result.parents[0]!==config.archiveParent||typeof result.name!=='string'||!result.name.trim()||result.name.length>250)throw Error('Unverified folder');
    return {id,label:result.name,provider:'drive',purpose,kind:'folder',access:'ARCHIVE_SCOPED',verified:true,verifiedAt:new Date().toISOString()};
  }
  async function graphToken(){
    const body=new URLSearchParams({client_id:config.graphClientId,client_secret:config.graphClientSecret,scope:'https://graph.microsoft.com/.default',grant_type:'client_credentials'});
    const result=await json(await request(fetchImpl,'https://login.microsoftonline.com/'+config.graphTenant+'/oauth2/v2.0/token',{method:'POST',body}));
    if(!tokenString(result.access_token)||result.token_type?.toLowerCase()!=='bearer')throw Error('Invalid Graph token');
    // Microsoft Graph tokens are opaque to this client. The private
    // service identity and live negative/positive authorization probes
    // establish the resource boundary without inspecting token internals.
    return result.access_token;
  }
  async function verifyMailboxes(){
    const token=await graphToken();
    const check=id=>request(fetchImpl,'https://graph.microsoft.com/v1.0/users/'+id+'/mailFolders/inbox?$select=id',{headers:bearer(token)});
    const deny=await check(config.deniedMailbox);
    // Do not inspect even metadata if the negative permission check fails.
    if(deny.status!==403)throw Error('Mailbox isolation failed');
    const results=[];
    for(const purpose of ['receipts','invoices']){
      const mailbox=config.mailboxes[purpose];
      const result=await json(await check(mailbox.id));
      if(typeof result.id!=='string'||!result.id)throw Error('Mailbox not verified');
      results.push({id:mailbox.id,label:mailbox.label,provider:'exchange',purpose,kind:'mailbox',access:'READ_ONLY',verified:true,verifiedAt:new Date().toISOString()});
    }
    return results;
  }
  return {exchangeGoogle,googleRefresh,verifyFolder,verifyMailboxes};
}
module.exports={DRIVE,SCOPES,uuid,folderId,random,scopesExact,oauthRequest,createProviders};
