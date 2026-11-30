// LangHUD site: the cookie banner and Google Analytics 4, in Consent Mode v2 "basic" mode.
// The build adds this file only when site/config.json holds a real Measurement ID (data-ga-id on the
// script tag). Nothing from Google loads until the visitor presses Accept: all four consent types
// start denied, Accept grants analytics_storage only (the site runs no ads), Reject loads nothing.
// The choice is kept in this browser (localStorage "langhud-consent") and can be changed with the
// footer's cookie-settings link. Counted clicks: Download, Buy and the language menu. No wording
// lives here: the banner and its buttons are written by the build from the language files.
(function () {
  "use strict";

  var script = document.currentScript || document.querySelector("script[data-ga-id]");
  var id = script ? script.getAttribute("data-ga-id") : "";
  if (!id || !/^G-[A-Z0-9]+$/.test(id)) return;

  var storageKey = "langhud-consent";
  var loaded = false;

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = window.gtag || gtag;

  gtag("consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: "denied"
  });

  function saved() {
    try {
      return localStorage.getItem(storageKey);
    } catch (error) {
      return null;
    }
  }

  function save(choice) {
    try {
      localStorage.setItem(storageKey, choice);
    } catch (error) {
      // Private browsing can refuse storage; the choice then holds for this page only.
    }
  }

  // The tag is loaded once, only after consent. UTM tags in the address are read by GA itself
  // from the page location, which the language redirect keeps.
  function load() {
    if (loaded) return;
    loaded = true;
    gtag("consent", "update", { analytics_storage: "granted" });
    gtag("js", new Date());
    gtag("config", id, {
      allow_google_signals: false,
      allow_ad_personalization_signals: false
    });
    var tag = document.createElement("script");
    tag.async = true;
    tag.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(id);
    document.head.appendChild(tag);
  }

  // Withdrawing consent: deny storage again and remove the analytics cookies this site set.
  function withdraw() {
    gtag("consent", "update", { analytics_storage: "denied" });
    var names = document.cookie.split(";").map(function (part) { return part.split("=")[0].trim(); });
    names.forEach(function (name) {
      if (name === "_ga" || name.indexOf("_ga_") === 0) {
        var host = location.hostname;
        document.cookie = name + "=; Max-Age=0; path=/";
        document.cookie = name + "=; Max-Age=0; path=/; domain=" + host;
        document.cookie = name + "=; Max-Age=0; path=/; domain=." + host.replace(/^www\./, "");
      }
    });
  }

  function event(name, params) {
    if (loaded) gtag("event", name, params || {});
  }

  function banner() { return document.getElementById("consent"); }

  function showBanner() {
    var node = banner();
    if (node) node.hidden = false;
  }

  function choose(choice) {
    var before = saved();
    save(choice);
    var node = banner();
    if (node) node.hidden = true;
    if (choice === "granted") {
      load();
    } else if (before === "granted") {
      withdraw();
    }
  }

  function start() {
    var choice = saved();
    if (choice === "granted") {
      load();
    } else if (choice !== "denied") {
      showBanner();
    }

    document.addEventListener("click", function (click) {
      var target = click.target.closest ? click.target.closest("a,button") : null;
      if (!target) return;
      var consent = target.getAttribute("data-consent");
      if (consent === "granted" || consent === "denied") {
        choose(consent);
        return;
      }
      if (target.hasAttribute("data-consent-open")) {
        click.preventDefault();
        showBanner();
        return;
      }
      var href = target.getAttribute("href") || "";
      if (/LangHUD\.dmg$/.test(href)) {
        event("download_click", { link_url: href });
      } else if (target.id === "buy" || target.hasAttribute("data-buy")) {
        event("buy_click", { link_url: href });
      } else if (target.closest(".lang-menu") && target.getAttribute("hreflang")) {
        event("language_switch", { language: target.getAttribute("hreflang") });
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
