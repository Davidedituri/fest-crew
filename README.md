# Fest-Crew website

Statische website (HTML, CSS, JavaScript) voor GitHub Pages. Geen build-stap, geen kosten.

```
index.html                 Startpagina
festivals.html             Festivals waar de crew stond
vrijwilliger.html          Info + aanmeldformulier vrijwilligers
personeel-aanvragen.html   Info + aanvraagformulier voor festivals/events
goede-doelen.html          Info over goede doelen + contactformulier voor goede doelen
contact.html               Contactgegevens + vragenformulier
privacy.html               Privacyverklaring
404.html                   Pagina niet gevonden
assets/js/config.js        ← INSTELLINGEN: formulierlink, Umami, events, shiften, taken
assets/css/style.css       Vormgeving
assets/fonts/               Lettertypes (zelf gehost: geen Google Fonts, sneller en privacyvriendelijk)
backend/apps-script.gs     De automatisering (mail + Google Sheet / Excel)
_originelen/               Originele foto's (niet online, staat in .gitignore)
```

---

## Hoe de automatisering werkt

```
Website-formulier ──► Google Apps Script (gratis) ──┬─► mail naar festcrew@outlook.be
                                                     ├─► rij in Google Sheet (downloadbaar als Excel)
                                                     └─► bevestigingsmail naar wie het invulde
```

| Formulier | Onderwerp van de mail | Tabblad in het Sheet |
|---|---|---|
| Vrijwilliger meldt zich aan | `Nieuwe persoon aanmelding personeel: Voornaam Naam` | **Vrijwilligers** + per event een rij in **Shiftvoorkeuren** |
| Festival vraagt personeel | `Aanvraag festival: Event (Organisatie), 25 personen per dag` | **Festivalaanvragen** |
| Goed doel neemt contact op | `Aanvraag goed doel: Organisatie` | **Goede doelen** |
| Contactformulier | `Vraag via website: Naam` | **Vragen** |

Extra tabblad **Overzicht per event** telt automatisch hoeveel mensen zich per event hebben aangemeld en hoeveel per shift (ochtend, avond, nacht).
In **Shiftvoorkeuren** zet je een filter op de kolom *Event* en je hebt meteen je planningslijst.
Elke rij heeft een kolom **Status** met een keuzelijst (Nieuw, Gecontacteerd, Ingepland, …).

**Excel:** in het Sheet staat bovenaan een menu **Fest-Crew** met:
- *Mail mij nu een Excel-kopie (.xlsx)*
- *Elke maandag automatisch een Excel-kopie mailen*

Je kan het Sheet ook altijd zelf downloaden via **Bestand → Downloaden → Microsoft Excel (.xlsx)**.

---

## Eenmalige installatie (± 10 minuten)

Doe dit met het Google-account van Fest-Crew (of een gratis Gmail-account).

