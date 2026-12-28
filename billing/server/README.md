# Laskutusmoottori v1 – #206

Rakennettu dotin #210:n skeeman päälle. Oma Apps Script -projekti ja erillinen TEST-työkirja. Ei muutoksia crm.html:ään, käyttöönottoon, ajastuksiin tai oikeisiin asiakkaisiin.

## Käyttöliittymä ja laajennukset

Ainoa ulkoinen palvelukutsu on billingRpc({api_version: 1, method, request_id, params}); Core.gs sisältää domainin, Sheets.gs säästää taulut. Uusien metodien tulee kulkea saman rooli- ja asiakasoikeustarkistuksen, script-lukon, Operations-journalin ja AuditLog-lokin läpi. Tuotetallennus, laskulista, luonnoksen luonti/muokkaus/esikatselu/hylkäys, vahvistus, hyvitysluonnos, riitatila ja operaation tilakysely ovat toteutettuja. Asiakasyhteenveto, maksut/oikaisu, sopimukset, PDF/Dispatches ja geneerinen CSV ovat nyt erillisten PR:ien jälkeen TEST-palvelussa. Tuntematon tai myöhemmin tuleva metodi palauttaa NOT_READY.

Luonnoksen päivittäminen: patch sisältää buyer_snapshot_json, recipient_snapshot_json, service_from, service_through, due_date, order_ref tai recipient_contact_id. Laskun ostaja tarvitsee name, tax_id, address, postal_code, city, country=FI. Testimyyjä ja verokoodit määritellään Settingsissä. Luonnoksen riveillä description/unit/quantity_milli/unit_net_cents/discount_bps/vat_bps/tax_code; product_id valinnainen. Laskun vahvistus vaatii palvelupäivän ja täydennysten jälkeen expected_versionin. Hyvitysrivit muodostetaan alkuperäisestä ja euromäärä tarkistetaan kumulatiivisesti vahvistuksessa. Alkuperäiseen asiakirjaan ei kirjoiteta.

## TEST-asennus (ei suoritettu tässä PR:ssä)

1. Luo tyhjä, erillisellä käyttöoikeudella suojattu Google-työkirja nimellä SUPPILO BILLING TEST ja synteettinen CRM-otos nimellä SUPPILO CRM SYNTHETIC TEST. CRM-otoksessa Tilit, CRM-tila ja Yhteyshenkilöt samassa sarakejärjestyksessä kuin #210; älä kopioi oikeita asiakasrivejä.
2. Luo erillinen Apps Script -projekti omistajan Google-tilille. Lisää tämän hakemiston .gs-tiedostot ja manifesti. Aktivoi Advanced Sheets v4 testiprojektissa; Nykyinen manifesti pyytää Sheets-, userinfo.email-, Drive-oikeudet, koska testissä luetaan erillinen CRM-otos ja arkistoidaan PDF. Triggerien asentamiseen tarvittavaa script.scriptapp-oikeutta ei tässä testiversiossa pyydetä, koska ajastusta ei oteta käyttöön. Nämä Googlen OAuth-oikeudet eivät teknisesti rajaudu yksittäisiin tiedostoihin, vaikka koodi tarkistaa TEST-nimet ja tunnukset. Omistaja arvioi ja hyväksyy oikeudet erikseen, tai käytä erillistä vain synteettiselle datalle tarkoitettua Google-tiliä. Ei Gmail-lähetysoikeutta eikä julkista web appia.
3. Script Properties: BILLING_ENVIRONMENT=TEST, BILLING_DELIVERY_ENABLED=false, BILLING_TEST_SHEET_ID, BILLING_TEST_CRM_ID, CRM_PRODUCTION_SHEET_ID (ainoastaan verrataan, ei avata), BILLING_TEST_OWNER (Google-tilin email). Tunnusten pitää olla eri. Testitiedoston nimeä tarkistetaan ennen kirjoituksia.
4. Suorita setupBillingTest_ omistajana Apps Script -editorissa. Alustus on uudelleenajettava; olemassa oleva täsmäävä skeema tarkistetaan, osittainen tai väärä skeema pysäyttää kirjoitukset. Vain testin omistaja saa aloitusroolit. Seller ja FI_TEST_REDUCED ovat synteettisiä; testinumerointi TEST-900001 alkaen.
5. Kun oikeudet ovat erikseen hyväksytyt ja runtime on tyhjä, aseta BILLING_TEST_SMOKE_ENABLED=true ja suorita omistajana editorista runBillingSmokeTest (editori piilottaa alaviivaan päättyvät funktiot). Kerta-ajolupa poistuu automaattisesti lopussa myös virheessä; ei web-näkymää kun lupa on päällä. Vain synteettinen ID99990001, 100 − 40 − 10 = 50 €, PDF:n sisältötyyppi/signatuuri ja tarkistussumma, simuloitu toimitus, uusintatuonti ja CSV. Suunnitelman tunnukset tallentuvat skriptiominaisuuksiin eikä sama ajo luo uutta laskua. Älä poista tai nollaa testiaineistoa uudelleenajossa.
6. Yksityinen SmokeConsole.html + BillingClient.html (generoi node tools/build-billing-test-client.cjs; CI --check) testaavat oikean kirjautuneen HtmlService-transportin lukukutsut. doGet tarkistaa TEST-konfiguraation ja serverin Google-omistajan identiteetin. Käyttöönottovaiheessa vain omistajalle, ei anonyymiä tai julkista deployta. Nykyiseen GitHub Pages CRM:ään ei laiteta testin Google-linkkiä tai tunnuksia. Tuotantoliitäntä ja useamman käyttäjän oikeudet ovat erillinen julkaisuportti.

