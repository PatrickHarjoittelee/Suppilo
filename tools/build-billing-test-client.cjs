// Populate the private HtmlService project's client file from canonical source.
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
const output='<script>\n'+fs.readFileSync(path.join(root,'billing/client/billingClient.js'),'utf8').replace(/<\/script/gi,'<\\/script')+'\n</script>\n';
const file=path.join(root,'billing/server/BillingClient.html');
if(process.argv.includes('--check')){
  if(!fs.existsSync(file)||fs.readFileSync(file,'utf8')!==output){console.error('BillingClient.html needs regeneration');process.exit(1);}
}else fs.writeFileSync(file,output);
