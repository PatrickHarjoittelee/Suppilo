# TEST-tiliotteet

Suppilo → Kirjanpito → Vaihda yritykseen: Spara TEST Oy → Tiliotteet.
Vain synteettinen harjoitus, selaimen nykyisen harjoitusyrityksen tallennus;
ei pankkiliitäntää, oikeiden PDF- tai CSV-tiedostojen arkistointia, Drivea,
oikeita kirjanpitokirjauksia eikä maksuja.

1. Siirrä harjoituspäivää tarvittaessa tiliotteen päättymispäivään.
2. Valitse kuukausi ja syötä alkusaldo sekä tiliotteella ilmoitettu loppusaldo.
   Valmiin edellisen kuukauden täsmäävä loppusaldo tulee seuraavaan
   kuukauteen automaattisesti. Keskeneräinen edellinen kuukausi pitää
   viimeistellä ensin.
3. Lisää tapahtumat käsin tai tuo kanoninen synteettinen CSV. Syötä tulo
   tai meno positiivisena omalle sarakkeelle. Rivejä voi järjestää päivittäin.
   Käytä vain kuvitteellisia nimiä ja tunnuksia. Enintään 200 tapahtumaa.
4. Tarkista saldo; erillinen TEST-tiliotteen tallennus säilyttää rivit tässä
   selaimessa. Sentin ero estää kohdistamisen. Tarkista myös lähdetunnisteet.
5. Avaa Täsmäytys-painikkeesta tallennettujen kuukausien kortit, valitse kuukausi ja avaa tapahtuma. Näet ehdotukset, tarkistettavat ja kohdistetut, tulot ja menot sekä tositteen hakutoiminnon.
   Täsmäävän tallennetun tiliotteen tapahtumaa voi kohdistaa olemassa
   olevaan hyväksyttyyn ostotositteeseen tai viitteeltään vastaavaan
   vahvistettuun TEST-myyntilaskuun. Osittaiset ostolaskumaksut ovat mahdollisia;
   kuitti vaatii täsmälleen avoimen summan. Kohdistus ei hyväksy kirjanpidon
   kirjausta: hyväksy se erikseen Myyntilaskuissa tai Ostolaskuissa.
   Jos negatiiviselta TEST-tapahtumalta puuttuu tosite, luo kuvitteellinen kuitti tapahtuman summalle ja päivälle valitsemalla TEST-toimittaja ja ALV-kanta. Hyväksy saapunut tosite, valitse kulutili ja kohdistus erikseen. Todellisen kuitin kuvaa tai liitettä ei synny.
   Pankkikulu, puuttuva viite, palautus, ristiriita sekä muut epäselvät tapahtumat jäävät tarkistettaviksi; ei automaattista tiliöintiä.
6. Kohdistetun tai myöhemmän kuukauden perustana olevan tiliotteen lähdettä
   ei muuteta harjoituksessa. Nollaus koskee vain TEST-yritystä.

Kanoninen esikatselumuoto on sama kuin [Cash VAT import preview](../server/CASH_VAT_IMPORT_PREVIEW.md)
(tarkat kokonaislukusentit, vain SYNTHETIC-alkuiset tunnukset). CSV-lähteitä
ei arkistoida harjoituksessa; tallennetaan normalisoitu TEST-lähdeluonnos.
Varsinaiset yrityskohtaiset pankkimuodot, PDF/CSV-arkistointi, oikea
pankkitili, tositteet, katkeamaton kirjausketju ja tuotantokäyttö vaativat
erillisen suojatun, hyväksytyn integraation.


## Tiliöintinimikkeet
Yleisimpiä kulunimikkeiden hakusanoja täydennettiin TEST-tilikarttaan.
Uudet tunnukset ovat yksinomaan TEST-koodeja; aiempia tilejä, nimikkeitä,
kirjauksia ja lähteitä ei vaihdeta. Verojen, tase-erien, lainojen, palkkojen
ja vähennysrajoitteisten kulujen nimikkeet näytetään erilliskäsittelyn
ohjetietona, ei tavallisen täysin vähennyskelpoisen ostokirjauksen tileinä.
Todelliset tilinumerot ja verokäsittely vahvistetaan yrityksen oman
tilikartan ja kirjanpitoaineiston perusteella.
