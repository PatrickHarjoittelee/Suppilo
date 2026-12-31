# Suppilon tositeyhteyden erillinen omistajapalvelu
Tämä on **käyttöönoton varmennuspalvelu**, ei tuotannon tositekeräin. Se
suorittaa oikeat Google OAuth / Picker -kutsut, tarkistaa valittujen
kahden kansion tunnisteet ja kirjoitusmahdollisuuden, Exchange-sovelluksen
kaksi hyväksyttyä laatikkoa ja yhden estettävän laatikon. Käyttöliittymä
näyttää vain onnistuneesti tarkistetut yhteydet. Viestejä ja tositteita
ei lueta, tallenneta, lähetetä tai poisteta. Ei kirjanpitokirjauksia eikä
automaatiota. Julkista Suppiloa tai TEST-gatewayta ei kytketä tähän ennen
erillistä oikean HTTPS-palvelimen käyttöönottoa ja todellista testiä.

## Käynnistys
Node 22+, sama lukittu Google ID-token -kirjasto kuin erillisessä
TEST-gatewayssä: `npm ci --prefix billing/gateway --ignore-scripts`.
Asetukset vain yksityisessä palvelimessa tai salaisuuksien hallinnassa:
- INTAKE_SETUP_ENABLED=true; INTAKE_ORIGIN (täsmällinen HTTPS-origin),
  INTAKE_COMPANY_KEY (yritystunniste), INTAKE_GOOGLE_OWNER_SUB (omistajan
  varmennettu vakaa Google-tunniste, ei sähköpostiosoitteen perusteella).
- INTAKE_GOOGLE_OAUTH_CLIENT_ID / _SECRET (erillisen sovelluksen web-client),
  INTAKE_GOOGLE_PROJECT_NUMBER ja INTAKE_PICKER_API_KEY (Picker API,
  rajoita API-avain vain tarvittuun APIin ja HTTPS-originin referreriin).
  Salli OAuth redirect URI täsmälleen <origin>/auth/callback.
  Google API -scopet ovat openid, email, drive.file. Google Picker tarvitsee
  lyhytikäisen drive.file-access-tokenin selaimen muistissa; refresh-token
  ja client-secret eivät koskaan ole selaimessa. PKCE, kertakäyttöinen
  session state ja nonce, owner sub, ID-tokenin varmennus, ei CORSia.
  [Google Drive scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)
  ja [Google Picker](https://developers.google.com/workspace/drive/picker/guides/overview).
- INTAKE_DRIVE_PARENT_ID, INTAKE_DRIVE_RECEIPTS_ID, INTAKE_DRIVE_INVOICES_ID
  ovat yksityisesti etukäteen varmistetut yrityksen arkiston tunnisteet.
  Käyttäjä valitsee molemmat erikseen Google Pickerissä (pelkkä emokansio
  ei riitä). Palvelin tarkistaa tarkat tunnisteet, emokansion, kansiotyypin,
  roskakorin ja canAddChildren-oikeuden uudella refresh-tokenilla.
- INTAKE_GRAPH_TENANT, INTAKE_GRAPH_CLIENT_ID, INTAKE_GRAPH_CLIENT_SECRET
  ovat erillinen vain tositteiden vastaanoton Entra-sovellus. Ei
  organisaatiolaajuista Graph Mail.Read-, Mail.Send- tai Mail.ReadWrite-oikeutta.
  INTAKE_GRAPH_RECEIPTS_ID / _LABEL, INTAKE_GRAPH_INVOICES_ID / _LABEL
  ovat täsmälleen Exchange Application RBAC:ssa rajatut SharedMailbox-objektit,
  INTAKE_GRAPH_DENIED_MAILBOX_ID yksi samassa tenantissa oleva tunnettu
  estettävä laatikko. Politiikka: estettävän laatikon Inbox-metadatahaun
  pitää palauttaa 403, kahden hyväksytyn laatikon vain Inbox-ID haun 200.
  Hallintatesti ei yksin riitä. Ei lueta viestin sisältöä.
  [Exchange RBAC](https://learn.microsoft.com/en-us/exchange/permissions-exo/application-rbac).
- INTAKE_PRIVATE_DIRECTORY: pysyvä paikallinen palvelinvolyymi,
  vain palvelukäyttäjälle (0700), ei julkinen tai jaettu tiedostoalue.
  INTAKE_STORE_KEY_BASE64: 32 satunnaista tavua, erillinen salaisuushallinta.
  Kokonaisuus kirjoitetaan atomisesti AES-256-GCM-salattuna, avain ei
  sijaitse tiedoston rinnalla. Yksi palvelininstanssi / yritys, ei jaettua
  tietokantaa tai salaustunnusta. TLS-terminointi luotettavassa välityspalvelussa,
  ei URL/query/body/header-lokeja, koska OAuth palauttaa kertakäyttöisen koodin.
  Tarkista oikean palvelun lokien ja varmuuskopioiden käytäntö.
- `node billing/intake/server.cjs`. Julkaise omistajan suojatun yhteyden
  käyttöliittymä vain hyväksyttyyn HTTPS-osoitteeseen.

## Käyttöönoton portit
Paikalliset testit käyttävät vain keksittyjä tunnisteita ja HTTP-palvelua
mock-providerien kanssa. Testit eivät anna käyttöoikeutta oikeaan Googleen
tai Exchangeen. Ennen käyttöönottoa tarvitaan pysyvä palvelu, sen
salaisuudet sekä omistajan hyväksyntä, oikeat kansiot ja live-rajatesti.
Vastaanottoa, liitearkistointia ja kirjanpidon tarkistusjonoa varten tarvitaan
vielä erillinen työnkulku, vakaa deduplikointi, haitallisten tiedostojen
käsittely, ajastus ja regressiotestit. Älä kytke laajaa Google- tai Outlook-
tunnusta tämän palvelun tilalle. TEST ja PROD erillään.
