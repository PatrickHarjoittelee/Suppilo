const fs=require('node:fs'),path=require('node:path');
const dir=path.join(__dirname,'..'),read=n=>fs.readFileSync(path.join(dir,n),'utf8');
const modules=['Schema','Core','CashVat','CashVatJournal','CashVatExceptions','CashVatPurchases','CashPurchaseIntake','CashVatReconciliation','CashVatImportPreview'];
const sheets=read('billing/server/Sheets.gs');
const defs=sheets.slice(sheets.indexOf('const BILLING_JOURNAL_DEF_'),sheets.indexOf('function billingTableDefs_'));
const code='// Generated from the canonical TEST billing engine. No Google adapters or credentials.\n'+modules.map(m=>read('billing/server/'+m+'.gs')).join('\n\n')+'\n'+defs+'\n'+read('billing/practice/runtime.js')+'\n;globalThis.Practice=Practice;\n';
const destination=path.join(dir,'billing/practice/engine.generated.js');
if(process.argv.includes('--check')){if(!fs.existsSync(destination)||fs.readFileSync(destination,'utf8')!==code)throw Error('Practice engine is stale');}else fs.writeFileSync(destination,code);
