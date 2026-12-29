# Suppilon omistajan TEST-rajapinta

Tämä on **erillinen, synteettinen TEST-prototyyppi**. Se ei ole julkaistu palvelu
eikä aktivoi oikeaa reskontraa, pankkiliitäntää, kirjanpitoa, ALV-ilmoitusta,
laskujen lähetystä tai tuotantodataa. Nykyinen omistajan tuotantokonsoli,
tietokannat, Apps Script -projektit, tunnukset ja käyttöoikeudet säilyvät
ennallaan.

## Rakenne

CRM → HTTPS POST /v1/billing/rpc → omistajan Google ID -tunnisteen
varmennus → kiinteä Google Apps Script API -kutsu → erillinen TEST-projekti →
nykyinen billingRpc ja sen ScriptLock / Operations / AuditLog.

- HTTP-palvelu käyttää täsmällistä sallittua HTTPS-originia, ei CORS-jokeria.
  Origin ei ole kirjautuminen: Google-allekirjoitus, audience, issuer, expiry
  ja erikseen sallittu pysyvä Google-subjektitunniste tarkistetaan jokaisessa
  kutsussa. Ei evästepohjaista autentikointia.
- CRM käyttää nimenomaan Google Identity Servicesin ID-tokenia, ei sen
  nykyistä Sheets-access-tokenia eikä Drive-tokenia. ID-token pidetään
  selainmuistissa, ei selaimen persistentissä tallennuksessa. Tämä ei ole
  Google API:n Drive-käyttöoikeus. Uusi ID-token tarvitaan vanhan eräännyttyä.
- Gatewayn ja Apps Scriptin välinen OAuth-suostumus on eri, luottamuksellinen
  palvelinkäyttäjän toimeksianto. Tunnukset pysyvät yksityisessä
  palvelinasetuksissa. Ei palvelutilitunnisteita, salaisuuksia, oikeita
  henkilö- tai laskutustietoja selaintallennukseen, GitHubiin tai lokiin.
  Gateway ei lokita pyyntöjä, vastauksia, otsakkeita, Google-virheitä tai
  pinoja. Myös mahdollisen hosting-palvelun lokit on tarkastettava.
- Google-kutsu käyttää vain asetuksissa nimettyä TEST API -deploymentia ja
  funktiota billingGatewayTestRpc, devMode=false. Ei yleistä proxyä eikä
  selaimen valitsemaa Google-tiedostoa, projektia tai funktiota.
- Sama policy.js kuuluu Nodeen ja TEST Apps Scriptiin. Vain erikseen
  sallittu toiminto pääsee moottorille. Alkuvaiheen kirjoitukset ovat
  tuotteet sekä synteettiset myyntilaskujen luonnokset, muokkaus, vahvistus,
  hyvitys, luonnoksen hylkäys, riitatila ja niiden aloittamattoman operaation
  varmistettu peruminen. Muutokset tehdään moottorin nykyisellä
  pyyntötunnisteella. Ostojen ja kirjanpidon tarkistus-/lukutoiminnot ovat
  käytettävissä moottorin valmiuden mukaan; niistä ei avata kirjoituksia.
  Maksut, omaisuustapahtumat, laskun lähetys, PDF-arkistointi,
  automaattinen toistuvaislaskutus, sopimus-, toimitus- ja CSV-vientipaketit,
  tosite-/pankkitiedoston
  esikatselutuonti ja kirjanpidon kirjaukset estetään tällä rajapinnalla.
- Testiasiakkaan tunniste on varattu synteettinen ID99990001, yritystiedot
  Synteettinen Asiakas Oy / TEST-ONLY / Testikatu 1 / 00000 /
  Testikaupunki / FI. Ei oikeita CRM-asiakastunnuksia, kontakteja,
  tilausviitteitä, maksutilejä tai tiedostoviitteitä. Vastaanottaja voi
  olla vain testiosoite .invalid-päätteellä. Rajoitus ei ole yleinen
  henkilötietojen tunnistus: **käytä ainoastaan keinotekoista aineistoa**,
  myös laskurivien ja syiden vapaissa teksteissä. Tuotteen nimen, SKU:n,
  kuvauksen, laskurivin selitteen ja hyvitys-/hylkäys-/riitasyyn pitää alkaa
  TEST- tai Synteettinen-etuliitteellä. Tilausviite alkaa TEST-. Haku sallii
  vain Synteettinen, Synteettinen Asiakas Oy tai ID99990001 (kirjainkoosta riippumatta).
