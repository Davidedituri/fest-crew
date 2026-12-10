/**
 * ============================================================
 * FEST-CREW vzw — automatisering van de websiteformulieren
 * ============================================================
 * Gratis, via Google Apps Script. Wat dit doet bij elke inzending:
 *
 *  1. Vrijwilliger meldt zich aan
 *     - mail naar Fest-Crew:  "Nieuwe persoon aanmelding personeel: …"
 *     - rij in tabblad "Vrijwilligers"
 *     - één rij per gekozen event in "Shiftvoorkeuren"
 *       (filter op event = je planningslijst)
 *     - telling per event en shift in "Overzicht per event"
 *     - bevestigingsmail naar de vrijwilliger
 *
 *  2. Festival vraagt personeel aan
 *     - mail naar Fest-Crew:  "Aanvraag festival: …"
 *     - rij in tabblad "Festivalaanvragen"
 *     - bevestigingsmail naar de organisator
 *
 *  3. Goed doel neemt contact op
 *     - mail naar Fest-Crew:  "Aanvraag goed doel: …"
 *     - rij in tabblad "Goede doelen"
 *     - bevestigingsmail naar het goede doel
 *
 *  4. Vraag via contactformulier
 *     - mail naar Fest-Crew:  "Vraag via website: …"
 *     - rij in tabblad "Vragen"
 *
 * Excel: in het menu "Fest-Crew" kan je jezelf een .xlsx-kopie
 * mailen, of dat elke maandag automatisch laten gebeuren.
 *
 * Installatie: zie README.md in de websitemap.
 * ============================================================
 */

// ==================== INSTELLINGEN ====================
const NOTIFICATION_EMAIL = "festcrew@outlook.be";  // waar de meldingen naartoe gaan
const AFZENDER_NAAM = "Fest-Crew vzw";
const STUUR_BEVESTIGING = false;                 // true = ook een bevestigingsmail naar wie het formulier invult
const SHIFTS = ["Ochtend", "Avond", "Nacht"];    // moet gelijk zijn aan SHIFTS in assets/js/config.js
const SHEET_ID = "1-M6wrFnBbCOaxiPV0Vi_EQT-ZguCQuHlF6cjwd53a2Q"; // het Google Sheet "Fest-Crew overzicht"
function boek() { return SpreadsheetApp.openById(SHEET_ID); }
// ======================================================

const TAB = {
  VRIJ: "Vrijwilligers",
  SHIFT: "Shiftvoorkeuren",
  OVERZICHT: "Overzicht per event",
  FEST: "Festivalaanvragen",
  GOED: "Goede doelen",
  VRAAG: "Vragen"
};
const STATUS = {
  VRIJ: ["Nieuw", "Gecontacteerd", "Ingepland", "Niet beschikbaar"],
  FEST: ["Nieuw", "In bespreking", "Bevestigd", "Afgewezen"],
  VRAAG: ["Nieuw", "Beantwoord"],
  GOED: ["Nieuw", "In gesprek", "Steunen we", "Niet nu"]
};

const HEADERS = {
  VRIJ: ["Ontvangen", "Status", "Voornaam", "Achternaam", "E-mail", "Telefoon", "Geboortedatum", "Leeftijd",
         "Gemeente", "T-shirt", "Talen", "Events en shiften", "Takenvoorkeur", "Vergoeding", "Ervaring",
         "Extra", "Samen met", "Opmerkingen", "ID"],
  SHIFT: ["Ontvangen", "Event", "Voornaam", "Achternaam", "Telefoon", "E-mail"]
         .concat(SHIFTS)
         .concat(["Takenvoorkeur", "Vergoeding", "T-shirt", "Status", "ID"]),
  FEST: ["Ontvangen", "Status", "Organisatie", "Event", "Contactpersoon", "Functie", "E-mail", "Telefoon",
         "Website", "Locatie", "Eerste dag", "Laatste dag", "Bezoekers per dag", "Opbouw/afbouw",
         "Totaal personen per dag", "Taken en aantallen", "Shiften", "Shifturen", "Info over taken",
         "Wat ze bieden", "Vergoeding p.p./dag (€)", "Andere afspraken", "Opmerkingen", "ID"],
  VRAAG: ["Ontvangen", "Status", "Naam", "E-mail", "Vraag"],
  GOED: ["Ontvangen", "Status", "Organisatie", "Contactpersoon", "E-mail", "Telefoon", "Website",
         "Over de organisatie", "Gevraagde hulp", "Toelichting", "ID"]
};

