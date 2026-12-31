'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const crypto=require('node:crypto');
// Private single-instance service volume. Authenticated encryption protects
// tokens and binds the stored selection to one configured company.
function createStore(directory,key,company){
  if(!path.isAbsolute(directory)||!Buffer.isBuffer(key)||key.length!==32||!company)throw TypeError('Private store configuration');
  const filename=path.join(directory,'intake.enc');
  async function checkDirectory(){
    await fs.mkdir(directory,{recursive:true,mode:0o700});
    const stat=await fs.lstat(directory);
    if(!stat.isDirectory()||stat.isSymbolicLink()||(stat.mode&0o077)!==0||stat.uid!==process.getuid())throw Error('Private directory required');
  }
  async function save(values){
    await checkDirectory();
    const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',key,iv);
    cipher.setAAD(Buffer.from(company));
    const data=Buffer.concat([cipher.update(JSON.stringify(values),'utf8'),cipher.final()]);
    const temp=path.join(directory,'.'+crypto.randomUUID());
    try{await fs.writeFile(temp,Buffer.concat([iv,cipher.getAuthTag(),data]),{mode:0o600,flag:'wx'});await fs.rename(temp,filename);}
    finally{await fs.unlink(temp).catch(()=>{});}
  }
  async function load(){
    await checkDirectory();
    let buffer;
    try{
      const handle=await fs.open(filename,require('node:fs').constants.O_RDONLY|require('node:fs').constants.O_NOFOLLOW);
      try{const s=await handle.stat();if(!s.isFile()||(s.mode&0o077)!==0||s.uid!==process.getuid()||s.size>65536)throw Error('Invalid vault');buffer=await handle.readFile();}
      finally{await handle.close();}
    }catch(error){if(error.code==='ENOENT')return null;throw error;}
    const decipher=crypto.createDecipheriv('aes-256-gcm',key,buffer.subarray(0,12));
    decipher.setAAD(Buffer.from(company));decipher.setAuthTag(buffer.subarray(12,28));
    return JSON.parse(Buffer.concat([decipher.update(buffer.subarray(28)),decipher.final()]).toString('utf8'));
  }
  return {save,load};
}
module.exports={createStore};
