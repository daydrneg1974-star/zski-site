/* ZSKI — поведение сайта. Без зависимостей. */
(function () {
  const D = window.ZSKI || null;
  function init(name, start) {
    try { start(); } catch { console.error("ZSKI: ошибка блока " + name); }
  }
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const fmt = (n) => new Intl.NumberFormat("ru-RU").format(n) + " ₽";
  /* ---------- Подстановка контактов ---------- */
  init("Подстановка контактов", () => {
    if (!D) return;
  $$("[data-phone]").forEach((el) => {
    if (el.dataset.phone !== "link") el.textContent = D.phone;
    if (el.tagName === "A") el.href = D.phoneHref;
  });
  $$("[data-address]").forEach((el) => { el.textContent = D.address[el.dataset.address || "short"]; });
  $$("[data-season]").forEach((el) => { el.textContent = D.season; });

  $$("[data-href=yandex]").forEach((a) => (a.href = D.address.yandexMaps));
  $$("[data-price-season]").forEach((el) => (el.textContent = D.priceSeason));
  });

  /* ---------- Меню ---------- */
  init("Меню", () => {
const burger = $(".burger"), drawer = $(".drawer");
  if (burger && drawer) {
    const setMenu = (open) => {
      drawer.classList.toggle("open", open);
      burger.setAttribute("aria-expanded", String(open));
      burger.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
    };
    burger.addEventListener("click", () => setMenu(!drawer.classList.contains("open")));
    drawer.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
    document.addEventListener("click", (e) => {
      if (!drawer.contains(e.target) && !burger.contains(e.target)) setMenu(false);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && drawer.classList.contains("open")) {
        setMenu(false); burger.focus();
      }
    });
  }
  const actionbar = $(".actionbar");
  const primary = $(".hero-actions");
  if (actionbar && primary && "IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      actionbar.classList.toggle("under-hero",entry.isIntersecting);
    },{rootMargin:"-78px 0px 0px 0px"}).observe(primary);
  }
  if (actionbar && "ResizeObserver" in window) {
    new ResizeObserver(() => document.documentElement.style.setProperty("--actionbar-height", actionbar.getBoundingClientRect().height + "px")).observe(actionbar);
  }
  const here = location.pathname.split("/").pop() || "index.html";
  $$(".menu a, .drawer a").forEach((a) => {
    if ((a.getAttribute("href") || "").split("#")[0] === here) a.setAttribute("aria-current", "page");
  });

  /* Назад — только к предыдущему экрану нашего сайта; прямой вход ведёт на главную. */
  const back = $("[data-back]");
  if (back) back.addEventListener("click", (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const ref = document.referrer ? new URL(document.referrer) : null;
    const pages = ["index.html", "intro.html", "prices.html", "service.html", "slopes.html", "contacts.html", "clients.html"];
    const internal = ref && ref.origin === location.origin &&
      new URL("./", ref).pathname === new URL("./", location.href).pathname &&
      pages.includes(ref.pathname.split("/").pop() || "index.html");
    const fromIntro = history.state && history.state.zskiIntro === "closed";
    if (history.length > 1 && (internal || fromIntro)) {
      e.preventDefault();
      history.back();
    }
  });
  });

  /* ---------- Запасной фон для фото ---------- */
  init("Запасной фон для фото", () => {
  $$("img[data-fallback]").forEach((img) => {
    const frame = img.closest("[data-ph]") || img.closest("figure") || img.parentElement;
    const ok = () => {
      img.classList.remove("failed");
      img.classList.add("ok");
      frame.classList.remove("ph");
    };
    let retried = false;
    const fail = () => {
      const sources = img.closest("picture")?.querySelectorAll("source");
      if (!retried && sources?.length) {
        retried = true;
        sources.forEach(source => source.remove());
        return;
      }
      img.classList.add("failed");
      frame.classList.add("ph");
    };
    // A responsive image may finish decoding before layout gives it a width.
    img.addEventListener("error", fail);
    img.addEventListener("load", ok);
    if (img.complete) img.decode().then(ok, () => { if (img.complete && !img.naturalWidth) fail(); });
  });
  });

  /* ---------- Прайс проката ---------- */
  init("Прайс проката", () => {
    if (!D) return;
  function renderPriceList(container, group) {
    container.innerHTML = group.items.map((it) => `
      <li class="price-row">
        <div><span class="name">${it.name}${it.popular ? '<span class="pill">хит</span>' : ""}</span>
          ${it.note ? `<span class="note">${it.note}</span>` : ""}</div>
        <div class="price">${fmt(it.price)} <small>/ день</small></div>
      </li>`).join("");
  }
  $$("[data-pricelist]").forEach((ul) => {
    if (ul.querySelector("[data-rental-item]")) return;
    const key = ul.dataset.pricelist;
    if (key === "all") {
      ul.innerHTML = "";
      Object.values(D.rental).forEach((g) => {
        const h = document.createElement("li"); h.innerHTML = `<h3 style="margin:18px 0 6px">${g.title}</h3>`; ul.appendChild(h);
        const sub = document.createElement("ul"); sub.className = "price-list"; renderPriceList(sub, g); ul.appendChild(sub);
      });
    } else renderPriceList(ul, D.rental[key]);
  });
  });

  init("Вкладки прайса", () => {
/* Вкладки */
  $$("[data-tabs]").forEach((box) => {
    const tabs = $$(".tab", box), panels = $$("[data-panel]", box);
    const select = (t) => {
      tabs.forEach((x) => {
        x.setAttribute("aria-selected", String(x === t));
        x.tabIndex = x === t ? 0 : -1;
      });
      panels.forEach((p) => (p.hidden = p.dataset.panel !== t.dataset.tab));
    };
    tabs.forEach((t, i) => {
      t.addEventListener("click", () => select(t));
      t.addEventListener("keydown", (e) => {
        const n = e.key === "ArrowRight" ? (i + 1) % tabs.length : e.key === "ArrowLeft" ? (i + tabs.length - 1) % tabs.length : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : -1;
        if (n < 0) return;
        e.preventDefault(); select(tabs[n]); tabs[n].focus();
      });
    });
    if (tabs.length) select(tabs.find((t) => t.getAttribute("aria-selected") === "true") || tabs[0]);
  });
  });

  /* ---------- Таблица SKI-сервиса ---------- */
  init("Таблица SKI-сервиса", () => {
    if (!D) return;
  $$("[data-service]").forEach((box) => {
    box.innerHTML = D.service.map((g) => `
      <div>
        <h3 style="margin-bottom:10px">${g.title}</h3>
        <table class="price-table service"><thead><tr><th>Услуга</th><th>Лыжи</th><th>Сноуборд</th></tr></thead>
        <tbody>${g.rows.map((r) => `<tr><td>${r.name}</td><td>${r.ski}</td><td>${r.sb}</td></tr>`).join("")}</tbody></table>
      </div>`).join("");
  });
  });

  /* ---------- Видео: свои MP4, без внешнего плеера ---------- */
  init("Видео: свои MP4, без внешнего плеера", () => {
  const videos = $$("video[data-video]");
  if (videos.length) {
    const connection = navigator.connection;
    const saveData = !!connection?.saveData;
    const lite = saveData || matchMedia("(max-width: 767px)").matches ||
      /(^|-)(2g|3g)$/.test(connection?.effectiveType ?? "") ||
      (connection?.downlink > 0 && connection.downlink < 2.5);

    videos.forEach((video) => {
      if (lite && video.dataset.videoLite) video.src = video.dataset.videoLite;
      video.addEventListener("play", () => {
        videos.forEach((other) => { if (other !== video) other.pause(); });
      });
    });
  }
  });

  /* ---------- Карта ---------- */
  init("Карта", () => {
    if (!D) return;
  $$("[data-map]").forEach((m) => {
    m.innerHTML = `
      <div class="map-card">
        <svg viewBox="0 0 640 480" aria-hidden="true">
          <defs><linearGradient id="road" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1a6fc4"/><stop offset="1" stop-color="#7cc8ff"/></linearGradient></defs>
          <rect width="640" height="480" fill="none"/>
          <path d="M0 400 C 180 380, 200 280, 260 220 S 450 170, 640 55" fill="none" stroke="url(#road)" stroke-width="12" stroke-linecap="round" opacity=".85"/>
          <path d="M0 400 C 180 380, 200 280, 260 220 S 450 170, 640 55" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="10 12" opacity=".7"/>
          <g transform="translate(260 220)">
            <circle r="34" fill="#e3241b" opacity=".18"><animate attributeName="r" values="26;40;26" dur="2.4s" repeatCount="indefinite"/></circle>
            <path d="M0 -26 C -14 -26 -22 -16 -22 -6 C -22 10 0 28 0 28 C 0 28 22 10 22 -6 C 22 -16 14 -26 0 -26 Z" fill="#e3241b" stroke="#fff" stroke-width="3"/><circle cy="-6" r="7" fill="#fff"/>
            <text x="42" y="-2" font-family="Unbounded, Manrope, sans-serif" font-weight="800" font-size="22" fill="currentColor">ZSKI</text>
            <text x="42" y="25" font-family="Manrope, sans-serif" font-weight="700" font-size="20" fill="currentColor">Рядом с СНТ Каменка 2</text>
          </g>
        </svg>
        <button type="button" class="btn btn-ghost btn-sm map-load">Открыть карту</button>
      </div>`;
    $(".map-load", m).addEventListener("click", () => {
      const f = document.createElement("iframe"); f.src = D.address.mapEmbed; f.title = "Карта: как добраться до ZSKI"; f.setAttribute("allowfullscreen", ""); m.appendChild(f); $(".map-card", m).remove();
    });
  });
  });

  /* ---------- Шапка при скролле + параллакс hero ---------- */
  init("Шапка при скролле + параллакс hero", () => {
  const top = $(".topbar"), heroImg = $(".hero-media img");
  const parallax = heroImg && !matchMedia("(prefers-reduced-motion: reduce)").matches && !matchMedia("(pointer: coarse)").matches;
  let scrolled = null, ticking = false;
  const onScroll = () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      ticking = false; const y = window.scrollY, s = y > 40;
      if (top && s !== scrolled) { scrolled = s; top.classList.toggle("scrolled", s); }
      if (parallax && y < 1200) heroImg.style.translate = `0 ${y * 0.18}px`;
    });
  };
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  });

  /* ---------- Снег в первом экране (лёгкий) ---------- */
  init("Снег в первом экране (лёгкий)", () => {
  const snow = $(".hero .snow");
  if (snow && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const ctx = snow.getContext("2d"); if (!ctx) return;
    let W, H, flakes = [];
    let frame = 0, inView = true;
    const visible = () => !document.hidden && inView && !document.documentElement.classList.contains("intro-open");
    const sync = () => {
      if (visible() && W && !frame) frame = requestAnimationFrame(draw);
      else if (!visible()) { cancelAnimationFrame(frame); frame = 0; }
    };
    function draw() {
      frame = 0;
      if (!visible() || !W) return;
      ctx.clearRect(0, 0, W, H);
      flakes.forEach((f) => { f.y += f.s; f.w += 0.01; f.x += Math.sin(f.w) * 0.3; if (f.y > H) { f.y = -4; f.x = Math.random() * W; } ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.28); ctx.fillStyle = `rgba(255,255,255,${f.o})`; ctx.fill(); });
      frame = requestAnimationFrame(draw);
    }
    const size = () => { if (!snow.offsetWidth) return; W = snow.width = snow.offsetWidth; H = snow.height = snow.offsetHeight; flakes = Array.from({ length: Math.round(W / 22) }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 0.8 + Math.random() * 2.2, s: 0.25 + Math.random() * 0.7, o: 0.25 + Math.random() * 0.5, w: Math.random() * 6.28 })); sync(); };
    size(); addEventListener("zski:intro-closed", () => requestAnimationFrame(size));
    addEventListener("zski:intro-opened", sync);
    addEventListener("resize", () => { if (snow.offsetWidth && snow.offsetWidth !== W) size(); }); // на телефоне высота меняется при прокрутке — не пересоздаём
    document.addEventListener("visibilitychange", sync);
    if ("IntersectionObserver" in window) new IntersectionObserver((es) => { inView = es[0].isIntersecting; sync(); }).observe(snow);
  }
  });

  /* ---------- Обратный отсчёт до сезона ---------- */
  init("Обратный отсчёт до сезона", () => {
    if (!D) return;
  (() => {
    const box = $("[data-season-stat]"); if (!box || !D.seasonStart) return;
    const now = new Date(), start = new Date(D.seasonStart + "T00:00:00+03:00"), end = D.seasonEnd ? new Date(D.seasonEnd + "T23:59:59+03:00") : null;
    if (now < start) { const days = Math.ceil((start - now) / 864e5), date = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", timeZone: "Europe/Moscow" }).format(start), m = days % 100, l = days % 10, w = m > 10 && m < 20 ? "дней" : l === 1 ? "день" : l > 1 && l < 5 ? "дня" : "дней"; box.innerHTML = `<b><span data-count="${days}">${days}</span></b><span>${w} до открытия сезона · ${date}</span>`; }
    else if (!end || now <= end) box.innerHTML = `<b>Сезон открыт</b><span>катаемся — приезжайте за инвентарём</span>`;
    else box.innerHTML = `<b>Межсезонье</b><span>принимаем инвентарь на хранение</span>`;
  })();
  });

  /* ---------- Показатели без анимации ---------- */
  init("Показатели без анимации", () => {
  // Значения сразу окончательные: не заставляем ждать прокрутки счётчика от нуля.
  $$("[data-count]").forEach((el) => {
    el.textContent = new Intl.NumberFormat("ru-RU").format(+el.dataset.count) + (el.dataset.suffix || "");
  });
  });

  /* ---------- Магнитные кнопки и блик (только с мышью) ---------- */
  init("Магнитные кнопки и блик (только с мышью)", () => {
  if (matchMedia("(hover:hover) and (pointer:fine)").matches && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    $$(".btn-primary").forEach((b) => {
      b.addEventListener("pointermove", (e) => { const r = b.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5; b.style.transform = `translate(${x * 6}px, ${y * 6}px)`; b.style.setProperty("--mx", `${(x + 0.5) * 100}%`); });
      b.addEventListener("pointerleave", () => (b.style.transform = ""));
    });
  }
  });

  /* ---------- Год в футере ---------- */
  init("Год в футере", () => {
  $$("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));
  });

  init("Предзагрузка ссылок меню", () => {
    if (!matchMedia("(hover:hover) and (pointer:fine)").matches) return;
    const seen = new Set();
    const prefetch = (event) => {
      const a = event.currentTarget, connection = navigator.connection;
      if (document.readyState !== "complete" || connection?.saveData ||
          /(^|-)(2g|3g)$/.test(connection?.effectiveType || "")) return;
      const url = new URL(a.href);
      if (url.origin !== location.origin || !url.pathname.endsWith(".html") ||
          url.pathname === location.pathname || seen.has(url.href)) return;
      seen.add(url.href);
      const link = document.createElement("link");
      link.rel = "prefetch"; link.as = "document"; link.href = url.href;
      document.head.appendChild(link);
    };
    $$(".menu a[href]").forEach(a => a.addEventListener("pointerenter", prefetch, {once:true}));
  });
})();
