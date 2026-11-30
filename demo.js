// LangHUD site: the typing demo on the home page's MacBook screen. Runs only in the browser: it sends
// nothing anywhere and loads nothing. No wording lives here: names, labels and sample phrases come from
// the page's data attributes, which the build fills from the language files.
//
// On a timer, a phrase is typed on the wrong keyboard; on Space LangHUD fixes the word, shows its card
// and "switches" the keyboard, so the rest of the phrase types in the right letters. A visitor can
// click a box and type: on Space the word before the caret is converted, English keys to the chosen
// language, or that language's letters back to English keys.
(function () {
  "use strict";

  // The ABC keys, in the order of the layout rows, and what each one types on the Mac Hebrew, Russian
  // (JCUKEN), Arabic and Greek layouts (the same tables the app's tests use; a code-policy test compares
  // them). Greek: q and ; are not letters there (; is the accent key), so they stay as typed.
  var KEYS = "qwertyuiop[]asdfghjkl;'zxcvbnm,./";
  var LAYOUTS = {
    he: ["/", "\u05f3", "\u05e7", "\u05e8", "\u05d0", "\u05d8", "\u05d5", "\u05df", "\u05dd", "\u05e4", "]", "[", "\u05e9", "\u05d3", "\u05d2", "\u05db", "\u05e2", "\u05d9", "\u05d7", "\u05dc", "\u05da", "\u05e3", ",", "\u05d6", "\u05e1", "\u05d1", "\u05d4", "\u05e0", "\u05de", "\u05e6", "\u05ea", "\u05e5", "."],
    ru: ["\u0439", "\u0446", "\u0443", "\u043a", "\u0435", "\u043d", "\u0433", "\u0448", "\u0449", "\u0437", "\u0445", "\u044a", "\u0444", "\u044b", "\u0432", "\u0430", "\u043f", "\u0440", "\u043e", "\u043b", "\u0434", "\u0436", "\u044d", "\u044f", "\u0447", "\u0441", "\u043c", "\u0438", "\u0442", "\u044c", "\u0431", "\u044e", "."],
    ar: ["\u0636", "\u0635", "\u062b", "\u0642", "\u0641", "\u063a", "\u0639", "\u0647", "\u062e", "\u062d", "\u062c", "\u062f", "\u0634", "\u0633", "\u064a", "\u0628", "\u0644", "\u0627", "\u062a", "\u0646", "\u0645", "\u0643", "\u0637", "\u0626", "\u0621", "\u0624", "\u0631", "\u0644\u0627", "\u0649", "\u0629", "\u0648", "\u0632", "\u0638"],
    el: ["q", "\u03c2", "\u03b5", "\u03c1", "\u03c4", "\u03c5", "\u03b8", "\u03b9", "\u03bf", "\u03c0", "[", "]", "\u03b1", "\u03c3", "\u03b4", "\u03c6", "\u03b3", "\u03b7", "\u03be", "\u03ba", "\u03bb", ";", "'", "\u03b6", "\u03c7", "\u03c8", "\u03c9", "\u03b2", "\u03bd", "\u03bc", ",", ".", "/"]
  };
  var CAPITALS = { he: false, ru: true, ar: false, el: true };

  // Each language's letters back to the ABC key that types them (letters only, one character each).
  var REVERSE = {};
  Object.keys(LAYOUTS).forEach(function (code) {
    var table = {};
    LAYOUTS[code].forEach(function (value, index) {
      if (value.length === 1 && /[^\x00-\x7f]/.test(value)) table[value] = KEYS.charAt(index);
    });
    REVERSE[code] = table;
  });

  function toLayout(word, code) {
    var out = "";
    var hasLetter = false;
    for (var i = 0; i < word.length; i++) {
      var ch = word.charAt(i);
      var lower = ch.toLowerCase();
      var index = KEYS.indexOf(lower);
      if (index < 0) return null;
      if (/[a-z]/.test(lower)) hasLetter = true;
      var typed = LAYOUTS[code][index];
      out += CAPITALS[code] && ch !== lower ? typed.toUpperCase() : typed;
    }
    return hasLetter ? out : null;
  }

  // Greek is typed without accents: the accent is dropped before looking up the key.
  function plain(word) {
    return word.normalize ? word.normalize("NFD").replace(/[\u0300-\u036f]/g, "") : word;
  }

  function toKeys(word, code) {
    var table = REVERSE[code];
    word = plain(word);
    var out = "";
    for (var i = 0; i < word.length; i++) {
      var ch = word.charAt(i);
      var lower = ch.toLowerCase();
      if (!table[lower]) return null;
      out += ch !== lower ? table[lower].toUpperCase() : table[lower];
    }
    return out;
  }

  // The script a word is written in: a language code, "en" for ABC keys, or null.
  function scriptOf(word) {
    var codes = Object.keys(REVERSE);
    word = plain(word);
    for (var i = 0; i < word.length; i++) {
      var lower = word.charAt(i).toLowerCase();
      for (var j = 0; j < codes.length; j++) {
        if (REVERSE[codes[j]][lower]) return codes[j];
      }
    }
    return /[a-z]/i.test(word) ? "en" : null;
  }

  // English keys become the chosen language; another language's letters become English keys.
  function convert(word, chosen) {
    var script = scriptOf(word);
    if (script === "en") {
      var native = toLayout(word, chosen);
      return native ? { text: native, lang: chosen } : null;
    }
    if (script) {
      var keys = toKeys(word, script);
      return keys ? { text: keys, lang: "en" } : null;
    }
    return null;
  }

  function start() {
    var words = document.querySelector("[data-demo-words]");
    var hud = document.querySelector("[data-demo-hud]");
    var badge = document.querySelector("[data-demo-badge]");
    var name = document.querySelector("[data-demo-name]");
    var layout = document.querySelector("[data-demo-layout]");
    var boxes = Array.prototype.slice.call(document.querySelectorAll("[data-demo-box] textarea"));
    var chips = Array.prototype.slice.call(document.querySelectorAll(".demo-chip"));
    if (!words || !hud || !boxes.length) return;

    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var data = function (key) { return words.getAttribute("data-" + key) || ""; };
    var chosen = "he";
    var hudTimer = null;
    var playing = !reduceMotion;
    var timers = [];

    function later(fn, ms) {
      var id = setTimeout(fn, ms);
      timers.push(id);
      return id;
    }

    function stopPlaying() {
      playing = false;
      timers.forEach(clearTimeout);
      timers = [];
    }

    function showCard(code, box) {
      badge.textContent = data("badge-" + code);
      name.textContent = data("card-" + code);
      if (layout) layout.textContent = data("badge-" + code);
      var field = box.closest("[data-demo-box]");
      var top = field.offsetTop - hud.offsetHeight - 6;
      hud.style.insetBlockStart = Math.max(4, top) + "px";
      hud.classList.add("is-shown");
      clearTimeout(hudTimer);
      hudTimer = setTimeout(function () { hud.classList.remove("is-shown"); }, 1600);
    }

    function setChosen(code) {
      chosen = code;
      chips.forEach(function (chip) {
        chip.setAttribute("aria-pressed", chip.getAttribute("data-lang") === code ? "true" : "false");
      });
    }

    // The word just before the caret is fixed when a space is typed after it.
    function fixBeforeCaret(box) {
      var caret = box.selectionStart;
      var text = box.value;
      if (caret < 2 || text.charAt(caret - 1) !== " ") return;
      var start = caret - 1;
      while (start > 0 && !/\s/.test(text.charAt(start - 1))) start--;
      var word = text.slice(start, caret - 1);
      var result = word ? convert(word, chosen) : null;
      if (!result) return;
      box.value = text.slice(0, start) + result.text + text.slice(caret - 1);
      var at = start + result.text.length + 1;
      box.setSelectionRange(at, at);
      showCard(result.lang, box);
    }

    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        stopPlaying();
        setChosen(chip.getAttribute("data-lang"));
      });
    });

    boxes.forEach(function (box) {
      var cleared = false;
      box.addEventListener("focus", function () {
        stopPlaying();
        if (!cleared) {
          cleared = true;
          box.value = "";
        }
        setChosen(box.getAttribute("data-lang"));
      });
      box.addEventListener("input", function (event) {
        if (event.data === " " || event.inputType === "insertText" && / $/.test(box.value.slice(0, box.selectionStart))) {
          fixBeforeCaret(box);
        }
      });
    });

    if (!playing) return;

    // One round: the first word types on the wrong keyboard, Space fixes it and the card shows, the
    // rest types in the right letters (the keyboard has switched). The rounds take the languages in
    // turn (Hebrew, Russian, Arabic, Greek), the two boxes alternating; a box takes the round's
    // language, label and sample from the page's data attributes.
    var ORDER = ["he", "ru", "ar", "el"].filter(function (code) { return data("sample-" + code); });

    function useBox(box, code) {
      var field = box.closest("[data-demo-box]");
      var label = field ? field.querySelector(".demo-field-label") : null;
      box.setAttribute("data-lang", code);
      box.setAttribute("data-sample", data("sample-" + code));
      if (field) field.setAttribute("data-demo-box", code);
      if (label) label.textContent = data("meant-" + code);
    }

    function play(index) {
      if (!playing) return;
      var box = boxes[index % boxes.length];
      var code = ORDER[index % ORDER.length];
      useBox(box, code);
      var sample = box.getAttribute("data-sample") || "";
      var parts = sample.split(" ");
      var first = toKeys(parts[0], code) || parts[0];
      var rest = parts.slice(1).join(" ");
      setChosen(code);
      if (layout) layout.textContent = data("badge-en");
      box.value = "";
      var step = 0;
      var typeFirst = function () {
        if (!playing) return;
        if (step < first.length) {
          box.value += first.charAt(step++);
          later(typeFirst, 120);
        } else {
          later(function () {
            if (!playing) return;
            box.value = parts[0] + " ";
            showCard(code, box);
            step = 0;
            later(typeRest, 650);
          }, 260);
        }
      };
      var typeRest = function () {
        if (!playing) return;
        if (step < rest.length) {
          box.value += rest.charAt(step++);
          later(typeRest, 95);
        } else {
          later(function () { play(index + 1); }, 2400);
        }
      };
      later(typeFirst, 500);
    }

    setChosen("he");
    play(0);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