/* ---------------------------------------------------------------- */
/*  Ontvangen                                                        */
/* ---------------------------------------------------------------- */

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.tryLock(15000);
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || "{}");

    // Spamfilters: verborgen veld ingevuld, of formulier in minder dan 4 seconden ingevuld
    if (d.hp_veld) return json({ ok: true });
    if (typeof d.elapsed === "number" && d.elapsed < 4) return json({ ok: true });

    if (d.type === "vrijwilliger") verwerkVrijwilliger(d);
    else if (d.type === "festival") verwerkFestival(d);
    else if (d.type === "vraag") verwerkVraag(d);
    else if (d.type === "goeddoel") verwerkGoedDoel(d);
    else throw new Error("Onbekend formuliertype: " + d.type);

    return json({ ok: true });
  } catch (err) {
    MailApp.sendEmail(NOTIFICATION_EMAIL, "[Fest-Crew website] Fout bij een inzending",
      "Er liep iets mis bij het verwerken van een formulier. De gegevens staan hieronder, zodat er niets verloren gaat.\n\n" +
      "Fout: " + err + "\n\nGegevens:\n" + ((e && e.postData && e.postData.contents) || "(leeg)"));
    return json({ ok: false });
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return ContentService.createTextOutput("De Fest-Crew formulieren zijn actief.");
}

/* ---------------------------------------------------------------- */
/*  1. Vrijwilliger                                                  */
/* ---------------------------------------------------------------- */

function verwerkVrijwilliger(d) {
  const nu = new Date();
  const id = "V-" + Utilities.formatDate(nu, "Europe/Brussels", "yyMMdd-HHmmss");
  const events = Array.isArray(d.events) ? d.events : [];
  const eventsTekst = events.map(function (ev) {
    return ev.name + ": " + (ev.shifts || []).join(", ");
  }).join("\n");
  const taken = lijst(d.functies);
  const naam = (d.voornaam || "") + " " + (d.achternaam || "");

  tab("VRIJ").appendRow(veilig([
    nu, "Nieuw", d.voornaam, d.achternaam, d.email, d.telefoon, d.geboortedatum, leeftijd(d.geboortedatum),
    d.gemeente, d.tshirt, lijst(d.talen), eventsTekst, taken, d.vergoeding, d.ervaring,
    lijst(d.extra), d.samen_met, d.opmerkingen, id
  ]));

  const shiftTab = tab("SHIFT");
  events.forEach(function (ev) {
    const gekozen = ev.shifts || [];
    const vinkjes = SHIFTS.map(function (s) { return gekozen.indexOf(s) !== -1 ? 1 : 0; });
    shiftTab.appendRow(veilig(
      [nu, ev.name, d.voornaam, d.achternaam, d.telefoon, d.email]
        .concat(vinkjes)
        .concat([taken, d.vergoeding, d.tshirt, "Nieuw", id])
    ));
  });

  const rijen = [
    ["Naam", naam], ["E-mail", d.email], ["Telefoon", d.telefoon],
    ["Geboortedatum", d.geboortedatum + " (" + leeftijd(d.geboortedatum) + " jaar)"],
    ["Gemeente", d.gemeente], ["T-shirt", d.tshirt], ["Talen", lijst(d.talen)],
    ["Events en shiften", eventsTekst], ["Takenvoorkeur", taken], ["Vergoeding", d.vergoeding],
    ["Ervaring", d.ervaring], ["Extra", lijst(d.extra)], ["Samen met", d.samen_met], ["Opmerkingen", d.opmerkingen]
  ];
  stuurMelding(
    "Nieuwe persoon aanmelding personeel: " + naam,
    "Nieuwe aanmelding als vrijwilliger",
    rijen, d.email, TAB.VRIJ
  );

  if (STUUR_BEVESTIGING && d.email) {
    stuurBevestiging(d.email,
      "We hebben je aanmelding ontvangen",
      "Hallo " + (d.voornaam || "") + ",",
      "Bedankt voor je aanmelding bij Fest-Crew. Dit hebben we van je ontvangen:",
      [["Events en shiften", eventsTekst], ["Takenvoorkeur", taken || "Geen voorkeur"], ["Vergoeding", d.vergoeding]],
      "Zodra de planning voor jouw events rond is, nemen we contact met je op. Klopt er iets niet? Antwoord gewoon op deze mail.");
  }
}

