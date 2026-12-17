/* Необязательная статистика: ни одного внешнего ресурса до положительного выбора. */
(function () {
  "use strict";
  if (window.__zskiAnalyticsStarted) return;
  window.__zskiAnalyticsStarted = true;
  const config = window.ZSKI_ANALYTICS;
  if (!config || config.enabled !== true || !/^[1-9]\d{0,11}$/.test(String(config.counterId || ""))) return;
  const counter = Number(config.counterId);
  const pages = new Set(["index", "prices", "service", "slopes", "contacts", "clients", "intro"]);
  const leaf = location.pathname.split("/").pop() || "index.html";
  const page = leaf.replace(/\.html$/, "");
  if (!pages.has(page)) return;
  const panel = document.querySelector("[data-analytics-choice]");
  const settings = document.querySelectorAll("[data-analytics-settings]");
  if (!panel || typeof panel.showModal !== "function" || !settings.length) return;
  const status = panel.querySelector("[data-analytics-status]");
  const accept = panel.querySelector("[data-analytics-accept]");
  const decline = panel.querySelector("[data-analytics-decline]");
  const close = panel.querySelector("[data-analytics-close]");
  const ttl = 180 * 24 * 60 * 60 * 1000;
  const key = "zski-analytics-choice-v1-" + counter;
  let choice = null, expires = 0, initialized = false, script = null, loading = false, loaded = false;
  let pending = [], timer = 0, restoreFocus = null;

  function readChoice() {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      if (value && typeof value.allowed === "boolean" && Number.isFinite(value.expires) &&
          value.expires > Date.now() && value.expires <= Date.now() + ttl) return value;
    } catch (_) { /* Недоступное хранилище не мешает сайту и выбору в текущей вкладке. */ }
    return null;
  }
  function allowed() { return choice === true && expires > Date.now(); }
  function call(method, ...args) {
    try { if (typeof window.ym === "function") window.ym(counter, method, ...args); }
    catch (_) { /* Статистика никогда не блокирует действие посетителя. */ }
  }
  function stop() {
    pending = [];
    if (initialized) call("destruct");
    initialized = false;
    // Очередь загрузчика не должна ожить после отзыва согласия.
    if (window.ym && Array.isArray(window.ym.a)) window.ym.a.length = 0;
  }
  function startCounter() {
    if (!allowed() || initialized) return;
    initialized = true;
    call("init", {
      defer: true, webvisor: false, clickmap: false, trackLinks: false, trackHash: false,
      accurateTrackBounce: false, ecommerce: false, sendTitle: false, disableYtm: true
    });
    let referer = "";
    try { const ref = new URL(document.referrer); if (/^https?:$/.test(ref.protocol)) referer = ref.origin + "/"; } catch (_) {}
    call("hit", "/" + page + ".html", { title: "ZSKI: " + page, referer });
    const queued = pending;
    pending = [];
    for (const [goal, params] of queued) { if (allowed()) call("reachGoal", goal, params); }
  }
  function load() {
    if (!allowed() || loading) return;
    if (loaded) { startCounter(); return; }
    loading = true;
    // Стандартная очередь нужна библиотеке, но init/hit в неё до загрузки не помещаем.
    window.ym = window.ym || function () { (window.ym.a = window.ym.a || []).push(arguments); };
    window.ym.l = Date.now();
    script = document.createElement("script");
    script.async = true;
    script.referrerPolicy = "no-referrer";
    script.src = "https://mc.yandex.ru/metrika/tag.js";
    const failed = () => {
      clearTimeout(timer);
      script.onload = script.onerror = null;
      script.remove();
      loading = false;
      pending = [];
    };
    script.onerror = failed;
    script.onload = () => {
      clearTimeout(timer);
      loading = false;
      loaded = true;
      startCounter();
    };
    timer = setTimeout(failed, 10000);
    try { document.head.append(script); } catch (_) { failed(); }
  }
  function updateStatus() {
    status.textContent = allowed() ? "Сейчас статистика разрешена. Чтобы отозвать согласие, нажми «Отказаться»." : "Сейчас статистика не разрешена.";
  }
  function show(button) {
    if (panel.open) return;
    restoreFocus = button;
    updateStatus();
    panel.showModal();
  }
  function hide() { if (panel.open) panel.close(); }
  function choose(value) {
    choice = value;
    expires = Date.now() + ttl;
    try { localStorage.setItem(key, JSON.stringify({ allowed: value, expires })); } catch (_) {}
    if (value) load(); else stop();
    hide();
  }
  settings.forEach((button) => {
    button.hidden = false;
    button.addEventListener("click", (event) => { event.stopPropagation(); show(button); });
  });
  accept.addEventListener("click", () => choose(true));
  decline.addEventListener("click", () => choose(false));
  close.addEventListener("click", hide);
  panel.addEventListener("close", () => {
    if (restoreFocus && restoreFocus.isConnected) restoreFocus.focus();
    restoreFocus = null;
  });
  panel.addEventListener("click", (event) => event.stopPropagation());
  panel.addEventListener("keydown", (event) => event.stopPropagation());
  window.addEventListener("storage", (event) => {
    if (event.key !== key && event.key !== null) return;
    const value = readChoice();
    choice = value ? value.allowed : null;
    expires = value ? value.expires : 0;
    if (allowed()) load(); else stop();
    if (panel.open) updateStatus();
  });
  // Только click: браузер создаёт его и для клавиатуры/касания. Capture идёт раньше
  // drive-links.js, который на телефоне отменяет обычный переход ради приложения.
  document.addEventListener("click", (event) => {
    if (!allowed() || event.button > 0) return;
    const path = typeof event.composedPath === "function" ? event.composedPath() : [event.target];
    const link = path.find((node) => node instanceof HTMLAnchorElement);
    if (!link) return;
    let goal, params = { page };
    if (/^tel:/i.test(link.getAttribute("href") || "")) goal = "phone_click";
    else if (link.hasAttribute("data-route-app")) {
      const app = link.getAttribute("data-route-app") || "";
      if (app.startsWith("yandexnavi://")) params.provider = "yandex";
      else if (app.startsWith("dgis://")) params.provider = "2gis";
      else return;
      goal = "route_click";
    } else if (link.getAttribute("data-analytics-route") === "yandex") {
      params.provider = "yandex";
      goal = "route_click";
    } else return;
    if (initialized) call("reachGoal", goal, params);
    else if (loading && pending.length < 20) pending.push([goal, params]);
  }, true);
  const stored = readChoice();
  choice = stored ? stored.allowed : null;
  expires = stored ? stored.expires : 0;
  if (allowed()) load();
})();