- Google-vastaus tarkistetaan ennen Apps Scriptistä poistumista ja uudelleen
  gatewaylla: asiakkaat, laskut, myyjä/ostaja, testinumerointi, merkitty riviteksti,
  tuotteet ja palautusoperaation COMMITTED-tulos. Yksikin epäkelpo tai
  sekoittunut tietue estää koko vastauksen. Moottorin virhetekstit ja
  esikatselun validaatiotekstit korvataan kiinteillä TEST-virheteksteillä
  (vain tunnettu virhekoodi säilyy). Tämä ei korvaa aidosti erillistä
  testiympäristöä eikä voi todentaa aggregoitujen rahasummien alkuperää.
- Google-vastaus tarkistetaan TEST-wrapperin ja alkuperäisen RPC-kuoren
  osalta. Aikakatkaisun/katkenneen yhteyden jälkeen kirjoitus voi jo olla
  tallennettu. Gateway ei lähetä automaattisesti uudelleen eikä luo
  uutta request_id:tä. UNKNOWN_OUTCOME → operations.get ja tarvittaessa
  täsmälleen sama pyyntö/tunniste; ei uutta laskua ennen tarkistusta.
  Moottori on ainoa kirjanpito- ja laskutietojen kirjoittaja.
- GET /health ilmoittaa vain prosessin olevan TEST-gateway. Se **ei**
  vahvista Googlen OAuth-yhteyttä, omistajaa, käyttöoikeuksia tai
  kirjanpidon valmiutta.

## HTTP-sopimus

POST /v1/billing/rpc, Content-Type: application/json,
Authorization: Bearer <GIS ID-token>, Origin: tarkalleen sallittu origin.

Esimerkkirunko (vain synteettiset testiarvot):

    {"api_version":1,"method":"account.summary","request_id":"11111111-2222-4333-8444-555555555555","params":{"account_id":"ID99990001"}}

Onnistunut palvelukutsu palauttaa v1-moottorin kuoren
{api_version:1,request_id,ok:true,data}. Kieltäytyminen tai virhe palauttaa
{api_version:1,request_id,ok:false,error:{code,message,field_errors,retryable}}.
Edellä erotetut HTTP-statukset ovat 401 (puuttuva/virheellinen ID-token),
403 (väärä omistaja, origin tai estetty metodi), 400/413/415
(virheellinen/suuri/vääräsiirtomuotoinen pyyntö), 429 (varattu),
502/504 (epäkelpo, puuttuva tai aikakatkaistu upstream). Kelvollinen
moottorin oma virhe palautetaan HTTP 200:lla RPC-kuorena. Jos request_id:tä
ei voida turvallisesti lukea, kuoren tunniste on null; selaimen
kirjoituspalautus ei saa kuitata tuntematonta tulosta onnistuneeksi.

Rajapinnan runkoa rajoitetaan 250 000 UTF-8 tavuun; vasteen enimmäiskoko
on 4 MiB. Kirjoituksen DB/Google-aikakatkaisu ei tarkoita, että palvelin
peruutti suorituksen.

## Synteettinen paikallistesti (ei Google-yhteyttä)

Node 22+:

    node --test tests/billing-gateway.test.cjs tests/billing-native-gateway-integration.test.cjs

