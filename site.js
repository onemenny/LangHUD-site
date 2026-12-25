// LangHUD site: first-visit language choice and small progressive enhancements.
// Every page works without this file. No wording lives here: the pages carry it, and the list of
// languages comes from the page's langhud-languages meta tag, written by Scripts/build-site.sh.
(function () {
  "use strict";

  var root = document.documentElement;
  var storageKey = "langhud-lang";

  // The buyers' page (thanks.html, its script tag marked data-private-page). A safety net: should a
  // link to it ever carry an order id or a login token in its address, the address keeps only its
  // path before anything else runs, so the token is not in the history, a bookmark, a shared link or
  // the language redirect below. The
  // page itself loads nothing from another site and sends no referrer. Nothing here reads or logs it.
  var ownScript = document.currentScript;
  if (ownScript && ownScript.hasAttribute("data-private-page") && (location.search || location.hash) && window.history && history.replaceState) {
    history.replaceState(null, "", location.pathname);
  }

  function listedLanguages() {
    var meta = document.querySelector('meta[name="langhud-languages"]');
    var value = meta ? meta.getAttribute("content") || "" : "";
    var codes = value.split(",");
    var result = [];
    var i;
    for (i = 0; i < codes.length; i++) {
      var code = codes[i].trim().toLowerCase();
      if (code) result.push(code);
    }
    return result;
  }

  function savedLanguage(languages) {
    try {
      var value = localStorage.getItem(storageKey);
      if (value && languages.indexOf(value) >= 0) return value;
    } catch (error) {
      return null;
    }
    return null;
  }

  function remember(code) {
    try {
      localStorage.setItem(storageKey, code);
    } catch (error) {
      // Private browsing can refuse storage; the link still works for this visit.
    }
  }

  // The first non-master language in the browser's preference list that the site has.
  function browserLanguage(languages) {
    var list = navigator.languages || [navigator.language || ""];
    var i;
    for (i = 0; i < list.length; i++) {
      var code = String(list[i] || "").toLowerCase();
      var j;
      for (j = 1; j < languages.length; j++) {
        if (code === languages[j] || code.indexOf(languages[j] + "-") === 0) return languages[j];
      }
    }
    return null;
  }

  // Only a page in the master language (the site root) ever sends the visitor elsewhere, so a direct
  // visit to a language folder is never redirected away. A saved menu choice wins over the browser.
  function chooseLanguage() {
    var languages = listedLanguages();
    if (languages.length < 2 || root.lang !== languages[0]) return false;
    var saved = savedLanguage(languages);
    var target = saved || browserLanguage(languages);
    if (!target || target === languages[0]) return false;
    var page = location.pathname.split("/").pop();
    location.replace(target + "/" + page + location.search + location.hash);
    return true;
  }

  function bindLanguageMenu() {
    var links = document.querySelectorAll(".lang-menu a[hreflang]");
    var i;
    for (i = 0; i < links.length; i++) {
      links[i].addEventListener("click", function () {
        remember(this.getAttribute("hreflang"));
      });
    }
  }

  function enhance() {
    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Fade sections in as they reach the viewport. Content stays visible without this script, and
    // when motion is reduced. An intersection observer does the work; a scroll check backs it up
    // (and replaces it where it is missing) so a section is never left blank, including a section
    // already above the viewport, for example after jumping to a link further down.
    if (!reduceMotion) {
      root.classList.add("js-reveal");
      var show = function (node) { node.classList.add("is-visible"); };
      var reveal = function () {
        var nodes = document.querySelectorAll(".reveal:not(.is-visible)");
        var i;
        for (i = 0; i < nodes.length; i++) {
          var rect = nodes[i].getBoundingClientRect();
          if (rect.top < window.innerHeight * 0.92) show(nodes[i]);
        }
      };
      if ("IntersectionObserver" in window) {
        var observer = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              show(entry.target);
              observer.unobserve(entry.target);
            }
          });
        }, { rootMargin: "0px 0px -8% 0px" });
        document.querySelectorAll(".reveal").forEach(function (node) { observer.observe(node); });
      }
      reveal();
      window.addEventListener("scroll", reveal, { passive: true });
      window.addEventListener("resize", reveal);
    }

    // Demo video: until media/demo.mp4 exists the poster stays up with its caption. Once the file
    // loads, the caption is hidden. With reduced motion the video does not play by itself.
    document.querySelectorAll(".demo video").forEach(function (video) {
      var frame = video.closest(".demo");
      var showVideo = function () { frame.classList.add("has-video"); };
      if (video.readyState >= 2) {
        showVideo();
      } else {
        video.addEventListener("loadeddata", showVideo, { once: true });
      }
      if (reduceMotion) {
        video.removeAttribute("autoplay");
        video.pause();
        video.setAttribute("controls", "");
      }
    });
  }

  // Problem-page videos: they play, silent, only while on screen. The page ships them with controls,
  // so they still work without this file, with reduced motion (poster and controls, nothing plays by
  // itself) and when the browser refuses to play. The controls also come back when a video ends or is
  // clicked; from then on the visitor starts it, and it only pauses by itself off screen.
  function playVideosInView() {
    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion || !("IntersectionObserver" in window)) return;
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var video = entry.target;
        if (!entry.isIntersecting) {
          video.pause();
        } else if (!video.controls) {
          var started = video.play();
          if (started) {
            started.catch(function (error) {
              // Scrolling away before it starts is an AbortError; anything else means it will not play.
              if (error.name !== "AbortError") video.controls = true;
            });
          }
        }
      });
    }, { threshold: 0.5 });
    document.querySelectorAll("video[data-play-in-view]").forEach(function (video) {
      video.controls = false;
      var showControls = function () { video.controls = true; };
      video.addEventListener("ended", showControls);
      video.addEventListener("click", showControls);
      observer.observe(video);
    });
  }

  // Install steps: the page carries them as a section under the download (#install), which is all a
  // visitor without this script sees. With it, the section is out of the layout and opens as a panel
  // right after a click on any download link; the click itself still downloads the file. The panel's
  // Close word comes from the section's data-close.
  function bindInstall() {
    var section = document.querySelector("[data-install-panel]");
    if (!section) return;
    var card = section.querySelector(".install-card");
    var dialog = document.createElement("dialog");
    if (typeof dialog.showModal !== "function") {
      root.classList.remove("js-install");
      return;
    }
    dialog.className = "install-dialog";
    dialog.setAttribute("aria-labelledby", "install-title");
    var close = document.createElement("button");
    close.type = "button";
    close.className = "button button-secondary install-close";
    close.textContent = section.getAttribute("data-close");
    close.addEventListener("click", function () { dialog.close(); });
    dialog.appendChild(card);
    card.appendChild(close);
    // A click on the dimmed backdrop (outside the card) closes the panel too.
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) dialog.close();
    });
    document.body.appendChild(dialog);
    function open() {
      if (!dialog.open) dialog.showModal();
    }
    document.addEventListener("click", function (event) {
      var link = event.target.closest ? event.target.closest("a[data-download]") : null;
      if (link && !event.defaultPrevented) open();
    });
    if (location.hash === "#install") open();
  }

  // Early users' quotes (English home page): the list of cards becomes a carousel, one card at a time.
  // It moves by itself, except while the pointer is over it, focus is inside it or the tab is hidden,
  // never with reduced motion, and not again once the visitor has moved it.
  function bindQuotes() {
    var section = document.querySelector(".early-quotes");
    if (!section) return;
    var stage = section.querySelector(".quote-stage");
    var list = section.querySelector(".quote-list");
    var cards = Array.prototype.slice.call(list.children);
    var dots = Array.prototype.slice.call(section.querySelectorAll(".quote-dot"));
    var toggle = section.querySelector("[data-quote-toggle]");
    var toggleLabel = toggle.querySelector("span");
    var motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    var rtl = window.getComputedStyle(section).direction === "rtl";
    var interval = 6000;
    var swipeDistance = 40;
    var current = 0;
    var timer = null;
    // Moves by itself only while playing. With reduced motion it starts stopped, and only the visitor's
    // own press of Play starts it (the cards then switch at once: the stylesheet drops the transition).
    var playing = !motion.matches;
    var hovered = false;
    var focused = false;
    var touched = false;
    var touch = null;

    function show(index) {
      current = (index + cards.length) % cards.length;
      cards.forEach(function (card, i) {
        card.classList.toggle("is-current", i === current);
        card.classList.toggle("is-before", i < current);
      });
      dots.forEach(function (dot, i) {
        if (i === current) dot.setAttribute("aria-current", "true");
        else dot.removeAttribute("aria-current");
      });
    }

    // Starts or stops the timer for the present state. A screen reader hears a new card only while
    // the carousel is not moving by itself.
    function schedule() {
      clearTimeout(timer);
      timer = null;
      if (playing && !hovered && !focused && !touched && !document.hidden) {
        timer = setTimeout(function () {
          show(current + 1);
          schedule();
        }, interval);
      }
      list.setAttribute("aria-live", playing ? "off" : "polite");
    }

    function setPlaying(value) {
      playing = value;
      toggle.classList.toggle("is-paused", !playing);
      toggleLabel.textContent = section.getAttribute(playing ? "data-pause" : "data-play");
      schedule();
    }

    // Arrows, dots, keys and swipes stop the movement: the visitor is reading now. Play starts it again.
    function drive(index) {
      setPlaying(false);
      show(index);
    }

    section.setAttribute("aria-roledescription", section.getAttribute("data-carousel"));
    cards.forEach(function (card) {
      card.setAttribute("role", "group");
      card.setAttribute("aria-roledescription", section.getAttribute("data-slide"));
      card.setAttribute("aria-label", card.getAttribute("data-label"));
    });

    toggle.addEventListener("click", function () {
      // An explicit Play wins over the pointer and focus that pressed it.
      hovered = false;
      focused = false;
      setPlaying(!playing);
    });
    section.querySelector("[data-quote-previous]").addEventListener("click", function () { drive(current - 1); });
    section.querySelector("[data-quote-next]").addEventListener("click", function () { drive(current + 1); });
    dots.forEach(function (dot, i) {
      dot.addEventListener("click", function () { drive(i); });
    });
    // On a right-to-left page the next card is to the left: Left goes forward, Right goes back.
    stage.addEventListener("keydown", function (event) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      drive(current + ((event.key === "ArrowRight") !== rtl ? 1 : -1));
    });

    stage.addEventListener("pointerenter", function (event) {
      if (event.pointerType === "touch") return;
      hovered = true;
      schedule();
    });
    stage.addEventListener("pointerleave", function () {
      hovered = false;
      schedule();
    });
    // Focus coming in from outside holds the movement; moving between the controls does not undo a Play.
    stage.addEventListener("focusin", function (event) {
      if (stage.contains(event.relatedTarget)) return;
      focused = true;
      schedule();
    });
    stage.addEventListener("focusout", function (event) {
      if (stage.contains(event.relatedTarget)) return;
      focused = false;
      schedule();
    });
    document.addEventListener("visibilitychange", schedule);
    motion.addEventListener("change", function () {
      if (motion.matches) setPlaying(false);
    });

    // Touch holds the movement while a finger is down. Swipe: the stylesheet leaves vertical scrolling
    // and pinching to the browser, which then cancels the pointer, so only a sideways move ends here.
    stage.addEventListener("pointerdown", function (event) {
      if (event.pointerType === "mouse") return;
      touched = true;
      schedule();
    });
    function release() {
      touched = false;
      schedule();
    }
    stage.addEventListener("pointerup", release);
    stage.addEventListener("pointercancel", release);
    list.addEventListener("pointerdown", function (event) {
      if (event.pointerType === "mouse" || !event.isPrimary) return;
      touch = { id: event.pointerId, x: event.clientX, y: event.clientY };
    });
    list.addEventListener("pointercancel", function () { touch = null; });
    list.addEventListener("pointerup", function (event) {
      if (!touch || touch.id !== event.pointerId) return;
      var x = event.clientX - touch.x;
      var y = event.clientY - touch.y;
      touch = null;
      if (Math.abs(x) >= swipeDistance && Math.abs(x) > Math.abs(y)) drive(current + ((x < 0) !== rtl ? 1 : -1));
    });

    setPlaying(playing);
  }


  // Runs from the end of <head>, before the body is parsed, so a redirect happens before the first
  // paint. The rest waits for the body.
  if (chooseLanguage()) return;
  // Set before the body is parsed, so the quotes never show as a tall list first and then collapse,
  // and the install steps never show in the page before they move into their panel.
  root.classList.add("js-quotes");
  root.classList.add("js-install");
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      bindLanguageMenu();
      enhance();
      playVideosInView();
      bindQuotes();
      bindInstall();
    });
  } else {
    bindLanguageMenu();
    enhance();
    playVideosInView();
    bindQuotes();
    bindInstall();
  }
})();