/* ---------------------------------------------------------------- */
/*  2. Festival vraagt personeel aan                                 */
/* ---------------------------------------------------------------- */

function verwerkFestival(d) {
  const nu = new Date();
  const id = "F-" + Utilities.formatDate(nu, "Europe/Brussels", "yyMMdd-HHmmss");
  const taken = (Array.isArray(d.taken) ? d.taken : []).map(function (t) {
    return t.taak + ": " + t.aantal;
  }).join("\n");
  const periode = d.start === d.einde ? d.start : d.start + " tot " + d.einde;

  tab("FEST").appendRow(veilig([
    nu, "Nieuw", d.organisatie, d.event, d.contactpersoon, d.functie_contact, d.email, d.telefoon,
    d.website_event, d.locatie, d.start, d.einde, d.bezoekers, d.opbouw, d.totaal, taken,
    lijst(d.shiften), d.shifturen, d.taken_info, lijst(d.biedt), d.vergoeding_bedrag,
    d.andere_afspraken, d.opmerkingen, id
  ]));

  const rijen = [
    ["Organisatie", d.organisatie], ["Event", d.event], ["Periode", periode], ["Locatie", d.locatie],
    ["Contactpersoon", d.contactpersoon + (d.functie_contact ? " (" + d.functie_contact + ")" : "")],
    ["E-mail", d.email], ["Telefoon", d.telefoon], ["Website", d.website_event],
    ["Bezoekers per dag", d.bezoekers], ["Opbouw/afbouw", d.opbouw],
    ["Totaal personen per dag", d.totaal], ["Taken en aantallen", taken], ["Shiften", lijst(d.shiften)],
    ["Shifturen", d.shifturen], ["Info over taken", d.taken_info], ["Wat ze bieden", lijst(d.biedt)],
    ["Vergoeding p.p./dag", d.vergoeding_bedrag ? "€ " + d.vergoeding_bedrag : ""],
    ["Andere afspraken", d.andere_afspraken], ["Opmerkingen", d.opmerkingen]
  ];
  stuurMelding(
    "Aanvraag festival: " + d.event + " (" + d.organisatie + "), " + d.totaal + " personen per dag",
    "Nieuwe aanvraag voor personeel",
    rijen, d.email, TAB.FEST
  );

  if (STUUR_BEVESTIGING && d.email) {
    stuurBevestiging(d.email,
      "We hebben jullie aanvraag ontvangen",
      "Beste " + (d.contactpersoon || "") + ",",
      "Bedankt voor jullie aanvraag. Dit hebben we ontvangen:",
      [["Event", d.event], ["Periode", periode], ["Personeel", taken]],
      "We bekijken de aanvraag en nemen zo snel mogelijk contact op met een voorstel.");
  }
}

/* ---------------------------------------------------------------- */
/*  3. Goed doel                                                     */
/* ---------------------------------------------------------------- */

