// Generated from SalesConsole.html and nativeFinance.css. Do not edit by hand.
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.suppiloNativeFinanceConsole=factory();})(typeof self!=='undefined'?self:globalThis,function(){
'use strict';
const css=":host{display:block;color:var(--text,#e8edf5);font:inherit;min-width:0;max-width:100%;line-height:1.55}\n*{box-sizing:border-box}\n[hidden]{display:none!important}\nh1,h2,h3,p{margin:0 0 .75rem;overflow-wrap:anywhere}\nh1{font-size:clamp(1.25rem,3vw,1.7rem);line-height:1.2}\nh2{font-size:1.06rem;margin:0 0 .75rem}\nh3{font-size:.98rem;margin:.9rem 0 .5rem}\nheader{margin-bottom:1rem}\n.badge{font-size:.78rem;border:1px solid var(--orange,#ffa726);color:var(--orange,#ffa726);border-radius:1rem;padding:.17rem .55rem;white-space:nowrap;display:inline-block}\n.status{background:var(--bg3,#2d4068);border:1px solid var(--border,#354d7a);border-radius:var(--radius,8px);padding:.9rem;margin:.85rem 0;overflow-wrap:anywhere}\n.nav{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.5rem;margin:.8rem 0}\nbutton,a.action{font:inherit;cursor:pointer;background:var(--accent,#4caf50);border:1px solid transparent;color:#fff;border-radius:var(--radius,8px);padding:.62rem .8rem;margin:.25rem .25rem .25rem 0;min-height:42px;text-decoration:none}\nbutton:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:2px solid var(--accent,#4caf50);outline-offset:2px}\nbutton:disabled{opacity:.55;cursor:not-allowed}\nbutton.secondary,.nav button{background:var(--bg3,#2d4068);color:var(--text,#e8edf5);border-color:var(--border,#354d7a)}\n.nav button{margin:0;text-align:center;min-height:48px;line-height:1.25;font-weight:600;white-space:normal;overflow-wrap:break-word}\n.nav button[aria-selected=\"true\"]{border:2px solid var(--accent,#4caf50);color:var(--text,#e8edf5);background:var(--bg4,#364a7a)}\nsection{background:var(--bg2,#243558);border:1px solid var(--border,#354d7a);border-radius:var(--radius,8px);padding:clamp(.65rem,2.4vw,1rem);margin:.7rem 0;min-width:0}\nlabel{display:block;font-weight:500;font-size:.86rem;color:var(--text2,#9baac5);margin:.4rem 0;overflow-wrap:anywhere}\ninput,select,textarea{width:100%;min-width:0;background:var(--bg,#1b2a4a);color:var(--text,#e8edf5);font:inherit;border:1px solid var(--border,#354d7a);border-radius:var(--radius,8px);padding:.55rem .65rem;margin-top:.25rem}\ninput[readonly]{opacity:.85}\ninput[type=\"checkbox\"]{width:auto;margin-right:.35rem}\ninput[type=\"date\"],input[type=\"month\"]{color-scheme:dark}\n.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,170px),1fr));gap:.45rem}\n.line{display:grid;grid-template-columns:minmax(0,3fr) repeat(3,minmax(0,1fr)) auto;gap:.45rem;align-items:end;border-bottom:1px solid var(--border);padding:.3rem 0;margin:.45rem 0}\n.amount{font-size:1.3rem;font-weight:700;color:var(--text)}\n#message{white-space:pre-wrap;overflow-wrap:anywhere;min-height:0;margin:.4rem 0;color:var(--yellow,#ffd54f)}\n#list{display:grid;gap:.25rem}\n#list button{width:100%;text-align:left;overflow-wrap:anywhere}\n.offline-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:.6rem;margin:.75rem 0}\n.offline-card{border:1px solid var(--border,#354d7a);border-radius:var(--radius,8px);padding:.75rem;background:var(--bg3,#2d4068);min-width:0}\n.offline-card h3{margin:0 0 .4rem}.offline-card p,.offline-card small{font-size:.82rem;color:var(--text2,#9baac5)}\n.notice,.muted{font-size:.85rem;color:var(--text2,#9baac5);line-height:1.55}\n.tablewrap{overflow-x:auto;max-width:100%;-webkit-overflow-scrolling:touch}\ntable{width:100%;border-collapse:collapse;font-size:.85rem}\nth,td{text-align:left;padding:.45rem;border-bottom:1px solid var(--border,#354d7a);vertical-align:top}\nth{background:var(--bg3,#2d4068);color:var(--text2,#9baac5)}\ntd.num,th.num{text-align:right;white-space:nowrap}\na{color:var(--accent,#4caf50)}\ndetails{margin:.65rem 0}summary{cursor:pointer;color:var(--text)}\nul{padding-left:1.25rem}\n#archive,#pdf,#approvalFields,#cashEventApproval,#cashMonthApproval,#purchaseApproval,#openingApproveFields,#openingSettlementApproval,#openingImportApproval,\n#openingImportFields,#bankImportFields,#purchaseTest details,#intakeTest details,#intakeBankFields,#matchIntake,#recordIntake,#intakeBankAccount,#intakeBankTransaction,#intakeBankAmount,#intakeBankDate,#intakeBankEvidence,#intakeBankDigest,#intakeBankReason{display:none!important}\n@media(max-width:620px){\n .line{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}\n .line label:first-child{grid-column:span 2}\n .nav{gap:.3rem}\n .nav button{font-size:.84rem;padding:.45rem .2rem}\n}\n";
const markup="<div id=\"message\" role=\"status\" aria-live=\"polite\"></div><button id=\"recover\" class=\"secondary\">Tarkista kesken jäänyt TEST-toiminto</button><div data-panel=\"sales\"><section><h2>Asiakas</h2><label>Synteettinen TEST-asiakas<input id=\"search\" value=\"Synteettinen\" readonly autocomplete=\"off\"></label><button id=\"find\">Hae TEST-asiakas</button><label>Valitse asiakas<select id=\"accounts\"><option value=\"\">Ei valittuna</option></select></label><div id=\"buyer\" class=\"grid\"><label>Nimi<input id=\"name\"></label><label>Y-tunnus<input id=\"tax_id\"></label><label>Osoite<input id=\"address\"></label><label>Postinumero<input id=\"postal_code\"></label><label>Kaupunki<input id=\"city\"></label></div></section><section><h2>Laskurivit</h2><p class=\"notice\">Synteettinen kotimaan TEST-lasku, ALV 25,5 %. Anna vain testihintoja ja TEST-alkuiset selitteet. Ei oikeita henkilö- tai yritystietoja.</p><div id=\"rows\"></div><button id=\"add\" class=\"secondary\">Lisää rivi</button><div class=\"grid\"><label>Palvelun alkupäivä<input id=\"service_from\" type=\"date\"></label><label>Palvelun loppupäivä (valinnainen)<input id=\"service_through\" type=\"date\"></label><label>Eräpäivä<input id=\"due_date\" type=\"date\"></label><label>Tilausviite (valinnainen)<input id=\"order_ref\"></label></div><button id=\"create\">Luo luonnos</button><button id=\"save\" hidden>Tallenna luonnos</button><button id=\"preview\" hidden>Esikatsele</button><button id=\"issue\" hidden>Vahvista TEST-lasku</button><button id=\"archive\" hidden>Arkistoi PDF</button><button id=\"credit\" class=\"secondary\" hidden>Luo hyvityslasku</button><button id=\"accounting\" class=\"secondary\" hidden>Tiliöi lasku</button><button id=\"abandon\" class=\"secondary\" hidden>Hylkää luonnos</button><button id=\"reset\" class=\"secondary\">Uusi lasku</button><div id=\"summary\"></div><p><a id=\"pdf\" hidden target=\"_blank\" rel=\"noopener\">Avaa arkistoitu PDF Drivessä</a></p></section><section id=\"creditForm\" hidden><h2>Hyvityslaskun tiedot</h2><p id=\"creditOriginal\"></p><p class=\"notice\">Valitse hyvitettävä veroton summa riveittäin. Aiemmat vahvistetut tai vahvistettavana olevat hyvitykset pienentävät käytettävää määrää. Tarkistus tehdään uudelleen palvelimella.</p><div id=\"creditRows\"></div><label>Hyvityksen syy<input id=\"creditReason\" maxlength=\"500\"></label><button id=\"createCredit\">Luo hyvitysluonnos</button><button id=\"cancelCredit\" class=\"secondary\">Peruuta</button></section><section><h2>Tallennetut laskut</h2><button id=\"refresh\" class=\"secondary\">Päivitä lista</button><button id=\"more\" class=\"secondary\" hidden>Lisää laskuja</button><div id=\"list\"></div></section><section id=\"accountingForm\" hidden><h2>Kirjanpito · Myynnin kirjaukset</h2><p id=\"accountingSource\"></p><p id=\"accountingStatus\" role=\"status\" class=\"notice\"></p><div id=\"cashVatReview\" hidden><h3>Maksuperusteinen ALV · tarkistus</h3><p class=\"notice\">ALV:n ajankohta perustuu hyväksyttyyn maksutapahtumaan ja sen kohdistukseen tai erikseen tarkastettuun poikkeustapahtumaan, ei vapaasti valittuun ALV-päivään.</p><div id=\"cashVatAmounts\" aria-live=\"polite\"></div><h3>Käyttöönottovalmius</h3><p class=\"notice\">Omistajan arvio liikevaihdosta ei yksin vahvista soveltuvuutta. Kertynyt toteutunut liikevaihto, valittu menettely, ostojen maksuprosessi ja siirtymä tarkistetaan ennen käyttöä.</p><div id=\"cashEligibility\" aria-live=\"polite\"></div><ul id=\"cashVatBlockers\"></ul><h3>Osasuoritukset, hyvitykset ja poikkeukset</h3><p id=\"cashVatEventsStatus\" class=\"notice\"></p><div id=\"cashVatTestFields\" hidden><label>TEST: tarkastelupäivä (ei kirjauspäivä)<input id=\"cashVatAsOf\" type=\"date\"></label><button id=\"cashVatPreview\">Hae synteettinen ALV-tarkistus</button></div><div id=\"cashVatPeriods\" class=\"tablewrap\"></div><div id=\"cashVatEvents\" class=\"tablewrap\"></div><div id=\"cashEventPosting\" hidden><h3>TESTI · Kirjausten ehdotukset</h3><p class=\"notice\">Vain varmennetut synteettiset lähdetapahtumat. Hyväksy yksi kirjaus kerrallaan palvelimen määräämässä järjestyksessä. Ei todellista kirjanpitoa eikä ALV-ilmoitusta.</p><button id=\"cashEventProposals\">Hae TESTI-kirjausten ehdotukset</button><div id=\"cashEventRows\" class=\"tablewrap\" aria-live=\"polite\"></div><div id=\"cashTestJournal\" aria-live=\"polite\"></div><div id=\"cashEventApproval\" hidden><p id=\"cashEventSelected\"></p><label>Tarkastuksen perustelu<input id=\"cashEventReason\" maxlength=\"500\"></label><button id=\"approveCashEvent\">Hyväksy TESTI-kirjaus</button></div></div><p class=\"notice\">Maksun palautus, hyvityslasku, luottotappio ja maksuperusteen aikarajan täyttyminen käsitellään vain todennetun lähdetapahtuman ja erillisen tarkastuksen kautta. Tämä näkymä ei lähetä ALV-ilmoitusta.</p></div><div id=\"accountingFields\" hidden><div class=\"grid\"><label>Kirjauspäivä<input id=\"accountingDate\" type=\"date\"></label><label>Kirjanpitokausi<select id=\"accountingPeriod\"></select></label><label>ALV-päivä<input id=\"vatDate\" type=\"date\"></label><label>ALV-kuukausi<select id=\"vatPeriod\"></select></label></div><button id=\"salesProposal\">Esikatsele tiliöinti</button><div id=\"salesProposalResult\" aria-live=\"polite\"></div><div id=\"approvalFields\" hidden><label>Tarkastuksen perustelu<input id=\"reviewReason\" maxlength=\"500\" placeholder=\"Kirjauspäivä, kausi ja tilit tarkistettu\"></label><button id=\"approveSales\">Hyväksy ja kirjaa myynti</button></div></div></section></div><div data-panel=\"purchases\" hidden><p class=\"notice\">Tällä väylällä vain synteettisten TEST-tietojen katselu ja tiliöinnin esikatselu. Kirjaaminen, tositteiden tuonti ja maksut on estetty.</p><section id=\"purchaseIntakeSection\"><h2>Ostotositteiden saapuneet ja tarkistettavat</h2><p class=\"notice\">Tositteiden lähteen, toimittajan, duplikaattien ja verokäsittelyn tarkistus ennen tiliöintiä. Ulkomainen palvelu, käännetty verovelvollisuus, useat verokannat tai rajattu vähennysoikeus vaativat erillisen ALV-käsittelyn. Toimittajan nolla-ALV ei tarkoita verotonta ostoa.</p><button id=\"openIntake\" class=\"secondary\">Tarkista vastaanoton valmius</button><p id=\"intakeStatus\" role=\"status\">Oikeiden tositteiden vastaanotto ei ole vielä vahvistettu.</p><div id=\"intakeTest\" hidden><p class=\"notice\">Vain synteettiset TEST-tositteet ja tarkistetut TEST-tunnisteet. Älä syötä oikeita yritys- tai pankkitietoja. Ei tiedostojen lähetystä eikä automaattista ALV-kirjausta.</p><button id=\"refreshIntake\" class=\"secondary\">Päivitä TEST-vastaanotto</button><button id=\"moreIntake\" class=\"secondary\" hidden>Lisää</button><h3>Tositteet ja manuaalinen ALV-tarkistus</h3><div id=\"intakeList\" class=\"tablewrap\"></div><div id=\"intakeDetail\" hidden><h3 id=\"intakeDetailName\"></h3><div id=\"intakeEvidence\" class=\"tablewrap\"></div><div id=\"intakeBankMatches\" class=\"tablewrap\"></div><label>TEST-pankkitilin tunniste<input id=\"intakeBankAccount\" placeholder=\"SYNTHETIC-…\"></label><label>TEST-pankkitapahtumatunniste<input id=\"intakeBankTransaction\" placeholder=\"SYNTHETIC-…\"></label><div class=\"grid\"><label>Maksettu summa, €<input id=\"intakeBankAmount\" inputmode=\"decimal\"></label><label>Tapahtumapäivä (kirjaus- ja arvopäivä)<input id=\"intakeBankDate\" type=\"date\"></label><label>TEST-todisteen tunniste<input id=\"intakeBankEvidence\" placeholder=\"SYNTHETIC-…\"></label><label>Todisteen SHA-256<input id=\"intakeBankDigest\" maxlength=\"64\"></label></div><label>Tarkastuksen perustelu<input id=\"intakeBankReason\" maxlength=\"500\"></label><button id=\"matchIntake\">Kohdista TEST-pankkitodiste</button></div><details><summary>Tallenna synteettinen saapunut tosite tai välitetty kopio</summary><div class=\"grid\"><label>Toimittajan oikeushenkilön TEST-tunniste<input id=\"intakeSupplier\" placeholder=\"SYNTHETIC-…\"></label><label>Toimittajan maa (2 kirjainta)<input id=\"intakeCountry\" maxlength=\"2\"></label><label>Tositenumero<input id=\"intakeDocument\" placeholder=\"SYNTHETIC-…\"></label><label>Tositelaji<select id=\"intakeKind\"><option value=\"INVOICE\">Lasku</option><option value=\"RECEIPT\">Kuitti</option><option value=\"CREDIT\">Hyvitys</option></select></label><label>Tositepäivä<input id=\"intakeDate\" type=\"date\"></label><label>Suoritepäivä<input id=\"intakePerformance\" type=\"date\"></label><label>Valuutta<input id=\"intakeCurrency\" maxlength=\"3\" value=\"EUR\"></label><label>Brutto, €<input id=\"intakeGross\" inputmode=\"decimal\"></label><label>Toimittajan ALV, €<input id=\"intakeVat\" inputmode=\"decimal\"></label><label>Vähennysoikeus<select id=\"intakeDeduction\"><option value=\"UNKNOWN\">Tarkistamatta</option><option value=\"FULL\">Täysi</option><option value=\"PARTIAL\">Osittainen</option><option value=\"NONE\">Ei</option></select></label><label><input id=\"intakeReverse\" type=\"checkbox\" style=\"width:auto\"> Käännetyn verovelvollisuuden tarkistus</label><label><input id=\"intakeOrdinary\" type=\"checkbox\" style=\"width:auto\"> Tavallinen ostotapahtuma</label></div><h3>Toimittajan verorivit</h3><p class=\"notice\">Anna jokainen TEST-verokanta erikseen. Toimittajan verottomat ja nolla-ALV-rivit eivät siirry automaattisesti Suomen ALV-kirjaukseen.</p><div id=\"intakeTaxLines\"></div><button id=\"addIntakeTaxLine\" class=\"secondary\">Lisää verorivi</button><div class=\"grid\"><label>Lähdekanava<select id=\"intakeChannel\"><option value=\"ORIGINAL\">Alkuperäinen</option><option value=\"FORWARDED\">Välitetty kopio</option><option value=\"REVIEWED_OVERRIDE\">Perusteltu poikkeus (ei liitettä)</option></select></label><label>TEST-liitetunniste<input id=\"intakeEvidenceId\" placeholder=\"SYNTHETIC-…\"></label><label>Liitteen SHA-256<input id=\"intakeDigest\" maxlength=\"64\"></label><label>Poikkeuksen perustelu (tarvittaessa)<input id=\"intakeOverride\" maxlength=\"500\"></label></div><label><input id=\"intakeIdentity\" type=\"checkbox\" style=\"width:auto\"> TEST-toimittajan oikeushenkilö on tarkistettu.</label><label>Tarkastuksen perustelu<input id=\"intakeReason\" maxlength=\"500\"></label><button id=\"recordIntake\">Tallenna TEST-vastaanottoon</button></details></div></section><section id=\"purchaseSection\"><h2>Ostolaskut ja kuitit</h2><p class=\"notice\">Ostojen tositteet, maksut, hyvitykset ja ALV-vähennykset. Oikeiden tositteiden tuonti ja tuotantokirjanpito eivät ole tässä vaiheessa käytettävissä. Tämä näkymä ei maksa laskuja eikä lähetä ALV-ilmoitusta.</p><button id=\"openPurchases\" class=\"secondary\">Tarkista ostojen käyttöönottovalmius</button><p id=\"purchaseStatus\" role=\"status\" aria-live=\"polite\">Valitse tarkistus nähdäksesi palvelimen vahvistaman tilan.</p><div id=\"purchaseTest\" hidden><h3>TESTI · Ostojen tositteet</h3><p class=\"notice\">Käytä vain keinotekoisia TESTI-tunnisteita ja testitositteiden SHA-256-tiivisteitä. Ei oikeita kuitteja, toimittajia, pankkitietoja tai asiakirjoja. Todellisten tositteiden arkistointi ja pankkituonti ovat erillisiä käyttöönottovaiheita.</p><button id=\"purchaseRefresh\" class=\"secondary\">Päivitä TESTI-lista</button><label>Valitse ostotosite<select id=\"purchaseSelect\"></select></label><button id=\"purchaseMore\" class=\"secondary\" hidden>Lisää tositteita</button><details><summary>Lisää synteettinen ostolasku tai kuitti</summary><div class=\"grid\"><label>Tositelaji<select id=\"purchaseKind\"><option value=\"INVOICE\">Ostolasku</option><option value=\"RECEIPT\">Kuitti</option></select></label><label>TESTI-toimittajatunniste<input id=\"purchaseSupplier\" placeholder=\"SYNTHETIC-…\"></label><label>TESTI-tositenumero<input id=\"purchaseDocument\" placeholder=\"SYNTHETIC-…\"></label><label>TESTI-todistetunniste<input id=\"purchaseEvidence\" placeholder=\"SYNTHETIC-…\"></label><label>Todisteen SHA-256<input id=\"purchaseDigest\" maxlength=\"64\" autocomplete=\"off\"></label><label>Lasku- ja suoritepäivä (sama)<input id=\"purchaseDate\" type=\"date\"></label><label>Brutto, €<input id=\"purchaseGross\" inputmode=\"decimal\"></label><label>ALV, €<input id=\"purchaseVat\" inputmode=\"decimal\"></label></div><p class=\"notice\">Vain kotimaan tavallinen, kokonaan vähennyskelpoinen 25,5 % ALV; samapäiväinen laskutus ja suorite. Muut ostot vaativat myöhemmän käsittelyn.</p><label><input id=\"purchaseConfirmSource\" type=\"checkbox\" style=\"width:auto\"> Olen tarkistanut synteettisen lähdetositteen ja vähennyskelpoisuuden.</label><label>Tarkastuksen perustelu<input id=\"purchaseSourceReason\" maxlength=\"500\"></label><button id=\"purchaseRecord\">Tallenna TESTI-tosite</button></details><div id=\"purchaseDetail\" hidden><h3 id=\"purchaseSelected\"></h3><label>TESTI-tarkastelupäivä (ei kirjauspäivä)<input id=\"purchaseAsOf\" type=\"date\"></label><button id=\"purchaseProposals\">Hae TESTI-kirjausten ehdotukset</button><div id=\"purchaseProjection\" aria-live=\"polite\"></div><div id=\"purchaseProposalRows\" class=\"tablewrap\"></div><div id=\"purchaseApproval\" hidden><p id=\"purchaseApprovalSelected\"></p><label>Tarkastuksen perustelu<input id=\"purchaseApproveReason\" maxlength=\"500\"></label><button id=\"purchaseApprove\">Hyväksy TESTI-kirjaus</button></div><h3>TESTI · Päiväkirja ja vähennettävä ALV</h3><div id=\"purchaseJournal\" aria-live=\"polite\"></div><details><summary>Lisää synteettinen maksutapahtuma / palautus</summary><div class=\"grid\"><label>Laji<select id=\"purchasePaymentType\"><option value=\"PAYMENT\">Ostomaksu</option><option value=\"REVERSAL\">Maksun peruutus</option><option value=\"REFUND\">Hyvityksen palautus</option></select></label><label>TESTI-pankkitilin tunniste<input id=\"purchaseBank\" placeholder=\"SYNTHETIC-…\"></label><label>Tapahtumatunniste<input id=\"purchaseTransaction\" placeholder=\"SYNTHETIC-…\"></label><label>TESTI-viite (valinnainen)<input id=\"purchaseReference\" placeholder=\"SYNTHETIC-…\"></label><label>TESTI-todistetunniste<input id=\"purchasePayEvidence\" placeholder=\"SYNTHETIC-…\"></label><label>Todisteen SHA-256<input id=\"purchasePayDigest\" maxlength=\"64\"></label><label>Kirjaus- ja arvopäivä (sama)<input id=\"purchasePayDate\" type=\"date\"></label><label>Summa, € (positiivinen)<input id=\"purchasePayGross\" inputmode=\"decimal\"></label><label>Peruutettava tai palautettava aiempi tapahtuma<select id=\"purchasePayLink\"><option value=\"\">Ei valittu</option></select></label></div><label>Tarkastuksen perustelu<input id=\"purchasePayReason\" maxlength=\"500\"></label><button id=\"purchasePayment\">Tallenna TESTI-maksutapahtuma</button></details><details><summary>Lisää synteettinen hyvitystosite</summary><div class=\"grid\"><label>TESTI-hyvitysnumero<input id=\"purchaseCreditDocument\" placeholder=\"SYNTHETIC-…\"></label><label>TESTI-todistetunniste<input id=\"purchaseCreditEvidence\" placeholder=\"SYNTHETIC-…\"></label><label>Todisteen SHA-256<input id=\"purchaseCreditDigest\" maxlength=\"64\"></label><label>Hyvityspäivä<input id=\"purchaseCreditDate\" type=\"date\"></label><label>Brutto, €<input id=\"purchaseCreditGross\" inputmode=\"decimal\"></label><label>ALV, €<input id=\"purchaseCreditVat\" inputmode=\"decimal\"></label><label>Kohdistus<select id=\"purchaseCreditAllocation\"><option value=\"\">Palvelin tarkistaa yksiselitteisyyden</option><option value=\"split\">Erittele maksettu ja avoin osuus</option></select></label><label>Avoin brutto, €<input id=\"purchasePendingGross\" inputmode=\"decimal\"></label><label>Avoin ALV, €<input id=\"purchasePendingVat\" inputmode=\"decimal\"></label><label>Maksettu brutto, €<input id=\"purchasePaidGross\" inputmode=\"decimal\"></label><label>Maksettu ALV, €<input id=\"purchasePaidVat\" inputmode=\"decimal\"></label></div><label>Tarkastuksen perustelu<input id=\"purchaseCreditReason\" maxlength=\"500\"></label><button id=\"purchaseCredit\">Tallenna TESTI-hyvitys</button></details></div></div></section></div><div data-panel=\"accounting\" hidden><p class=\"notice\">Tällä väylällä vain synteettisten TEST-tietojen katselu ja tiliöinnin esikatselu. Kirjaaminen, tositteiden tuonti ja maksut on estetty.</p><section id=\"openingSection\"><h2>Avaustase ja vanhat avoimet erät</h2><p class=\"notice\">Avaava tase ja vanhat myyntisaamiset, ostovelat, pankkisaldot ja jo ilmoitettu tai vähennetty ALV. Vanhojen erien ALV ei tule uudelleen uuden kauden ALV-laskelmaan. Todellinen tuotannon avaustase ei ole vielä varmennettu.</p><button id=\"openOpening\" class=\"secondary\">Tarkista avaustaseen valmius</button><p id=\"openingStatus\" role=\"status\" aria-live=\"polite\">Avaustaseen tuotantokäyttö ei ole vielä vahvistettu.</p><div id=\"openingTest\" hidden><p class=\"notice\">TESTI · Vain synteettiset avaustiedot. Älä liitä todellisia tilinpäätöksiä, tilikarttoja, asiakkaiden tai toimittajien tietoja tai pankkitapahtumia. Ei virallista kirjanpitoa.</p><button id=\"refreshOpening\" class=\"secondary\">Päivitä TESTI-avausrekisteri</button><div id=\"openingImport\"><div id=\"openingImportFields\" hidden><h3>TESTI · Avaustietojen tuonnin esikatselu</h3><p class=\"notice\">Liitä keinotekoista TESTI-tekstiä. Esikatselu ei tallenna eikä kirjaa mitään. Tarkka sarakerakenne on tekninen: CSV-arvot senteissä, päivät VVVV-KK-PP. Älä liitä oikeita asiakas-, toimittaja-, tase- tai pankkitietoja.</p><label>Muoto<select id=\"openingImportFormat\"><option value=\"JSON\">JSON-lähde</option><option value=\"CSV_BUNDLE\">CSV-niput + metatiedot JSON</option></select></label><div id=\"openingJsonFields\"><label>Synteettinen JSON-lähde<textarea id=\"openingImportJson\" rows=\"6\"></textarea></label><label>Odotettu SHA-256 (valinnainen)<input id=\"openingJsonHash\" maxlength=\"64\"></label></div><div id=\"openingCsvFields\" hidden><label>CSV-erotin<select id=\"openingDelimiter\"><option value=\";\">Puolipiste (;)</option><option value=\",\">Pilkku (,)</option></select></label><label>TESTI-avausmetatiedot JSON<textarea id=\"openingMetadataJson\" rows=\"4\"></textarea></label><label>TESTI-avaustase CSV<textarea id=\"openingTrialCsv\" rows=\"4\" placeholder=\"account_code;debit_cents;credit_cents\"></textarea></label><label>TESTI-avoimet erät CSV<textarea id=\"openingItemsCsv\" rows=\"4\" placeholder=\"item_key;kind;counterparty_key;document_number;document_date;performance_date;source_sha256;source_invoice_id;original_gross_cents;original_vat_cents;open_gross_cents;open_vat_cents;prior_tax_period;prior_tax_treatment;tax_evidence_id;tax_evidence_sha256;currency;domestic;ordinary;tax_code;vat_bps;fully_deductible\"></textarea></label><label>TESTI-pankkisaldot CSV<textarea id=\"openingBanksCsv\" rows=\"4\" placeholder=\"external_account_key;statement_balance_cents;evidence_id;evidence_sha256\"></textarea></label><label>Odotetut SHA-256-tiivisteet JSON (valinnainen)<textarea id=\"openingCsvHashes\" rows=\"3\"></textarea></label></div><button id=\"previewOpeningImport\">Esikatsele TESTI-tuonti (vain luku)</button><div id=\"openingImportResult\" aria-live=\"polite\"></div><div id=\"openingImportApproval\" hidden><label>Tarkastuksen perustelu<input id=\"openingImportReason\" maxlength=\"500\"></label><button id=\"recordOpeningImport\">Tallenna tarkastettu TESTI-avausrekisteri</button><p class=\"notice\">Erillinen hyväksyntä tallentaa vain tarkastetun synteettisen lähdepaketin; varsinainen avaustosite hyväksytään erikseen.</p></div></div><div id=\"bankImportFields\" hidden><h3>TESTI · Tiliotteen esikatselu</h3><p class=\"notice\">Vain synteettinen CSV tai CAMT.053 -testiteksti. Ei pankkiyhteyttä, tallennusta, maksua tai kirjanpitokirjausta.</p><label>Muoto<select id=\"bankImportFormat\"><option value=\"CSV\">CSV</option><option value=\"CAMT053\">CAMT.053 XML</option></select></label><div id=\"bankCsvMeta\"><div class=\"grid\"><label>CSV-erotin<select id=\"bankDelimiter\"><option value=\";\">Puolipiste (;)</option><option value=\",\">Pilkku (,)</option></select></label><label>TESTI-tiliote<input id=\"bankStatementId\" placeholder=\"SYNTHETIC-…\"></label><label>TESTI-pankkitili<input id=\"bankStatementAccount\" placeholder=\"SYNTHETIC-…\"></label><label>Alkupäivä<input id=\"bankStatementStart\" type=\"date\"></label><label>Loppupäivä<input id=\"bankStatementEnd\" type=\"date\"></label><label>Avaussaldo senteissä<input id=\"bankStatementOpening\" inputmode=\"numeric\"></label><label>Loppusaldo senteissä<input id=\"bankStatementClosing\" inputmode=\"numeric\"></label></div><p class=\"notice\">CSV-sarakkeet: external_transaction_id, booking_date, value_date, amount_cents, reference, booking_status, reversal_indicator.</p></div><label>Synteettinen tilioteteksti<textarea id=\"bankStatementText\" rows=\"6\" placeholder=\"external_transaction_id;booking_date;value_date;amount_cents;reference;booking_status;reversal_indicator\"></textarea></label><label>Odotettu SHA-256 (valinnainen)<input id=\"bankStatementHash\" maxlength=\"64\"></label><button id=\"previewBankImport\">Esikatsele TESTI-tiliote (vain luku)</button><div id=\"bankImportResult\" aria-live=\"polite\"></div></div></div><div id=\"openingDetails\" hidden><h3>TESTI · Tarkastettu lähde ja avaustosite</h3><div id=\"openingEvidence\"></div><div id=\"openingTrial\" class=\"tablewrap\"></div><p id=\"openingTotals\"></p><h3>Vanhan kauden avoimet erät</h3><div id=\"openingItems\" class=\"tablewrap\"></div><h3>Pankin avaussaldot ja aiemmat ALV-kontrollit</h3><div id=\"openingBanks\" class=\"tablewrap\"></div><div id=\"openingTaxControls\" class=\"tablewrap\"></div><div id=\"openingApproveFields\" hidden><label>Tarkastuksen perustelu<input id=\"openingApprovalReason\" maxlength=\"500\"></label><button id=\"approveOpening\">Hyväksy TESTI-avaustosite</button></div><h3>Vanhojen erien TESTI-suoritusten ehdotukset</h3><p class=\"notice\">Suoritusten ALV-vaikutus on nolla, koska vanha ALV on jo ilmoitettu tai vähennetty. Kirjaa vain palvelimen vahvistamassa järjestyksessä.</p><div id=\"openingSettlementRows\" class=\"tablewrap\"></div><div id=\"openingSettlementApproval\" hidden><p id=\"openingSettlementSelected\"></p><label>Tarkastuksen perustelu<input id=\"openingSettlementReason\" maxlength=\"500\"></label><button id=\"approveOpeningSettlement\">Hyväksy TESTI-suoritus</button></div></div></div></section><section id=\"cashReviewSection\"><h2>ALV-kuukausitäsmäytys ja käyttöönottovalmius</h2><p class=\"notice\">Myyntien ja ostojen maksuperusteisen ALV:n täsmäytys. Tämä ei ole virallinen ALV-ilmoitus eikä koko yrityksen kirjanpito. Tuotannossa näytetään vain tarkistettava valmius, ei TESTI-lukuja.</p><button id=\"openCashReview\" class=\"secondary\">Avaa ALV-täsmäytys ja valmius</button><p id=\"cashReviewStatus\" role=\"status\" aria-live=\"polite\">Valitse tarkistus nähdäksesi palvelimen vahvistaman tilan.</p><div id=\"cashPreflight\" hidden><h3>Tuotannon käyttöönottovalmius · vain luku</h3><div id=\"cashPreflightTurnover\"></div><p id=\"cashPreflightEvidence\" class=\"notice\"></p><div id=\"cashPreflightGates\" class=\"tablewrap\"></div><h3>Käyttöönoton esteet</h3><ul id=\"cashPreflightBlockers\"></ul></div><div id=\"cashMonthlyTest\" hidden><h3>TESTI · Kuukausitäsmäytys ja aiempien kuukausien tarkistus</h3><p class=\"notice\">Vain synteettisistä hyväksytyistä tapahtumista muodostetut luvut. Valitse kuukausi. Tarkastus ei lukitse kautta; vaadittujen kausien lukitus tarkistetaan palvelimella. Ei tuotantokirjausta eikä ilmoituksen lähetystä.</p><label>ALV-kuukausi<input id=\"cashMonth\" type=\"month\"></label><button id=\"loadCashMonth\">Hae TESTI-kuukauden täsmäytys</button><div id=\"cashMonthReport\" hidden><p id=\"cashMonthCompleteness\" role=\"status\" aria-live=\"polite\"></p><div id=\"cashMonthAmounts\" class=\"tablewrap\"></div><h3>Odottava ALV</h3><div id=\"cashMonthDeferred\" class=\"tablewrap\"></div><div id=\"cashMonthTurnover\"></div><h3>Pankin täsmäytys ja kirjaukset</h3><div id=\"cashMonthBank\"></div><div id=\"cashMonthOpening\"></div><h3>Kausien lukitus</h3><div id=\"cashMonthLocks\" class=\"tablewrap\"></div><h3>Ratkaistavat esteet</h3><p id=\"cashMonthBlockerCount\"></p><div id=\"cashMonthBlockers\" class=\"tablewrap\"></div><ul id=\"cashMonthWarnings\"></ul><h3>Kuukauden tarkastushistoria</h3><p id=\"cashMonthHistory\" role=\"status\"></p><div id=\"cashMonthApproval\" hidden><label>Tarkastuksen perustelu<input id=\"cashMonthReason\" maxlength=\"500\"></label><button id=\"reviewCashMonth\">Vahvista TESTI-kuukauden tarkastus</button></div></div></div></section><section id=\"journalSection\"><h2>Päiväkirja ja pääkirja · Myynnin kirjaukset</h2><p class=\"notice\">Vain hyväksytyt myynnin kirjaukset. Ei yrityksen koko pääkirja, liikevaihto eikä virallinen ALV-ilmoitus. Myynnin ALV ja veroton myynti esitetään erikseen.</p><button id=\"openJournal\" class=\"secondary\">Avaa päiväkirja ja pääkirja</button><p id=\"journalBasis\" class=\"notice\" role=\"status\"></p><div id=\"journalFields\" hidden><div class=\"grid\"><label>Kirjanpitokausi<select id=\"journalPeriod\"></select></label><label>ALV-kuukausi<select id=\"journalVatPeriod\"></select></label></div><button id=\"refreshJournal\">Päivitä kirjaukset</button><div id=\"journalSummary\" aria-live=\"polite\"></div><h3>Päiväkirja</h3><div id=\"journalRows\" class=\"tablewrap\"></div><button id=\"moreJournal\" class=\"secondary\" hidden>Lisää kirjauksia</button><h3>Pääkirja tileittäin</h3><label>Valitse tili<select id=\"ledgerAccount\"></select></label><div id=\"ledgerRows\" class=\"tablewrap\"></div></div></section></div>";
function mount(scope,billingClient,onSalesTab){
scope.innerHTML=markup;

'use strict';
const $=id=>scope.querySelector('#'+id),keys=['name','tax_id','address','postal_code','city'];
let current=null,previewVersion=null,busy=false,cursor=null,unsaved=false,creditPlan=null,creditSource=null,accountingConfig=null,accountingOpen=false,salesProposal=null,journalRows=[],journalCursor=null,journalQuery=null,cashEventProposal=null,purchaseConfig=null,purchaseRows=[],purchaseCursor=null,purchaseProposal=null,purchaseEvents=[];
const money=x=>(x/100).toLocaleString('fi-FI',{style:'currency',currency:'EUR'});
function tell(msg){$('message').textContent=msg;}
async function call(method,params){const r=await billingClient.call(method,params);if(!r.ok)throw Error(r.error.message+' ('+r.error.code+')');return r.data;}
function ui(){
  const state=current?.invoice?.state;
  const credit=current?.invoice?.kind==='CREDIT';
  $('create').hidden=!!current;$('save').hidden=state!=='DRAFT'||credit;$('preview').hidden=state!=='DRAFT';
  $('credit').hidden=state!=='ISSUED'||credit;$('abandon').hidden=state!=='DRAFT';
  $('creditForm').hidden=!creditPlan;$('accounting').hidden=state!=='ISSUED';$('accountingForm').hidden=!accountingOpen;$('approvalFields').hidden=!salesProposal;
  $('issue').hidden=state!=='ISSUING'&&(state!=='DRAFT'||previewVersion!==current?.version);$('issue').textContent=state==='ISSUING'?'Jatka TEST-vahvistusta':credit?'Vahvista TEST-hyvityslasku':'Vahvista TEST-lasku';
  $('archive').hidden=true;$('accounts').disabled=!!current||busy;
  [...scope.querySelectorAll('button')].forEach(b=>b.disabled=busy);
  $('approvalFields').hidden=!salesProposal||accountingConfig?.enabled!==true||accountingConfig?.basis!=='INVOICE';$('approveSales').disabled=busy||!salesProposal||accountingConfig?.enabled!==true||accountingConfig?.basis!=='INVOICE';$('approveCashEvent').disabled=busy||!cashEventProposal||!cashEventPostingAllowed(accountingConfig);$('cashEventApproval').hidden=!cashEventProposal||!cashEventPostingAllowed(accountingConfig);
  [...scope.querySelectorAll('#accountingFields input,#accountingFields select,#journalFields select')].forEach(el=>el.disabled=busy);
  $('purchaseApprove').disabled=busy||!purchaseProposal||!purchaseTestAllowed(purchaseConfig);$('purchaseApproval').hidden=!purchaseProposal||!purchaseTestAllowed(purchaseConfig);
  [...$('purchaseSection').querySelectorAll('input,select')].forEach(el=>el.disabled=busy);
  [...$('purchaseIntakeSection').querySelectorAll('input,select')].forEach(el=>el.disabled=busy);
  $('cashMonthApproval').hidden=!monthlyCanReview();$('reviewCashMonth').disabled=busy||!monthlyCanReview();
  [...$('cashReviewSection').querySelectorAll('input,select')].forEach(el=>el.disabled=busy);
  $('openingImportApproval').hidden=!openingImportCanRecord();$('recordOpeningImport').disabled=busy||!openingImportCanRecord();
  $('openingApproveFields').hidden=!openingCanApprove();$('approveOpening').disabled=busy||!openingCanApprove();$('openingSettlementApproval').hidden=!openingCanApproveSettlement();$('approveOpeningSettlement').disabled=busy||!openingCanApproveSettlement();
  [...$('openingSection').querySelectorAll('input,select,textarea')].forEach(el=>el.disabled=busy);
  const readonly=!!current&&(state!=='DRAFT'||credit);
  [...scope.querySelectorAll('#buyer input,#rows input,#rows button,#service_from,#service_through,#due_date,#order_ref,#add')].forEach(el=>el.disabled=readonly||busy);
  for(const el of $('buyer').querySelectorAll('input'))el.readOnly=true;
  suppressWrites();
}
function job(fn){return async()=>{if(busy)return;busy=true;ui();tell('');try{await fn();}catch(e){tell(e.message||'Toiminto epäonnistui.');}finally{busy=false;ui();}};}
function showSummary(d){
  $('summary').replaceChildren();const a=document.createElement('p');a.className='amount';a.textContent='Yhteensä '+money(d.totals.gross_cents);
  const b=document.createElement('p');b.textContent='Veroton '+money(d.totals.net_cents)+' | ALV '+money(d.totals.vat_cents);
  const c=document.createElement('p');c.textContent=[d.invoice.invoice_number,d.invoice.state,d.invoice.reference?'Viite '+d.invoice.reference:'',d.invoice.issue_date?'Laskupäivä '+d.invoice.issue_date:''].filter(Boolean).join(' · ');
  $('summary').append(a,b,c);if(d.invoice.kind==='CREDIT'&&creditSource){const p=document.createElement('p');p.textContent='Hyvitys laskuun '+creditSource.number+' · '+creditSource.reason;$('summary').append(p);}
}
function row(r={}){
  const box=document.createElement('div');box.className='line';
  const fields=[['description','Selite','text',r.description||'TEST-Palvelu'],['quantity_milli','Määrä','number',r.quantity_milli==null?1:r.quantity_milli/1000],['unit','Yksikkö','text',r.unit||'kpl'],['unit_net_cents','€/yks.','number',r.unit_net_cents==null?'':r.unit_net_cents/100]];
  for(const [key,label,type,value] of fields){const l=document.createElement('label'),input=document.createElement('input');l.textContent=label;input.type=type;input.dataset.field=key;input.value=value;if(type==='number'){input.min='0';input.step=key==='quantity_milli'?'0.001':'0.01';}l.append(input);box.append(l);}
  const x=document.createElement('button');x.type='button';x.className='secondary';x.textContent='Poista';x.addEventListener('click',()=>{box.remove();dirty();});box.append(x);$('rows').append(box);ui();
}
function rows(){return [...$('rows').children].map(el=>{
  const get=k=>el.querySelector('[data-field='+k+']').value;
  const quantity=get('quantity_milli'),price=get('unit_net_cents');
  if(!/^\d+(?:\.\d{1,3})?$/.test(quantity)||!/^\d+(?:\.\d{1,2})?$/.test(price))throw Error('Tarkista määrä ja veroton yksikköhinta.');
  return {description:get('description').trim(),quantity_milli:Math.round(Number(quantity)*1000),unit:get('unit').trim(),unit_net_cents:Math.round(Number(price)*100),discount_bps:0,vat_bps:2550,tax_code:'FI_STANDARD'};
});}
function buyer(p){for(const k of keys)$(k).value=p?.[k]||'';}
function fill(d){
  const same=current?.invoice?.invoice_id===d.invoice.invoice_id;
  if(!same)creditSource=null;
  current=d;creditPlan=null;previewVersion=null;unsaved=false;clearAccounting();buyer(d.invoice.buyer_snapshot_json);$('accounts').replaceChildren(new Option(d.invoice.buyer_snapshot_json?.name||d.invoice.account_id,d.invoice.account_id));$('accounts').value=d.invoice.account_id;
  $('rows').replaceChildren();d.rows.forEach(row);for(const k of ['service_from','service_through','due_date','order_ref'])$(k).value=d.invoice[k]||'';
  showSummary(d);$('pdf').hidden=true;$('pdf').removeAttribute('href');
  const ar=d.dispatches?.find(x=>x.archive_id);if(false&&ar)showPdf(ar.archive_id);ui();
}
function showPdf(id){return; /* PDF-arkisto ja lähetys eivät kuulu TEST-väylään. */if(!/^[A-Za-z0-9_-]+$/.test(id))throw Error('Arkistotunniste ei kelpaa');$('pdf').href='https://drive.google.com/file/d/'+id+'/view';$('pdf').hidden=false;}
function dirty(){previewVersion=null;unsaved=true;ui();}
function patch(){return {buyer_snapshot_json:{...Object.fromEntries(keys.map(k=>[k,$(k).value.trim()])),country:'FI'},service_from:$('service_from').value||null,service_through:$('service_through').value||null,due_date:$('due_date').value||null,order_ref:$('order_ref').value.trim()||null};}
async function refresh(append=false){
  const data=await call('invoices.list',{limit:30,cursor:append?cursor:null});
  if(!append)$('list').replaceChildren();
  data.items.forEach(i=>{const b=document.createElement('button');b.className='secondary';b.textContent=[i.kind==='CREDIT'?'Hyvityslasku':null,i.invoice_number||'Luonnos',i.account_name,i.state,money(i.gross_cents)].filter(Boolean).join(' · ');b.addEventListener('click',job(async()=>{if(unsaved&&!confirm('Hylätäänkö tallentamattomat muutokset?'))return;await openInvoice(i.invoice_id);}));$('list').append(b);});
  cursor=data.next_cursor;$('more').hidden=!cursor;
}
function reset(){creditPlan=null;creditSource=null;current=null;clearAccounting();previewVersion=null;unsaved=false;$('accounts').replaceChildren(new Option('Ei valittuna',''));buyer(null);$('rows').replaceChildren();row();for(const k of ['service_from','service_through','due_date','order_ref'])$(k).value='';$('summary').replaceChildren();$('pdf').hidden=true;$('pdf').removeAttribute('href');ui();}

$('find').onclick=job(async()=>{if(current)throw Error('Valitse ensin Uusi lasku.');const d=await call('accounts.search',{query:$('search').value.trim()});$('accounts').replaceChildren(new Option('Valitse asiakas',''),...d.items.map(a=>new Option(a.name+' · '+a.tax_id,a.account_id)));tell(d.items.length?'Valitse asiakas.':'Ei osumia.');});
$('accounts').onchange=job(async()=>{if(!$('accounts').value){buyer(null);return;}const a=await call('accounts.get',{account_id:$('accounts').value});buyer({name:a.juridinen_yhtio||a.yritys_nimi,tax_id:a.y_tunnus,address:a.osoite,postal_code:a.postinumero,city:a.kaupunki});});
$('add').onclick=()=>{row();dirty();};scope.addEventListener('input',e=>{if(e.target.id!=='search'&&!$('creditForm').contains(e.target)&&!$('accountingForm').contains(e.target)&&!$('journalSection').contains(e.target)&&!$('purchaseSection').contains(e.target)&&!$('purchaseIntakeSection').contains(e.target)&&!$('cashReviewSection').contains(e.target)&&!$('openingSection').contains(e.target))dirty();});
$('create').onclick=job(async()=>{const account=$('accounts').value;if(!account)throw Error('Valitse CRM-asiakas.');const saved=patch(),draft=await call('invoices.createDraft',{account_id:account,currency:'EUR',rows:rows()});fill(draft);buyer(saved.buyer_snapshot_json);for(const k of ['service_from','service_through','due_date','order_ref'])if(saved[k])$(k).value=saved[k];unsaved=true;tell('Luonnos luotu. Täydennä tiedot ja tallenna luonnos.');await refresh();});
$('save').onclick=job(async()=>{fill(await call('invoices.updateDraft',{invoice_id:current.invoice.invoice_id,expected_version:current.version,patch:patch(),rows:rows()}));tell('Luonnos tallennettu.');});
$('preview').onclick=job(async()=>{if(unsaved)throw Error('Tallenna muutokset ensin.');const p=await call('invoices.preview',{invoice_id:current.invoice.invoice_id,expected_version:current.version});fill(p.snapshot);if(p.validation?.length){tell(p.validation.map(x=>x.message).join('\n'));return;}previewVersion=current.version;tell('Tarkista tallennettu ostaja, laskurivit, päivämäärät ja summa ennen vahvistamista.');});
$('issue').onclick=job(async()=>{const continuing=current.invoice.state==='ISSUING';if(!continuing&&previewVersion!==current.version)throw Error('Esikatsele ensin.');if(!confirm('Vahvistetaanko synteettinen TEST-'+(current.invoice.kind==='CREDIT'?'hyvityslasku ':'lasku ')+money(current.totals.gross_cents)+'? Laskunumero varataan ja sisältö lukitaan.'))return;fill(await call('invoices.issue',{invoice_id:current.invoice.invoice_id,expected_version:continuing?current.version-1:current.version}));tell('Synteettinen TEST-lasku vahvistettu. Ei oikeaa laskua, PDF-arkistoa tai lähetystä.');await refresh();});
// The server enforces original-row ceilings atomically again on create and issue.
function creditRemaining(original,prior){
  const active=prior.filter(x=>['ISSUED','ISSUING'].includes(x.invoice.state));
  const fields=['net_cents','vat_cents','gross_cents'];
  return original.rows.map(row=>{
    const remaining={};for(const k of fields)remaining[k]=row[k]+active.flatMap(x=>x.rows).filter(r=>r.original_row_id===row.row_id).reduce((a,r)=>a+r[k],0);
    // A one-unit amount may round VAT differently from the preceding credits.
    // The safe upper bound never exceeds the remaining net, VAT or gross.
    const vat=n=>Math.floor((n*row.vat_bps+5000)/10000);
    let lo=0,hi=Math.min(1000000000,Math.max(0,remaining.net_cents));
    while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(vat(mid)<=remaining.vat_cents&&mid+vat(mid)<=remaining.gross_cents)lo=mid;else hi=mid-1;}
    const uncredited=fields.every(k=>remaining[k]===row[k]);
    return {row,remaining,max:uncredited?row.net_cents:lo,uncredited};
  });
}
function creditPayload(plan,values){
  const out=[];
  for(let i=0;i<plan.length;i++){
    const p=plan[i],v=values[i];
    if(v===''||v==='0')continue;
    if(!/^\d+(?:\.\d{1,2})?$/.test(v))throw Error('Tarkista hyvityksen veroton summa.');
    const n=Math.round(Number(v)*100);
    if(!Number.isSafeInteger(n)||n<0||n>p.max||n>1000000000&&!(p.uncredited&&n===p.row.net_cents))throw Error('Hyvitys ylittää jäljellä olevan summan.');
    if(!n)continue;
    const r=p.row;
    if(p.uncredited&&n===r.net_cents)out.push({original_row_id:r.row_id,quantity_milli:r.quantity_milli,unit_net_cents:r.unit_net_cents,discount_bps:r.discount_bps||0});
    else out.push({original_row_id:r.row_id,quantity_milli:1000,unit_net_cents:n,discount_bps:0});
  }
  if(!out.length)throw Error('Valitse vähintään yksi hyvitettävä summa.');
  return out;
}
async function openInvoice(id){
  const d=await call('invoices.get',{invoice_id:id});
  if(d.invoice.kind==='CREDIT'){
    const link=d.credit_links?.find(c=>c.credit_invoice_id===id);
    const original=link?await call('invoices.get',{invoice_id:link.original_invoice_id}):null;
    fill(d);if(original){creditSource={number:original.invoice.invoice_number,reason:link.reason};showSummary(d);}
  }else fill(d);
}
$('credit').onclick=job(async()=>{
  const original=await call('invoices.get',{invoice_id:current.invoice.invoice_id});
  if(original.invoice.state!=='ISSUED'||original.invoice.kind!=='INVOICE')throw Error('Valitse vahvistettu alkuperäinen lasku.');
  const prior=[];for(const link of original.credit_links||[]){if(link.original_invoice_id===original.invoice.invoice_id)prior.push(await call('invoices.get',{invoice_id:link.credit_invoice_id}));}
  creditPlan={original,rows:creditRemaining(original,prior)};
  $('creditOriginal').textContent='Alkuperäinen lasku '+original.invoice.invoice_number;
  $('creditReason').value='TEST-Hyvitys';$('creditRows').replaceChildren();
  for(const p of creditPlan.rows){const label=document.createElement('label'),input=document.createElement('input');label.textContent=p.row.description+' · jäljellä '+money(p.remaining.net_cents)+' + ALV '+money(p.remaining.vat_cents);input.type='number';input.min='0';input.max=(p.max/100).toFixed(2);input.step='0.01';input.value=input.max;input.dataset.creditAmount='true';label.append(input);$('creditRows').append(label);}
  const rounded=creditPlan.rows.some(p=>!p.uncredited&&(p.max<p.remaining.net_cents||Math.floor((p.max*p.row.vat_bps+5000)/10000)!==p.remaining.vat_cents));
  tell(rounded?'Aiemmista osahyvityksistä jää senttipyöristysero. Enimmäishyvitys on rajattu turvallisesti.':'Tarkista hyvitysrivit ja syy. Oletusarvo hyvittää jäljellä olevat summat.');
});
$('cancelCredit').onclick=()=>{creditPlan=null;ui();tell('');};
$('createCredit').onclick=job(async()=>{
  if(!creditPlan)throw Error('Valitse hyvityslaskun alkuperäinen lasku.');
  const reason=$('creditReason').value.trim();if(!reason)throw Error('Anna hyvityksen syy.');
  const rows=creditPayload(creditPlan.rows,[...$('creditRows').querySelectorAll('input')].map(e=>e.value));
  if(!confirm('Luodaanko erillinen hyvitysluonnos? Alkuperäinen lasku säilyy muuttumattomana.'))return;
  const number=creditPlan.original.invoice.invoice_number;
  const d=await call('invoices.creditDraft',{original_invoice_id:creditPlan.original.invoice.invoice_id,reason,rows});
  fill(d);creditSource={number,reason};showSummary(d);tell('Hyvitysluonnos luotu. Esikatsele ja vahvista erillisenä laskuna.');await refresh();
});
$('abandon').onclick=job(async()=>{
  if(current?.invoice.state!=='DRAFT')throw Error('Vain luonnos voidaan hylätä.');
  const reason=prompt('Hylkäyksen syy (luonnos säilyy historiassa, eikä numeroa varata):','TEST-Tarpeeton luonnos');
  if(reason===null)return;
  if(!reason.trim())throw Error('Anna hylkäyksen syy.');
  if(!confirm('Hylätäänkö luonnos pysyvästi? Tätä ei voi perua.'))return;
  fill(await call('invoices.abandonDraft',{invoice_id:current.invoice.invoice_id,expected_version:current.version,reason:reason.trim()}));tell('Luonnos hylätty. Historia säilyy.');await refresh();
});
function clearAccounting(){
  accountingOpen=false;salesProposal=null;$('salesProposalResult').replaceChildren();$('reviewReason').value='';$('accountingFields').hidden=true;$('cashVatReview').hidden=true;$('cashVatTestFields').hidden=true;$('cashEventPosting').hidden=true;clearCashEventProposals();$('cashVatAmounts').replaceChildren();$('cashVatBlockers').replaceChildren();$('cashEligibility').replaceChildren();$('cashVatPeriods').replaceChildren();$('cashVatEvents').replaceChildren();$('cashVatEventsStatus').textContent='';$('accountingStatus').textContent='';
}
function invalidateProposal(){salesProposal=null;$('salesProposalResult').replaceChildren();$('reviewReason').value='';ui();}
const roleName=role=>({receivables:'Myyntisaamiset',sales_income:'Veroton myynti',output_vat:'Myynnin ALV',deferred_output_vat:'Jaksottamaton / odottava myynnin ALV',bank_clearing:'Pankin selvitystili (ei pankkisaldo)',bank:'Pankkitili'}[role]||role||'');
const reviewName=reason=>({CHECK_RECOGNITION_AND_VAT_PERIOD:'Tarkista suoritusajankohta, kirjauspäivä ja ALV-kausi.',CHECK_ORIGINAL_POSTING_ACCOUNTS_AND_PERIOD:'Tarkista alkuperäisen laskun tilit ja kaudet.',CHECK_VAT_PERIOD:'Tarkista ALV-ajankohta ja -kuukausi.'}[reason]||reason);
function selectPeriods(el,periods,date,openOnly=false){
  el.replaceChildren(new Option('Valitse kausi',''));
  for(const p of periods||[]){const o=new Option(p.period_id+' · '+p.starts_on+' – '+p.ends_before+' (asti, ei sis.)'+(p.status==='LOCKED'?' · Lukittu':''),p.period_id);o.disabled=openOnly&&p.status!=='OPEN';el.append(o);}
  const match=(periods||[]).find(p=>date>=p.starts_on&&date<p.ends_before&&(!openOnly||p.status==='OPEN'));
  if(match)el.value=match.period_id;
}
function table(container,headers,rows,numeric=[]){
  container.replaceChildren();if(!rows.length){container.textContent='Ei kirjauksia valitulla rajauksella.';return;}
  const t=document.createElement('table'),h=document.createElement('thead'),hr=document.createElement('tr'),body=document.createElement('tbody');
  for(const [i,title] of headers.entries()){const th=document.createElement('th');th.textContent=title;if(numeric.includes(i))th.className='num';hr.append(th);}h.append(hr);t.append(h,body);
  for(const cells of rows){const tr=document.createElement('tr');for(const [i,value] of cells.entries()){const td=document.createElement('td');if(numeric.includes(i))td.className='num';if(typeof value==='object'&&value!==null)td.append(value);else td.textContent=value??'';tr.append(td);}body.append(tr);}container.append(t);
}
function invoiceButton(id,number){
  const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=number||'Avaa lasku';b.addEventListener('click',job(async()=>{if(unsaved&&!confirm('Hylätäänkö tallentamattomat muutokset?'))return;await openInvoice(id);onSalesTab();$('summary').scrollIntoView?.({behavior:'smooth'});}));
  return b;
}
function proposalTable(p){
  const out=$('salesProposalResult');out.replaceChildren();const desc=document.createElement('p');desc.textContent='Lasku '+p.source.invoice_number+(p.source.original_invoice?' · Oikaisu laskuun '+p.source.original_invoice.invoice_number:'')+' · Kirjauspäivä '+p.accounting_date+' · ALV-päivä '+p.vat_date+' ('+p.vat_period_id+')';
  const lines=document.createElement('div');lines.className='tablewrap';
  table(lines,['Tili','Selite','Debet','Kredit'],p.lines.map(l=>[l.account_code,roleName(l.role),money(l.debit_cents),money(l.credit_cents)]),[2,3]);
  const total=document.createElement('p');total.textContent='Debet yhteensä '+money(p.total_debit_cents)+' | Kredit yhteensä '+money(p.total_credit_cents)+' · Täsmää.';
  const reasons=document.createElement('p');reasons.className='notice';reasons.textContent=(p.review_reasons||[]).map(reviewName).join(' ');
  out.append(desc,lines,total,reasons);
}
const cashBlockerLabel=code=>({AP_PAYMENT_FLOW:'Ostolaskut ja ostojen maksutapahtumat',BANK_ALLOCATION_FLOW:'Pankkitapahtumat ja maksujen kohdistukset',CUTOVER_REGISTER:'Siirtymärekisteri ja avoimet saamiset/velat',ELIGIBILITY_VERIFICATION:'Maksuperusteen soveltuvuuden ja valitun käytännön vahvistus'}[code]||code);
function cashEligibilityText(status){
  if(!status||status.verified!==true||!Number.isSafeInteger(status.statutory_calendar_turnover_cents))return 'Toteutunut kalenterivuoden liikevaihto ja soveltuvuus: tarkistamatta.';
  const amount=money(status.statutory_calendar_turnover_cents),limit=Number.isSafeInteger(status.threshold_cents)?money(status.threshold_cents):'ei vahvistettu',warning=Number.isSafeInteger(status.warning_threshold_cents)?money(status.warning_threshold_cents):'ei vahvistettu';
  const msg={BELOW_WARNING:'Toistaiseksi alle varoitusrajan.',NEAR_LIMIT_REVIEW:'Lähestyy rajaa; tarkista menettely.',LIMIT_EXCEEDED_REVIEW:'Raja ylittynyt; menettely vaatii tarkistuksen.'}[status.status]||'Soveltuvuus vaatii tarkistuksen.';
  return 'Varmennettu kalenterivuosi '+status.calendar_year+': '+amount+' · Varoitusraja '+warning+' · Liikevaihtoraja '+limit+'. '+msg;
}
async function renderCashVat(cfg){
  $('cashVatReview').hidden=false;$('cashEligibility').textContent=cashEligibilityText(cfg.cash_eligibility);$('cashVatPeriods').replaceChildren();
  $('accountingStatus').textContent='Valittu ALV-peruste: maksuperuste. '+(cfg.cash_activation_ready===true?'Tarkista hyväksytyt lähdetapahtumat.':'Käyttöönotto odottaa vielä vahvistamista.');
  const amounts=$('cashVatAmounts');amounts.replaceChildren();
  const a=document.createElement('p');a.textContent='Laskun ALV (ei ALV-ilmoituksen määrä): '+money(current.totals.vat_cents);
  const b=document.createElement('p');b.textContent='Odottava ALV: ei vielä varmennettua määrää · Kohdistettu / ilmoituskelpoinen ALV: ei vielä varmennettua määrää.';
  amounts.append(a,b);
  const list=$('cashVatBlockers');list.replaceChildren();
  for(const code of cfg.activation_blockers||[]){const li=document.createElement('li');li.textContent=cashBlockerLabel(code);list.append(li);}
  if(!(cfg.activation_blockers||[]).length){const li=document.createElement('li');li.textContent=cfg.cash_activation_ready===true?'Valmius vahvistettu palvelimella.':'Käyttöönottovalmiutta ei ole vahvistettu.';list.append(li);}
  $('cashVatEventsStatus').textContent='Maksujen kohdistukset eivät ole vielä tämän näkymän käytössä. Lähteen, viitteen, toteutuneen maksupäivän ja ALV-kuukauden tietoja ei arvata. Ei tapahtumien syöttöä tai hyväksyntää tässä vaiheessa.';
  $('cashVatTestFields').hidden=cfg.cash_preview_test_only!==true||current.invoice.kind!=='INVOICE';$('cashEventPosting').hidden=!cashEventPostingAllowed(cfg)||current.invoice.kind!=='INVOICE';clearCashEventProposals();
  if(current.invoice.kind==='CREDIT'){
    const detail=current.credit_links?current:await call('invoices.get',{invoice_id:current.invoice.invoice_id});
    const link=detail.credit_links?.find(c=>c.credit_invoice_id===current.invoice.invoice_id);
    if(link){amounts.append(invoiceButton(link.original_invoice_id,'Avaa alkuperäinen lasku ALV-tarkistukseen'));}
  }
  if(cfg.cash_preview_test_only===true&&current.invoice.kind==='INVOICE'){$('cashVatAsOf').value=[current.invoice.issue_date,new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Helsinki'})].filter(Boolean).sort().at(-1)||'';$('cashVatEventsStatus').textContent='TESTI · Vain synteettisten, tallennettujen tapahtumien lukutarkistus. Ei kirjauksia eikä ilmoituksia.';}
}
const cashEventLabel=type=>({ACCRUAL:'Myyntilaskun suoritekirjaus',PAYMENT:'Maksu',REVERSAL:'Maksun oikaisu',BAD_DEBT:'Luottotappio',RECOVERY:'Luottotappion takaisinmaksu',RECEIPT:'Suoritus',CREDIT:'Hyvitys',REFUND:'Maksun palautus',BACKSTOP:'Maksuperusteen aikaraja',CREDIT_LOSS:'Luottotappio',OPENING:'Avaussaldo'}[type]||type);
const cashWarningLabel=code=>({BOOKING_VALUE_DATE_REVIEW:'Maksun kirjaus- ja arvopäivä eroavat; tarkista.',CROSS_YEAR_ELIGIBILITY_REVIEW:'Tarkastus ulottuu toiseen kalenterivuoteen; tarkista soveltuvuus.'}[code]||code);
function cashTestPreviewAllowed(cfg){return cfg?.basis==='CASH'&&cfg.cash_preview_test_only===true;}
function cashTestPreviewMatches(p,invoiceId,asOf){return p?.test_only===true&&p.source_id===invoiceId&&p.as_of===asOf&&Array.isArray(p.events)&&['deferred_vat_cents','reportable_vat_cents','opening_reported_vat_cents'].every(k=>Number.isSafeInteger(p[k]))&&p.events.every(e=>Number.isSafeInteger(e.recognized_vat_delta_cents)&&Number.isSafeInteger(e.deferred_vat_after_cents));}
function cashEventPostingAllowed(cfg){return cashTestPreviewAllowed(cfg)&&cfg.cash_event_posting_test_only===true;}
function clearCashEventProposals(){
  cashEventProposal=null;$('cashEventRows').replaceChildren();$('cashTestJournal').replaceChildren();$('cashEventReason').value='';$('cashEventSelected').textContent='';$('cashEventApproval').hidden=true;
}
function cashEventBalanced(p){
  if(!p||p.test_only!==true||!Array.isArray(p.lines)||!p.source_key||!p.fingerprint||!p.accounting_date||(!p.lines.length&&p.entry_type!=='BACKSTOP'))return false;
  const valid=p.lines.every(l=>Number.isSafeInteger(l.debit_cents)&&l.debit_cents>=0&&Number.isSafeInteger(l.credit_cents)&&l.credit_cents>=0&&((l.debit_cents===0)!==(l.credit_cents===0))&&typeof l.account_code==='string');
  const d=p.lines.reduce((a,l)=>a+l.debit_cents,0),c=p.lines.reduce((a,l)=>a+l.credit_cents,0);
  return valid&&Number.isSafeInteger(d)&&Number.isSafeInteger(c)&&d===c&&d===p.total_debit_cents&&c===p.total_credit_cents;
}
function renderCashEventProposals(response,invoiceId,asOf){
  clearCashEventProposals();
  if(response?.test_only!==true||!Array.isArray(response.proposals)||response.proposals.some(p=>p.source_invoice_id!==invoiceId||p.accounting_date>asOf)||response.proposals.filter(p=>p.can_approve===true).length>1)throw Error('TESTI-kirjausten ehdotuksia ei voitu varmentaa.');
  const container=$('cashEventRows');
  if(!response.proposals.length){container.textContent='Ei ehdotuksia valitulla tarkastelupäivällä.';return;}
  for(const p of response.proposals){
    const card=document.createElement('div'),heading=document.createElement('h3'),small=document.createElement('p'),rows=document.createElement('div');
    heading.textContent=cashEventLabel(p.entry_type)||'Kirjaus';heading.textContent=heading.textContent+' · '+(p.status==='POSTED_TEST'?'TESTI · Kirjattu':p.status||'Tarkistettava');
    small.textContent='Lähde '+(p.event_id||p.source_key||'–')+' · Kirjauspäivä '+(p.accounting_date||'–')+' · ALV-kuukausi '+(p.vat_period_id||'–')+(p.review_required?' · Tarkastus vaaditaan':'');
    card.append(heading,small,rows);
    if(cashEventBalanced(p)){
      if(p.lines.length)table(rows,['Tili','Selite','Debet','Kredit'],p.lines.map(l=>[l.account_code||'–',roleName(l.role),money(l.debit_cents),money(l.credit_cents)]),[2,3]);else rows.textContent='Nollasummainen TESTI-aikarajamerkintä; ei rahavientiä.';
      const total=document.createElement('p');total.textContent='Debet ja kredit yhteensä '+money(p.total_debit_cents)+' · Täsmää.';card.append(total);
      const review=document.createElement('p');review.className='notice';review.textContent='Tarkista lähde, päivämäärä, tiliöinti ja ALV-oikaisun peruste.';card.append(review);
      // The service, not the browser, decides which event can be next.
      if(false /* TEST gateway: no accounting writes */){
        const b=document.createElement('button');b.className='secondary';b.textContent='Tarkista seuraava TESTI-kirjaus';
        b.addEventListener('click',()=>{cashEventProposal={proposal:p,invoiceId,asOf};$('cashEventSelected').textContent='Valittu '+p.entry_type+' · '+p.accounting_date+' · '+(p.event_id||p.source_key);$('cashEventReason').value='';ui();});
        card.append(b);
      }else if(p.status==='PROPOSED'){const why=document.createElement('p');why.className='notice';why.textContent='Tiliöintiehdotus nähtävissä. Hyväksyntä on lukittu tässä näkymässä.';card.append(why);}
    }else{rows.textContent='Ehdotuksen lähde, tasapaino tai tarkiste ei ole varmennettu.';}
    container.append(card);
  }
}
function renderCashTestJournal(j,invoiceId,asOf){
  const fields=['output_vat_cents','deferred_output_vat_cents','receivables_net_debit_cents','net_sales_cents','bank_clearing_net_debit_cents'];
  if(j?.test_only!==true||j.scope!=='POSTED_TEST_CASH_SALES_ONLY'||j.official_vat_return!==false||!Array.isArray(j.entries)||!Array.isArray(j.periods)||!fields.every(k=>Number.isSafeInteger(j[k]))||j.entries.some(e=>e.status!=='POSTED_TEST'||e.source_invoice_id!==invoiceId||e.accounting_date>asOf||!cashEventBalanced(e.proposal_json)))throw Error('TESTI-päiväkirjan lähde tai saldot eivät täsmää.');
  const out=$('cashTestJournal');out.replaceChildren();const h=document.createElement('h3');h.textContent='TESTI · Tallennetut myynnin kirjaukset';out.append(h);
  for(const [label,k] of [['Kirjattu myynnin ALV','output_vat_cents'],['Kirjattu odottava ALV','deferred_output_vat_cents'],['Myyntisaamisten nettorumma D−K','receivables_net_debit_cents'],['Veroton myynti','net_sales_cents'],['Pankin selvitystilin nettorumma D−K (ei pankkisaldo)','bank_clearing_net_debit_cents']]){
    const p=document.createElement('p');p.textContent=label+': '+money(j[k]);out.append(p);
  }
  const periods=document.createElement('div');periods.className='tablewrap';
  table(periods,['ALV-kuukausi','Tallennettu TESTI-ALV'],j.periods.map(p=>[p.period_id,money(p.output_vat_cents)]),[1]);
  const entries=document.createElement('div');entries.className='tablewrap';
  table(entries,['Päivä','Tapahtuma','Tili','Selite','Debet','Kredit'],j.entries.flatMap(e=>e.proposal_json.lines.length?e.proposal_json.lines.map(l=>[e.accounting_date,cashEventLabel(e.entry_type),l.account_code,roleName(l.role),money(l.debit_cents),money(l.credit_cents)]):[[e.accounting_date,cashEventLabel(e.entry_type),'–','Nollasummainen aikarajamerkintä',money(0),money(0)]]),[4,5]);out.append(periods,entries);
}
async function loadCashEventProposals(){
  if(!cashEventPostingAllowed(accountingConfig)||current?.invoice.kind!=='INVOICE'||current.invoice.state!=='ISSUED')throw Error('TESTI-kirjausehdotukset eivät ole käytössä.');
  const invoiceId=current.invoice.invoice_id,asOf=$('cashVatAsOf').value;if(!asOf)throw Error('Valitse TESTI-tarkastelupäivä.');
  clearCashEventProposals();const response=await call('accounting.cashVatEventProposals',{invoice_id:invoiceId,as_of:asOf});
  renderCashEventProposals(response,invoiceId,asOf);
  const journal=await call('accounting.cashVatTestJournal',{invoice_id:invoiceId,as_of:asOf});renderCashTestJournal(journal,invoiceId,asOf);
}
$('cashEventProposals').onclick=job(loadCashEventProposals);
$('approveCashEvent').onclick=job(async()=>{
  if(!cashEventPostingAllowed(accountingConfig)||!cashEventProposal)throw Error('TESTI-kirjaamisen hyväksyntä ei ole käytössä.');
  const {invoiceId,asOf,proposal:p}=cashEventProposal;
  if(current?.invoice.invoice_id!==invoiceId||$('cashVatAsOf').value!==asOf||!cashEventBalanced(p)||p.status!=='PROPOSED'||p.can_approve!==true)throw Error('Ehdotus on vanhentunut. Hae uudelleen.');
  const reason=$('cashEventReason').value.trim();if(!reason)throw Error('Anna TESTI-tarkastuksen perustelu.');
  if(!confirm('Hyväksytäänkö synteettinen TESTI-kirjaus? Tämä ei kirjaa tuotannon eikä virallisen ALV-ilmoituksen tietoja.'))return;
  const r=await call('accounting.approveCashVatEvent',{invoice_id:invoiceId,as_of:asOf,source_key:p.source_key,fingerprint:p.fingerprint,confirm_post:true,review_reason:reason});
  if(r?.journal?.status!=='POSTED_TEST'||r.journal.source_key!==p.source_key||r.journal.fingerprint!==p.fingerprint)throw Error('TESTI-kirjauksen tulosta ei voitu varmistaa. Tarkista kirjauslista.');
  clearCashEventProposals();tell(r.duplicate?'TESTI-kirjaus oli jo tallennettu.':'TESTI-kirjaus hyväksytty. Ei tuotantokirjausta.');
  await loadCashEventProposals();
});
$('cashVatAsOf').addEventListener('input',()=>{if(cashTestPreviewAllowed(accountingConfig)&&current?.invoice.kind==='INVOICE'){const asOf=$('cashVatAsOf').value;void renderCashVat(accountingConfig);$('cashVatAsOf').value=asOf;$('cashVatEvents').replaceChildren();$('cashVatEventsStatus').textContent='Tarkastelupäivä muuttui. Hae TESTI-tarkistus uudelleen.';}});
$('cashVatPreview').onclick=job(async()=>{
  if(!cashTestPreviewAllowed(accountingConfig)||current?.invoice.state!=='ISSUED'||current.invoice.kind!=='INVOICE')throw Error('Synteettinen ALV-tarkistus ei ole käytössä.');
  const asOf=$('cashVatAsOf').value,invoiceId=current.invoice.invoice_id;if(!asOf)throw Error('Valitse TESTI-tarkastelupäivä.');
  const p=await call('accounting.cashVatInvoicePreview',{invoice_id:invoiceId,as_of:asOf});
  if(!cashTestPreviewMatches(p,invoiceId,asOf))throw Error('TESTI-tarkistuksen lähde, päivämäärä tai määrät eivät täsmää.');
  const amount=$('cashVatAmounts');amount.replaceChildren();
  for(const label of ['TESTI · Lähde '+p.source_id+' · suorituspäivä '+(p.performance_date||'ei tiedossa')+' · aikaraja '+(p.backstop_date||'ei tiedossa'),'Aiemmin ilmoitettu ALV: '+money(p.opening_reported_vat_cents),'Odottava ALV: '+money(p.deferred_vat_cents),'Ilmoituskelpoinen ALV (kumulatiivinen TESTI-laskelma): '+money(p.reportable_vat_cents)]){const para=document.createElement('p');para.textContent=label;amount.append(para);}
  if(Array.isArray(p.periods))table($('cashVatPeriods'),['ALV-kuukausi','ALV-muutos / TESTI'],p.periods.map(m=>[m.period_id,money(m.recognized_vat_delta_cents)]),[1]);
  table($('cashVatEvents'),['Lähdetapahtuma','Viite','Tapahtumapäivä','ALV-kuukausi','ALV-muutos','Odottava ALV jälkeen','Tarkastus'],p.events.map(e=>[
    cashEventLabel(e.type)+' · '+(e.payment_id||e.source_id||e.event_id||'–')+(e.allocation_id?' · kohdistus '+e.allocation_id:''),
    e.reference||'–',e.date||'–',e.period_id||'–',money(e.recognized_vat_delta_cents),money(e.deferred_vat_after_cents),
    e.review_required?'Vaatii erillisen tarkastuksen':e.type==='BACKSTOP'?'Aikaraja; tarkista ennen ilmoittamista':'Laskennallinen TESTI-tulos'
  ]),[4,5]);
  $('cashVatEventsStatus').textContent='TESTI · Ei kirjauksia, ei virallista ALV-ilmoitusta. '+(p.warnings||[]).map(cashWarningLabel).join(' ');
});
$('accounting').onclick=job(async()=>{
  if(current?.invoice.state!=='ISSUED')throw Error('Valitse vahvistettu lasku.');
  clearAccounting();accountingOpen=true;$('accountingSource').textContent='Lasku '+current.invoice.invoice_number;
  accountingConfig=await call('accounting.journalConfig',{});
  if(accountingConfig.basis==='CASH'){await renderCashVat(accountingConfig);return;}
  if(accountingConfig.basis!=='INVOICE'){$('accountingStatus').textContent='ALV-peruste ei ole vahvistettu. Tiliöintiä ei voi jatkaa ennen valintaa ja tarkistusta.';return;}
  const hasPeriods=accountingConfig.periods?.length&&accountingConfig.vat_periods?.length;
  $('accountingFields').hidden=!hasPeriods;
  $('accountingStatus').textContent=accountingConfig.enabled?'Tarkista kirjauspäivä ja ALV-kuukausi ennen kirjausta.':hasPeriods?'Kirjauksen hyväksyminen ei ole vielä käytössä. Voit tarkistaa ehdotuksen.':'Kirjanpidon vahvistettu tilikartta tai kaudet puuttuvat.';
  if(!hasPeriods)return;
  $('accountingDate').value=current.invoice.issue_date||'';$('vatDate').value=current.invoice.issue_date||'';
  selectPeriods($('accountingPeriod'),accountingConfig.periods,$('accountingDate').value,true);selectPeriods($('vatPeriod'),accountingConfig.vat_periods,$('vatDate').value,true);
  $('accountingForm').scrollIntoView?.({behavior:'smooth'});
});
for(const [dateId,periodId,configKey] of [['accountingDate','accountingPeriod','periods'],['vatDate','vatPeriod','vat_periods']]){
  $(dateId).addEventListener('input',()=>{selectPeriods($(periodId),accountingConfig?.[configKey],$(dateId).value,true);invalidateProposal();});
  $(periodId).addEventListener('change',invalidateProposal);
}
function selectedProposal(){
  const p={invoice_id:current?.invoice.invoice_id,accounting_date:$('accountingDate').value,period_id:$('accountingPeriod').value,vat_date:$('vatDate').value,vat_period_id:$('vatPeriod').value};
  if(accountingConfig?.basis!=='INVOICE')throw Error('Laskuperusteinen ALV-päivän valinta ei ole käytössä.');
  if(!p.invoice_id||!p.accounting_date||!p.period_id||!p.vat_date||!p.vat_period_id)throw Error('Valitse kirjaus- ja ALV-päivä sekä avoimet kaudet.');
  return p;
}
$('salesProposal').onclick=job(async()=>{
  invalidateProposal();const q=selectedProposal(),p=await call('accounting.salesProposal',q);
  if(p.source?.invoice_id!==q.invoice_id||p.accounting_date!==q.accounting_date||p.period_id!==q.period_id||p.vat_date!==q.vat_date||p.vat_period_id!==q.vat_period_id||!p.fingerprint||p.total_debit_cents!==p.total_credit_cents||!p.lines?.length)throw Error('Tiliöintiehdotuksen lähde, päivät tai tasapaino ei täsmää.');
  const debit=p.lines.reduce((a,l)=>a+l.debit_cents,0),credit=p.lines.reduce((a,l)=>a+l.credit_cents,0);
  if(!Number.isSafeInteger(debit)||!Number.isSafeInteger(credit)||debit!==credit||debit!==p.total_debit_cents)throw Error('Tiliöintiehdotuksen debet ja kredit eivät täsmää.');
  salesProposal=p;proposalTable(p);tell('Tarkista ehdotus ja kaudet. Kirjaus ei ole vielä tehty.');
});
$('approveSales').onclick=job(async()=>{
  if(!salesProposal||accountingConfig?.enabled!==true||accountingConfig?.basis!=='INVOICE')throw Error('Kirjaamisen hyväksyntä ei ole käytössä; esikatsele ensin.');
  const reason=$('reviewReason').value.trim();if(!reason)throw Error('Anna tarkastuksen perustelu.');
  const q=selectedProposal(),p=salesProposal;
  if(p.source.invoice_id!==q.invoice_id||p.accounting_date!==q.accounting_date||p.period_id!==q.period_id||p.vat_date!==q.vat_date||p.vat_period_id!==q.vat_period_id)throw Error('Tiliöintiehdotus on vanhentunut. Esikatsele uudelleen.');
  if(!confirm('Hyväksytäänkö myynnin kirjaus päiväkirjaan? Lasku '+p.source.invoice_number+', debet ja kredit '+money(p.total_debit_cents)+'.'))return;
  const r=await call('accounting.approveSalesProposal',{...q,fingerprint:p.fingerprint,confirm_post:true,review_reason:reason});
  invalidateProposal();tell(r.duplicate?'Laskun kirjaus oli jo päiväkirjassa; uutta kirjausta ei tehty.':'Myynnin kirjaus hyväksytty päiväkirjaan.');
  $('accountingStatus').textContent=r.journal?.status==='POSTED_TEST'?'Testikirjaus hyväksytty.':'Kirjaus hyväksytty.';
  if(!$('journalFields').hidden&&journalQuery)await loadJournal();
});
function renderJournal(){
  const entries=[...journalRows].sort((a,b)=>a.accounting_date.localeCompare(b.accounting_date)||String(a.journal_id).localeCompare(String(b.journal_id)));
  const journal=entries.flatMap(e=>(e.proposal_json?.lines||[]).map(l=>[e.accounting_date,invoiceButton(e.source_invoice_id,(e.proposal_json?.source?.kind==='CREDIT'?'Hyvitys ':'')+(e.proposal_json?.source?.invoice_number||'')),e.proposal_json?.vat_period_id||e.vat_period_id||'–',l.account_code,roleName(l.role),money(l.debit_cents),money(l.credit_cents)]));
  table($('journalRows'),['Päivä','Lasku','ALV-kuukausi','Tili','Selite','Debet','Kredit'],journal,[5,6]);
  const previous=$('ledgerAccount').value,accounts=[...new Set(entries.flatMap(e=>(e.proposal_json?.lines||[]).map(l=>l.account_code)))].sort();
  $('ledgerAccount').replaceChildren(new Option('Valitse tili',''),...accounts.map(code=>new Option(code,code)));
  if(accounts.includes(previous))$('ledgerAccount').value=previous;else if(accounts.length)$('ledgerAccount').value=accounts[0];
  renderLedger();
}
function renderLedger(){
  const code=$('ledgerAccount').value,entries=[...journalRows].sort((a,b)=>a.accounting_date.localeCompare(b.accounting_date)||String(a.journal_id).localeCompare(String(b.journal_id)));
  let debit=0,credit=0;const rows=[];
  for(const e of entries)for(const l of e.proposal_json?.lines||[])if(l.account_code===code){debit+=l.debit_cents;credit+=l.credit_cents;rows.push([e.accounting_date,invoiceButton(e.source_invoice_id,(e.proposal_json?.source?.kind==='CREDIT'?'Hyvitys ':'')+(e.proposal_json?.source?.invoice_number||'')),roleName(l.role),money(l.debit_cents),money(l.credit_cents),money(debit-credit)]);}
  table($('ledgerRows'),['Päivä','Lasku','Selite','Debet','Kredit','Netto D−K, ladatut rivit'],rows,[3,4,5]);
}
$('ledgerAccount').addEventListener('change',renderLedger);
function journalSelection(){return {fiscal_year_id:accountingConfig?.fiscal_year_id,period_id:$('journalPeriod').value,vat_period_id:$('journalVatPeriod').value};}
async function loadJournal(append=false){
  const q=journalSelection();if(!q.fiscal_year_id||!q.period_id||!q.vat_period_id)throw Error('Valitse kirjanpitokausi ja ALV-kuukausi.');
  if(!append){journalRows=[];journalCursor=null;journalQuery=q;$('journalSummary').replaceChildren();renderJournal();$('moreJournal').hidden=true;}
  else if(JSON.stringify(q)!==JSON.stringify(journalQuery))throw Error('Kausi on muuttunut. Päivitä kirjaukset.');
  const result=await call('accounting.journalList',{fiscal_year_id:q.fiscal_year_id,period_id:q.period_id,...(append&&journalCursor?{cursor:journalCursor}:{}),limit:30});
  const seen=new Set(journalRows.map(e=>e.journal_id));for(const e of result.items||[])if(!seen.has(e.journal_id)){journalRows.push(e);seen.add(e.journal_id);}
  journalCursor=result.next_cursor;$('moreJournal').hidden=!journalCursor;renderJournal();
  const summary=await call('accounting.salesJournalSummary',q);
  const a=document.createElement('p'),b=document.createElement('p'),c=document.createElement('p');
  a.textContent='Veroton myynti ('+q.period_id+'): '+money(summary.net_sales_cents);b.textContent='Myynnin ALV ('+q.vat_period_id+'): '+money(summary.output_vat_cents);
  c.textContent='Myyntisaamisten nettorumma D−K: '+money(summary.receivables_net_debit_cents)+' · '+journalRows.length+' päiväkirjan kirjausta ladattu'+(journalCursor?' (lisää saatavilla).':'.');
  $('journalSummary').replaceChildren(a,b,c);
}
$('openJournal').onclick=job(async()=>{
  accountingConfig=await call('accounting.journalConfig',{});
  $('journalBasis').textContent=accountingConfig.basis==='CASH'?'Maksuperusteinen ALV: odottava vero ei ole ilmoituskelpoista veroa. Varmennettuja maksu- ja oikaisutapahtumia tarvitaan erikseen.':accountingConfig.basis==='INVOICE'?'Laskuperusteinen ALV.':'ALV-peruste ei ole vahvistettu.';
  if(accountingConfig.basis!=='INVOICE'){$('journalFields').hidden=true;$('journalSummary').replaceChildren();journalRows=[];journalCursor=null;journalQuery=null;renderJournal();return;}
  if(!accountingConfig.periods?.length||!accountingConfig.vat_periods?.length)throw Error('Kirjanpidon vahvistettu tilikartta tai kaudet puuttuvat.');
  const day=current?.invoice.issue_date||new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Helsinki'});
  selectPeriods($('journalPeriod'),accountingConfig.periods,day);selectPeriods($('journalVatPeriod'),accountingConfig.vat_periods,day);
  $('journalFields').hidden=false;
  if(!$('journalPeriod').value)$('journalPeriod').value=accountingConfig.periods[0].period_id;
  if(!$('journalVatPeriod').value)$('journalVatPeriod').value=accountingConfig.vat_periods[0].period_id;
  await loadJournal();
});
$('refreshJournal').onclick=job(()=>loadJournal());$('moreJournal').onclick=job(()=>loadJournal(true));
for(const id of ['journalPeriod','journalVatPeriod'])$(id).addEventListener('change',()=>{journalRows=[];journalCursor=null;journalQuery=null;$('journalSummary').textContent='Päivitä kirjaukset valitulle kaudelle.';$('moreJournal').hidden=true;renderJournal();});



let openingCfg=null,openingRecord=null,openingProposal=null,openingSettlements=[],openingSelected=null;
const openingAllowed=cfg=>cfg?.basis==='CASH'&&cfg.cash_opening_test_only===true&&cfg.cash_production_preflight_read_only!==true;
function openingBalanced(p){return p?.test_only===true&&p.vat_effect_cents===0&&typeof p.opening_id==='string'&&typeof p.source_key==='string'&&typeof p.fingerprint==='string'&&/^[a-f0-9]{64}$/.test(p.fingerprint)&&Array.isArray(p.lines)&&p.lines.length>0&&p.lines.every(l=>typeof l.account_code==='string'&&Number.isSafeInteger(l.debit_cents)&&Number.isSafeInteger(l.credit_cents)&&l.debit_cents>=0&&l.credit_cents>=0&&((l.debit_cents===0)!==(l.credit_cents===0)))&&Number.isSafeInteger(p.total_debit_cents)&&p.total_debit_cents>0&&p.total_credit_cents===p.total_debit_cents&&p.lines.reduce((a,l)=>a+l.debit_cents,0)===p.total_debit_cents&&p.lines.reduce((a,l)=>a+l.credit_cents,0)===p.total_credit_cents;}
const openingCanApprove=()=>openingAllowed(openingCfg)&&openingRecord?.opening?.opening_id===openingProposal?.opening_id&&openingRecord?.entry===null&&openingBalanced(openingProposal)&&openingProposal.entry_type==='OPENING'&&openingProposal.status==='PROPOSED'&&openingProposal.can_approve===true;
const openingCanApproveSettlement=()=>openingAllowed(openingCfg)&&openingRecord?.entry?.status==='POSTED_TEST'&&openingSelected&&openingSettlements.includes(openingSelected)&&openingBalanced(openingSelected)&&openingSelected.opening_id===openingRecord?.opening?.opening_id&&openingSelected.status==='PROPOSED'&&openingSelected.can_approve===true;
function clearOpeningDetails(){openingRecord=null;openingProposal=null;openingSettlements=[];openingSelected=null;$('openingDetails').hidden=true;$('openingApprovalReason').value='';$('openingSettlementReason').value='';for(const id of ['openingEvidence','openingTrial','openingTotals','openingItems','openingBanks','openingTaxControls','openingSettlementRows'])$(id).replaceChildren();ui();}
function openingRequire(){if(!openingAllowed(openingCfg))throw Error('Avaustaseen TESTI ei ole käytössä.');}
function openingSourceView(r,p){
 if(r?.test_only!==true||r.production_posting!==false||r.vat_effect_cents!==0||r.opening?.opening_id!==p?.opening_id||r.opening?.status!=='REVIEWED_TEST'||p?.entry_type!=='OPENING'||!openingBalanced(p)||!Array.isArray(r.items)||!Array.isArray(r.posted_settlements)||!r.opening.source_json||!Array.isArray(r.opening.source_json.bank_balances)||!r.opening.source_json.tax_opening_balances||!['PROPOSED','POSTED_TEST'].includes(p.status)||(r.entry===null)!==(p.status==='PROPOSED'))throw Error('TESTI-avaustaseen lähde tai ehdotus ei täsmää.');
 const o=r.opening,src=o.source_json;openingRecord=r;openingProposal=p;$('openingDetails').hidden=false;
 const evidence=document.createElement('p');evidence.textContent='TESTI · Tasepäivä '+src.previous_close_date+' · Avauspäivä '+src.cutover_date+' · Todiste '+src.closing_evidence_id+' · SHA-256 '+src.closing_evidence_sha256+' · Tarkastus '+o.reviewed_at+' · '+o.review_reason;
 const state=document.createElement('p');state.textContent=r.entry?'Avaustosite kirjattu TESTI: '+r.entry.approved_at:'Avaustosite tarkastettu, ei vielä kirjattu. '+(p.can_approve===true?'Kirjaus voidaan hyväksyä.':'Avauskausi ei ole avoin tai uusia kirjauksia on jo tehty.');$('openingEvidence').replaceChildren(evidence,state);
 table($('openingTrial'),['Tili','Debet','Kredit'],p.lines.map(l=>[l.account_code,money(l.debit_cents),money(l.credit_cents)]),[1,2]);
 $('openingTotals').textContent='Debet '+money(p.total_debit_cents)+' · Kredit '+money(p.total_credit_cents)+' · Täsmää. Uuden kauden ALV-vaikutus '+money(p.vat_effect_cents)+'.';
 table($('openingItems'),['Erä','Tosite / vastapuoli','Avoin avauksessa','Vanhan kauden ALV','Kirjattuna avoin','Todistettu avoin','Aiempi ALV-kausi / todiste'],r.items.map(x=>[(x.kind==='AR'?'Myyntisaaminen':'Ostovelka')+' · '+x.item_key,x.document_number+' · '+x.counterparty_key,money(x.open_gross_cents),money(x.open_vat_cents),money(x.posted_remaining_cents),money(x.recorded_remaining_cents),x.prior_tax_period+' · '+(x.prior_tax_treatment==='ALREADY_REPORTED'?'Jo ilmoitettu':'Jo vähennetty')+' · '+x.tax_evidence_id]),[2,3,4,5]);
 table($('openingBanks'),['TESTI-pankkitili','Avaussaldo','Todiste'],src.bank_balances.map(x=>[x.external_account_key,money(x.statement_balance_cents),x.evidence_id+' · '+x.evidence_sha256]),[1]);
 const tax=src.tax_opening_balances;table($('openingTaxControls'),['Aiemmat ALV-kontrollit (ei uuden kauden ALV)','Saldo'],[['Myynnin ALV, nettokredit',money(tax.output_vat_net_credit_cents)],['Ostojen ALV, nettodebet',money(tax.deductible_input_vat_net_debit_cents)],['Odottava myynnin ALV',money(tax.deferred_output_vat_net_credit_cents)],['Odottava ostojen ALV',money(tax.deferred_input_vat_net_debit_cents)],['Pankin selvitystili',money(tax.bank_clearing_net_debit_cents)],['Todiste',tax.evidence_id+' · '+tax.evidence_sha256]],[1]);ui();
}
function renderOpeningSettlements(r){
 if(r?.test_only!==true||!Array.isArray(r.proposals)||!r.proposals.every(p=>openingBalanced(p)&&p.opening_id===openingRecord?.opening?.opening_id))throw Error('TESTI-avaussuoritukset eivät täsmää.');
 openingSettlements=r.proposals;openingSelected=null;
 table($('openingSettlementRows'),['Erä / päivä','Tili / selite','Debet','Kredit','Tila'],r.proposals.flatMap(p=>p.lines.map((l,n)=>{let status='';if(!n){status=p.status==='POSTED_TEST'?'Kirjattu TESTI':'Odottaa aiempaa kirjausta / avointa kautta';if(false /* TEST gateway: no accounting writes */){const b=document.createElement('button');b.type='button';b.textContent='Tarkista TESTI-suoritus';b.onclick=()=>{openingSelected=p;$('openingSettlementSelected').textContent=p.item_key+' · '+p.accounting_date+' · Debet ja kredit '+money(p.total_debit_cents)+' · ALV-vaikutus 0 €';$('openingSettlementReason').value='';ui();};status=b;}}return [n?'':p.item_key+' · '+p.accounting_date,l.account_code+' · '+(l.role||''),money(l.debit_cents),money(l.credit_cents),status];})),[2,3]);ui();
}
async function loadOpening(){
 openingRequire();clearOpeningDetails();const r=await call('accounting.cashVatOpeningStatus',{});
 if(r?.test_only!==true||r.production_posting!==false)throw Error('TESTI-avausrekisteriä ei voitu varmistaa.');
 if(r.opening===null&&r.entry===null){$('openingStatus').textContent='TESTI-avausrekisteriä ei ole tallennettu. Käytä vain synteettistä aineistoa.';return;}
 const p=await call('accounting.cashVatOpeningProposal',{});openingSourceView(r,p);
 if(r.entry){const settlements=await call('accounting.cashVatOpeningSettlementProposals',{});renderOpeningSettlements(settlements);}
 $('openingStatus').textContent='TESTI-avausrekisteri tarkistettu. Todellista avaustasetta tai tuotannon kirjausta ei ole vahvistettu.';
}
$('openOpening').onclick=job(async()=>{openingCfg=null;clearOpeningDetails();openingImportReady();$('openingTest').hidden=true;$('openingStatus').textContent='Tarkistetaan palvelimen valmius…';try{openingCfg=await call('accounting.journalConfig',{});openingImportReady();if(!openingAllowed(openingCfg)&&!bankImportAllowed(openingCfg)){$('openingStatus').textContent='Todellinen avaustase, vanhat saamiset ja velat ja pankkisaldot vaativat vielä varmennuksen. Tuotantokirjaukset lukittu. Tarkista käyttöönottovalmius ALV-täsmäytyksessä.';return;}$('openingTest').hidden=false;$('refreshOpening').hidden=!openingAllowed(openingCfg);if(openingAllowed(openingCfg))await loadOpening();else $('openingStatus').textContent='TESTI-tiliotteen esikatselu on käytettävissä. Avaustaseen tarkastus ei ole käytössä.';}catch(e){$('openingStatus').textContent='Avaustaseen valmiutta ei voitu varmistaa.';throw e;}});
$('refreshOpening').onclick=job(loadOpening);
$('approveOpening').onclick=job(async()=>{if(!openingCanApprove())throw Error('TESTI-avaustosite ei ole hyväksyttävissä.');const fingerprint=openingProposal.fingerprint,review_reason=purchaseReason('openingApprovalReason');if(!confirm('Hyväksytäänkö tämä synteettinen TESTI-avaustosite? Ei tuotantokirjausta.'))return;clearOpeningDetails();const r=await call('accounting.approveCashVatOpening',{fingerprint,confirm_post:true,review_reason});if(r.journal?.status!=='POSTED_TEST'||r.journal.fingerprint!==fingerprint)throw Error('TESTI-avauskirjauksen tulos ei täsmää.');await loadOpening();tell('TESTI-avaustosite hyväksytty. Ei tuotantokirjausta.');});
$('approveOpeningSettlement').onclick=job(async()=>{if(!openingCanApproveSettlement())throw Error('TESTI-avaussuoritus ei ole hyväksyttävissä.');const {source_key,fingerprint}=openingSelected,review_reason=purchaseReason('openingSettlementReason');if(!confirm('Hyväksytäänkö synteettisen vanhan erän TESTI-suoritus? Ei maksua tai uutta ALV-kirjausta.'))return;openingSelected=null;const r=await call('accounting.approveCashVatOpeningSettlement',{source_key,fingerprint,confirm_post:true,review_reason});if(r.journal?.status!=='POSTED_TEST'||r.journal.fingerprint!==fingerprint)throw Error('TESTI-avaussuorituksen tulos ei täsmää.');await loadOpening();tell('TESTI-avaussuoritus hyväksytty. Ei tuotantokirjausta.');});


let openingImportPreview=null,openingImportRequest=null;
const openingImportAllowed=cfg=>openingAllowed(cfg)&&cfg.cash_opening_import_preview_test_only===true;
const bankImportAllowed=cfg=>cfg?.basis==='CASH'&&cfg.cash_bank_import_preview_test_only===true&&cfg.cash_production_preflight_read_only!==true;
const importHex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
function openingImportCanRecord(){const r=openingImportPreview;return openingImportAllowed(openingCfg)&&r?.test_only===true&&r.can_apply===false&&r.production_posting===false&&r.can_record===true&&r.duplicate!==true&&Array.isArray(r.blockers)&&r.blockers.length===0&&importHex(r.source_hash)&&r.source&&openingImportRequest===currentOpeningImportRequest();}
function clearOpeningImport(){openingImportPreview=null;openingImportRequest=null;$('openingImportResult').replaceChildren();$('openingImportReason').value='';$('openingImportApproval').hidden=true;}
function clearBankImport(){$('bankImportResult').replaceChildren();}
function currentOpeningImportRequest(){return JSON.stringify(['openingImportFormat','openingImportJson','openingJsonHash','openingDelimiter','openingMetadataJson','openingTrialCsv','openingItemsCsv','openingBanksCsv','openingCsvHashes'].map(id=>$(id).value));}
function syncImportFormats(){$('openingJsonFields').hidden=$('openingImportFormat').value!=='JSON';$('openingCsvFields').hidden=$('openingImportFormat').value!=='CSV_BUNDLE';$('bankCsvMeta').hidden=$('bankImportFormat').value!=='CSV';}
function openingImportReady(){clearOpeningImport();clearBankImport();$('openingImportFields').hidden=!openingImportAllowed(openingCfg);$('bankImportFields').hidden=!bankImportAllowed(openingCfg);syncImportFormats();}
function importHash(id){const v=$(id).value.trim();if(v&&!importHex(v))throw Error('Odotetun tiivisteen tulee olla 64 merkin SHA-256.');return v||undefined;}
function importText(id){const v=$(id).value;if(!v.trim())throw Error('Liitä synteettinen TESTI-teksti.');return v;}
function importInteger(id){const v=$(id).value.trim();if(!/^-?\d+$/.test(v)||!Number.isSafeInteger(Number(v)))throw Error('Anna TESTI-saldo kokonaisina sentteinä.');return Number(v);}
function openingImportParams(){
 const format=$('openingImportFormat').value;if(format==='JSON'){const expected_sha256=importHash('openingJsonHash');return {format,text:importText('openingImportJson'),...(expected_sha256?{expected_sha256:{opening_json:expected_sha256}}:{})};}
 const hashes=$('openingCsvHashes').value.trim();let expected_sha256;if(hashes){try{expected_sha256=JSON.parse(hashes);}catch(_){throw Error('Odotettujen tiivisteiden JSON ei kelpaa.');}if(!expected_sha256||Array.isArray(expected_sha256)||Object.keys(expected_sha256).length!==4||!['metadata_json','trial_csv','open_items_csv','bank_balances_csv'].every(k=>importHex(expected_sha256[k])))throw Error('Tarkista odotetut SHA-256-tiivisteet.');}
 return {format:'CSV_BUNDLE',delimiter:$('openingDelimiter').value,metadata_json:importText('openingMetadataJson'),trial_csv:importText('openingTrialCsv'),open_items_csv:importText('openingItemsCsv'),bank_balances_csv:importText('openingBanksCsv'),...(expected_sha256?{expected_sha256}:{})};
}
function openingImportMatches(r){return r?.test_only===true&&r.can_apply===false&&r.production_posting===false&&['JSON','CSV_BUNDLE'].includes(r.format)&&typeof r.duplicate==='boolean'&&typeof r.can_record==='boolean'&&Array.isArray(r.blockers)&&importHex(r.source_hash)&&r.source&&r.input_hashes&&Object.values(r.input_hashes).every(importHex)&&r.summary&&['trial_debit_cents','trial_credit_cents','open_receivables_cents','open_payables_cents','bank_opening_cents','prior_reported_open_vat_cents','prior_deducted_open_vat_cents'].every(k=>Number.isSafeInteger(r.summary[k]))&&Array.isArray(r.source.trial_balance)&&Array.isArray(r.source.open_items)&&Array.isArray(r.source.bank_balances);}
function importStatusText(r){return r.duplicate===true?'Sama lähde on jo tallennettu TESTI-avausrekisteriin.':r.can_record===true?'Lähde tarkistettu. Ei vielä tallennettu. Erillinen omistajan tarkastus vaaditaan.':'Lähteen tallennus estetty. Tarkista esteet.';}
function renderOpeningImport(r){
 if(!openingImportMatches(r))throw Error('TESTI-esikatselun lähde tai tarkiste ei täsmää.');
 const out=$('openingImportResult'),state=document.createElement('p'),hashes=document.createElement('div'),trial=document.createElement('div'),items=document.createElement('div'),banks=document.createElement('div'),tax=document.createElement('div'),evidence=document.createElement('p'),errors=document.createElement('p');hashes.className=trial.className=items.className=banks.className=tax.className='tablewrap';
 const src=r.source;state.textContent='TESTI · Vain luku. '+importStatusText(r)+(r.existing_opening_id?' · Aiempi avaus '+r.existing_opening_id:'');
 evidence.textContent='Lähteen SHA-256 '+r.source_hash+' · Avauspäivä '+src.cutover_date+' · Edellinen tase '+src.previous_close_date+' · Todiste '+src.closing_evidence_id+' · '+src.closing_evidence_sha256;
 table(hashes,['Syötelähde','SHA-256'],Object.entries(r.input_hashes));
 table(trial,['Tili','Debet','Kredit'],src.trial_balance.map(x=>[x.account_code,money(x.debit_cents),money(x.credit_cents)]),[1,2]);
 table(items,['Avoin erä','Tosite / vastapuoli','Avoin brutto','Vanhan kauden ALV','Verotodiste'],src.open_items.map(x=>[x.kind+' · '+x.item_key,x.document_number+' · '+x.counterparty_key,money(x.open_gross_cents),money(x.open_vat_cents),x.tax_evidence_id]),[2,3]);
 table(banks,['TESTI-pankkitili','Avaussaldo','Todiste'],src.bank_balances.map(x=>[x.external_account_key,money(x.statement_balance_cents),x.evidence_id+' · '+x.evidence_sha256]),[1]);
 const q=src.tax_opening_balances||{};table(tax,['Aiempi ALV-kontrolli','Saldo'],[['Myynnin ALV, nettokredit',money(q.output_vat_net_credit_cents)],['Ostojen ALV, nettodebet',money(q.deductible_input_vat_net_debit_cents)],['Odottava myynnin ALV',money(q.deferred_output_vat_net_credit_cents)],['Odottava ostojen ALV',money(q.deferred_input_vat_net_debit_cents)],['Pankin selvitystili',money(q.bank_clearing_net_debit_cents)],['Todiste',q.evidence_id+' · '+q.evidence_sha256]],[1]);
 const d=src.trial_balance.reduce((n,x)=>n+x.debit_cents,0),c=src.trial_balance.reduce((n,x)=>n+x.credit_cents,0),total=document.createElement('p');total.textContent='TESTI · Avaustase debet '+money(d)+' · kredit '+money(c)+' · '+(d===c&&d===r.summary.trial_debit_cents&&c===r.summary.trial_credit_cents?'Täsmää.':'Ei täsmää.')+' · Myyntisaamiset '+money(r.summary.open_receivables_cents)+' · Ostovelat '+money(r.summary.open_payables_cents)+' · Pankin avaussaldo '+money(r.summary.bank_opening_cents)+' · Aiemmin ilmoitettu avoin ALV '+money(r.summary.prior_reported_open_vat_cents)+' · Aiemmin vähennetty avoin ALV '+money(r.summary.prior_deducted_open_vat_cents)+'.';
 errors.textContent=r.blockers.length?'Esteet: '+r.blockers.map(x=>typeof x==='string'?x:(x.code||'Tarkista')).join(', '):'Ei palvelimen havaitsemia esteitä.';
 out.replaceChildren(state,evidence,hashes,trial,total,items,banks,tax,errors);
}
function bankImportParams(){
 const format=$('bankImportFormat').value,expected_sha256=importHash('bankStatementHash'),text=importText('bankStatementText');
 if(format==='CAMT053')return {format,text,...(expected_sha256?{expected_sha256}:{})};
 return {format:'CSV',text,delimiter:$('bankDelimiter').value,statement:{statement_id:purchaseSynthetic('bankStatementId'),external_account_key:purchaseSynthetic('bankStatementAccount'),currency:'EUR',period_start:$('bankStatementStart').value,period_end:$('bankStatementEnd').value,opening_balance_cents:importInteger('bankStatementOpening'),closing_balance_cents:importInteger('bankStatementClosing')},...(expected_sha256?{expected_sha256}:{})};
}
const bankImportReviewLabel=c=>({EXISTING_SOURCE_POSTING_REVIEW:'Lähde on jo tallennettu, mutta TESTI-kirjaus tai kohdistus on tarkistettava',EXISTING_BANK_SOURCE_CONFLICT:'Aiempi pankkilähde ristiriidassa',BOOKING_VALUE_DATE_REVIEW:'Kirjaus- ja arvopäivä eroavat',BEFORE_TRANSITION_REVIEW:'Tapahtuma ennen siirtymää',REVERSAL_LINEAGE_REVIEW:'Oikaisun alkuperä tarkistettava',OUTGOING_AP_OR_REFUND_REVIEW:'Ostomaksu tai palautus tarkistettava',UNMATCHED_REFERENCE_REVIEW:'Viite ei täsmää / puuttuu',UNSTRUCTURED_REFERENCE_REVIEW:'Vapaa viite tarkistettava'}[c]||c);
function bankImportMatchText(m){return m.lane+' · '+m.id+' · '+(m.posting_entry_present===true?'TESTI-kirjausrivi löytyi (ei varmennettu kirjaus)':'TESTI-kirjausriviä ei löytynyt')+(m.allocation_review_pending===true?' · maksukohdistus tarkistettava':'');}
function renderBankImport(r){
 if(r?.test_only!==true||r.can_apply!==false||r.production_posting!==false||!Array.isArray(r.transactions)||!Array.isArray(r.blockers)||typeof r.balance_reconciled!=='boolean'||typeof r.ready_for_owner_review!=='boolean'||!['movement_cents','calculated_closing_cents','balance_difference_cents','new_count','duplicate_count','conflict_count','review_required_count'].every(k=>Number.isSafeInteger(r[k]))||!importHex(r.evidence_sha256)||!importHex(r.statement_hash)||!importHex(r.statement_metadata_hash)||!['OPERATOR_SUPPLIED_CANONICAL','PARSED_STATEMENT'].includes(r.metadata_source)||!r.transactions.every(x=>['NEW_REVIEW','EXACT_DUPLICATE','CONFLICT'].includes(x.status)&&Array.isArray(x.matches)&&x.matches.every(m=>typeof m.posting_entry_present==='boolean')&&Array.isArray(x.review_reasons))||!r.statement)throw Error('TESTI-tiliotteen esikatselun tarkistus ei täsmää.');
 const out=$('bankImportResult'),status=document.createElement('p'),summary=document.createElement('p'),details=document.createElement('div'),rows=document.createElement('div'),errors=document.createElement('p');details.className=rows.className='tablewrap';const s=r.statement;
 status.textContent='TESTI · Vain luku. '+(r.balance_reconciled?'Avaussaldo ja tapahtumien nettomuutos täsmäävät loppusaldoon.':'Tiliotteen saldo ei täsmää.')+' '+(r.ready_for_owner_review?'Valmis erilliseen omistajan tarkastukseen, ei tallennettu.':'Tarkistettavaa tai ristiriitoja.')+' Ei tuontia, maksua tai kirjausta.';
 summary.textContent='TESTI-tiliote '+s.statement_id+' · '+s.external_account_key+' · '+s.period_start+' – '+s.period_end+' · Avaussaldo '+money(s.opening_balance_cents)+' · Loppusaldo '+money(s.closing_balance_cents)+' · Nettoliike '+money(r.movement_cents)+' · Laskettu loppusaldo '+money(r.calculated_closing_cents)+' · Erotus '+money(r.balance_difference_cents);
 const names={NEW_REVIEW:'Uusi / tarkista',EXACT_DUPLICATE:'Sama lähde, ei uusi (ei todiste kirjauksesta)',CONFLICT:'Ristiriita'};
 table(details,['Tarkistus','Tila'],[['Uudet',r.new_count],['Duplikaatit',r.duplicate_count],['Ristiriidat',r.conflict_count],['Tarkastus vaaditaan',r.review_required_count],['Lähdetiiviste',r.evidence_sha256],['Tiliotteen tarkiste',r.statement_hash],['Metatietojen tarkiste',r.statement_metadata_hash],['Metatietojen lähde',r.metadata_source==='PARSED_STATEMENT'?'Luettu TESTI-tiliotteesta':'Omistajan syöttämä TESTI-metadata (ei CSV:stä)']]);
 table(rows,['TESTI-tapahtuma','Kirjaus- / arvopäivä','Summa','Viite','Tarkistustila','Peruste / osumat','Lähdetiiviste'],r.transactions.map(x=>{const z=x.transaction||x;return [z.external_transaction_id,z.booking_date+' / '+z.value_date,money(z.amount_cents),z.reference,names[x.status]||x.status,[z.booking_status,z.reversal_indicator?'Oikaisu':'',...(x.review_reasons||[]).map(bankImportReviewLabel),...(x.matches||[]).map(bankImportMatchText)].filter(Boolean).join(', '),z.source_hash];}),[2]);
 errors.textContent=r.blockers.length?'Esteet: '+r.blockers.map(x=>typeof x==='string'?x:(x.code||'Tarkista')).join(', '):'Ei palvelimen havaitsemia esteitä.';
 out.replaceChildren(status,summary,details,rows,errors);
}
$('openingImportFormat').onchange=()=>{clearOpeningImport();syncImportFormats();};$('bankImportFormat').onchange=()=>{clearBankImport();syncImportFormats();};
for(const id of ['openingImportJson','openingJsonHash','openingDelimiter','openingMetadataJson','openingTrialCsv','openingItemsCsv','openingBanksCsv','openingCsvHashes'])$(id).addEventListener('input',()=>{clearOpeningImport();ui();});
for(const id of ['bankStatementText','bankStatementHash','bankStatementId','bankStatementAccount','bankStatementStart','bankStatementEnd','bankStatementOpening','bankStatementClosing','bankDelimiter'])$(id).addEventListener('input',clearBankImport);
$('previewOpeningImport').onclick=job(async()=>{if(!openingImportAllowed(openingCfg))throw Error('Avaustuonnin TESTI-esikatselu ei ole käytössä.');clearOpeningImport();const stamp=currentOpeningImportRequest(),q=openingImportParams(),r=await call('accounting.previewCashVatOpeningImport',q);if(stamp!==currentOpeningImportRequest())return;renderOpeningImport(r);openingImportPreview=r;openingImportRequest=stamp;ui();});
$('recordOpeningImport').onclick=job(async()=>{if(!openingImportCanRecord())throw Error('Tarkistettu TESTI-esikatselu puuttuu tai syöte muuttui.');const {source,source_hash}=openingImportPreview,review_reason=purchaseReason('openingImportReason');if(!confirm('Tallennetaanko erikseen tarkastettu synteettinen TESTI-avausrekisteri? Tämä ei kirjaa avaustasetta.'))return;clearOpeningImport();const r=await call('accounting.recordCashVatOpening',{source,expected_source_hash:source_hash,confirm_review:true,review_reason});if(r.opening?.status!=='REVIEWED_TEST'||r.opening.source_hash!==source_hash)throw Error('TESTI-avausrekisterin tulos ei täsmää.');await loadOpening();tell('Synteettinen TESTI-avausrekisteri tallennettu. Avaustosite hyväksytään erikseen.');});
$('previewBankImport').onclick=job(async()=>{if(!bankImportAllowed(openingCfg))throw Error('Tiliotteen TESTI-esikatselu ei ole käytössä.');clearBankImport();const q=bankImportParams(),r=await call('accounting.previewCashVatBankStatement',q);renderBankImport(r);});

let monthReviewConfig=null,monthReviewData=null,monthReviewPeriod=null;
const monthlyAllowed=cfg=>cfg?.basis==='CASH'&&cfg.cash_monthly_review_test_only===true&&cfg.cash_production_preflight_read_only!==true;
const preflightAllowed=cfg=>cfg?.basis==='CASH'&&cfg.cash_production_preflight_read_only===true&&cfg.cash_monthly_review_test_only!==true;
const monthlyPeriod=v=>typeof v==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(v);
function monthlyMatches(r,period){
 const p=r?.packet,prior=r?.reviewed_packet;
 const amounts=['output_vat_cents','deductible_input_vat_cents','net_vat_cents','prior_reported_opening_vat_cents','bank_clearing_net_credit_cents','bank_movement_cents'];
 const deferred=x=>x&&['opening_cents','movement_cents','closing_cents'].every(k=>Number.isSafeInteger(x[k]))&&x.opening_cents+x.movement_cents===x.closing_cents;
 return p?.test_only===true&&p.scope==='POSTED_TEST_CASH_VAT_RECONCILIATION'&&p.official_vat_return===false&&p.production_posting===false&&p.period_id===period&&monthlyPeriod(period)&&typeof p.as_of==='string'&&p.as_of.slice(0,7)===period&&typeof p.fingerprint==='string'&&/^[a-f0-9]{64}$/.test(p.fingerprint)&&amounts.every(k=>Number.isSafeInteger(p[k]))&&p.output_vat_cents-p.deductible_input_vat_cents===p.net_vat_cents&&deferred(p.deferred_output_vat)&&deferred(p.deferred_input_vat)&&typeof p.amounts_complete==='boolean'&&Number.isSafeInteger(p.blocker_count)&&p.blocker_count>=0&&Array.isArray(p.blockers)&&p.blockers.length<=p.blocker_count&&Array.isArray(p.period_locks)&&Array.isArray(p.warnings)&&p.posted_counts&&['sales','purchases','bank'].every(k=>Number.isSafeInteger(p.posted_counts[k])&&p.posted_counts[k]>=0)&&['BLOCKED','READY_FOR_OWNER_REVIEW'].includes(p.review_status)&&
  (p.review_status==='READY_FOR_OWNER_REVIEW'?(p.amounts_complete===true&&p.blocker_count===0&&p.period_locks.length>0&&p.period_locks.every(x=>x.status==='LOCKED')):p.amounts_complete===false&&p.blocker_count>0)&&
  (prior==null||(typeof prior.packet_id==='string'&&typeof prior.fingerprint==='string'&&typeof prior.reviewed_at==='string'&&prior.review_matches_current===(prior.fingerprint===p.fingerprint)));
}
function monthlyCanReview(){const r=monthReviewData;return monthlyAllowed(monthReviewConfig)&&monthReviewPeriod===$('cashMonth').value&&monthlyMatches(r,monthReviewPeriod)&&r.packet.review_status==='READY_FOR_OWNER_REVIEW'&&r.packet.amounts_complete===true&&r.reviewed_packet==null;}
function monthlyClear(){monthReviewData=null;monthReviewPeriod=null;$('cashMonthReport').hidden=true;$('cashMonthReason').value='';$('cashMonthAmounts').replaceChildren();$('cashMonthDeferred').replaceChildren();$('cashMonthLocks').replaceChildren();$('cashMonthBlockers').replaceChildren();$('cashMonthWarnings').replaceChildren();$('cashMonthHistory').textContent='';$('cashMonthCompleteness').textContent='';ui();}
const reportLabel=c=>({BANK_STATEMENT_COVERAGE_UNVERIFIED:'Tiliotteen kattavuutta ei ole vahvistettu',RECEIPT_REGISTER_COVERAGE_UNVERIFIED:'Tositerekisterin kattavuutta ei ole vahvistettu',OPENING_REGISTER_UNVERIFIED:'Avaussaldorekisteri tarkistamatta',UNSUPPORTED_CASE_REGISTER_UNVERIFIED:'Poikkeavien ALV-tapausten rekisteri tarkistamatta',CHART_MAPPING_OVERLAP:'Tilikartan roolit eivät ole erillisiä',MONTH_NOT_ENDED:'Kuukausi ei ole vielä päättynyt',PERIOD_NOT_LOCKED:'Kausi puuttuu tai on lukitsematon',STATUTORY_TURNOVER_UNVERIFIED:'Lakisääteinen kalenterivuoden liikevaihto tarkistamatta',STATUTORY_TURNOVER_LIMIT_EXCEEDED:'Liikevaihtoraja ylittynyt',STATUTORY_TURNOVER_NEAR_LIMIT:'Liikevaihto lähestyy rajaa',LEGACY_OPENING_UNVERIFIED:'Avaussaldo tarkistamatta',LEGACY_OPENING_SOURCE_CONFLICT:'Avaussaldon lähde ei täsmää',LEGACY_OPENING_JOURNAL_NOT_IMPLEMENTED:'Avaussaldon kirjaukset kesken',INVOICE_BASIS_SOURCE_REVIEW:'Laskuperusteinen erä vaatii tarkastuksen',SALES_SOURCE_VERIFICATION_FAILED:'Myyntitosite ei täsmää',ISSUING_INVOICE_REVIEW:'Laskun vahvistus kesken',CREDIT_LINEAGE_MISSING:'Hyvityksen alkuperäinen lasku puuttuu',PURCHASE_SOURCE_VERIFICATION_FAILED:'Ostotosite ei täsmää',UNMATCHED_BANK_AMOUNT:'Pankkitapahtumaa ei ole täsmäytetty',ALLOCATION_NOT_APPROVED:'Maksukohdistusta ei hyväksytty',BANK_ENTRY_UNPOSTED:'Pankkikirjaus puuttuu',BANK_SOURCE_VERIFICATION_FAILED:'Pankkilähde ei täsmää',RECEIPT_INTAKE_NOT_CONFIGURED:'Ostotositteiden vastaanotto ei ole käytössä',RECEIPT_SOURCE_VERIFICATION_FAILED:'Saapuneen tositteen lähde ei täsmää',RECEIPT_REVIEW_PENDING:'Ostotosite odottaa tarkastusta tai tiliöintiä',INTAKE_BANK_MATCH_UNPOSTED:'Ostotositteen pankkikohdistus ei ole kirjattu',BANK_STATEMENT_MOVEMENT_MISMATCH:'Tiliotteen rahaliikenne ei täsmää',BANK_CLEARING_BALANCE_NONZERO:'Pankin selvitystilillä avoin saldo',DEFERRED_VAT_NEGATIVE:'Odottava ALV negatiivinen',VERIFIED_CHART:'Vahvistettu tilikartta puuttuu',OPENING_RECEIVABLES:'Avaavat myyntisaamiset',OPENING_PAYABLES:'Avaavat ostovelat',VERIFIED_BANK_MAPPING:'Vahvistettu pankkitilikohdistus',UNSUPPORTED_CASES_REVIEW:'Poikkeavat ALV-tapaukset tarkastamatta',CASH_VAT_ELECTION:'Maksuperusteen valinta tarkastamatta',MONTHLY_PACKET_REVIEW:'Kuukausipaketin tarkastus puuttuu',OWNER_APPROVAL:'Omistajan hyväksyntä puuttuu',STATUTORY_TURNOVER_VERIFICATION:'Lakisääteinen liikevaihto tarkistamatta',ACTUAL_PRODUCTION_EVIDENCE_NOT_VALIDATED:'Todellisia tuotannon tositteita ei ole varmennettu',PRODUCTION_RUNTIME_DISABLED:'Tuotannon kirjaustoiminto lukittu'}[c]||((c||'').startsWith('UNPOSTED_')?'Kirjaamaton lähdetapahtuma ('+c+')':c||'Tarkista'));
function monthlyTurnoverText(t,prod=false){
 if(!t||t.verified!==true||!Number.isSafeInteger(t.statutory_turnover_cents))return 'Lakisääteinen kalenterivuoden liikevaihto: tarkistamatta. Myynnin kirjauksia ei käytetä tämän arvion korvikkeena.';
 const label=prod?'Ilmoitettu tarkistetuksi (todellinen tuotantoaineisto ei varmennettu tässä näkymässä)':'TESTI · Varmennettu synteettinen kalenterivuoden liikevaihto';
 const threshold=Number.isSafeInteger(t.threshold_cents)?money(t.threshold_cents):'ei vahvistettu',status={BELOW_WARNING:'Alle varoitusrajan',NEAR_LIMIT_REVIEW:'Lähestyy rajaa',LIMIT_EXCEEDED_REVIEW:'Raja ylittynyt; tarkista menettely'}[t.status]||'Tarkista menettely';
 return label+' '+t.calendar_year+': '+money(t.statutory_turnover_cents)+' · tarkistettu '+(t.reviewed_through||'–')+' asti · raja '+threshold+' · '+status+'.';
}
function renderCashPreflight(p){
 if(p?.basis!=='CASH'||p.production_posting_enabled!==false||p.activation_ready!==false||p.evidence_ready!==false||p.actual_records_verified!==false||typeof p.declared_evidence_ready!=='boolean'||p.official_vat_return!==false||!Array.isArray(p.evidence_gates)||!Array.isArray(p.blockers)||!p.blockers.includes('PRODUCTION_RUNTIME_DISABLED')||!p.blockers.includes('ACTUAL_PRODUCTION_EVIDENCE_NOT_VALIDATED'))throw Error('Tuotannon valmiustiedot eivät täsmää.');
 $('cashPreflight').hidden=false;$('cashPreflightTurnover').textContent=monthlyTurnoverText(p.statutory_turnover,true);
 $('cashPreflightEvidence').textContent=(p.declared_evidence_ready?'Tarkistukset ilmoitettu tehdyiksi. ':'Tarkistusilmoituksia puuttuu. ')+'Todellista tuotantoaineistoa ei ole varmennettu. Kirjaaminen ja ALV-ilmoitus eivät ole käytössä.';
 const gateName=k=>({verified_chart:'Tilikartta',opening_receivables:'Avaavat myyntisaamiset',opening_payables:'Avaavat ostovelat',verified_bank_mapping:'Pankkitilikohdistus',unsupported_cases_review:'Poikkeavat ALV-tapaukset',cash_vat_election:'Maksuperusteen valinta',monthly_packet_review:'Kuukausipaketin tarkastus',owner_approval:'Omistajan hyväksyntä'}[k]||k);
 table($('cashPreflightGates'),['Tarkistus','Ilmoitettu tila'],p.evidence_gates.map(x=>[gateName(x.key),x.verified===true?'Ilmoitettu tarkistetuksi':'Tarkistamatta']));
 $('cashPreflightBlockers').replaceChildren(...p.blockers.map(x=>{const li=document.createElement('li');li.textContent=reportLabel(x);return li;}));
}
function renderCashMonth(r,period){
 if(!monthlyMatches(r,period))throw Error('TESTI-kuukausipaketin rajaus tai laskelma ei täsmää.');
 const p=r.packet,prior=r.reviewed_packet;monthReviewData=r;monthReviewPeriod=period;$('cashMonthReport').hidden=false;
 const incomplete=p.amounts_complete!==true;
 $('cashMonthCompleteness').textContent='TESTI · '+period+' · Lähdetapahtumat '+p.as_of+' asti. '+(incomplete?'KESKENERÄINEN – vain tähän asti varmennetut kirjaukset. Luvut eivät ole kattava ALV-määrä eikä ilmoituskelpoinen tieto.':'Palvelimen tarkistukset täyttyvät TESTI-kuukaudelle. Ei virallista ALV-ilmoitusta.');
 $('cashMonthCompleteness').style.fontWeight='700';
 const suffix=incomplete?' (keskeneräinen TESTI)':' (TESTI)';
 table($('cashMonthAmounts'),['ALV-erä','Kirjattu summa'+suffix],[['Myynnin ALV',money(p.output_vat_cents)],['Ostojen vähennettävä ALV',money(p.deductible_input_vat_cents)],['ALV-netto (myynti − vähennykset)',money(p.net_vat_cents)]],[1]);
 table($('cashMonthDeferred'),['Odottava ALV'+suffix,'Kuun alussa','Muutos','Kuun lopussa / tarkastelupäivänä'],[['Myynnin ALV',...['opening_cents','movement_cents','closing_cents'].map(k=>money(p.deferred_output_vat[k]))],['Ostojen ALV',...['opening_cents','movement_cents','closing_cents'].map(k=>money(p.deferred_input_vat[k]))]],[1,2,3]);
 $('cashMonthTurnover').textContent=monthlyTurnoverText(p.statutory_turnover);
 $('cashMonthBank').textContent='TESTI'+(incomplete?' · keskeneräinen':'')+' · Pankin selvitystilin nettokredit '+money(p.bank_clearing_net_credit_cents)+' · Pankin kirjattu liike '+money(p.bank_movement_cents)+' · Ennen siirtymää ilmoitettu avaava ALV '+money(p.prior_reported_opening_vat_cents)+' · Kirjauksia kuussa: myynti '+p.posted_counts.sales+', ostot '+p.posted_counts.purchases+', pankki '+p.posted_counts.bank+'.';
 const op=p.opening_trial_balance;$('cashMonthOpening').replaceChildren();if(Object.prototype.hasOwnProperty.call(p,'opening_trial_balance')){const a=document.createElement('p');if(op&&op.vat_effect_cents===0&&['total_debit_cents','total_credit_cents','receivables_opening_cents','payables_opening_cents','legacy_receivables_remaining_cents','legacy_payables_remaining_cents','bank_opening_cents','prior_tax_control_net_credit_cents'].every(k=>Number.isSafeInteger(op[k]))&&op.total_debit_cents===op.total_credit_cents&&Number.isSafeInteger(p.prior_deducted_opening_vat_cents)){a.textContent='TESTI · Avaustase '+money(op.total_debit_cents)+' · Vanhat myyntisaamiset '+money(op.receivables_opening_cents)+' (jäljellä '+money(op.legacy_receivables_remaining_cents)+') · Vanhat ostovelat '+money(op.payables_opening_cents)+' (jäljellä '+money(op.legacy_payables_remaining_cents)+') · Pankin avaussaldo '+money(op.bank_opening_cents)+' · Avaava ALV-kontrolli netto '+money(op.prior_tax_control_net_credit_cents)+' · Ennen siirtymää vähennetty avaava ALV '+money(p.prior_deducted_opening_vat_cents)+' · Uuden kauden ALV-vaikutus 0 €.';}else{a.textContent='Avaustaseen tarkistus puuttuu tai sitä ei voida varmistaa.';}$('cashMonthOpening').append(a);}
 table($('cashMonthLocks'),['Kirjanpito- / ALV-kausi','Lukitustila'],p.period_locks.map(x=>[x.period_id,x.status==='LOCKED'?'Lukittu':x.status==='OPEN'?'Avoin':'Puuttuu / tarkista']));
 $('cashMonthBlockerCount').textContent=p.blocker_count?'Ratkaisemattomia esteitä '+p.blocker_count+(p.blocker_count>p.blockers.length?' (näytetään '+p.blockers.length+')':'')+'.':'Ei palvelimen havaitsemia esteitä TESTI-kuukaudessa.';
 table($('cashMonthBlockers'),['Este','Lähdetunniste','Tarkennus'],p.blockers.map(x=>[reportLabel(x.code),x.source_id,(x.detail_codes||[]).map(intakeReasonLabel).join(', ')]));
 $('cashMonthWarnings').replaceChildren(...p.warnings.map(x=>{const li=document.createElement('li');li.textContent=reportLabel(x);return li;}));
 $('cashMonthHistory').textContent=!prior?'Kuukautta ei ole vielä tarkastettu.':prior.review_matches_current?'TESTI-kuukausi tarkastettu '+prior.reviewed_at+'. Tallennettu tarkastus vastaa nykyistä pakettia.':'Aiempi TESTI-tarkastus '+prior.reviewed_at+' ei vastaa nykyistä pakettia. Tarkastusta ei korvata tässä näkymässä; vaatii erillisen sovituksen.';
 $('cashMonthReason').value='';ui();
}
async function loadCashMonth(){
 if(!monthlyAllowed(monthReviewConfig))throw Error('Kuukausitäsmäytyksen TESTI ei ole käytössä.');
 const period=$('cashMonth').value;if(!monthlyPeriod(period))throw Error('Valitse ALV-kuukausi.');monthlyClear();const r=await call('accounting.cashVatMonthlyReconciliation',{period_id:period});
 if($('cashMonth').value!==period)return;renderCashMonth(r,period);
}
$('cashMonth').addEventListener('input',monthlyClear);
$('loadCashMonth').onclick=job(loadCashMonth);
$('openCashReview').onclick=job(async()=>{
 monthReviewConfig=null;monthlyClear();$('cashMonthlyTest').hidden=true;$('cashPreflight').hidden=true;$('cashPreflightGates').replaceChildren();$('cashPreflightBlockers').replaceChildren();$('cashReviewStatus').textContent='Tarkistetaan palvelimen valmius…';
 try{monthReviewConfig=await call('accounting.journalConfig',{});if(preflightAllowed(monthReviewConfig)){const p=await call('accounting.cashVatProductionPreflight',{});renderCashPreflight(p);$('cashReviewStatus').textContent='Tuotannon ALV-kirjaukset ovat lukittuina. Vain valmiuden tarkistus.';return;}
 if(monthlyAllowed(monthReviewConfig)){$('cashMonthlyTest').hidden=false;$('cashMonth').value=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Helsinki'}).slice(0,7);$('cashReviewStatus').textContent='TESTI-kuukausitäsmäytys on käytettävissä. Ei tuotantokirjausta.';return;}
 $('cashReviewStatus').textContent='Kuukausitäsmäytyksen käyttöä ei ole vahvistettu. Lukuja tai kirjauksia ei näytetä.';}catch(e){$('cashReviewStatus').textContent='Valmiutta ei voitu varmistaa.';throw e;}
});
$('reviewCashMonth').onclick=job(async()=>{
 if(!monthlyCanReview())throw Error('TESTI-kuukausi ei ole tarkastettavissa, tai paketti on muuttunut.');
 const period_id=monthReviewPeriod,fingerprint=monthReviewData.packet.fingerprint,review_reason=purchaseReason('cashMonthReason');if(!confirm('Vahvistetaanko tämän lukittujen kausien TESTI-kuukausipaketin tarkastus? Ei ALV-ilmoitusta.'))return;
 monthlyClear();const r=await call('accounting.reviewCashVatMonth',{period_id,fingerprint,confirm_review:true,review_reason});
 if(r.packet?.status!=='REVIEWED_TEST'||r.packet.period_id!==period_id||r.packet.fingerprint!==fingerprint)throw Error('Tarkastuksen tulos ei täsmää. Hae kuukausi uudelleen.');
 await loadCashMonth();tell('TESTI-kuukausipaketti tarkastettu. Ei tuotantokirjausta eikä ALV-ilmoitusta.');
});

let intakeCfg=null,intakeCursor=null,intakeItems=[],intakeSelected=null;
const intakeAllowed=cfg=>cfg?.purchase_intake_test_only===true;
const intakeLabel=s=>({QUARANTINED:'Manuaalinen ALV-tarkistus',DOMESTIC_REVIEW:'Lähdetosite tarkistettava',READY_FOR_AP_TEST:'Valmis TESTI-tiliöinnin lähteeksi',LINKED_AP_TEST:'Liitetty TESTI-ostoon'}[s]||'Tarkista tila');
const intakeReasonLabel=c=>({FOREIGN_SUPPLIER:'Ulkomainen toimittaja',REVERSE_CHARGE_REVIEW:'Käännetty verovelvollisuus',FOREIGN_CURRENCY_REVIEW:'Muu valuutta',DEDUCTION_REVIEW:'Vähennysoikeus',NON_ORDINARY_TAX_REVIEW:'Poikkeava verokäsittely',CREDIT_LINK_REVIEW:'Hyvityksen kohdistus',MULTI_RATE_REVIEW:'Useita verokantoja',SUPPLIER_VAT_REVIEW:'Toimittajan ALV ei yksin ratkaise veroa',VAT_ARITHMETIC_REVIEW:'ALV-erittely tarkistettava',PERFORMANCE_DATE_REVIEW:'Suoritepäivä tarkistettava'}[c]||c);
function intakeRequire(){if(!intakeAllowed(intakeCfg))throw Error('TEST-vastaanotto ei ole käytössä.');}
function intakeClear(){intakeCfg=null;intakeItems=[];intakeCursor=null;intakeSelected=null;$('intakeTest').hidden=true;$('intakeDetail').hidden=true;$('intakeList').replaceChildren();$('intakeEvidence').replaceChildren();$('intakeBankMatches').replaceChildren();}
function intakeTaxLine(){
 const row=document.createElement('div');row.className='grid';const fields=[['gross','Brutto €'],['vat','Toimittajan ALV €'],['rate','Verokanta % (tyhjä = tarkistamatta)']];
 for(const [key,label] of fields){const l=document.createElement('label'),x=document.createElement('input');l.textContent=label;x.dataset.intakeTax=key;x.inputMode='decimal';l.append(x);row.append(l);}
 const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent='Poista rivi';b.onclick=()=>row.remove();row.append(b);$('intakeTaxLines').append(row);
}
$('addIntakeTaxLine').onclick=intakeTaxLine;intakeTaxLine();
function intakeNumber(v,mult=100){v=v.trim().replace(',','.');if(!/^\d+(?:\.\d{1,2})?$/.test(v))throw Error('Tarkista TEST-verorivin summa.');const n=Math.round(Number(v)*mult);if(!Number.isSafeInteger(n))throw Error('Tarkista TEST-verorivin summa.');return n;}
function intakeTaxLines(){const rows=[...$('intakeTaxLines').children].map(r=>{const v=k=>r.querySelector('[data-intake-tax='+k+']').value;return {gross_cents:intakeNumber(v('gross')),supplier_vat_cents:intakeNumber(v('vat')),vat_bps:v('rate').trim()===''?null:intakeNumber(v('rate'))};});if(!rows.length)throw Error('Lisää toimittajan verorivi.');return rows;}
async function intakeOpen(id){intakeRequire();const r=await call('accounting.purchaseIntakeGet',{intake_id:id});if(r.test_only!==true||r.official_vat_return!==false||r.intake?.intake_id!==id||!Array.isArray(r.evidence)||!Array.isArray(r.bank_matches))throw Error('TEST-tositteen lähdetiedot eivät täsmää.');
 intakeSelected=id;$('intakeDetail').hidden=false;$('intakeDetailName').textContent=r.intake.document_number+' · '+intakeLabel(r.intake.review_status);
 table($('intakeEvidence'),['Lähde','TEST-liite','Todisteen tiiviste / poikkeus','Tarkastus'],r.evidence.map(e=>[e.channel,e.evidence_id,e.evidence_sha256||e.evidence_json?.override_reason,e.review_reason]));
 table($('intakeBankMatches'),['TEST-pankkitapahtuma','Päivä','Summa','Tarkastus'],r.bank_matches.map(e=>[e.external_transaction_id,e.booking_date,money(e.amount_cents),e.review_reason]),[2]);
}
async function intakeLoad(append=false){intakeRequire();const r=await call('accounting.purchaseIntakeList',{limit:30,...(append&&intakeCursor?{cursor:intakeCursor}:{})});if(r.test_only!==true||r.official_vat_return!==false||!Array.isArray(r.items))throw Error('TEST-vastaanotto ei ole varmennettu.');
 if(!append){intakeItems=[];intakeSelected=null;$('intakeDetail').hidden=true;}
 for(const x of r.items)if(!intakeItems.some(i=>i.intake_id===x.intake_id))intakeItems.push(x);
 intakeCursor=r.next_cursor||null;$('moreIntake').hidden=!intakeCursor;
 table($('intakeList'),['Tosite','Lähde','Brutto','Toimittajan ALV (ei Suomen ALV)','Tarkistustila'],intakeItems.map(x=>{const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=x.document_number;b.onclick=job(()=>intakeOpen(x.intake_id));return [b,x.supplier_legal_key+' · '+x.document_date,x.source_json.currency+' '+(x.source_json.gross_cents/100).toLocaleString('fi-FI'),x.source_json.currency+' '+(x.source_json.supplier_vat_cents/100).toLocaleString('fi-FI'),intakeLabel(x.review_status)+' · '+(x.tax_review_reason_codes_json||[]).map(intakeReasonLabel).join(', ')];}),[2,3]);
}
$('openIntake').onclick=job(async()=>{intakeClear();$('intakeStatus').textContent='Tarkistetaan palvelimen valmius…';try{intakeCfg=await call('accounting.journalConfig',{});}catch(e){$('intakeStatus').textContent='Valmiutta ei voitu varmistaa.';throw e;}if(!intakeAllowed(intakeCfg)){$('intakeStatus').textContent='Oikeiden tositteiden vastaanotto ja ALV-tarkistus eivät ole vielä käytössä. Ei tallennusta.';return;}$('intakeStatus').textContent='TEST-vastaanotto on käytössä. Ei oikeita tositteita.';$('intakeTest').hidden=false;await intakeLoad();});
$('refreshIntake').onclick=job(()=>intakeLoad());$('moreIntake').onclick=job(()=>intakeLoad(true));
$('recordIntake').onclick=job(async()=>{intakeRequire();if(!$('intakeIdentity').checked)throw Error('Vahvista synteettisen oikeushenkilön tunnistus.');const channel=$('intakeChannel').value,source={supplier_legal_key:purchaseSynthetic('intakeSupplier'),supplier_country:purchaseText('intakeCountry'),supplier_identity_verified:true,document_number:purchaseSynthetic('intakeDocument'),document_kind:$('intakeKind').value,document_date:$('intakeDate').value,performance_date:$('intakePerformance').value||null,currency:purchaseText('intakeCurrency'),gross_cents:purchaseAmount('intakeGross'),supplier_vat_cents:purchaseAmount('intakeVat',true),reverse_charge:$('intakeReverse').checked,deduction:$('intakeDeduction').value,ordinary:$('intakeOrdinary').checked,tax_lines:intakeTaxLines()},evidence={channel,evidence_id:purchaseSynthetic('intakeEvidenceId'),evidence_sha256:channel==='REVIEWED_OVERRIDE'?null:purchaseDigest('intakeDigest'),override_reason:channel==='REVIEWED_OVERRIDE'?purchaseReason('intakeOverride'):null},review_reason=purchaseReason('intakeReason');if(!confirm('Tallennetaanko synteettinen TEST-tosite vastaanottoon? Ei kirjanpitokirjausta.'))return;const r=await call('accounting.recordPurchaseIntake',{source,evidence,confirm_review:true,review_reason});if(r.test_only!==true||!r.intake?.intake_id)throw Error('TEST-vastaanoton tulos ei täsmää.');$('intakeIdentity').checked=false;await intakeLoad();await intakeOpen(r.intake.intake_id);tell('TEST-tosite tallennettu vastaanottoon. '+intakeLabel(r.intake.review_status)+'. Ei ALV-kirjausta.');});
$('matchIntake').onclick=job(async()=>{intakeRequire();if(!intakeSelected)throw Error('Valitse TEST-tosite.');const id=intakeSelected,dt=$('intakeBankDate').value,bank={source:'SYNTHETIC',external_account_key:purchaseSynthetic('intakeBankAccount'),external_transaction_id:purchaseSynthetic('intakeBankTransaction'),amount_cents:purchaseAmount('intakeBankAmount'),booking_date:dt,value_date:dt,evidence_id:purchaseSynthetic('intakeBankEvidence'),evidence_sha256:purchaseDigest('intakeBankDigest')},review_reason=purchaseReason('intakeBankReason');if(!confirm('Kohdistetaanko synteettinen TEST-pankkitodiste? Ei maksua tai kirjausta.'))return;await call('accounting.matchPurchaseIntakeBank',{intake_id:id,bank,confirm_review:true,review_reason});await intakeOpen(id);tell('TEST-pankkitodiste kohdistettu. Ei kirjanpitokirjausta.');});


const purchaseTestAllowed=cfg=>cfg?.basis==='CASH'&&cfg.cash_purchase_test_only===true;
const purchaseEventLabel=t=>({ACCRUAL:'Oston suoritekirjaus',PAYMENT:'Ostomaksu',REVERSAL:'Maksun oikaisu',CREDIT:'Hyvitys',REFUND:'Hyvityksen palautus'}[t]||t);
const purchaseRoleName=t=>({expense:'Ostokulu',payables:'Ostovelat',deferred_input_vat:'Odottava ostojen ALV',deductible_input_vat:'Vähennettävä ostojen ALV',bank:'Pankkitili'}[t]||t);
const purchaseId=()=>$('purchaseSelect').value;
const purchaseDay=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Helsinki'});
function purchaseRequire(){if(!purchaseTestAllowed(purchaseConfig))throw Error('Ostojen TESTI ei ole käytössä.');}
function purchaseText(id){return $(id).value.trim();}
function purchaseSynthetic(id){const v=purchaseText(id);if(!/^SYNTHETIC-[A-Za-z0-9._-]+$/.test(v))throw Error('Käytä vain SYNTHETIC-alkuista testitunnistetta.');return v;}
function purchaseDigest(id){const v=purchaseText(id);if(!/^[a-f0-9]{64}$/.test(v))throw Error('Anna TESTI-todisteen 64-merkkinen SHA-256-tiiviste.');return v;}
function purchaseAmount(id,zero=false){const v=purchaseText(id).replace(',','.');if(!/^\d+(?:\.\d{1,2})?$/.test(v))throw Error('Tarkista euromäärä.');const n=Math.round(Number(v)*100);if(!Number.isSafeInteger(n)||n<0||(!zero&&!n))throw Error('Tarkista euromäärä.');return n;}
function purchaseReason(id){const v=purchaseText(id);if(!v)throw Error('Anna tarkastuksen perustelu.');return v;}
function clearPurchaseProposals(){purchaseProposal=null;purchaseEvents=[];$('purchaseProposalRows').replaceChildren();$('purchaseProjection').replaceChildren();$('purchaseJournal').replaceChildren();$('purchaseApproveReason').value='';$('purchasePayLink').replaceChildren(new Option('Ei valittu',''));ui();}
function purchaseSelectChanged(){clearPurchaseProposals();const p=purchaseRows.find(x=>x.purchase_id===purchaseId());$('purchaseDetail').hidden=!p;if(p){$('purchaseSelected').textContent=(p.source_json?.document_kind==='RECEIPT'?'Kuitti ':'Ostolasku ')+p.document_number+' · '+money(p.gross_cents)+' · '+p.invoice_date;$('purchaseAsOf').value=purchaseDay();}}
function purchaseHide(){purchaseConfig=null;purchaseRows=[];purchaseCursor=null;$('purchaseTest').hidden=true;$('purchaseDetail').hidden=true;$('purchaseSelect').replaceChildren();$('purchaseMore').hidden=true;clearPurchaseProposals();}
function purchaseBalanced(p){return p?.test_only===true&&typeof p.source_key==='string'&&typeof p.fingerprint==='string'&&Array.isArray(p.lines)&&p.lines.length>0&&p.lines.every(l=>typeof l.account_code==='string'&&Number.isSafeInteger(l.debit_cents)&&Number.isSafeInteger(l.credit_cents)&&l.debit_cents>=0&&l.credit_cents>=0&&((l.debit_cents===0)!==(l.credit_cents===0)))&&Number.isSafeInteger(p.total_debit_cents)&&p.total_debit_cents>0&&p.total_debit_cents===p.total_credit_cents&&p.lines.reduce((a,l)=>a+l.debit_cents,0)===p.total_debit_cents&&p.lines.reduce((a,l)=>a+l.credit_cents,0)===p.total_credit_cents;}
async function loadPurchases(append=false,preferred=null){
  purchaseRequire();const old=preferred||purchaseId();const r=await call('accounting.cashVatPurchaseList',{limit:30,...(append&&purchaseCursor?{cursor:purchaseCursor}:{})});
  if(r.test_only!==true||!Array.isArray(r.purchases))throw Error('TESTI-ostoslista ei ole varmennettu.');
  if(!append)purchaseRows=[];for(const p of r.purchases)if(!purchaseRows.some(x=>x.purchase_id===p.purchase_id))purchaseRows.push(p);
  purchaseCursor=r.next_cursor||null;$('purchaseMore').hidden=!purchaseCursor;
  $('purchaseSelect').replaceChildren(new Option('Valitse TESTI-tosite',''),...purchaseRows.map(p=>new Option((p.source_json?.document_kind==='RECEIPT'?'Kuitti ':'Lasku ')+p.document_number+' · '+money(p.gross_cents),p.purchase_id)));
  if(purchaseRows.some(p=>p.purchase_id===old))$('purchaseSelect').value=old;
  purchaseSelectChanged();
}
async function purchaseReady(){
  purchaseHide();$('purchaseStatus').textContent='Tarkistetaan palvelimen valmius…';
  let cfg;try{cfg=await call('accounting.journalConfig',{});}catch(e){$('purchaseStatus').textContent='Valmiutta ei voitu varmistaa. Ostojen kirjaukset ovat poissa käytöstä.';throw e;}
  purchaseConfig=cfg;
  if(!purchaseTestAllowed(cfg)){$('purchaseStatus').textContent='Ostojen tuotantokäyttö ei ole vielä vahvistettu. Todellisten tositteiden tallennus, pankkikohdistukset, tiliöinti ja ALV-vähennysten hyväksyntä ovat lukittuina. '+(cfg.basis==='CASH'?'Maksuperusteinen ALV: odottaa ostojen maksuprosessia ja vahvistettua käyttöönottoa.':'ALV-peruste ei oikeuta ostojen käyttöönottoon.');return;}
  $('purchaseStatus').textContent='TESTI-kirjausten palvelinportti on vahvistettu. Vain synteettisille tositteille; tuotanto on edelleen lukittu.';$('purchaseTest').hidden=false;await loadPurchases();
}
$('openPurchases').onclick=job(purchaseReady);
$('purchaseRefresh').onclick=job(()=>loadPurchases());$('purchaseMore').onclick=job(()=>loadPurchases(true));$('purchaseSelect').onchange=purchaseSelectChanged;
$('purchaseAsOf').addEventListener('input',clearPurchaseProposals);
function purchaseLinks(){
  const type=$('purchasePaymentType').value,match=type==='REVERSAL'?'PAYMENT':type==='REFUND'?'CREDIT':null,old=$('purchasePayLink').value;
  $('purchasePayLink').replaceChildren(new Option('Ei valittu',''),...purchaseEvents.filter(e=>e.entry_type===match).map(e=>new Option(purchaseEventLabel(e.entry_type)+' · '+e.accounting_date+' · '+e.event_id,e.event_id)));
  if([...$('purchasePayLink').options].some(o=>o.value===old))$('purchasePayLink').value=old;
}
$('purchasePaymentType').onchange=purchaseLinks;
function purchaseRenderProjection(r,id,date){
  if(r.test_only!==true||r.purchase_id!==id||r.as_of!==date||!Array.isArray(r.proposals)||!r.proposals.every(p=>p.purchase_id===id&&purchaseBalanced(p)))throw Error('TESTI-ostoehdotus ei ole varmennettu tai tasapainossa.');
  purchaseEvents=r.proposals;purchaseLinks();
  const p=r.projection||{},amounts=$('purchaseProjection');amounts.replaceChildren();
  if(Number.isSafeInteger(p.deferred_vat_cents)&&Number.isSafeInteger(p.reportable_vat_cents)){const q=document.createElement('p');q.textContent='Lähdetapahtumista laskettu, ei vielä kirjattu: odottava ALV '+money(p.deferred_vat_cents)+' · vähennettävä ALV '+money(p.reportable_vat_cents);amounts.append(q);}
  table($('purchaseProposalRows'),['Tapahtuma / päivä','ALV-kuukausi','Tili / selite','Debet','Kredit','Tila'],r.proposals.flatMap((p)=>p.lines.map((l,n)=>{let status='';if(!n){status=p.status==='POSTED_TEST'?'Kirjattu TESTI':p.can_approve===true?'': 'Odottaa aiempaa kirjausta / avointa kautta';if(false /* TEST gateway: no accounting writes */){const b=document.createElement('button');b.type='button';b.textContent='Tarkista ja hyväksy';b.onclick=()=>{purchaseProposal={proposal:p,id,date};$('purchaseApprovalSelected').textContent=purchaseEventLabel(p.entry_type)+' · '+p.accounting_date+' · Debet ja kredit '+money(p.total_debit_cents);$('purchaseApproveReason').value='';ui();};status=b;}}return [n?'':purchaseEventLabel(p.entry_type)+' · '+p.accounting_date,n?'':p.vat_period_id,l.account_code+' · '+purchaseRoleName(l.role),money(l.debit_cents),money(l.credit_cents),status];})),[3,4]);
}
function purchaseRenderJournal(j,id,date){
  if(j.test_only!==true||j.official_vat_return!==false||j.scope!=='POSTED_TEST_CASH_PURCHASES_ONLY'||j.purchase_id!==id||j.as_of!==date||!Array.isArray(j.entries)||!Array.isArray(j.periods)||!['deductible_input_vat_cents','deferred_input_vat_cents','expense_net_debit_cents','payables_net_credit_cents'].every(k=>Number.isSafeInteger(j[k])))throw Error('TESTI-ostopäiväkirjaa ei voitu varmistaa.');
  const out=$('purchaseJournal'),p=document.createElement('p'),periods=document.createElement('div'),rows=document.createElement('div');periods.className=rows.className='tablewrap';
  p.textContent='Kirjattu TESTI: vähennettävä ALV '+money(j.deductible_input_vat_cents)+' · odottava ALV '+money(j.deferred_input_vat_cents)+' · ostokulut '+money(j.expense_net_debit_cents)+' · ostovelat '+money(j.payables_net_credit_cents);
  table(periods,['ALV-kuukausi','Vähennettävä ALV / TESTI'],j.periods.map(r=>[r.period_id,money(r.deductible_input_vat_cents)]),[1]);
  table(rows,['Päivä','Tapahtuma','Tili','Selite','Debet','Kredit'],j.entries.flatMap(e=>(e.proposal_json?.lines||[]).map(l=>[e.accounting_date,purchaseEventLabel(e.entry_type),l.account_code,purchaseRoleName(l.role),money(l.debit_cents),money(l.credit_cents)])),[4,5]);out.replaceChildren(p,periods,rows);
}
async function purchaseLoadProposals(){
  purchaseRequire();const id=purchaseId(),date=$('purchaseAsOf').value;if(!id||!date)throw Error('Valitse TESTI-tosite ja tarkastelupäivä.');clearPurchaseProposals();const q={purchase_id:id,as_of:date};
  const r=await call('accounting.cashVatPurchaseProposals',q);const j=await call('accounting.cashVatPurchaseJournal',q);
  if(purchaseId()!==id||$('purchaseAsOf').value!==date)return;purchaseRenderJournal(j,id,date);purchaseRenderProjection(r,id,date);
}
$('purchaseProposals').onclick=job(purchaseLoadProposals);
$('purchaseApprove').onclick=job(async()=>{
  purchaseRequire();const selected=purchaseProposal,p=selected?.proposal,id=purchaseId(),as_of=$('purchaseAsOf').value;
  if(selected?.id!==id||selected?.date!==as_of||!purchaseBalanced(p)||p.purchase_id!==id||p.status!=='PROPOSED'||p.can_approve!==true||!purchaseEvents.includes(p))throw Error('Ehdotus on vanhentunut. Hae uudelleen.');
  const review_reason=purchaseReason('purchaseApproveReason');if(!confirm('Hyväksytäänkö tämä synteettinen TESTI-kirjaus?'))return;
  purchaseProposal=null;await call('accounting.approveCashVatPurchaseEvent',{purchase_id:id,as_of,source_key:p.source_key,fingerprint:p.fingerprint,confirm_post:true,review_reason});await purchaseLoadProposals();tell('TESTI-kirjaus hyväksytty. Ei tuotantokirjausta.');
});
$('purchaseRecord').onclick=job(async()=>{
  purchaseRequire();if(!$('purchaseConfirmSource').checked)throw Error('Vahvista synteettisen lähdetositteen tarkastus.');
  const date=$('purchaseDate').value,source={document_kind:$('purchaseKind').value,supplier_key:purchaseSynthetic('purchaseSupplier'),document_number:purchaseSynthetic('purchaseDocument'),evidence_id:purchaseSynthetic('purchaseEvidence'),evidence_sha256:purchaseDigest('purchaseDigest'),invoice_date:date,performance_date:date,gross_cents:purchaseAmount('purchaseGross'),vat_cents:purchaseAmount('purchaseVat'),currency:'EUR',domestic:true,ordinary:true,fully_deductible:true,tax_code:'FI_STANDARD',vat_bps:2550},review_reason=purchaseReason('purchaseSourceReason');
  if(!confirm('Tallennetaanko synteettinen TESTI-tosite?'))return;
  const r=await call('accounting.recordCashVatPurchase',{source,confirm_review:true,review_reason});$('purchaseConfirmSource').checked=false;await loadPurchases(false,r.purchase.purchase_id);tell('Synteettinen TESTI-tosite tallennettu. Ei tuotantokirjausta.');
});
$('purchasePayment').onclick=job(async()=>{
  purchaseRequire();const id=purchaseId(),date=$('purchasePayDate').value,type=$('purchasePaymentType').value,link=$('purchasePayLink').value,ref=purchaseText('purchaseReference');
  if(!id||type!=='PAYMENT'&&!link)throw Error('Valitse TESTI-tosite ja aiempi tapahtuma.');
  const payment={source:'SYNTHETIC',external_account_key:purchaseSynthetic('purchaseBank'),external_transaction_id:purchaseSynthetic('purchaseTransaction'),amount_cents:purchaseAmount('purchasePayGross')*(type==='PAYMENT'?1:-1),booking_date:date,value_date:date,reference:ref?purchaseSynthetic('purchaseReference'):null,evidence_id:purchaseSynthetic('purchasePayEvidence'),evidence_sha256:purchaseDigest('purchasePayDigest'),...(type==='REVERSAL'?{reverses_payment_id:link}:type==='REFUND'?{refunds_credit_id:link}:{})},review_reason=purchaseReason('purchasePayReason');
  if(!confirm('Tallennetaanko synteettinen TESTI-maksutosite? Tämä ei siirrä rahaa.'))return;
  await call('accounting.recordCashVatPurchasePayment',{purchase_id:id,payment,confirm_review:true,review_reason});await purchaseLoadProposals();tell('TESTI-maksutosite tallennettu. Ei maksutoimeksiantoa.');
});
$('purchaseCredit').onclick=job(async()=>{
  purchaseRequire();const id=purchaseId();if(!id)throw Error('Valitse TESTI-tosite.');
  const credit={document_number:purchaseSynthetic('purchaseCreditDocument'),evidence_id:purchaseSynthetic('purchaseCreditEvidence'),evidence_sha256:purchaseDigest('purchaseCreditDigest'),issue_date:$('purchaseCreditDate').value,gross_cents:purchaseAmount('purchaseCreditGross'),vat_cents:purchaseAmount('purchaseCreditVat'),allocation:$('purchaseCreditAllocation').value==='split'?{pending:{gross_cents:purchaseAmount('purchasePendingGross',true),vat_cents:purchaseAmount('purchasePendingVat',true)},paid:{gross_cents:purchaseAmount('purchasePaidGross',true),vat_cents:purchaseAmount('purchasePaidVat',true)}}:null},review_reason=purchaseReason('purchaseCreditReason');
  if(!confirm('Tallennetaanko synteettinen TESTI-hyvitystosite?'))return;
  await call('accounting.recordCashVatPurchaseCredit',{purchase_id:id,credit,confirm_review:true,review_reason});await purchaseLoadProposals();tell('TESTI-hyvitystosite tallennettu. Ei tuotantokirjausta.');
});


$('archive').onclick=job(async()=>{const d=await call('pdf.archive',{invoice_id:current.invoice.invoice_id});showPdf(d.archive_id);tell('PDF arkistoitu. Voit avata ja lähettää sen itse.');});
$('recover').onclick=job(async()=>{const r=await billingClient.reviewPending();tell('Palautustila: '+r.state+'. Päivitä lista ja tarkista viimeisin lasku ennen jatkamista.');await refresh();});
$('reset').onclick=()=>{if(!current||confirm('Suljetaanko nykyinen lasku? Tallennetut TEST-laskut säilyvät.'))reset();};$('refresh').onclick=job(()=>refresh());$('more').onclick=job(()=>refresh(true));reset();$('refresh').click();


function suppressWrites(){
 const ids=['archive','previewOpeningImport','previewBankImport','approveSales','approveCashEvent','reviewCashMonth','recordOpeningImport','approveOpening','approveOpeningSettlement','recordIntake','matchIntake','purchaseRecord','purchaseApprove','purchasePayment','purchaseCredit'];
 for(const id of ids){const el=$(id);if(el){el.hidden=true;el.disabled=true;el.onclick=null;}}
 for(const el of scope.querySelectorAll('#intakeTest details,#purchaseTest details,#openingImportFields,#bankImportFields'))el.hidden=true;
 for(const id of ['intakeBankAccount','intakeBankTransaction','intakeBankAmount','intakeBankDate','intakeBankEvidence','intakeBankDigest','intakeBankReason']){
   const p=$(id)?.closest('label');if(p)p.hidden=true;
 }
 for(const id of ['approvalFields','cashEventApproval','cashMonthApproval','purchaseApproval','openingApproveFields','openingSettlementApproval','openingImportApproval']){const el=$(id);if(el)el.hidden=true;}
 // No draft or accounting proposal for a real customer can enter this scope.
}

suppressWrites();
return {showPanel(name){for(const p of scope.querySelectorAll('[data-panel]'))p.hidden=p.dataset.panel!==name;}};
}
return {css,mount};
});
