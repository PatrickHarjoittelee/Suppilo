# Tuotannon manuaalinen myyntilaskutus (#227)

Tämä on erillinen, omistajalle rajattu kotimaan EUR/25,5 % PDF-laskutus. CRM-tilit luetaan nykyisestä CRM:stä, laskut tallennetaan erilliseen työkirjaan, vahvistettu PDF yksityiseen Drive-kansioon. Ei sähköpostilähetystä, verkkolaskuvälitystä, maksujen tuontia, kirjanpitovientiä tai ajastimia tuotannossa. Laskunumero varataan atomisesti ja vahvistettua laskua ei muokata.

## Käyttöönoton tarkistuslista

1. Aja #203:n aito Google TEST -ketju omistajana erillisessä testiprojektissa; tarkista SmokeConsole, saldo, PDF ja vienti. Käytä synteettistä aineistoa. Pelkkä CI ei riitä.
2. Luo erillinen Apps Script -projekti ja yksityinen työkirja nimellä `SUPPILO BILLING PROD` sekä yksityinen Drive-kansio nimellä `SUPPILO BILLING ARCHIVE PROD`. Älä käytä testitiedostoja eikä tuotanto-CRM:tä laskutusarkistona. Kopioi server-hakemiston .gs- ja .html-tiedostot ja manifesti; Advanced Sheets v4.
3. Lisää yksityisiin Script Properties -asetuksiin (ei GitHubiin):
   - BILLING_ENVIRONMENT=PROD
   - BILLING_DELIVERY_ENABLED=false
   - BILLING_PROD_MANUAL_ENABLED=true
   - BILLING_PROD_TEST_VERIFIED=true (vain kun kohta 1 on todennettu)
   - BILLING_PROD_SHEET_ID, BILLING_PROD_ARCHIVE_FOLDER_ID, BILLING_PROD_OWNER
   - CRM_PRODUCTION_SHEET_ID, BILLING_PROD_CRM_TITLE (nykyisen CRM-työkirjan tarkka nimi)
   - BILLING_PROD_INVOICE_PREFIX=SP- ja BILLING_PROD_NEXT_INVOICE_NUMBER=7300000001 (ehdotettu uusi erillinen sarja; tarkista ettei samaa numeerista viitesarjaa ole aiemmin käytetty)
   - BILLING_PROD_SERIES_CONFIRMED=true vasta omistajan tarkistuksen jälkeen
   - BILLING_PROD_EARLIEST_ISSUE_DATE: omistajan vahvistama ensimmäinen sallittu laskupäivä (YYYY-MM-DD, Suomen aika). Puuttuva tai virheellinen arvo estää uuden numeron varauksen. Ennen päivämäärää luonnokset, esikatselu ja hylkäys toimivat; aiemmin varattu ISSUING-toiminto palautetaan muuttamatta numeroa tai päivää.
   - BILLING_PROD_SELLER_JSON: name, tax_id (Y-tunnus), vat_id, address, postal_code, city, country=FI, iban, bic; kaikki merkkijonoja. Tarkista tiedot omistajan oikeasta laskusta. Älä tallenna arvoja versionhallintaan.
4. Aseta BILLING_PROD_SETUP_ENABLED=true, suorita setupBillingProduction editorissa kerran ja varmista, että lippu palautuu false-arvoon. Uudelleenajo ei nollaa laskunumeroita. Varmista työkirja ja kansio yksityisiksi; omistajan tunnuksen täytyy täsmätä.
5. Ota käyttöön Apps Script -verkkosovellus omistajana, vain omistajan Google-tilille (ei julkista käyttöä). Avaa /exec ja tarkista todellinen yhteys. Varmista selainympäristössä pysyvän palautustunnisteen ja Web Locks -kirjoitussuojaus. Tarkista luonnos ja esikatselu omistajan hyväksymällä aineistolla. Älä tee tekaistua tuotantolaskua; tarkista ensimmäinen oikea lasku ennen vahvistamista.
6. Julkaisun jälkeen omistaja liittää todennetun /exec-linkin CRM:n Reskontra-välilehdellä tai Asetuksissa. Osoite säilyy vain kyseisen selaimen paikallistallennuksessa; se avaa erillisen Google-kirjautumisella suojatun palvelun, ei julkista RPC-yhteyttä. Älä julkaise oikeaa asiakasdataa tai laskutusasetuksia repossa.

## Rajaukset

Ensiversion omistajan käyttöliittymä: CRM-asiakashaku, rivit, luonnos, eräpäivä ja suorituspäivät, esikatselu, vahvistus, PDF-arkisto ja laskulista. Käytä PDF:n manuaalista lähettämistä; kuittaus ja reskontran maksumenetelmät jäävät myöhemmäksi. Omistaja voi luoda vahvistetulta laskulta kokonaisen tai osittaisen hyvitysluonnoksen; aiemmat hyvitykset rajaavat jäljellä olevaa summaa. Tarkista hyvityksen syy ja esikatsele ennen vahvistamista. Hyvityslasku saa erillisen numeron ja PDF:ssä näkyvät alkuperäinen laskunumero sekä hyvityksen syy. Luonnoksen voi hylätä ilman numeron varausta, historia säilyy. Senttipyöristysero voi vaatia kirjanpitäjän tarkastuksen. Asiakas- ja laskutietoja ei siirretä GitHub Pagesiin. Virheen tai epäselvän kirjoituksen sattuessa käytä operaation tilatarkistusta, älä luo uutta laskua ennen kuin edellinen on selvinnyt. Arkistovaraus voi edellyttää omistajan käsin tehtävää tarkistusta. Palautus: sulje deployment, säilytä työkirja, laskunumeroiden varaukset ja PDF-arkisto.

## Laskupohjan asetukset (#265)

Suojatun omistajakonsolin yläosassa on **Asetukset · Laskupohja**. Muokattavia kenttiä ovat logo (PNG/JPEG, selaimessa pienennetty), otsikko, brändi- ja taulukkoväri, fontti ja koot, myyjän, logon ja maksutietojen paikat sekä alatunniste. A4-esikatselu on synteettinen. Lataa testi-PDF käyttää samaa HTML-renderöijää ja Apps Scriptin PDF-muunnosta, mutta ei luo laskua, varaa numeroa, arkistoi tiedostoa tai käytä oikeita asiakastietoja.

Tallenna laskupohja omistajan admin-oikeudella. Tallennus on versioitu ja auditoitu Settings/Operations/AuditLog-tauluihin. Versio kopioidaan uusiin myyntilaskuluonnoksiin; aiemmat luonnokset, vahvistetut laskut ja archive-PDF:t eivät muutu. Hyvityslasku perii alkuperäisen laskun ulkoasun ja säilyttää hyvityslaskun tunnistetiedot. Vanhoilla laskuilla käytetään alkuperäistä v1-renderöijää.

Asenna/deployaa myös `InvoiceTemplateEditor.html` ja päivitetyt server/client-tiedostot olemassa olevaan yksityiseen owner-projektiin. Kokeile ensin erillisessä TEST-projektissa, jolla on admin-oikeus, ja varmista nimenomaan oikean Google-PDF:n A4-asettelu, logo, fontit, useampi sivu ja ääkköset. Natiivin CRM:n synteettinen TEST-gateway ei avaa editoria eikä PDF-rajapintaa. Käyttöönotto ei muuta oikeita laskuja, tositteita tai kirjanpidon aktivointiportteja.
