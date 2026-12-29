# #232 – Myyntilaskun ja hyvityslaskun kirjanpitoviennit, ensimmäinen osa

Palvelukutsu `accounting.salesProposal` tuottaa automaattisen debet/kredit-ehdotuksen
vahvistetusta kotimaan 25,5 % EUR-laskusta ja erillisen vastakkaissuuntaisen hyvitysehdotuksen.
Kutsun tekee oikeutettu kirjanpitäjä: `{invoice_id, accounting_date, period_id}`.
Ei selaimen antamaa tilikarttaa, verokäsittelyä, summaa tai roolia. Palvelin
tarkistaa laskun ja hyvityksen alkuperäisen laskun muuttumattoman sisällön
tiivisteen, laskurivit, linkin ja senttisummat. Pelkkä luonnos ei kelpaa.

Tämä osa ei kirjoita mitään pääkirjaan eikä luo kirjausnumeroa. Ehdotuksen
`source_key` on sama riippumatta pyynnön tunnuksesta tai kauden muutoksista.
`fingerprint` sitoo ehdotuksen lähteen, tilit, kauden, summat ja kirjauspäivän.
Uusintakutsu samoin ehdoin palauttaa saman ehdotuksen eikä tee uusia rivejä.
Hyvitys saa oman source_keyn ja viitteen alkuperäiseen laskuun; historiallista
laskua ei muuteta. Varsinaisen pääkirjan unique(source_key)-rajoite ja
atominen hyväksyminen toteutetaan seuraavassa osassa.

## Konfiguraatio, ei tuotantoluvan laajentamista

Nykyinen v1-skeema ja nykyiset laskut jatkavat ennallaan. Uusi valinnainen
Settings-rivi `accounting_sales_v1` on oletuksena poissa; käyttöönotto
vaatii kirjanpitäjän vahvistaman tilikartan, tilikauden ja kausilukituksen.
Älä asenna testiarvoja tuotantoon. Synteettinen esimerkki:

```json
{
  "enabled": true,
  "mapping_verified": true,
  "chart_id": "TEST-CHART",
  "fiscal_year_id": "TEST-2027",
  "accounts": {
    "receivables": "TEST-AR",
    "sales_income": "TEST-SALES",
    "output_vat": "TEST-VAT"
  },
  "periods": [
    {"period_id": "TEST-JAN", "starts_on": "2027-01-01", "ends_before": "2027-02-01", "status": "OPEN"}
  ]
}
```

