/* Московское время, график проката и ночные смены. */
(function () {
  const { hours, seasonStart, seasonEnd } = window.ZSKI || {};
  if (!Array.isArray(hours) || hours.length !== 7 || hours.some((day) => !Number.isFinite(day.open) || !Number.isFinite(day.close))) return;
  const minute = 60_000;
  const hour = 60 * minute;
  const start = seasonStart ? Date.parse(`${seasonStart}T00:00:00+03:00`) : -Infinity;
  const end = seasonStart && seasonEnd ? Date.parse(`${seasonEnd}T00:00:00+03:00`) + 24 * hour : Infinity;
  const clock = (value) => new Date(value * hour).toISOString().slice(11, 16);
  const schedules = Array.from(document.querySelectorAll("[data-hours]"));
  schedules.forEach((list) => {
    list.innerHTML = hours.map(({ day, open, close }) =>
      `<li><span class="d">${day}</span><strong>${clock(open)} – ${clock(close)}</strong></li>`).join("");
  });

  // Исключение имеет начало и конец с указанием часового пояса.
  let exception = null;
  async function checkSchedule() {
    if (document.hidden || location.protocol === 'file:') return;
    try {
      const response = await fetch('schedule.json',{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
      if (!response.ok) return;
      const value = await response.json();
      const stamp = x => typeof x === 'string' && /[+-]\d\d:\d\d$/.test(x) ? Date.parse(x) : NaN;
      const from = stamp(value.from), until = stamp(value.until);
      exception = until > from && ['open','closed'].includes(value.status) ? {from,until,open:value.status==='open'} : null;
      refresh();
    } catch { /* Стандартный график остаётся доступен. */ }
  }
  function refresh() {
    const now = Date.now();
    const moscow = new Date(now + 3 * hour);
    const weekday = (moscow.getUTCDay() + 6) % 7; // Понедельник — первый день в графике.
    const time = moscow.getUTCHours() + moscow.getUTCMinutes() / 60;
    const today = hours[weekday];
    const yesterday = hours[(weekday + 6) % 7];
    const tomorrow = hours[(weekday + 1) % 7];
    const offSeason = now < start || now >= end;
    const todayOpen = time >= today.open && time < today.close;
    const open = !offSeason && (todayOpen || time < yesterday.close - 24);

    const active = exception && now >= exception.from && now < exception.until;
    const until = active ? new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}).format(exception.until) : '';
    let message = "Межсезонье";
    if (active) message = (exception.open ? 'Открыто до ' : 'Закрыто до ') + until;
    else if (open) message = 'По графику до ' + clock(todayOpen ? today.close : yesterday.close);
    else if (!offSeason) message = time < today.open ? 'По графику с ' + clock(today.open) :
      now + (24-time+tomorrow.open)*hour >= end ? 'Сезон завершён' : 'Завтра с ' + clock(tomorrow.open);
    document.querySelectorAll('[data-exception]').forEach(el => {
      el.hidden = !active;
      el.textContent = active ? 'Изменение графика. ' + message + ' (МСК).' : '';
    });

    const intro = document.querySelector(".intro-host")?.shadowRoot;
    const badges = [...document.querySelectorAll("[data-status]"), ...(intro?.querySelectorAll("[data-status]") ?? [])];
    badges.forEach((badge) => {
      const label = offSeason && !active && badge.dataset.status !== "compact" ? `${message} · инвентарь принимаем на хранение` : message;
      if (badge.textContent !== label) {
        const text = document.createElement("span");
        text.textContent = label;
        badge.replaceChildren(text);
      }
      badge.hidden = false;
    });
    schedules.forEach((list) => {
      Array.from(list.children).forEach((row, index) => row.classList.toggle("today", index === weekday));
    });
  }

  function tick() {
    refresh();
    setTimeout(tick, minute - Date.now() % minute);
  }

  document.addEventListener("visibilitychange", () => { if (!document.hidden) {refresh(); checkSchedule();} });
  addEventListener("pageshow", refresh);
  addEventListener("zski:intro-opened", refresh);
  tick();
  checkSchedule();
  setInterval(checkSchedule, 5 * minute);
})();
