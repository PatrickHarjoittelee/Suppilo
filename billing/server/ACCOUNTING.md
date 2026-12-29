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