function verwerkGoedDoel(d) {
  const nu = new Date();
  const id = "G-" + Utilities.formatDate(nu, "Europe/Brussels", "yyMMdd-HHmmss");
  tab("GOED").appendRow(veilig([
    nu, "Nieuw", d.organisatie, d.contactpersoon, d.email, d.telefoon, d.website_doel,
    d.over_doel, lijst(d.hulp), d.vraag, id
  ]));
  const rijen = [
    ["Organisatie", d.organisatie], ["Contactpersoon", d.contactpersoon], ["E-mail", d.email],
    ["Telefoon", d.telefoon], ["Website", d.website_doel], ["Over de organisatie", d.over_doel],
    ["Gevraagde hulp", lijst(d.hulp)], ["Toelichting", d.vraag]
  ];
  stuurMelding("Aanvraag goed doel: " + d.organisatie, "Nieuwe aanvraag van een goed doel", rijen, d.email, TAB.GOED);
  if (STUUR_BEVESTIGING && d.email) {
    stuurBevestiging(d.email,
      "We hebben jullie bericht ontvangen",
      "Beste " + (d.contactpersoon || "") + ",",
      "Bedankt om Fest-Crew te contacteren. Dit hebben we ontvangen:",
      [["Organisatie", d.organisatie], ["Gevraagde hulp", lijst(d.hulp)], ["Toelichting", d.vraag]],
      "We lezen alles aandachtig en nemen contact met jullie op.");
  }
}

/* ---------------------------------------------------------------- */
/*  4. Vraag                                                         */
/* ---------------------------------------------------------------- */

function verwerkVraag(d) {
  tab("VRAAG").appendRow(veilig([new Date(), "Nieuw", d.naam, d.email, d.bericht]));
  stuurMelding("Vraag via website: " + d.naam, "Nieuwe vraag via de website",
    [["Naam", d.naam], ["E-mail", d.email], ["Vraag", d.bericht]], d.email, TAB.VRAAG);
}

/* ---------------------------------------------------------------- */
/*  Mails                                                            */
/* ---------------------------------------------------------------- */

function tabel(rijen) {
  return '<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;max-width:640px;font:15px/1.5 Arial,sans-serif;color:#1A1D24">' +
    rijen.filter(function (r) { return r[1] !== undefined && r[1] !== null && String(r[1]).trim() !== ""; })
      .map(function (r) {
        return '<tr><td style="padding:9px 14px 9px 0;border-bottom:1px solid #E5DECF;font-weight:bold;vertical-align:top;white-space:nowrap">' + esc(r[0]) +
          '</td><td style="padding:9px 0;border-bottom:1px solid #E5DECF">' + esc(r[1]).replace(/\n/g, "<br>") + "</td></tr>";
      }).join("") + "</table>";
}

function stuurMelding(onderwerp, titel, rijen, antwoordAan, tabNaam) {
  const url = boek().getUrl();
  const html =
    '<div style="font:15px/1.5 Arial,sans-serif;color:#1A1D24">' +
    '<h2 style="font-size:20px;margin:0 0 16px;color:#13213C">' + esc(titel) + "</h2>" +
    tabel(rijen) +
    '<p style="margin-top:22px"><a href="' + url + '" style="background:#13213C;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none;font-weight:bold">Open het overzicht</a></p>' +
    '<p style="color:#4A5060;font-size:13px">Staat ook in het tabblad "' + esc(tabNaam) + '". Antwoorden op deze mail gaat rechtstreeks naar de afzender.</p></div>';
  const opties = { htmlBody: html, name: "Fest-Crew website" };
  if (antwoordAan && /@/.test(antwoordAan)) opties.replyTo = antwoordAan;
  MailApp.sendEmail(NOTIFICATION_EMAIL, onderwerp, platteTekst(rijen), opties);
}

function stuurBevestiging(aan, onderwerp, aanhef, intro, rijen, slot) {
  const html =
    '<div style="font:15px/1.6 Arial,sans-serif;color:#1A1D24;max-width:640px">' +
    "<p>" + esc(aanhef) + "</p><p>" + esc(intro) + "</p>" + tabel(rijen) +
    '<p style="margin-top:18px">' + esc(slot) + "</p>" +
    "<p>Groeten,<br><b>Fest-Crew vzw</b><br>" + NOTIFICATION_EMAIL + "</p></div>";
  MailApp.sendEmail(aan, onderwerp + " | Fest-Crew", aanhef + "\n\n" + intro + "\n\n" + platteTekst(rijen) + "\n\n" + slot,
    { htmlBody: html, name: AFZENDER_NAAM, replyTo: NOTIFICATION_EMAIL });
}

