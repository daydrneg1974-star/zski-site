/* Скрываем неприменимые позиции цены после отрисовки общего прайса. */
(() => {
  "use strict";
  const emptyPrice = /^(?:[—–-])?$/u;
  for (const row of document.querySelectorAll("[data-service] .price-table.service tbody tr")) {
    const prices = Array.from(row.cells).slice(1);
    if (prices.length !== 2) continue;
    const unavailable = prices.filter((cell) => emptyPrice.test(cell.textContent.trim()));
    if (unavailable.length === prices.length) {
      row.hidden = true;
      continue;
    }
    if (!unavailable.length) continue;
    row.classList.add("service-price-single");
    for (const cell of unavailable) {
      cell.textContent = "";
      cell.classList.add("service-price-empty");
    }
  }
})();
