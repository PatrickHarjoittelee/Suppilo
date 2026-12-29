'use strict';
const http = require('node:http');
const {READ, WRITES, validate, requestId} = require('./policy.js');
const MAX_BODY_BYTES = 250000;
const MAX_RESPONSE_BYTES = 4 * 1024 * 1024;
const RPC_PATH = '/v1/billing/rpc';
const KNOWN_ERRORS = new Set(['AUTH_REQUIRED','FORBIDDEN','VALIDATION','NOT_FOUND','DUPLICATE','CONFLICT','CONFIG_MISMATCH','UNSUPPORTED_TAX','UNKNOWN_OUTCOME','INTERNAL','LOCK_TIMEOUT','NOT_READY']);
const own = (x,k) => Object.prototype.hasOwnProperty.call(x,k);
const plain = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const failure = (id,code,message,retryable=false) => ({api_version:1,request_id:id,ok:false,error:{code,message,field_errors:[],retryable}});
const ownerDenied = id => failure(id,'FORBIDDEN','Vain omistajan TEST-käyttö');
const authRequired = id => failure(id,'AUTH_REQUIRED','Kirjaudu omistajan Google-tilillä');
const invalid = id => failure(id,'VALIDATION','Virheellinen TEST-pyyntö');
function ambiguous(req) {
  return WRITES.includes(req.method)
    ? failure(req.request_id,'UNKNOWN_OUTCOME','TEST-operaation tulosta ei voitu varmistaa. Tarkista operaation tila ja käytä täsmälleen samaa pyyntötunnistetta.')
    : failure(req.request_id,'NOT_READY','TEST-palvelun vastausta ei voitu varmistaa.',true);
}
function deadline(work, ms) {
  const controller = new AbortController();
  let timer;
  return Promise.race([
    Promise.resolve().then(()=>work(controller.signal)),
    new Promise((_,reject)=>{
      timer=setTimeout(()=>{controller.abort();reject(new Error('deadline'));},ms);
    })
  ]).finally(()=>clearTimeout(timer));
}
function readJson(req, timeoutMs) {
  return new Promise((resolve,reject)=>{
    let total=0,done=false,timer,parts=[];
    const finish=(error,result)=>{
      if(done)return;
      done=true;clearTimeout(timer);
      req.removeListener('data',onData);
      req.removeListener('end',onEnd);
      req.removeListener('aborted',onAbort);
      if(error){req.pause();reject(error);}else resolve(result);
    };
    const tooBig=()=>Object.assign(new Error('too big'),{status:413});
    const onData=chunk=>{
      total+=chunk.length;
      if(total>MAX_BODY_BYTES)return finish(tooBig());
      parts.push(chunk);
    };
    const onEnd=()=>{
      try{finish(null,JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts))));}
      catch(_){finish(new Error('invalid json'));}
    };
    const onAbort=()=>finish(new Error('aborted'));
    req.on('error',onAbort);
    const length=req.headers['content-length'];
    if(length!==undefined&&(!/^\d+$/.test(length)||Number(length)>MAX_BODY_BYTES))return finish(tooBig());
    timer=setTimeout(()=>finish(Object.assign(new Error('body timeout'),{status:408})),timeoutMs);
    req.on('aborted',onAbort);
    req.on('data',onData);
    req.on('end',onEnd);
  });
}
function normalizeReply(req, wrapped){
  if(!plain(wrapped)||wrapped.environment!=='TEST'||!plain(wrapped.response)) return null;
  const r=wrapped.response;
  if(r.api_version!==1||r.request_id!==req.request_id) return null;
  if(r.ok===true&&own(r,'data')&&r.data!==undefined&&!own(r,'error')){
    // Reject oversized/non-serializable data, and expose only the RPC fields.
    const normalized={api_version:1,request_id:req.request_id,ok:true,data:r.data};
    const json=JSON.stringify(normalized);
    return Buffer.byteLength(json)<=MAX_RESPONSE_BYTES ? JSON.parse(json) : null;
  }
  if(r.ok===false&&!own(r,'data')&&plain(r.error)&&KNOWN_ERRORS.has(r.error.code)){
    // Never return Google exceptions/stacks. An engine error has an explicit
    // billing code and bounded, user-facing message; no arbitrary error details.
    const message=typeof r.error.message==='string'&&r.error.message.length<=500 ? r.error.message : 'TEST-laskutuspalvelun virhe';
    return failure(req.request_id,r.error.code,message,r.error.retryable===true);
  }
  return null;
}
function exactHttpsOrigin(value) {
  try {
    const u=new URL(value);
    return u.protocol==='https:'&&u.origin===value&&!u.username&&!u.password&&!u.search&&!u.hash;
  }catch(_){return false;}
}
function createBillingGateway({origin,audience,ownerSub,verifyIdToken,runScript,timeoutMs=45000,bodyTimeoutMs=10000,verificationTimeoutMs=10000,maxConcurrent=8,now=Date.now}){
  if(!exactHttpsOrigin(origin)||typeof audience!=='string'||!audience||
     typeof ownerSub!=='string'||!ownerSub||ownerSub==='*'||/\s/.test(ownerSub)||
     typeof verifyIdToken!=='function'||typeof runScript!=='function'||
     !Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>120000||
     !Number.isSafeInteger(bodyTimeoutMs)||bodyTimeoutMs<1||bodyTimeoutMs>30000||
     !Number.isSafeInteger(verificationTimeoutMs)||verificationTimeoutMs<1||verificationTimeoutMs>30000||
     !Number.isSafeInteger(maxConcurrent)||maxConcurrent<1||maxConcurrent>40)throw new TypeError('Invalid TEST gateway configuration');
  let active=0;
  async function handle(req,res){
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Vary','Origin');
    res.setHeader('Connection','close');
    const allowed=req.headers.origin===origin;
    if(allowed)res.setHeader('Access-Control-Allow-Origin',origin);
    function reply(status,body){
      if(res.destroyed||res.writableEnded)return;
      res.statusCode=status;
      res.setHeader('Content-Type','application/json; charset=utf-8');
      res.end(JSON.stringify(body));
    }
    function options(){
      if(!allowed)return reply(403,ownerDenied(null));
      const requested=(req.headers['access-control-request-headers']||'').toLowerCase().split(',').map(x=>x.trim()).filter(Boolean);
      if(req.headers['access-control-request-method']!=='POST'||requested.some(x=>!['authorization','content-type'].includes(x)))return reply(403,ownerDenied(null));
      res.statusCode=204;
      res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');
      res.setHeader('Access-Control-Max-Age','600');
      res.end();
    }
    if(req.url==='/health'&&req.method==='GET'){
      if(req.headers.origin!==undefined&&!allowed)return reply(403,ownerDenied(null));
      return reply(200,{ok:true,environment:'TEST',api_version:1});
    }
    if(req.url!==RPC_PATH)return reply(404,failure(null,'NOT_FOUND','Palvelupolkua ei löydy'));
    if(req.method==='OPTIONS')return options();
    if(!allowed)return reply(403,ownerDenied(null));
    if(req.method!=='POST')return reply(405,invalid(null));
    if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers['content-type']||'')||
       req.headers['content-encoding'])return reply(415,invalid(null));
    if(active>=maxConcurrent)return reply(429,failure(null,'LOCK_TIMEOUT','TEST-palvelu on varattu.',true));
    active++;
    let rpc=null;
    try{
      try{rpc=await readJson(req,bodyTimeoutMs);}catch(error){return reply(error.status||400,invalid(null));}
      const rid=requestId(rpc);
      const rawHeader=req.headers.authorization;
      const match=typeof rawHeader==='string'&&rawHeader.length<=8192?
        /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i.exec(rawHeader):null;
      if(!match)return reply(401,authRequired(rid));
      let claims;
      try{claims=await deadline(signal=>verifyIdToken(match[1],audience,signal),verificationTimeoutMs);}
      catch(_){return reply(401,authRequired(rid));}
      // google-auth-library verifies signature and audience first. Also fail
      // closed for invalid/expired claims and compare immutable Google subject.
      if(!claims||claims.aud!==audience||!['accounts.google.com','https://accounts.google.com'].includes(claims.iss)||
         !Number.isSafeInteger(claims.exp)||claims.exp<=Math.floor(now()/1000)||typeof claims.sub!=='string'||!claims.sub)
        return reply(401,authRequired(rid));
      if(claims.sub!==ownerSub)return reply(403,ownerDenied(rid));
      const error=validate(rpc);
      if(error)return reply(error.code==='FORBIDDEN'?403:error.code==='NOT_READY'?403:400,failure(rid,error.code,error.message));
      // Never create a new request_id, never retry here. The existing engine
      // Operations journal and browser recovery guard own idempotency.
      try{
        const result=await deadline(signal=>runScript(rpc,signal),timeoutMs);
        const normalized=normalizeReply(rpc,result);
        if(!normalized)return reply(502,ambiguous(rpc));
        return reply(200,normalized);
      }catch(_){return reply(504,ambiguous(rpc));}
    }finally{active--;}
  }
  // HTTP adapter never logs credentials, inputs, outputs or thrown errors.
  const server=http.createServer({maxHeaderSize:16000},(req,res)=>{
    handle(req,res).catch(()=>{
      if(!res.headersSent&&!res.destroyed){
        res.setHeader('Cache-Control','no-store');
        res.setHeader('Content-Type','application/json; charset=utf-8');
        res.statusCode=500;
        res.end(JSON.stringify(failure(null,'INTERNAL','TEST-palvelun virhe')));
      }else if(!res.destroyed)res.destroy();
    });
  });
  server.headersTimeout=10000;
  server.requestTimeout=bodyTimeoutMs+verificationTimeoutMs+timeoutMs+5000;
  return server;
}
module.exports={createBillingGateway,normalizeReply,exactHttpsOrigin,MAX_BODY_BYTES,MAX_RESPONSE_BYTES,RPC_PATH};
