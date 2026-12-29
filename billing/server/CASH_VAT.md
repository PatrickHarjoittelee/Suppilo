# #232 – Maksuperusteinen ALV, vaihe 1: TEST-laskenta ja käyttöönottoportti

Lähteet: [Verohallinto, maksuperusteinen ALV](https://www.vero.fi/yritykset-ja-yhteisot/verot-ja-maksut/arvonlisaverotus/pienyrityksen-maksuperusteinen-alv/),
[AVL 1501/1993, erityisesti 137, 139 ja 143 §](https://www.finlex.fi/fi/lainsaadanto/1993/1501),
[Verohallinnon arvonlisäverovelvollisen opas](https://www.vero.fi/syventavat-vero-ohjeet/ohje-hakusivu/335806/arvonlis%C3%A4verovelvollisen-opas/).
Koodin rajaus ei ole viranomaisen ratkaisu, veroilmoitus eikä näyttö yrityksen
kelpoisuudesta. Tavallinen kotimaan EUR 25,5 % lasku ja täysin vähennyskelpoinen
osto testataan. Maksuperusteinen verokohdistus ei muuta suoriteperusteisen
kirjanpidon myyntituottoa eikä myyntisaamista.

## Keskeinen suoja: ei tuotantoon ennen molempia puolia

Jos yksityinen `accounting_sales_v1.basis` on CASH, omistajasivun
`accounting.journalConfig` ilmoittaa `enabled:false` ja
`cash_activation_ready:false`. Aikaisempi laskuperusteinen hyväksyntäpolku
estyy, vaikka vanha kirjauslippu olisi vahingossa true. CASH ei ole vieläkään
tuotannossa kirjoittava kirjauspolku; lain johdonmukaisen soveltamisen
edellyttämät myynnin JA ostojen maksuvirrat sekä siirtymäselvitys puuttuvat.

Tarvitaan omistajan yksityisesti vahvistama tilikartta ja erilliset
`deferred_output_vat`, `deferred_input_vat`, `output_vat`, `input_vat`
tiliroolit. Älä käytä olemassa olevaa verotiliä odottavan ALV:n
kirjanpitotilinä, äläkä kovakoodaa oikeita tilinumeroita. Myyntilaskun
suoriteperusteisen ehdotuksen roolit: debet myyntisaamiset (brutto), kredit
myyntituotto (netto) ja odottava myynnin ALV. Ostossa debet kulu (netto) ja
odottava vähennettävä ALV, kredit ostovelka. Nämä ovat vasta TEST-esikatselun
tiliroolirivejä, eivät pääkirjavelvoitteita.

## Synteettisen TESTin portit ja RPC

Vain erillisessä synteettisessä testityökirjassa, kirjanpitäjän oikeuksilla:
- Settings `accounting_sales_v1`: `{basis:"CASH"}`.
- Settings `accounting_cash_policy_v1`: esimerkiksi
  `{basis:"CASH",preview_enabled:true,eligibility_verified:true,
  consistent_sales_and_purchases:true,statutory_calendar_turnover_cents:50000000,
  eligibility_year:"2027",transition_date:"2027-01-01"}`.
  Nämä ovat synteettistä testipolitiikkaa. Oikea kalenterivuoden lakisääteinen
  liikevaihto tarkistetaan yksityisesti, sitä ei päätellä pankkisuorituksista
  eikä myyntituottotilin saldosta. Koodi sallii korkeintaan 500 000 euroa;
  status varoittaa 450 000 eurosta alkaen ja ylityksessä vaatii arvioinnin.
  Ennakoimattoman ylityksen mahdollinen erityissääntö ei ole automaattinen.
- `accounting.journalConfig` palauttaa lisäksi `basis`,
  `cash_preview_test_only`, `cash_activation_ready`,
  `activation_blockers` ja `cash_eligibility`.
- `accounting.cashVatInvoicePreview {invoice_id,as_of}` hakee vahvistetun
  alkuperäisen **TEST-myyntilaskun**, lukee lähteen muuttumattoman sisällön
  ja hyväksytyt kohdistukset sekä vahvistetut hyvitykset. Maksun päivä tulee
  pankkitapahtuman kirjauspäivästä; arvopäiväero merkitään tarkistettavaksi.
  Kausipalvelut, ennakkomaksut, puuttuvat suorituspäivät ja epäselvät kohdistukset
  pysäyttävät tämän rajatun esikatselun. Oikea suoritusajankohta tarvitaan
  myöhemmän takarajan laskentaan, ei erä- eikä laskupäivä.
- `accounting.cashVatPreview {source,events,as_of}` on **vain synteettisen
  testitapauksen laskenta**, ei tuotanto-UI:n syöttörajapinta. Ehdotettu
  lähderakenne: `source_id,kind:'SALE'|'PURCHASE',currency:'EUR',domestic:true,
  ordinary:true,tax_code:'FI_STANDARD',vat_bps:2550,performance_date,
  gross_cents,vat_cents,transition:'POST_CUTOVER'`; ostossa lisäksi
  `fully_deductible:true`. Samaa päivämäärää olevat tapahtumat saavat
  yksikäsitteiset lähdejärjestysnumerot. Vastaus sisältää myynnin tai oston
  ALV-suunnan, tapahtumapäivät ja -kuukaudet, kuukausisummat, odottavan ALV:n,
  tunnistetun ALV:n, alkuperäisen jo ilmoitetun ALV:n, avoimen bruttomäärän
  sekä mahdollisen hyvityksen palautusvelan. Kaikki vastaukset sisältävät
  `test_only:true,official_vat_return:false,production_posting:false`.
  Kumpikaan esikatselu ei kirjoita Settings-, journal- tai laskurivejä.

Tapahtumatyypit ja rajaus:
- PAYMENT: pysyvä lähde-/kohdistustunnus, oikea maksupäivä, hyväksytty
  tositelähde ja kohdistettu bruttosumma. Jo takarajalla tunnistettua ALV:a
  ei tunnisteta toiseen kertaan. Liikamaksu jää poikkeuskäsittelyyn.
- REVERSAL: alkuperäisen maksukohdistuksen tarkka, hyväksytty peruutus;
  ennen takarajaa se palauttaa tunnistetun osan odottavaan koriin. Takarajan
  jälkeen maksun palaaminen avoimeksi ei poista jo erääntynyttä ALV:a.
  Osittainen peruutus, myöhemmät oikaisut tai epäselvä verokauden korjaus
  vaativat erilliskäsittelyn; TEST-esikatselu merkitsee tarkistustarpeen.
- CREDIT: vahvistettu hyvitys. Jos kohdistettavana on useampi kori
  (odottava, jo tunnistettu avoin, maksettu), tarvitaan tarkistettu erittely
  `allocation:{pending:{gross_cents,vat_cents},due:{...},paid:{...}}`.
  Täysin maksamaton ja tunnistamaton hyvitys ei tee negatiivista ilmoitettavaa
  ALV:a. Tunnistetun osan hyvitys tekee hyväksyttävän oikaisuehdotuksen, ei
  automaattista ilmoitusta. Maksetun osan hyvitys voi muodostaa palautusvelan;
  REFUND kuittaa sen ilman toista ALV-oikaisua.
- BAD_DEBT: vain myynnin todennettu luottotappio, hyväksyntä, perustelu ja
  tosite, ei automaattinen merkintä riitaisuuden tai iän perusteella. Ennen
  tunnistusta tappio pienentää odottavaa ALV:a; jo tunnistetusta erästä
  dokumentoitu oikaisu. RECOVERY viittaa hyväksyttyyn tappiotapahtumaan ja
  palauttaa maksetulle osalle ALV:n. Ostojen luottotappiokäsittely ei kuulu
  tähän rajattuun esikatseluun.
- BACKSTOP: myyntiin 12 kuukautta suorituspäivästä (kuukauden viimeiseen
  päivään rajattu karkauspäivän käsittely). Tunnistetaan jäljellä oleva
  odottava osuus, paitsi jo hyväksytty hyvitys/tappio. Ostolla ei vastaavaa
  myynnin takarajaa. Samana päivänä toteutuneet lähdetapahtumat käsitellään
  ensin; kaikki tapahtumat kohdistuvat kyseiseen kalenterikuukauteen.
- LEGACY_ALREADY_REPORTED: ainoastaan kokonaan jo ilmoitetun avoimen erän
  erikseen vahvistettu avaussaldo, aiempi verokausi, tosite ja täydellinen
  ilmoitettu brutto-/ALV-osuus. Myöhempi maksu ei tee uutta veroa.
  Osittain ilmoitettu, ennen siirtymää osittain maksettu tai muu epäselvä
  legacy-erä ei kelpaa tähän rajattuun laskentaan. Siirtymä ei määräydy
  laskusarjan etuliitteestä tai laskupäivästä.

Esikatselu deduplikoi täsmälleen saman tapahtumatunnisteen ja sisällön,
hylkää muuttuneen sisällön, varmistaa että jäljellä olevat/kirjatut/
hyvitetyt/menetetyt erät täsmäävät alkuperäisen brutton ja ALV:n sentteihin,
ja ettei tunnistettu ALV ylitä lähteen määriä. Todennettu 125,50 € myynti,
50,20 € maksu → tunnistettu 10,20 €, odottava 15,30 €; loput takarajalla,
myöhempi maksu +0 € uutta ALV:a. Oston 40 % suoritus → vähennettävä 10,20 €,
maksamaton loppu ei saa myynnin takarajaa. Paikallinen integraatiotesti
käyttää oikeita serverin TEST-RPC- ja Sheets-sovitinkoodia mockatuilla
Google-palveluilla, myös jo tallennettuja lasku-, maksukohdistus- ja
hyvityslähteitä. Ei Google-tuotantotestiä, oikeita tilikoodeja tai
viranomaisilmoitusta.

## Seuraavat konkreettiset PR:t ennen käyttöönottoa

1. **Pysyvä myynnin ALV-tapahtumakirja**: valinnainen atominen taulu,
   lähdelaskun ja kohdistuksen muuttumattomat tiivisteet, tapahtuma-avain
   (lähde-ID+tapahtuma-ID+vahvistettu politiikkaversio), kausikohtainen
   päivä ja hyväksyntä. Laskun pääkirjaehdotus käyttää odottavaa ALV-tiliä,
   erillinen hyväksytty maksu/takaraja/oikaisu siirtää senttimäärän odottavalta
   tililtä maksettavan ALV:n tilille. Credit/luottotappio käsitellään
   hyväksytyssä tosite- ja oikaisukirjauksessa kerran; ei rinnakkaista
   automaattista siirtoa. Uusinta, peruutus, myöhempi takaraja ja palautus
   varaavat yksilöllisen lähdeavaimen saman transaktion sisällä.
2. **Ostolaskut ja maksukohdistus**: pysyvä hyväksytty alkuperäinen
   ostotosite, vähennysoikeus ja verokoodi, dokumentoidut AP-kohdistukset,
   osamaksu/hyvitys/peruutus, odottavan vähennettävän ALV:n siirto hyväksytyllä
   maksulla. Osto puuttuu vielä tuotantotyönkulusta, pelkkä synteettinen
   laskenta ei riitä.
3. **Yhteinen yksityinen cutover/kelpoisuusregisteri**: avoimet myynnit JA
   ostot eriteltyinä, jo ilmoitetut/vähennetyt ALV-osuudet ja kaudet,
   suoritus-/vastaanottopäivät, avoimet määrät, aiempi kirjanpitäjän aineisto.
   Vahvista kalenterivuoden lakisääteinen liikevaihto säännöllisesti; ylitys
   ohjataan tarkistukseen, ei automaattista politiikan vaihtoa. Vieraat verot,
   osittainen vähennysoikeus, ennakkomaksut ja erityistilanteet erikseen.
4. **Tuotantovalmius**: varmennettu kaksisuuntainen pankki/AP-työnkulku,
   kuukausittainen hyväksytty verokauden raportti, lukitut kaudet, oikaisut,
   täsmäytys ja omistajan käyttöönotto. Vasta tässä vaiheessa voidaan
   harkita CASH-kirjausportin avaamista. Ei veroilmoituksen automaattista
   lähettämistä tai maksua.
