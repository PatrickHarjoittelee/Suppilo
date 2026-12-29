# Integraatioiden kartoitus ja tuotantoonmenon portit (#203)

28.12.2026: suunnittelu, ei palvelusopimuksia, tuotantoliitäntöjä eikä lähetystä.
Tämä ennakkokartoitus ei sulje #203:a: toteutus- ja hyväksyntätestit riippuvat #206/#205/#207/#204/#208:sta.

## Valinnat ja vaikutukset

Patrickin hyväksymä rakenne: nykyinen Suppilo CRM + erillinen suojattu Sheets-tiedosto Spara Laskutus. Ei uutta CRM:ää eikä omaa kirjanpitojärjestelmää. Apps Script on laskutuksen palvelukerros, ei tietokanta. Erillinen synteettinen TEST-laskutustiedosto ja TEST-CRM-fixture. Nykyinen CRM-token ja tietojen tuonti ennallaan. #206 tallentaa vain laskutuksen omaan tiedostoon, lukee nykyisen tilin tunnisteen serverillä; #205 yksi yhteinen HTML-adapteri, #207 arkistoita erilliseen suojattuun kansioon, #204 trigger erilliseen testiprojektiin (oletus pois), #208 samasta laskutusdatasta saldo ja vienti, #203 varmistaa oikeudet ja oikean autentikoidun transportin. Kaikki jäävät samaan repo/työnkulkuun. Fivaldi säilyy erillisenä taloushallintona.

Suorituskyky: ei lupausta että GAS nopeuttaisi Sheetsin suoria kutsuja. Uusi palvelukerros on eheyden ja turvallisuuden ratkaisu. Asiakaskortin laskutettava yhteenveto ladataan tarpeen mukaan yhdellä kutsulla, eräluetaan tarvittavat taulut kerralla, ei API-kutsua per rivi. Lyhyt read-cache vain käyttäjän/oikeusscopessa, invalidointi onnistuneen tapahtuman jälkeen; issue/send/allocate aina tuoreesta datasta. Mitataan testissä cold/warm median ja p95, 10/100/1000 laskun aineistot, kaksi samanaikaista vahvistusta; verrataan selaimen peruskortin avausta ennen/jälkeen. Ei automaattista latausta kaikille CRM-tileille. Mikäli data tai samanaikaisuus kasvaa, sama repository-portti voidaan siirtää PostgreSQL:ään.