function platteTekst(rijen) {
  return rijen.filter(function (r) { return r[1]; }).map(function (r) { return r[0] + ": " + r[1]; }).join("\n");
}

/* ---------------------------------------------------------------- */
/*  Sheet                                                            */
/* ---------------------------------------------------------------- */

function tab(key) {
  const ss = boek();
  let sh = ss.getSheetByName(TAB[key]);
  if (!sh) sh = ss.insertSheet(TAB[key]);
  if (sh.getLastRow() === 0) maakKop(sh, key);
  return sh;
}

function maakKop(sh, key) {
  const kop = HEADERS[key];
  sh.getRange(1, 1, 1, kop.length).setValues([kop])
    .setFontWeight("bold").setBackground("#13213C").setFontColor("#FFFFFF").setWrap(true);
  sh.setFrozenRows(1);
  sh.setColumnWidths(1, kop.length, 150);
  sh.getRange(2, 1, sh.getMaxRows() - 1, 1).setNumberFormat("dd/mm/yyyy hh:mm");

  // keuzelijst voor Status + kleuren
  const statusKol = kop.indexOf("Status") + 1;
  const keuzes = STATUS[key] || STATUS.VRIJ;
  if (statusKol > 0) {
    const r = sh.getRange(2, statusKol, sh.getMaxRows() - 1, 1);
    r.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(keuzes, true).build());
    const kleuren = { "Nieuw": "#FFF4B8", "Ingepland": "#CDEFF0", "Bevestigd": "#CDEFF0", "Beantwoord": "#CDEFF0", "Steunen we": "#CDEFF0", "In gesprek": "#E6E1F5", "Niet nu": "#EEEEEE",
                      "Gecontacteerd": "#E6E1F5", "In bespreking": "#E6E1F5", "Niet beschikbaar": "#EEEEEE", "Afgewezen": "#EEEEEE" };
    sh.setConditionalFormatRules(keuzes.map(function (k) {
      return SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(k).setBackground(kleuren[k] || "#FFFFFF").setRanges([r]).build();
    }));
  }
  if (key === "SHIFT") {
    sh.setColumnWidths(7, SHIFTS.length, 80);
    sh.getRange(2, 7, sh.getMaxRows() - 1, SHIFTS.length).setNumberFormat('0;0;""'); // 1 = ja, 0 wordt niet getoond
    maakOverzicht();
  }
}

/* Tabblad met per event: aantal aanmeldingen en aantal per shift (rekent automatisch mee). */
function maakOverzicht() {
  const ss = boek();
  let sh = ss.getSheetByName(TAB.OVERZICHT);
  if (!sh) sh = ss.insertSheet(TAB.OVERZICHT, 0);
  sh.clear();
  const eersteShiftKol = 7; // kolom G
  const kol = function (n) { return String.fromCharCode(64 + n); };
  const sommen = SHIFTS.map(function (s, i) { return "sum(" + kol(eersteShiftKol + i) + ")"; });
  const labels = SHIFTS.map(function (s, i) { return sommen[i] + " '" + s + "'"; });
  const laatste = kol(eersteShiftKol + SHIFTS.length - 1);
  const query = "select B, count(C), " + sommen.join(", ") +
    " where B is not null group by B order by B label count(C) 'Aanmeldingen', " + labels.join(", ");
  sh.getRange("A1").setValue("Overzicht per event (wordt automatisch bijgewerkt)").setFontWeight("bold").setFontSize(13);
  const sep = /^en/.test(ss.getSpreadsheetLocale()) ? "," : ";"; // Belgische/Nederlandse instellingen gebruiken ;
  sh.getRange("A3").setFormula("=IFERROR(QUERY('" + TAB.SHIFT + "'!A:" + laatste + sep + ' "' + query + '"' + sep + " 1)" + sep + ' "Nog geen aanmeldingen")');
  sh.getRange(3, 1, 1, 2 + SHIFTS.length).setFontWeight("bold").setBackground("#13213C").setFontColor("#FFFFFF");
  sh.setColumnWidth(1, 220);
}