Kirjauspäivä on nimenomainen, ei automaattinen ALV-kausitulkinta. Lukittu, puuttuva
tai päällekkäinen kausi estää ehdotuksen. Jos kirjauspäivä poikkeaa laskupäivästä
tai palvelun suorituskausi ulottuu eri kuukauteen, merkitään tarkistustarve
`CHECK_RECOGNITION_AND_VAT_PERIOD`. Hyvityksessä tarkistetaan aina alkuperäiset
kirjatut tilit ja kausi ennen hyväksyntää. Kaikki ehdotukset vaativat
kirjanpitäjän hyväksynnän; `ledger_posted: false`. Ei vielä jaksotuksia,
osasuoritusten kirjauksia, avaussaldoja, muiden verokantojen käsittelyä tai
Fivaldi-vientiä. Tilikartta ja tositteen jäljitettävyys: [Kirjanpitolaki 2 luku](https://www.finlex.fi/fi/lainsaadanto/1997/1336).

TEST: 10000 senttiä netto, 2550 ALV, 12550 saatava; osahyvitys 40 % ja loppuhyvitys
60 % tuottavat vastakkaiset, tasapainoiset rivit. Kirjaus ei muokkaa laskun
summaa tai reskontrasaldoa; reskontra laskee hyvitysten vaikutuksen kuten ennen.

## Toinen osa: hyväksytty pääkirjatapahtuma, vain TEST

`accounting.approveSalesProposal` on nimenomaisesti vain eristetyn TESTin
kirjanpitäjälle, ei tuotantokäyttöön. Parametrit ovat ehdotuksen samat
`invoice_id, accounting_date, period_id` sekä `fingerprint, confirm_post: true,
review_reason`. Palvelin muodostaa ehdotuksen uudestaan lukon sisällä, ei
luota selaimen riveihin. Muuttunut sormenjälki tai lukittu kausi estää viennin.
Hyvitys vaatii ennestään kirjatun alkuperäisen laskun ja samat tilit.
JournalEntries sisältää lähde-ID:n ja muuttumattoman tiivisteen, ehdotuksen
snapshotin (tilit, päivät, kausi, senttirivit), hyväksyjän ja perustelun.
Testivienti on `POSTED_TEST` eikä virallinen kirjanpitokirjaus. Atominen
Sheets batchUpdate sisältää journal-rivin, audit-tapahtuman ja operaation;
uusinta samalla pyyntötunnuksella palauttaa saman tuloksen, myös uusi
pyyntötunniste samalla lähdeavaimella palauttaa olemassa olevan kirjauksen
jos sormenjälki täsmää. Eri ehdotus samalle lähteelle estetään.

### Erillinen, luvitettu TEST-siirtymä

1. Tee ensin suojattu varmuuskopio erillisestä synteettisestä laskutustyökirjasta.
2. Käytä päivitettyä TEST-projektia, omistaja asettaa yksityisen script
   propertyn `BILLING_TEST_JOURNAL_SETUP_ENABLED=true`. Suorita editorissa
   `setupBillingJournalTest`; se tarkistaa TESTin omistajuuden ja v1-taulut,
   lisää vain tyhjän JournalEntries-taulun ja palauttaa lipun falseen.
   Uusinta ei poista tai alusta historiallisia rivejä. Validoi otsikot.
3. Lisää synteettiseen Settingsiin `accounting_sales_v1` yllä olevalla
   testikartalla ja `accounting_journal_test_enabled=true`. Älä käytä
   oikeita asiakas-, lasku- tai tilikarttatietoja.
4. Muodosta ehdotus ja hyväksy synteettinen lasku sekä hyvitykset. Tarkista
   saldo, AuditLog ja JournalEntries. Testaa saman pyyntötunnisteen uusinta.
   Saadaksesi kuittauksen pysy samassa pyyntötunnisteessa.
5. Sulje testilippu, kun testi on valmis. Säilytä testihistoria. V1-taulut,
   myös vanha tuotantotyökirja, eivät vaadi siirtymää tämän koodin takia.

Tuotannon hyväksyntä, tilikausikohtainen tilikartta, avaussaldot,
oikaisut, pääkirjaraportti, tiliöinnin UI, tositenumerointi ja tuotannon
seurantamalli tehdään erillisellä hyväksytyllä käyttöönotolla. Älä kopioi
TEST-tietoja tuotantoon. Myyntituotto lasketaan nettotilin kreditistä
vähennettynä debetillä samassa kirjanpitokaudessa, ei brutosta tai ALV:sta.

ALV-tilin testisaldo (kredit miinus debet): 100 € + 25,50 € myynti
→ 25,50 €; 40 % hyvitys → 15,30 €; jäljellä oleva 60 % hyvitys → 0 €,
jos kirjaukset kuuluvat samaan kauteen. Eri kirjanpitokausilla alkuperäinen
25,50 € ja hyvitys −25,50 € säilyvät erillisinä. Luonnos ei luo vientiä.
ALV ei kuulu liikevaihtoon. Näitä synteettisiä POSTED_TEST-rivejä ei
saa sisällyttää tuotannon ALV- tai liikevaihtoraporttiin.

ALV-ilmoituksen laskenta ei vielä kuulu tähän toteutukseen. Se edellyttää
tuotannossa hyväksyttyjä kirjauksia, tositekohtaista verokautta ja
verokäsittelyä (ei oletusta kirjanpitokauden tai laskupäivän yhtäläisyydestä),
ja ottaa huomioon verokauden hyväksytyt myynnin ja ostojen ALV-tilit sekä
oikaisut. Ei ilmoituksen tai veron automaattista lähettämistä.

## Omistajan kertaluonteinen Google TEST -rehearsal

Käytä vain nykyistä erillistä synteettistä TEST-projektia, älä PROD-projektia.
Asenna tätä PR:ää vastaavat tiedostot TESTiin. Aseta ensin
`BILLING_TEST_JOURNAL_SETUP_ENABLED=true` ja suorita editorissa
`setupBillingJournalTest` (lisää valinnaisen JournalEntries-taulun, ei laskuja).
Varmista, että setup-lippu on palautunut falseen. Sen jälkeen aseta
`BILLING_TEST_JOURNAL_SMOKE_ENABLED=true` ja suorita editorissa
`runBillingJournalSmokeTest`. Se:

- tarkistaa TEST-omistajan ja aiemmin määrätyn synteettisen CRM-asiakkaan;
- tallentaa erillisen pysyvän synteettisen suunnitelman ja pyyntötunnisteet;
  ei muuta tai tyhjennä aiempaa 100/40/10 € -testiketjua;
- luo oman 125,50 € myyntilaskun ja 50,20 € + 75,30 € hyvitykset,
  tarkistaa ehdotukset ja hyväksyy ne vain TEST-merkinnällä;
- lukee journal-rivit takaisin: nettomyynti 10000 → 6000 → 0 senttiä,
  ALV 2550 → 1530 → 0 senttiä, kolme ainutlaatuista kirjausta,
  uusi pyyntötunniste samalle laskulle ei tee uutta kirjausta;
- varmistaa aiemman ketjun laskujen, maksujen, kohdistusten, viennin,
  lähetyshistorian ja muiden journal-rivien muuttumattomuuden;
- palauttaa journalin TEST-kirjauslipun ja kertaluvan falseen. Tarkista
  molemmat myös, jos Google antaa epävarman kirjoitusvastauksen.

Testi luo oman synteettisen tilikartan vain, jos sitä ei vielä ole.
Se ei korvaa erilaista olemassa olevaa tilikarttaa. Kertaalleen aloitettu
suunnitelma säilyy yksityisenä; virheen jälkeen saman päivän uusinta käyttää
täsmälleen samoja pyyntötunnisteita. Älä poista tai nollaa suunnitelmaa
uuden ajon saamiseksi. Eri päivänä tapahtuva uusinta estetään, jotta
testilaskun ja hyvitysten ajoitus ei muutu kesken ajon. Tulostus sisältää
vain synteettiset summat ja onnistumisliput, ei henkilötietoja tai tunnisteita.
Paikallinen integraatiotesti käyttää oikeaa RPC- ja Sheets-sovitinkoodia
mockatuilla Google-palveluilla; Google-rehearsalin tulos on varmennettava
erikseen. Testin toteutus ei ole virallinen ALV-ilmoituksen laskenta.

### Jos Google Sheetsin lukukiintiö katkaisee testin kolmannen kirjauksen jälkeen

Älä käynnistä koko testiä uudelleen, jos kolme testikirjausta on jo
pysyvästi tallennettu. Odota vähintään yksi minuutti viimeisestä lukupyynnöstä
(kiintiöikkunan palautuminen). Asenna uusimman version TEST-koodi
ja aseta erillinen `BILLING_TEST_JOURNAL_RECOVERY_ENABLED=true`. Suorita editorissa
`recoverBillingJournalSmokeTest`. Se tarkistaa tallennetun alkuperäisen suunnitelman
ja kaikkien kymmenen lasku-/hyvitys-/hyväksyntäaskeleen COMMITTED-tilat yhdellä
lukukierroksella, kolme laskua sekä kolme tasapainoista TEST-kirjausta, ja
aiemman erillisen 100/40/10 € testiketjun, jos sen suunnitelma on tallessa.

Palautus käyttää ainoastaan tallennetun suunnitelman `duplicatePost`-pyyntötunnusta,
jos uusintaa ei ole vielä todettu COMMITTED-tilaan. Jo kirjattu uusinta luetaan
suoraan talteen. Se ei anna uusia UUID-tunnuksia, luo laskuja tai hyvityksiä,
eikä toista aiempia kutsuja. Enintään yksi RPC-kutsu ja muutama lukukierros.
Muut laskut, rivit, journal, maksut, kohdistukset, viennit, audit ja muut
operaatiot tarkistetaan muuttumattomiksi ennen TEST-kirjauslipun sulkemista.
Onnistuneessa tuloksessa `recovered: true`, `journal_gate_disabled: true`,
`duplicate_post_blocked: true`, ALV 2550 → 1530 → 0 senttiä ja
`prior_smoke_verified: true`, jos aiempi testiketju on olemassa.

Jos Google edelleen ilmoittaa kiintiöstä, wrapper palauttaa kertaluvan falseen;
TEST-kirjauslipun sulkeminen voi joutua odottamaan kiintiöikkunaa. Odota jälleen
ja käytä ainoastaan samaa palautusfunktiota, ei uutta suunnitelmaa. Jos jokin
kymmenestä alkuperäisestä askeleesta puuttuu, palautus ei tee sitä itse,
vaan pysäyttää testin ja yrittää sulkea TEST-kirjauslipun. Tämä toiminto ei
ole tuotantoa varten eikä muuta uuden laskun numerointia.

Uusi kokonainen TEST-journal-savuajo rytmittää 15 RPC-kutsua 8,5 sekunnin
välein (n. 128 s odotusta, palveluaika lisäksi). Odotus ei pidä skriptilukkoa.
Tämä pienentää Sheetsin lukukiintiöpiikkiä mutta muiden rinnakkaisten
lukijoiden takia ei takaa kiintiötä. Valmiiden kolmen kirjauksen palautus
käyttää yllä kuvattua lyhyttä palautuspolkua, ei koko hidastettua ajoa.
