/* ============================================================
   FEST-CREW — formulieren (in stappen)
   - bouwt eventlijst (met shiften) en takenlijst op uit config.js
   - toont het formulier stap per stap, met voortgangsbalk
   - controleert elke stap met duidelijke foutmeldingen
   - laatste stap: overzicht om te controleren, dan versturen
   - verstuurt naar Google Apps Script (mail + Google Sheet)
   ============================================================ */
(function () {
  var cfg = window.FESTCREW || {};
  var EVENTS = cfg.EVENTS || [];
  var SHIFTS = cfg.SHIFTS || ["Ochtend", "Avond", "Nacht"];
  var TASKS = cfg.TASKS || [];
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function track(name) { if (window.umami && typeof window.umami.track === "function") window.umami.track(name); }

  /* ---------- opbouw ---------- */
  function renderEvents(box) {
    EVENTS.concat([{ name: "Andere events", date: "", place: "Ik help ook op andere events waar nodig" }]).forEach(function (ev, i) {
      var id = "ev-" + i;
      var meta = [ev.date, ev.place].filter(Boolean).join(", ");
      var wrap = document.createElement("div");
      wrap.className = "event";
      wrap.dataset.event = ev.name;
      wrap.dataset.date = ev.date || "";
      wrap.innerHTML =
        '<label class="event-top" for="' + id + '">' +
          '<input type="checkbox" id="' + id + '" aria-controls="' + id + '-shifts">' +
          '<span class="event-name">' + esc(ev.name) + (meta ? '<span class="event-meta">' + esc(meta) + "</span>" : "") + "</span>" +
        "</label>" +
        '<div class="event-shifts" id="' + id + '-shifts">' +
          '<fieldset aria-describedby="' + id + '-err">' +
            '<legend class="group-label">Welke shiften wil je doen bij ' + esc(ev.name) + "?</legend>" +
            '<div class="chips">' +
            SHIFTS.map(function (s, j) {
              return '<label class="chip"><input type="checkbox" data-shift="' + esc(s) + '" id="' + id + "-s" + j + '"><span>' + esc(s) + "</span></label>";
            }).join("") +
            "</div>" +
          "</fieldset>" +
          '<p class="err" id="' + id + '-err" aria-live="polite"></p>' +
        "</div>";
      var cb = wrap.querySelector('input[type="checkbox"]');
      cb.addEventListener("change", function () {
        wrap.classList.toggle("on", cb.checked);
        if (!cb.checked) wrap.querySelector(".err").textContent = "";
      });
      box.appendChild(wrap);
    });
  }

  function chipList(box, name, items, label) {
    items.forEach(function (t, i) {
      box.insertAdjacentHTML("beforeend",
        '<label class="chip"><input type="checkbox" name="' + name + '" value="' + esc(t) + '" data-label="' + esc(label) + '" id="' + name + "-" + i + '"><span>' + esc(t) + "</span></label>");
    });
  }

  function renderTaskRows(box, totalOut) {
    TASKS.forEach(function (t, i) {
      var id = "taak-" + i;
      box.insertAdjacentHTML("beforeend",
        '<div class="task-row"><label for="' + id + '">' + esc(t) + "</label>" +
        '<input type="number" id="' + id + '" data-task="' + esc(t) + '" min="0" max="2000" inputmode="numeric" placeholder="0" aria-label="Aantal personen per dag voor ' + esc(t) + '"></div>');
    });
    var update = function () {
      var sum = 0;
      box.querySelectorAll("input[data-task]").forEach(function (i) { sum += Math.max(0, parseInt(i.value, 10) || 0); });
      totalOut.innerHTML = "<b>" + sum + "</b> " + (sum === 1 ? "persoon" : "personen") + " per dag in totaal";
      totalOut.dataset.total = sum;
    };
    box.addEventListener("input", update);
    update();
  }

  /* ---------- fouten ---------- */
  function setError(input, msg) {
    var ids = (input.getAttribute("aria-describedby") || "").split(" ");
    var errEl = null;
    ids.forEach(function (id) { var e = id && document.getElementById(id); if (e && e.classList.contains("err")) errEl = e; });
    if (msg) input.setAttribute("aria-invalid", "true"); else input.removeAttribute("aria-invalid");
    if (errEl) errEl.textContent = msg || "";
  }

  function messageFor(input) {
    var v = input.validity, label = input.dataset.label || "dit veld";
    if (v.valueMissing) {
      if (input.type === "checkbox") return "Vink dit aan om te kunnen versturen.";
      if (input.type === "radio") return "Kies een van de mogelijkheden.";
      if (input.tagName === "SELECT") return "Maak een keuze bij " + label.toLowerCase() + ".";
      return "Vul " + label.toLowerCase() + " in.";
    }
    if (v.typeMismatch && input.type === "email") return "Dit e-mailadres klopt niet. Kijk of er een @ en een punt in staan.";
    if (v.typeMismatch && input.type === "url") return "Vul een volledig webadres in, beginnend met https://";
    if (v.badInput) return "Vul hier een getal of datum in.";
    if (v.rangeUnderflow || v.rangeOverflow) return "Kies een getal tussen " + input.min + " en " + input.max + ".";
    return "";
  }

  function validate(scope) {
    var first = null, count = 0, seen = {};
    scope.querySelectorAll("input[name], select[name], textarea[name]").forEach(function (i) {
      if (i.closest(".hp")) return;
      if (i.type === "radio") { if (seen[i.name]) return; seen[i.name] = 1; }
      var msg = i.checkValidity() ? "" : messageFor(i);
      setError(i, msg);
      if (msg) { count++; first = first || i; }
    });

    var list = scope.querySelector("#event-list");
    if (list) {
      var picked = list.querySelectorAll(".event.on");
      var evErr = document.getElementById("events-err");
      evErr.textContent = picked.length ? "" : "Kies minstens één event waar je wil werken.";
      if (!picked.length) { count++; first = first || list.querySelector("input"); }
      picked.forEach(function (ev) {
        var ok = ev.querySelector("[data-shift]:checked");
        ev.querySelector(".err").textContent = ok ? "" : "Kies minstens één shift voor " + ev.dataset.event + ".";
        if (!ok) { count++; first = first || ev.querySelector("[data-shift]"); }
      });
    }
    var rows = scope.querySelector("#task-rows");
    if (rows) {
      var total = parseInt(scope.querySelector("#totaal").dataset.total, 10) || 0;
      document.getElementById("taken-err").textContent = total > 0 ? "" : "Vul bij minstens één taak in hoeveel mensen je nodig hebt.";
      if (!total) { count++; first = first || rows.querySelector("input"); }
    }
    var s = scope.querySelector("#start"), e = scope.querySelector("#einde");
    if (s && e && s.value && e.value && e.value < s.value) { setError(e, "De laatste dag ligt vóór de eerste dag."); count++; first = first || e; }
    return { count: count, first: first };
  }

  /* ---------- gegevens ---------- */
  function collect(form) {
    var data = { type: form.dataset.form };
    new FormData(form).forEach(function (v, k) {
      var els = form.querySelectorAll('[name="' + k + '"]');
      var multi = els.length > 1 && els[0].type === "checkbox";
      if (multi) (data[k] = data[k] || []).push(v);
      else data[k] = typeof v === "string" ? v.trim() : v;
    });
    var list = form.querySelector("#event-list");
    if (list) {
      data.events = [];
      list.querySelectorAll(".event.on").forEach(function (ev) {
        data.events.push({
          name: ev.dataset.event, date: ev.dataset.date,
          shifts: Array.prototype.map.call(ev.querySelectorAll("[data-shift]:checked"), function (c) { return c.dataset.shift; })
        });
      });
    }
    var rows = form.querySelector("#task-rows");
    if (rows) {
      data.taken = [];
      rows.querySelectorAll("input[data-task]").forEach(function (i) {
        var n = parseInt(i.value, 10) || 0;
        if (n > 0) data.taken.push({ taak: i.dataset.task, aantal: n });
      });
      data.totaal = parseInt(form.querySelector("#totaal").dataset.total, 10) || 0;
    }
    data.elapsed = Math.round((Date.now() - form._started) / 1000);
    data.pagina = location.pathname;
    return data;
  }

  function fmt(el) {
    var v = (el.value || "").trim();
    if (el.type === "date" && /^\d{4}-\d{2}-\d{2}$/.test(v)) { var p = v.split("-"); return p[2] + "/" + p[1] + "/" + p[0]; }
    if (el.name === "vergoeding_bedrag" && v) return "€ " + v;
    return v;
  }

  /* overzicht van één stap: [label, waarde] */
  function rowsFor(step) {
    var out = [], done = {};
    step.querySelectorAll("input[name], select[name], textarea[name]").forEach(function (el) {
      if (el.closest(".hp") || done[el.name]) return;
      var label = el.dataset.label || el.name;
      if (el.type === "checkbox" || el.type === "radio") {
        done[el.name] = 1;
        var vals = Array.prototype.map.call(step.querySelectorAll('[name="' + el.name + '"]:checked'), function (c) { return c.value; });
        if (vals.length) out.push([label, vals.join(", ")]);
      } else {
        var v = fmt(el);
        if (v) out.push([label, v]);
      }
    });
    var list = step.querySelector("#event-list");
    if (list) {
      var lines = Array.prototype.map.call(list.querySelectorAll(".event.on"), function (ev) {
        return ev.dataset.event + ": " + Array.prototype.map.call(ev.querySelectorAll("[data-shift]:checked"), function (c) { return c.dataset.shift.toLowerCase(); }).join(", ");
      });
      out.unshift(["Events en shiften", lines.join("\n")]);
    }
    var rows = step.querySelector("#task-rows");
    if (rows) {
      var t = Array.prototype.filter.call(rows.querySelectorAll("input[data-task]"), function (i) { return parseInt(i.value, 10) > 0; })
        .map(function (i) { return i.dataset.task + ": " + parseInt(i.value, 10); });
      out.unshift(["Personeel per dag", t.join("\n") + "\nTotaal: " + step.querySelector("#totaal").dataset.total]);
    }
    return out;
  }

  /* ---------- wizard ---------- */
  function init(form) {
    form._started = Date.now();
    form.noValidate = true;
    var card = form.closest(".form-card");
    var steps = Array.prototype.slice.call(form.querySelectorAll(".step"));
    var status = form.querySelector(".status");
    var prev = form.querySelector(".prev"), next = form.querySelector(".next"), submit = form.querySelector('button[type="submit"]');
    var progress = card && card.querySelector(".progress");
    var cur = 0;

    var evBox = form.querySelector("#event-list"); if (evBox) renderEvents(evBox);
    var chipBox = form.querySelector("#functie-chips"); if (chipBox) chipList(chipBox, "functies", TASKS.concat(["Geen voorkeur"]), "Taken");
    var taskBox = form.querySelector("#task-rows"); if (taskBox) renderTaskRows(taskBox, form.querySelector("#totaal"));
    var shiftBox = form.querySelector("#shift-chips"); if (shiftBox) chipList(shiftBox, "shiften", SHIFTS, "Shiften");

    if (!cfg.FORM_ENDPOINT) {
      form.insertAdjacentHTML("afterbegin", '<div class="notice" role="note"><b>Nog niet gekoppeld.</b> Dit formulier verstuurt pas iets zodra de link naar Google Apps Script in <code>assets/js/config.js</code> staat (zie README.md). Uittesten kan wel.</div>');
    }

    if (progress) {
      progress.querySelector("ol").innerHTML = steps.map(function (s) { return "<li>" + esc(s.dataset.title) + "</li>"; }).join("");
    }

    function show(i, focus) {
      cur = i;
      steps.forEach(function (s, j) { s.classList.toggle("active", j === i); });
      if (progress) {
        var left = steps.length - 1 - i;
        progress.querySelector("[data-step-title]").textContent = "Stap " + (i + 1) + " van " + steps.length;
        progress.querySelector("[data-step-count]").textContent = left === 0 ? "Laatste stap" : left === 1 ? "Nog 1 stap" : "Nog " + left + " stappen";
        progress.querySelector(".progress-bar i").style.width = ((i + 1) / steps.length * 100) + "%";
        progress.querySelectorAll("li").forEach(function (li, j) {
          li.classList.toggle("done", j < i);
          if (j === i) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
        });
      }
      if (prev) prev.hidden = i === 0;
      if (next) next.hidden = i === steps.length - 1;
      if (submit) submit.hidden = i !== steps.length - 1;
      status.textContent = ""; status.classList.remove("is-error");
      if (i === steps.length - 1) buildSummary();
      if (focus) {
        var lg = steps[i].querySelector("legend");
        (card || form).scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
        if (lg) { lg.setAttribute("tabindex", "-1"); lg.focus({ preventScroll: true }); }
      }
    }

    function buildSummary() {
      var box = form.querySelector("[data-summary]");
      if (!box) return;
      box.innerHTML = "";
      steps.slice(0, -1).forEach(function (s, i) {
        var rows = rowsFor(s);
        var sec = document.createElement("section");
        sec.innerHTML = "<header><h3>" + esc(s.dataset.title) + '</h3><button type="button">Wijzig<span class="sr-only"> ' + esc(s.dataset.title) + "</span></button></header>" +
          "<dl>" + rows.map(function (r) { return "<dt>" + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd>"; }).join("") + "</dl>";
        sec.querySelector("button").addEventListener("click", function () { show(i, true); });
        box.appendChild(sec);
      });
    }

    function goNext() {
      var v = validate(steps[cur]);
      if (v.count) {
        status.classList.add("is-error");
        status.textContent = v.count === 1 ? "Er is nog 1 punt om aan te vullen." : "Er zijn nog " + v.count + " punten om aan te vullen.";
        if (v.first) v.first.focus();
        return false;
      }
      track(form.dataset.form + "-stap-" + (cur + 2));
      show(cur + 1, true);
      return true;
    }

    if (next) next.addEventListener("click", goNext);
    if (prev) prev.addEventListener("click", function () { show(cur - 1, true); });

    form.addEventListener("input", function (e) {
      var t = e.target;
      if (t.type === "radio") { form.querySelectorAll('[name="' + t.name + '"]').forEach(function (r) { setError(r, ""); }); return; }
      if (t.getAttribute("aria-invalid") === "true" && t.checkValidity()) setError(t, "");
    });
    form.addEventListener("change", function (e) {
      if (e.target.dataset.shift) {
        var ev = e.target.closest(".event");
        if (ev.querySelector("[data-shift]:checked")) ev.querySelector(".err").textContent = "";
      }
      if (e.target.closest(".event-top")) { var er = document.getElementById("events-err"); if (er) er.textContent = ""; }
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (cur < steps.length - 1) { goNext(); return; }
      status.classList.remove("is-error");
      var v = validate(steps[cur]);
      if (v.count) {
        status.classList.add("is-error");
        status.textContent = v.count === 1 ? "Er is nog 1 punt om aan te vullen." : "Er zijn nog " + v.count + " punten om aan te vullen.";
        if (v.first) v.first.focus();
        return;
      }
      var payload = collect(form);
      if (payload.hp_veld) return;

      if (!cfg.FORM_ENDPOINT) {
        status.textContent = "Testmodus: alles is correct ingevuld, maar het formulier is nog niet gekoppeld.";
        console.log("Fest-Crew formulier (test): " + JSON.stringify(payload, null, 2));
        return;
      }

      submit.disabled = true;
      submit.setAttribute("aria-busy", "true");
      status.textContent = "Bezig met versturen…";

      fetch(cfg.FORM_ENDPOINT, {
        method: "POST", mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload)
      }).then(function () {
        track("formulier-" + payload.type);
        var ok = document.getElementById(form.dataset.success);
        if (card) card.hidden = true; else form.hidden = true;
        if (ok) { ok.hidden = false; ok.focus(); ok.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" }); }
      }).catch(function () {
        submit.disabled = false;
        submit.removeAttribute("aria-busy");
        status.classList.add("is-error");
        status.innerHTML = 'Versturen lukte niet. Controleer je internetverbinding en probeer opnieuw, of mail naar <a href="mailto:festcrew@outlook.be">festcrew@outlook.be</a>.';
      });
    });

    show(0, false);
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll("form[data-form]").forEach(init);
  });
})();