### 1. Maak het Google Sheet
1. Ga naar [sheets.new](https://sheets.new). Er opent een leeg spreadsheet.
2. Geef het een naam, bv. **Fest-Crew overzicht**.

### 2. Plak het script
1. Klik **Extensies → Apps Script**.
2. Wis alles wat er staat en plak de volledige inhoud van `backend/apps-script.gs`.
3. Controleer bovenaan `NOTIFICATION_EMAIL`: dat is het adres waar de meldingen naartoe gaan.
4. Klik op het diskette-icoon om op te slaan.
5. Kies bovenaan in de keuzelijst de functie **installeer** en klik **Uitvoeren**.
   Google vraagt toestemming: kies je account → *Geavanceerd* → *Ga naar … (onveilig)* → *Toestaan*.
   (Dat "onveilig" staat er omdat het jouw eigen script is en Google het niet gecontroleerd heeft.)
   De tabbladen worden nu aangemaakt.

### 3. Zet het online
1. Klik rechtsboven **Implementeren → Nieuwe implementatie**.
2. Tandwiel naast *Type selecteren* → **Web-app**.
3. *Uitvoeren als:* **Ik**. *Wie heeft toegang:* **Iedereen**.
4. Klik **Implementeren** en kopieer de **Web-app-URL** (eindigt op `/exec`).

### 4. Koppel de website
Open `assets/js/config.js` en plak de URL:

```js
FORM_ENDPOINT: "https://script.google.com/macros/s/AKfy..../exec",
```

Zet de wijziging op GitHub. Klaar: vul een testaanmelding in en kijk of de mail en de rij in het Sheet binnenkomen.

> **Script later aangepast?** Klik dan **Implementeren → Implementaties beheren → potloodje → Versie: Nieuwe versie → Implementeren**. De URL blijft dezelfde.

**Limiet:** een gratis Gmail-account kan zo'n 100 mails per dag versturen (Google Workspace: 1.500). Elke inzending kost er 2 (melding + bevestiging). Zet `STUUR_BEVESTIGING = false` als je dat ooit krap vindt.

---

## Events en shiften aanpassen

Alles staat in `assets/js/config.js`:

- **EVENTS**: de events waarvoor vrijwilligers zich kunnen aanmelden. Zet hier elk seizoen de nieuwe events met datum en plaats.
- **SHIFTS**: de shiften (nu Ochtend, Avond, Nacht). Pas je dit aan, doe dan hetzelfde in `backend/apps-script.gs` en maak een nieuwe versie (zie hierboven). Verwijder in dat geval ook de kopregel van het tabblad *Shiftvoorkeuren* en kies in het menu *Fest-Crew → Tabbladen opnieuw klaarzetten*.
- **TASKS**: de taken in beide formulieren.

De festivals op de startpagina (de line-up-affiche) en op `festivals.html` (de logomuur) staan rechtstreeks in de HTML. Nieuw logo? Zet een **witte versie op transparante achtergrond** (.webp of .png) in `assets/img/logos-wit/` en kopieer een `<li>` in de logomuur van `festivals.html`. De gekleurde originelen staan in `assets/img/logos/`.

---

## Statistieken met Umami (gratis, zonder cookies)

1. Maak een gratis account op [cloud.umami.is](https://cloud.umami.is) (Hobby-abonnement).
2. **Add website** → naam *Fest-Crew*, domein bv. `fest-crew.com`.
3. Kopieer de **Website ID** en plak die in `config.js` bij `UMAMI_WEBSITE_ID`.

Umami telt bezoekers, pagina's en herkomst, plus deze klikken en acties:
`hero-aanmelden`, `hero-personeel`, `nav-aanmelden`, `sticky-aanmelden`, … , per formulierstap (`vrijwilliger-stap-2`, `festival-stap-3`, … zo zie je waar mensen afhaken) en als doel
`formulier-vrijwilliger`, `formulier-festival`, `formulier-vraag` (een geslaagde inzending).
Umami gebruikt geen cookies, dus je hebt geen cookiebanner nodig.

---

## Online zetten met GitHub Pages

```bash
cd FESTCREW_WEBSITE
git init
git add .
git commit -m "Nieuwe Fest-Crew website"
git branch -M main
git remote add origin https://github.com/JOUW-NAAM/festcrew.git
git push -u origin main
```

Op GitHub: **Settings → Pages → Branch: main / (root) → Save**.

**Eigen domein (fest-crew.com):** vul het in bij Settings → Pages → *Custom domain* en volg de DNS-stappen van GitHub. Gebruik je een ander domein, pas dan `SITE_URL` aan in `robots.txt`, `sitemap.xml` en de `og:`-tags.

---

## Nog na te kijken

- Teksten bij Roland en Jessica (startpagina).
- `goede-doelen.html`: zodra er concrete doelen zijn, vervang je het blok "Welke doelen we steunen" door wie jullie steunen en wat jullie samen deden.
- Al een script geïnstalleerd vóór de goede-doelenpagina? Plak de nieuwe `backend/apps-script.gs`, maak een nieuwe versie van de implementatie en kies in het Sheet *Fest-Crew → Tabbladen (opnieuw) klaarzetten*.
- Plaatsen van de festivals zonder plaatsnaam (`festivals.html`, `config.js`).
- Het Pukkelpop-logo in de oude map was leeg; er staat nu een tekstversie. Een nieuw logo kan in `assets/img/logos/`.
- Vrijwilligersvergoeding: bedragen 2026 op `vrijwilliger.html`, jaarlijks bij te werken.