Testit käyttävät oikeaa paikallista HTTP:ta, yhteistä politiikkakoodia,
Apps Script -wrapperia VM:ssä, olemassa olevaa BillingCore-moottoria
synteettisellä muistitaululla ja injektoituja Google API/ID-token -testikutsuja.
Googlella ei ole testissä oikeita tunnuksia. Testaa erityisesti vieras
origin, puuttuva token, väärä Google-sub, väärä audience/issuer/expiry,
estetty metodi, synteettinen asiakas, aikakatkaisu, epäkelpo vaste,
väärä PROD-ympäristö, operaation tarkistus ja samaan request_id:hen sidottu
yksi TEST-laskunumero. Yhteistesti käyttää lisäksi CRM:n varsinaista eristettyä selaintransporttia, oikeaa localhost-HTTP-palvelua, TEST-wrapperia ja Core-moottoria; se varmistaa asiakashakemiston, luonnoksen, esikatselun, katkenneen vahvistuksen palautumisen ilman uutta numeroa ja täyden hyvityksen. Oikeaa Google-ID-tokenia tai Sheets/Drive-verkkoa ei käytetä. Nykyiset muut billing-testit edelleen CI:ssä.

## Todellisen Google TEST -yhteyden käyttöönottovalmius

**Ei tehdä ennen erillistä omistajan hyväksyntää; älä muuta nykyistä
tuotanto- tai TEST Apps Script -projektia, OAuth-suostumusta tai Drivea.
Älä yhdistä tämän prototyypin gatewayta oikeaan dataan.**

1. Luo nimenomaan tätä koetta varten erillinen, vain synteettistä aineistoa
   sisältävä Google-käyttäjä/projekti ja työkirjat (katso
   [billing/server/README.md](../server/README.md)). Testin suorittava
   Google-käyttäjä ei saa pääsyä oikeaan CRM:ään, kirjanpitoon eikä Driveen.
   Luo standard Google Cloud -projekti ja tarkista laskutus-/käyttörajat.
   Olemassa olevaa TEST- tai PROD-projektia ei vaihdeta standard-projektiin.
2. Ota käyttöön Google Apps Script API kyseisessä standard-projektissa.
   Luo uusi TEST Apps Script ja liitä siihen nykyinen laskutusmoottori.
   Lisää policy.js täsmällisenä kopiona nimellä GatewayPolicy.gs sekä
   GatewayTest.gs. Salli Advanced Sheets v4. Älä julkaise PROD-wrapperia.
   Nykyinen moottorin manifesti tarvitsee Sheets-, userinfo.email- ja
   Drive-oikeudet; Google vaatii API-kutsun käyttäjän OAuth-tokenilta
   kaikki skriptin käyttämät scope-oikeudet. Syyn takia ainoastaan
   erillinen synteettiseen dataan rajattu testikäyttäjä on hyväksyttävä
   tälle laajalle suostumukselle. Ei CRM:n selain-Drive-oikeutta.
3. Alusta uusi TEST työkirja ja CRM-otos, todista nimien/tunnusten
   erillisyys, omistajuus, TEST-numerointi, BillingAccess, toimitus pois,
   ja juuri yllä oleva keinotekoinen tili. Nykyisen moottorin
   CRM_PRODUCTION_SHEET_ID on pelkkä erillisyysvertailu; tässä
   irrallisessa harjoituksessa käytä eri **synteettistä vertailutunnistetta**,
   ei oikeaa tuotantotunnistetta eikä jaettua tuotantotiedostoa.
   Sovita tarvittavat muut TEST-migraatiot erikseen.
4. TEST skriptiominaisuudet kuten nykyinen TEST-ohje, lisäksi
   BILLING_GATEWAY_TEST_ENABLED=true vain tämän harjoituksen ajaksi.
   BILLING_ENVIRONMENT=TEST, BILLING_DELIVERY_ENABLED=false, omistaja
   testikäyttäjänä, ei BILLING_PROD_MANUAL_ENABLED=true.
   Luo versionumeroitu API Executable, vain testiomistajan saataville.
   Älä valitse julkista tai kaikille domainin käyttäjille avointa
   API-deploymentia.
5. Palvelinpuolen OAuth-client ja Apps Script API:n executable täytyy
   kuulua samaan standard Google Cloud -projektiin. Pyydä testikäyttäjältä
   erillinen hyväksyntä ainoastaan sen TEST-yhteyteen. Todellinen
   refresh-token hankitaan turvallisen OAuth authorization-code
   -prosessin kautta, ei chatissa eikä lokissa. Google Apps Script API
   scripts.run ei tue service accountia. Google GIS ID-tokenin verifierille
   erillinen web client. Salli siinä täsmällinen CRM-origin, ei jokeria.