## Varaus ja palautus

Koko RPC ScriptLockin alla. Sheets batchUpdate päivittää muutetut taulut atomisesti samassa tiedostossa. Vahvistuksen ensimmäinen commit tallentaa numeron, viitteen, snapshotin ja RESERVED-operaation sekä kasvattaa numerointia. Toinen commit viimeistelee ISSUED-tilan. Aikakatkaisun jälkeen operations.get samalla request_id:llä. RESERVED: toista täsmälleen sama invoices.issue-pyyntö samalla tunnisteella. COMMITTED: käytä tulosta. Älä luo uutta pyyntötunnistetta vahvistukseen. Hash-poikkeamassa älä muuta laskurivejä käsin, selvitä varaus ja kirjausketju.

Viite lasketaan 7-3-1-painoilla, valuutta EUR. Raha sentteinä, turvalliset kokonaisluvut ja jakolaskulla pilkotut täsmälliset välitulot (Apps Scriptin editori ei hyväksy BigInt-literaaleja). Lasku max 40 riviä ja yhden Sheets-solun kokoraja varmistetaan ennen numerovarausta. Volumeja varten taulujen täysi lukeminen ja muuttuneiden taulujen kirjoitus on MVP:n rajoite; käytä PostgreSQL-adapteria tai optimoi päivitys ennen suurempaa volyymia. Ei oikeassa Google-palvelussa testattua suorituskykylupausta.

## Testi ja rollback

node --test tests/billing-contract.test.cjs tests/billing-engine.test.cjs

Testit käyttävät vain muistissa olevaa dataa, mock-lukkoa ja mock-atomista committia. Apps Scriptin todellinen lukitus, API-oikeudet ja batchUpdate varmennetaan erillisessä Google-testiprojektissa ennen käyttöä. Rollback: sulje testideployment/poista triggerit jos niitä on lisätty myöhemmin, palauta aiempi koodiversio; säilytä varaukset ja laskut. Tässä PR:ssä ei ole tuotantomigraatiota. Älä poista laskunumeroita tai nollaa olemassa olevaa numerointia.
