const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../billing/server/SalesConsole.html'),'utf8');
const script=html.slice(html.lastIndexOf('<script>')+8,html.lastIndexOf('</script>'));
test('owner intake is disabled absent explicit TEST flag; foreign tax review is visibly distinct from AP posting',()=>{
 const source=script.slice(script.indexOf('const intakeAllowed='),script.indexOf('function intakeRequire(){'));
 const api=vm.runInNewContext(source+'\n;({intakeAllowed,intakeLabel,intakeReasonLabel})');
 assert.equal(api.intakeAllowed({basis:'CASH',enabled:true}),false);
 assert.equal(api.intakeAllowed({purchase_intake_test_only:true}),true);
 assert.match(api.intakeLabel('QUARANTINED'),/Manuaalinen ALV-tarkistus/);
 assert.match(api.intakeReasonLabel('REVERSE_CHARGE_REVIEW'),/Käännetty verovelvollisuus/);
 assert.match(api.intakeReasonLabel('SUPPLIER_VAT_REVIEW'),/ei yksin ratkaise veroa/);
 assert.match(html,/Toimittajan nolla-ALV ei tarkoita verotonta ostoa/);
 assert.match(html,/Oikeiden tositteiden vastaanotto ei ole vielä vahvistettu/);
 assert.match(script,/accounting.recordPurchaseIntake/);assert.match(script,/accounting.matchPurchaseIntakeBank/);
 assert.doesNotThrow(()=>new vm.Script(script));
});