/* ---------------------------------------------------------------- */
/*  Menu + Excel                                                     */
/* ---------------------------------------------------------------- */

function onOpen() {
  SpreadsheetApp.getUi().createMenu("Fest-Crew")
    .addItem("Mail mij nu een Excel-kopie (.xlsx)", "mailExcelKopie")
    .addItem("Elke maandag automatisch een Excel-kopie mailen", "zetWekelijkseExcelAan")
    .addItem("Wekelijkse Excel-mail stoppen", "zetWekelijkseExcelUit")
    .addSeparator()
    .addItem("Tabbladen (opnieuw) klaarzetten", "installeer")
    .addToUi();
}

/* Voer dit één keer uit na het plakken van het script (zie README). */
function installeer() {
  ["VRIJ", "SHIFT", "FEST", "GOED", "VRAAG"].forEach(tab);
  maakOverzicht();
  const ss = boek();
  const leeg = ss.getSheetByName("Blad1") || ss.getSheetByName("Sheet1");
  if (leeg && leeg.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(leeg);
  DriveApp.getFileById(ss.getId()); // vraagt meteen toestemming voor de Excel-export
}

function mailExcelKopie() {
  const ss = boek();
  const datum = Utilities.formatDate(new Date(), "Europe/Brussels", "yyyy-MM-dd");
  const blob = UrlFetchApp.fetch(
    "https://docs.google.com/spreadsheets/d/" + ss.getId() + "/export?format=xlsx",
    { headers: { Authorization: "Bearer " + ScriptApp.getOAuthToken() } }
  ).getBlob().setName("Fest-Crew overzicht " + datum + ".xlsx");
  MailApp.sendEmail({
    to: NOTIFICATION_EMAIL,
    subject: "Fest-Crew overzicht (Excel) " + datum,
    body: "In bijlage het volledige overzicht van vrijwilligers, shiftvoorkeuren en festivalaanvragen als Excel-bestand.\n\nAltijd de actuele versie: " + ss.getUrl(),
    attachments: [blob],
    name: "Fest-Crew website"
  });
}

function zetWekelijkseExcelAan() {
  zetWekelijkseExcelUit();
  ScriptApp.newTrigger("mailExcelKopie").timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(8).create();
  try { SpreadsheetApp.getUi().alert("Je krijgt nu elke maandagochtend een Excel-kopie in je mailbox."); } catch (e) {}
}

function zetWekelijkseExcelUit() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === "mailExcelKopie") ScriptApp.deleteTrigger(t);
  });
}

/* ---------------------------------------------------------------- */
/*  Hulpjes                                                          */
/* ---------------------------------------------------------------- */

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
function lijst(v) { return Array.isArray(v) ? v.join(", ") : (v || ""); }
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
  });
}
/* Beschermt het Sheet: tekst die met = + - @ begint wordt geen formule. */
function veilig(rij) {
  return rij.map(function (v) {
    if (v instanceof Date || typeof v === "number") return v;
    let s = String(v == null ? "" : v).slice(0, 3000);
    if (/^[=+\-@]/.test(s) || /^0\d/.test(s)) s = "'" + s; // ook gsm-nummers met 0 vooraan als tekst
    return s;
  });
}
function leeftijd(iso) {
  if (!iso) return "";
  const g = new Date(iso), n = new Date();
  if (isNaN(g)) return "";
  let a = n.getFullYear() - g.getFullYear();
  if (n.getMonth() < g.getMonth() || (n.getMonth() === g.getMonth() && n.getDate() < g.getDate())) a--;
  return a;
}
