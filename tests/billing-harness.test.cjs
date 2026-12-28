const test=require('node:test');
const assert=require('node:assert/strict');
const exec=require('node:child_process').execFileSync;
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
test('#203 served client matches the canonical guarded browser code; private check page is read-only',()=>{
  exec(process.execPath,[path.join(root,'tools/build-billing-test-client.cjs'),'--check']);
  const html=fs.readFileSync(path.join(root,'billing/server/SmokeConsole.html'),'utf8');
  assert.match(html,/billingClient\.createGoogleScriptTransport\(google\.script\.run\)/);
  assert.match(html,/account\.summary/);assert.match(html,/reskontra\.summary/);
  assert.doesNotMatch(html,/dispatches\.send|payments\.import|invoices\.issue/);
});