6. Asenna lukittu, katselmoitu riippuvuussarja ennen käyttöönottoa.
   Package.json ja package-lock.json lukitsevat Google-kirjaston ja
   sen riippuvuudet; CI tarkistaa asennuksen npm ci -komennolla ja
   OAuth2Clientin tarvittavat metodit ilman Google-yhteyttä.
   Tarkista npm audit ja riippuvuuksien turvallisuus uudelleen ennen
   verkkoon julkaisemista. Synteettinen paikallistesti ei vaadi NPM-asennusta.
7. Valitse omistajan hyväksymä HTTPS-palvelualusta, esimerkiksi erillinen
   Cloud Run -testipalvelu. Internetissä saavutettava endpoint on edelleen
   omistajatunnisteella suojattu. Älä ota käyttöön mitään verkkojulkaisua,
   julkista IAM-konfiguraatiota tai laskutettavaa palvelua ilman hyväksyntää.
   Käytä yksityistä salaisuuksien hallintaa, varmista palvelu ei logita
   auth-otsakkeita, pyyntörunkoja tai Google-vastauksia.
   Asetukset (ei oikeita arvoja versionhallintaan):

    BILLING_GATEWAY_ENVIRONMENT=TEST
    BILLING_GATEWAY_TEST_ENABLED=true
    BILLING_GATEWAY_ORIGIN=https://<exact-CRM-host>
    BILLING_GATEWAY_WEB_CLIENT_ID=<GIS-web-client-ID>
    BILLING_GATEWAY_OWNER_SUB=<verified-allowed-Google-subject>
    BILLING_GATEWAY_TEST_API_DEPLOYMENT_ID=<dedicated-TEST-API-executable-ID>
    BILLING_GATEWAY_TEST_OAUTH_CLIENT_ID=<separate-TEST-execution-OAuth-client>
    BILLING_GATEWAY_TEST_OAUTH_CLIENT_SECRET=<secret>
    BILLING_GATEWAY_TEST_OAUTH_REFRESH_TOKEN=<secret>
    PORT=8080

   GitHub Pagesissa origin tarkoittaa **koko hostia**, ei /Suppilo/-polkua.
   Saman originin muut sivut ovat samaa selaimen luottamusaluetta,
   joten varmista ettei hostissa ole epäluotettavia sivuja. Tuotannossa
   tarvitaan oma, hallittu origin sekä erillinen tietoturvakatselmus.
   Palvelin luottaa käyttäjän Google-subjektitunnisteeseen, ei emailiin.
   Rekisteröi sallittu sub erikseen luotettavasti omistajan tililtä,
   älä ota ensimmäistä kirjautunutta omistajaksi.
8. Testaa ensin todellisessa Google TESTissä vain luenta:
   omistajan ID-token → account.summary fixture-tilille, väärä omistaja
   ei pääse, väärä origin estyy, ei tuotantolukuja eikä muiden
   taulujen lukuja. Kirjattu valmis health ei riitä.
   Testaa sitten käyttäjän erikseen hyväksymä synteettinen luonnos,
   esikatselu, vahvistus TEST-numerolla ja sama request_id/recovery,
   sekä todellinen selaimen uudelleenkirjautuminen. Tarkista lokit,
   Drive, Google-käyttäjä ja tuotantotaulujen muuttumattomuus.
   Älä luovuta TEST-saldoja tai laskutusvalmiusväitteitä oikean CRM:n
   tuotantotiedoiksi. Testaa myös Androidissa, ei vain paikallisessa HTTP:ssä.

Palautus: irrota TEST-gatewayn verkkojulkaisu ja peru erillisen
synteettisen testikäyttäjän refresh-token; disarm BILLING_GATEWAY_TEST_ENABLED
ja arkistoi API executable (säilytä TEST-operaatiot ja varatut testinumerot).
Nykyinen PROD-konsoli ja sen DATE-/owner-/ALV-portit eivät muutu.

Google-ohjeet: [scripts.run vaatimukset](https://developers.google.com/apps-script/api/how-tos/execute)
ja [REST-sopimus](https://developers.google.com/apps-script/api/reference/rest/v1/scripts/run),
[Google ID tokenin varmennus](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token).
