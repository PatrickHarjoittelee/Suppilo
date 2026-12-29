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

## Persisted TEST accounting, separate gate
Include `CashVatJournal.gs` alongside `CashVat.gs` in the Apps Script source bundle.
The owner can explicitly arm `BILLING_TEST_CASH_VAT_SETUP_ENABLED=true`
and invoke `setupBillingCashVatTest()` once in the isolated TEST project. It
adds only `CashVatEntries`, disarms on completion/failure, and preserves all
existing tables, numbering and history. No equivalent PROD migration exists.

With existing TEST cash preview policy, also set private synthetic
`journal_test_enabled:true`, `journal_chart_verified:true`,
`journal_chart_id`, `journal_accounts` (distinct codes for receivables,
sales_income, deferred_output_vat, output_vat, bank_clearing),
`journal_chart_accounts:[{code,active:true}]` and
`journal_periods:[{period_id:"YYYY-MM",status:"OPEN"|"LOCKED"}]`.
Use synthetic codes only; no default or actual company chart. Owner and
accountant grants, source date equality, explicit open monthly period and
source-derived booking/credit dates are required. The flag
`cash_event_posting_test_only` is never true in PROD.

`accounting.cashVatEventProposals` takes `{invoice_id,as_of?}`, returns
chronological accrual and event proposals with `status`, `review_required`,
`can_approve`, source key, fingerprint and balanced lines. Approve only the
next proposal via `accounting.approveCashVatEvent` with the same invoice and
as-of plus `source_key,fingerprint,confirm_post:true,review_reason`.
Source hashes and approved prefix must remain identical; a backdated insert,
changed source, changed chart or reordered event requires reconciliation and
cannot rewrite posted records. Exact request replay and duplicate source
approval never create a second journal. The TEST table and audit receipt are
committed atomically under the existing lock.

`accounting.cashVatTestJournal` reads approved entries and reconciles output
and deferred VAT with the last approved state, summarizes signed posted VAT
by month, net sales, AR and clearing; it is **not** an official VAT return.
The payment allocation uses a clearing account, not the bank itself: an
independent persisted bank-event journal must debit the actual bank and
credit clearing only once per bank event, with multi-allocation matching.
Paid credit creates a negative AR balance in this restricted TEST slice;
refund evidence and liability reconciliation are still required. Backstop
dates are derived from performance; cross-year eligibility still requires
review. Credit loss/recovery/refund, prior-reported cutover, purchase receipts
and deductions, bank reconciliation, statutory threshold monitoring and
cross-year verified policy are unresolved production gates. No actual
production cash posting, tax filing or bank payment is enabled.

Cross-year TEST approvals additionally require the reviewed year in private
`journal_cross_year_reviewed:["YYYY"]`; this is not a production eligibility election.

## TEST bank-to-clearing
In isolated TEST, arm `BILLING_TEST_CASH_BANK_SETUP_ENABLED=true`, invoke
`setupBillingCashVatBankTest()`, and leave the one-shot property false.
Adds only `CashVatBankEntries`. Private TEST policy also requires
`journal_bank_test_enabled:true` and
`journal_bank_accounts:{"SYNTHETIC-EXTERNAL-KEY":"TEST-BANK-CODE"}`.
Each mapped bank account must be an active verified chart code distinct
from all sales roles. Enable `journal_bank_required:true` on new integrated
TEST workflows to require an approved bank entry before any allocation or
reversal approval. No production migration or activation.

For imported synthetic `payments.import` events, accountant/owner calls:
* `accounting.cashVatBankProposal {payment_id}` — balanced exact signed
  bank / clearing proposal, fingerprint, status, can_approve.
* `accounting.approveCashVatBank {payment_id,fingerprint,confirm_post:true,review_reason}`
  — one immutable approved entry per payment; reversal requires its original
  bank entry and opposite amount. Duplicate and lost-response replay are safe.
* `accounting.cashVatBankReconciliation {payment_id}` — posted bank amount,
  allocated and approved allocated amounts, unmatched and pending approval,
  signed clearing balance and reconciled flag. Multiple allocations only clear
  their respective amounts; bank total is posted exactly once. Reconciliation
  is not a VAT return or actual bank connection.

Booking/value date discrepancies and unmapped bank accounts fail closed.
A negative bank event currently supports exact prior incoming-payment reversal
only, not a supplier payment or customer refund. Purchase-side payment evidence,
refunds and real bank reconciliation remain separate production gates.

## TEST exception evidence and cutover register
Include new `CashVatExceptions.gs` in the bundle. As TEST owner, arm
`BILLING_TEST_CASH_EXCEPTION_SETUP_ENABLED=true`, invoke
`setupBillingCashVatExceptionTest()` once; migration preserves all other
tables and disarms. Set private policy `journal_exception_test_enabled:true`,
a verified separate synthetic `journal_bad_debt_expense_account` and the
per-external-account `journal_bank_accounts` mapping. The server exposes
`cash_exception_review_test_only:true` only with the owner, TEST ledger gate
and evidence table.

`accounting.recordCashVatException {invoice_id,evidence,confirm_review:true,review_reason}`
records immutable reviewed evidence, not a posted journal. Common evidence:
`{kind,date,document_ref:"SYNTHETIC-...",document_hash:"<64 lowercase hex>"}`.
The digest is of a *synthetic* supporting document supplied by the test
operator: this is not yet a real receipt/document verification integration.
The ID/digest, source invoice hash, evidence payload, recorder/timestamp and
review reason are fingerprinted. Duplicate exact evidence is idempotent;
changed content, duplicate bank ID, ambiguous dates, altered approved prefix,
future events, or missing source fail closed.

* `BAD_DEBT`: gross_cents, vat_cents and optional exact pending/due allocation.
  Before recognition write off deferred VAT (no negative output VAT); after
  recognition reverse only previously reported VAT. Debit verified bad-debt
  expense for net, credit AR gross.
* `RECOVERY`: gross_cents, related_event_id (`exception:<loss evidence ID>`),
  source:`SYNTHETIC`, external_account_key, external_transaction_id and
  value_date matching date. The recovery recognizes its share of VAT and
  reverses net bad-debt expense; bank debit is booked once from this separate
  synthetic bank proof, not a sales allocation.
* `REFUND`: same bank fields, related_event_id=`credit:<issued credit ID>`.
  Credit bank and debit customer negative AR, no second VAT adjustment.
  Refund-liability presentation and real proof import remain production work.
* `CUTOVER`: date=transition date, prior_period, reported_gross_cents,
  reported_vat_cents, open_gross_cents. Supports only a fully open original
  invoice with all VAT previously reported, no prior payments/credits.
  Later cash receipt does not re-recognize that VAT. The register feeds a
  read-only projection; no opening-balance journal or duplicate accrual is
  created. Partial legacy opening and actual opening balances remain blocked.

Use `accounting.cashVatExceptionEvidence {invoice_id}` to read reviewed rows.
Existing cash sales event proposals/approvals provide the independent ledger
approval. All effects remain POSTED_TEST, monthly VAT excludes non-VAT refunds,
and production remains disabled.