## Ulkoiset rajapinnat
| Kohde | Löydös / suositus | Ennen kokeilua |
|---|---|---|
| Verkkolaskut | Maventa/Inexchange mahdollinen REST-operaattori. [API aloitus](https://documentation.maventa.com/integration-guide/getting-started/), [hinnoittelu](https://maventa.com/pricing), [suora-asiakkaiden Suomen 1/2026 hinnasto](https://maventa.com/hubfs/Pricing/Direct%20pricelists/Maventa%20price%20list%20-%20Direct%20customers%20-%20FI%20-%201-2026.pdf). Kumppanien hinnasto tapahtumakohtainen, suora-asiakkaan hinnasto erillinen; Sparan todellinen hinta ja olemassa oleva sopimus ei vahvistettu. Sandbox-tunnukset, validaattori, mahdollinen integraatiosopimus ja hyväksyntä. | Vahvista tilitoimiston käytössä oleva operaattori ja laskuttava Y-tunnus, hinta/alv, Finvoice/EN16931 formaatti, B2B toimitus, PDF-liite ja palautekoodit. Ei oikeita vastaanottajia. |
| Pankki | [Finanssialan ISO20022 tapahtumaraportti](https://www.finanssiala.fi/julkaisut/iso20022-tapahtumaraportti-opas/) tukee camt.054 viitetapahtumia ja oikaisuja, camt.053 tiliotetta. Ensivaiheessa manuaalinen tuonti sovitusta tiedostosta, ei maksujen käynnistystä. | Pankki, tili, sopimus, raporttiformaatti ja maksu; ei vielä vahvistettu. Käytä pankin yksilöivää tapahtumatunnusta, lähdetilin tunnistetta ja valuuttaa, oikaisut erillisinä. Jos tunnus puuttuu, tarkistukseen, älä automaattisesti päättele duplikaattia summasta/päivästä. |
| Taloushallinto | Fivaldi on ensisijainen selvitettävä. [Fivaldi API](https://support.fivaldi.fi/fi/articles/800456-fivaldi-api), [asiakkaan oikeudet](https://support.fivaldi.fi/fi/articles/800466-fivaldi-api-for-customers), [FAQ](https://support.fivaldi.fi/fi/articles/800464-fivaldi-api-faq). Kehityskumppanille testiyritys saatavissa, tuotanto API-maksu tapahtumakohtainen tilitoimiston/pääasiakkaan kautta, tarkka hinta puuttuu. Uusia vanhan XML-siirron tunnuksia ei avata. | Kirjanpitäjän kanssa oikea tositetuonti, tiliöinti, ALV, maksujen käsittely, saldoavaus ja dedup. API ei saa luoda Fivaldissa uutta lähetettävää laskua samasta tapahtumasta. Vientiversio ja vastaanottokuittaus. CSV ensisijainen fallback, ei väitettä että geneerinen CSV kelpaa sellaisenaan Fivaldiin. |
| PDF/sähköposti | #207 käyttää testimockia; Google MailApp/Gmail tai sovittu Exchange-lähettäjä myöhemmin. [Apps Script quotas](https://developers.google.com/apps-script/guides/services/quotas). Nykyinen MSAL-palvelu on selaimessa eikä sovellu automaattisesti palvelimen lähetykseen. | Hyväksy lähettäjä, toimitusosoitteen lähde, arkiston oikeudet, quota/virhenäyttö, lähetysten seuranta. Ei oikeita sähköposteja testissä. |

Sovittimet: InvoiceDelivery.submit(snapshot,pdf,idempotency_key), .getStatus(provider_id); BankImport.parse(file) → normalisoidut tapahtumat; AccountingExport.build(issued_events,version) → manifest+data, .ack(import_id). Ei laitetietoja, käyttäjälistoja tai edellisten projektien tunnuksia. Kaikki sovittimet testimockilla ennen todellista sandboxia. Idempotenssi ulkoisten palvelujen todistetuilla ominaisuuksilla; timeout lähetyksen jälkeen UNKNOWN ja ihminen tarkistaa ennen uudelleenlähetystä. Skippaa epäselvä maksu. CSV: UTF-8, sovittu delimiter/decimal/day, teksti turvallisesti escaped. Erilliset lasku- ja hyvitystapahtumat, erilliset maksut/allokaatiot, netto/verot/brutto ja audit trail per tositetunnus. Ei nettoennustetta toteutuneena.

## Testiportit
| portti | hyväksyntä | nyt |
|---|---|---|
| A: lähtötila | source/schema/headers ja mock-CRM, tuotantoon ei kirjoiteta | tehty #202 |
| B: käyttäjä/rooli | omistaja, editor, approver, accountant, unauthorized, väärä asiakas, session tyhjä, cross-origin/autentikointi ja Android WebView | odottaa moottoria/transportia |
| C: yksi lasku | mock-asiakaskortti → draft → issue kerran → PDF/hash → SIMULATED dispatch → sama request uudelleen; todennettu tietokantarivi, ei toista lähetystä | odottaa #205/206/207 |
| D: kausilasku | 31.1.→28.2., karkauspäivä, tauko, päättynyt, kaksi rinnakkaista ajoa, quota/failure/recovery; vain yksi draft per periodi | odottaa #204 |
| E: reskontra | 100 − 40 − 10 = 50; yli/split/osa/oikaisu, duplikaatti, riitainen recall, sovittu CSV manifest ja kirjanpitoon kuittaus | fixture valmis, toteutus odottaa #208 |
| F: toimitus | hylätty verkkolasku, epäselvä acknowledgement, PDF-virhe, email/Drive/finance sandbox; ei todellista toimitusta | odottaa #207 ja palveluntarjoajaa |
| G: operointi | erillinen projekti/scopes, salaisuudet vain serverillä, Sheets ja PDF-varmuuskopio yksityiseen kansioon, palautus erilliselle tiedostolle; vertaa lasku-ID:t, numerot, hash, summa, payments/export; rollback ei poista annettuja laskuja, keskeytä send/trigger, palauta yhteensopiva koodi/adapteri, auditoi korjaukset | odottaa vaiheita B-F |

Ennen tuotantoa omistajan ja kirjanpitäjän hyväksyntä: aloitussarja ja nykyisen reskontran katkaisupäivä (ei toista laskunumeroa, ei toista lähetystä), voimassa oleva lähettäjä ja verokäsittely, käyttäjäroolit ja säilytys/palautus, maksuliikenne vain lukeminen, käyttöoikeudet ja kustannukset. Säilytä erillinen CSV-vaihtoehto. Ei muutoksia varsinaiseen taloushallintoon ilman hyväksyntää. Ajasta #203 lopputestit vasta muiden PR:ien yhdistämisen jälkeen.

### Ensimmäinen adapterin integraatiotesti (#203)
`node --test tests/billing-integration.test.cjs` ajaa varsinainen `billingRpc` → `billingConfig_` → Sheets-adapteri → sopimukset/kausiluonnos → laskun vahvistus → arkisto → SIMULATED-toimitus → osahyvitys käyttäen muistissa toteutettua Google API -jäljitelmää. Se tarkistaa taulujen alustuksen idempotenssin, atomisen kirjoituspayloadin, lukon, oikeudet, tuotantotunnisteen eston ennen lukua, CRM-lähteen muuttumattomuuden, uudelleenlähetyksen, tuntemattoman kuittauksen ja varatun laskun palautuksen. Arkisto sisältää mock-HTML:n, ei oikeaa PDF-tiedostoa. Varmuuskopio/palautus on tässä VM:n datan snapshotin palautus, ei oikea Google Drive -palautusharjoitus.

Aiempi omistajan yksityinen synteettinen fixture-työkirja on v1-rakenteen esimerkki, ei moottorin runtime. #206:n asennus vaatii eri tyhjän runtime-testityökirjan tarkalla nimellä SUPPILO BILLING TEST, eri synteettisen CRM-otoksen nimellä SUPPILO CRM SYNTHETIC TEST, yksityisen TEST-arkiston, omistajaroolien alustuksen sekä versionhallittu erillinen GAS-projekti. Älä nimeä fixturea runtimeksi tai aseta samaa numerojärjestystä jo ISSUED-esimerkkiriveille. Älä kopioi tuotanto-CRM:tä tai tuo sen tietoja testiin. Varsinainen Google-deployment, API-oikeudet, PDF-renderöinti ja selain-/Android-transporti eivät olleet tämän testin osana. #205/#208:n valmistuttua lisätään kortin ja reskontran hyväksyntätestit, erityisesti 100−40−10=50 ja 40 € oikaisu/riidat; #203 jää avoimeksi.

### #203: selainmock ja autentikoitu transport erillään (28.12.2026)

Normaali `crm.html` ei enää lataa tai aktivoi `billing-dev-fixture.js`:ää. Ilman
palveluyhteyttä asiakaskortti näyttää NOT_READY; Reskontra tarjoaa omistajan yksityisen tuotantonäkymän linkin/kytkentäkentän ilman testisaldoja, eikä laskuluonnoksen
avauspainiketta näytetä. Eristetyn synteettisen testisivun ajuri voi ladata
fixture-scriptin ja kutsua erikseen `activateBillingDevFixture()` (ei oikean
CRM:n testaukseen). Myös tällöin kopio on uusi jokaisella aktivoinnilla.
`billingClient.createGoogleScriptTransport(google.script.run)` on valmis
sovitin vain autentikoidulle HtmlService-sivulle; sitä ei oteta automaattisesti
käyttöön GitHub Pagesilla. Pyyntö sisältää vain v1 RPC-tuplen, ei itse ilmoitettua
käyttäjäidentiteettiä. Virheellinen/puuttuva vastaus palauttaa UNKNOWN_OUTCOME
samalla request_id:llä ja ilman automaattista uusintaa. Käyttöliittymän pysyvä
pending-tila ja operations.get-tarkistus ennen uutta mutaatiota ovat edelleen
julkaisuportti. Ei käyttöönotettua GAS-projektia, oikeita lähetyksiä tai uusia
Google-oikeuksia tässä osavaiheessa.

GitHub main 6f8d49e: #219–221:n laskenta ja CSV on mockissa testattu;
account.summary, reskontra.summary, payments.import/allocate,
exports.create/get ja tilien yli rajattu invoices.list puuttuvat vielä
varsinaisesta billingRpc-palvelusta. Näiden toteutus ja #203:n aito
läpimenotesti ovat erikseen avoinna. Älä käytä mock-tuloksia tuotannon
laskutusvalmiutena.

### #203: oikea reskontra TEST-palvelussa

Core käyttää samaa saldoa laskun yksityiskohdassa, asiakaskortissa ja
globaalissa reskontrassa. Globaali luku edellyttää koko tilikannan
lukuoikeutta; kohdistamattomat maksut ja maksujen/viennin kirjoitus
edellyttävät erikseen koko tilikannan accountant-oikeutta. Tilikohtainen
luku tarkistaa tilin. As-of on erääntymisen ja sopimusehtojen päivä, ei
takautuva kirjanpitotilanne. MRR lasketaan nykyisistä voimaantulleista
ACTIVE-sopimus- ja tilausriveistä, ARR vuosiehdosta (ei vanhasta
laskurivistä tai pyöristetyn vuosirivin MRR:n kertolaskusta). RESOLVED palaa
tavalliseen reskontraan. Listan saldo ja nimi tulevat palvelimelta,
sivutus edelleen cursor/limit.

Synteettinen JSON-tuonti (1–50 tapahtumaa, sallitut TEST-lähteet) varmistaa
yksilöllisen lähde/tili/tapahtuma-avaimen ja saman sisällön; eri sisältö
samalla avaimella hylätään. Positiiviset suoritukset kohdistetaan enintään
avoimeen saldoon, liikamaksu jää jonoon. Täsmälleen vastakkaismerkkinen
oikaisu tarvitsee reverses_payment_id:n ja kirjoittaa negatiiviset
allokaatiot, alkuperäinen jää historiaan. Osittainen palautus vaatii eri
toiminnon eikä sitä arvata pankkitapahtumasta. Allokaatio muuttaa ainoastaan
laskun mutatoituvaa versionumeroa ja aikaleimaa, ei laskurivejä, veroa,
laskunumeroa, sisältötiivistettä tai arkistoa. Kaikki mutaatiot käyttävät
samaa lukkoa, Operations-journalia ja Sheetsin atomista batchia.

CSV on geneerinen UTF-8 TEST-snapshot, ei hyväksytty Fivaldi- tai
pääkirjatuonti. Manifestissa alkuperäiset tunnisteet, hyvityslinkit,
kohdistukset, signed takaisinkirjaus, erilliset lasku/maksu/kohdistussummat
ja tarkistussumma. Identtinen sisältö palauttaa saman viennin; muuttunut
aineisto uuden tilannekuvan, ei lisäkirjausohje. Suuri jakso rajattava;
snapshot säilyy suojatussa ExportBatches-taulussa eikä ulkopuolisia
tiedostoja lähetetä. Mukana ovat vain valitun jakson tositteet, joten
kaikkien aikojen avoimen saldon täsmäytys edellyttää myös avaussaldoja ja
kohdistamattomien erien erillistä käsittelyä.
`invoices.reminderCheck` on vain lukittu, tuore testi-eligibiliteettikysely:
ei oikeaa eikä simuloitua dispatch-kirjausta, DISPUTED, maksettu, ei vielä
erääntynyt tai muu kuin vahvistettu lasku hylätään. Varsinaisen
toimituksen hyväksyntä ja uudelleentarkistus pysyvät julkaisuporttina.

### #203: käyttöliittymän turvallinen palautus ja reskontralista

Autentikoitu HtmlService-sovitin säilyttää selaimessa vain metodi-, UUID-
ja SHA-256-palautusmerkinnän, ei lasku- tai asiakastietoja. Käytetään
saman originin Web Lockia ja pysyvää tallennusta; jos niitä ei ole
saatavilla, ei lähetetä kirjoitusta. Epäselvä vastaus jättää merkinnän.
Samaa syötettä uusiessa tarkistetaan ensin operations.get; COMMITTED
palauttaa oikean tuloksen, NOT_FOUND tai laskun RESERVED voidaan uusia
vain samalla UUID:llä ja samalla payloadilla. Eri syöte pysähtyy. Käyttäjä
voi tarkistaa ja kuitata vahvistetun edellisen toiminnon sekä avata jo
tallennetun luonnoksen. Ei uutta UUID:ta tuntemattoman mutaation vuoksi.
Sovitin ei ole vielä liitetty sivulle tai julkaistu Googlessa.

Reskontra ja asiakaskortti lukevat kaikki laskusivut (eivät ensimmäisen
50 laskun osajoukkoa). Reskontra käyttää serverin päivää, ei selaimen UTC-
päivää, ja tarkistaa listan sekä yhteenvedon avoin/riita/count-lukujen
yhtenevyyden. Ristiriidassa näkyy päivityspyyntö, ei toimenpidepainikkeita.
RESOLVED-lasku näkyy tavalliseen tapaan. Simuloitu muistutus tarkistaa
tuoreen service-eligibiliteetin ja saldon; muuttunut saldo vaatii uuden
esikatselun. Ei kutsua dispatches.send.

Katselmuksen korjaus: luonnoksen ensimmäisen palvelupäiväpäivityksen
UNKNOWN_OUTCOME säilyttää alkuperäisen patch-only-pyynnön muistissa;
saman toiminnon uusinta käyttää täsmälleen samaa sisältöä. Uudet
muutokset tallennetaan erikseen varmistuksen jälkeen. Jos sivu on
ladattu uudelleen eikä alkuperäistä syötettä enää ole, käyttäjän
"Tarkista / vapauta tekemätön pyyntö" -valinta tarkistaa tilan ensin.
NOT_FOUND ei yksinään vapauta lukkoa: `operations.cancelUnseen` tallentaa
samalla serverilukolla FAILED_SAFE-merkinnän juuri tuolle UUID:lle.
Myöhäinen alkuperäinen pyyntö ei voi enää kirjoittaa. Jos se ehti
COMMITTED/RESERVED, sitä ei muuteta. Vain alkuperäiseen metodiin
valtuutettu all_accounts TEST-käyttäjä voi tehdä tämän peruutuksen.
