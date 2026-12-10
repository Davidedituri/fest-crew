/* ============================================================
   FEST-CREW — instellingen
   Dit is het ENIGE bestand dat je normaal moet aanpassen.
   ============================================================ */

window.FESTCREW = {

  /* 1. Plak hier de Web-app-URL van je Google Apps Script
        (zie README.md, stap 3). Zolang dit leeg is, tonen de
        formulieren een melding dat ze nog niet gekoppeld zijn. */
  FORM_ENDPOINT: "https://script.google.com/macros/s/AKfycbwrWyL-ADLJF3va9ROKDWo_WwFiOpaQY0mIdOff6nZtEdVWS6ac-r69YU931lAKX5zoYA/exec",

  /* 2. Umami-statistieken (gratis, zonder cookies).
        Plak hier je Website ID uit umami.is (zie README.md). */
  UMAMI_WEBSITE_ID: "1c267ed2-8066-4927-9c22-345eb3c57bbe",
  UMAMI_SCRIPT: "https://cloud.umami.is/script.js",

  /* 3. Shiften waaruit vrijwilligers per event kunnen kiezen.
        Pas je dit aan? Doe dan hetzelfde in backend/apps-script.gs (SHIFTS). */
  SHIFTS: ["Ochtend", "Avond", "Nacht"],

  /* 4. Events waarvoor vrijwilligers zich kunnen aanmelden.
        Zet hier de events van het komende seizoen, met datum en plaats.
        Een event weghalen = de regel verwijderen. */
  EVENTS: [
    { name: "Pukkelpop",          date: "Datum volgt", place: "Kiewit, Hasselt" },
    { name: "Tomorrowland",       date: "Datum volgt", place: "Boom" },
    { name: "Graspop Metal Meeting", date: "Datum volgt", place: "Dessel" },
    { name: "Extrema Outdoor",    date: "Datum volgt", place: "Houthalen-Helchteren" },
    { name: "Legacy Festival",    date: "Datum volgt", place: "" },
    { name: "Nexus",              date: "Datum volgt", place: "" },
    { name: "Sunrise Festival",   date: "Datum volgt", place: "" },
    { name: "Rampage Open Air",   date: "Datum volgt", place: "" },
    { name: "Garnizoen",          date: "Datum volgt", place: "" },
    { name: "Beer Experience",    date: "Datum volgt", place: "" }
  ],

  /* 5. Taken die een festival kan aanvragen (en vrijwilligers kunnen kiezen). */
  TASKS: ["Bar", "Gatekeeping", "Parking", "Straatpost / verkeer", "Opbouw & afbouw", "Andere"]
};
