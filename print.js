(() => {
  "use strict";

  const papers = {
    A4: { label: "A4", width: 210, height: 297 },
    A3: { label: "A3", width: 297, height: 420 },
    Letter: { label: "US Letter", width: 215.9, height: 279.4 }
  };
  const margin = 15;
  const overlap = 10;
  const padding = 2;
  const maxPrintPages = 500;
  const printKey = `<g stroke="currentColor" fill="none" stroke-width=".28">
    <path d="M0 3h7"/><path d="M23 3h7" stroke-dasharray="1.5 .9"/>
    <path d="M47 4.5l4-3m-2 3 4-3m-2 3 4-3"/>
    <path d="M72 1.5l4 3m-1-3 4 3m-1-3 4 3" stroke-dasharray="1 .55"/>
    </g><g font-family="Arial, sans-serif" font-size="3.1" fill="currentColor">
    <text x="9" y="4.1">Cut line</text><text x="32" y="4.1">Fold line</text>
    <text x="57" y="4.1">Glue tab</text><text x="84" y="4.1">Cut away</text></g>`;
  let dialog;
  let model;
  let showDimensions;
  let pages;
  let pageStyle;

  function tileLayout(sheetWidth, sheetHeight, paper, landscape) {
    const width = landscape ? paper.height : paper.width;
    const height = landscape ? paper.width : paper.height;
    const tileWidth = width - 2 * margin;
    const tileHeight = height - 2 * margin;
    const stepX = tileWidth - overlap;
    const stepY = tileHeight - overlap;
    // Both ends need a little room so strokes on the cut boundary print in full.
    const columns = Math.max(1, Math.ceil((sheetWidth + 2 * padding - overlap) / stepX - 1e-10));
    const rows = Math.max(1, Math.ceil((sheetHeight + 2 * padding - overlap) / stepY - 1e-10));
    return { width, height, tileWidth, tileHeight, stepX, stepY, columns, rows, count: columns * rows };
  }

  function selectedLayout() {
    return tileLayout(model.sheetWidth, model.sheetHeight, papers[dialog.querySelector('[name="paper"]').value],
      dialog.querySelector('[name="orientation"]').value === "landscape");
  }

  function template(idPrefix) {
    return window.BoxTemplate.templateContent(model, { print: true, dimensions: showDimensions, idPrefix });
  }

  function showLayout() {
    const layout = selectedLayout();
    const { rows, columns, count, tileWidth, tileHeight, stepX, stepY } = layout;
    const tooLarge = count > maxPrintPages;
    const preview = dialog.querySelector(".bp-preview");
    preview.style.display = tooLarge ? "none" : "";
    dialog.querySelector(".bp-submit").disabled = tooLarge;
    dialog.querySelector(".bp-limit").hidden = !tooLarge;
    dialog.querySelector(".bp-count").textContent = Number.isSafeInteger(count)
      ? `${count.toLocaleString()} ${count === 1 ? "sheet" : "sheets"}` : "Too many sheets";
    dialog.querySelector(".bp-grid-size").textContent = `${columns} across × ${rows} down`;
    dialog.querySelector(".bp-overlap").textContent = count === 1 ? "Single sheet" : `${overlap} mm overlap`;
    dialog.querySelector(".bp-instructions").hidden = tooLarge;
    dialog.querySelector(".bp-key").hidden = tooLarge;
    dialog.querySelector(".bp-assembly").hidden = tooLarge || count === 1;
    if (tooLarge) {
      preview.replaceChildren();
      return;
    }
    const mapWidth = tileWidth + (columns - 1) * stepX;
    const mapHeight = tileHeight + (rows - 1) * stepY;
    // Grid lines show where the next page begins after the shared strip.
    preview.setAttribute("viewBox", `-1 -1 ${mapWidth + 2} ${mapHeight + 2}`);
    preview.innerHTML = `<rect width="${mapWidth}" height="${mapHeight}" fill="#f3eee6"/>
      <g transform="translate(${padding} ${padding})">${template("bp-preview")}</g>
      ${Array.from({ length: columns - 1 }, (_, index) =>
        `<line x1="${(index + 1) * stepX}" y1="0" x2="${(index + 1) * stepX}" y2="${mapHeight}" stroke="#516578" stroke-dasharray="4 2" vector-effect="non-scaling-stroke"/>`).join("")}
      ${Array.from({ length: rows - 1 }, (_, index) =>
        `<line x1="0" y1="${(index + 1) * stepY}" x2="${mapWidth}" y2="${(index + 1) * stepY}" stroke="#516578" stroke-dasharray="4 2" vector-effect="non-scaling-stroke"/>`).join("")}`;
  }

  function crosshair(x, y) {
    return `<g transform="translate(${x} ${y})" fill="none" stroke="#566571" stroke-width=".2">
      <circle r="1.1"/><path d="M -2.2 0 H 2.2 M 0 -2.2 V 2.2"/></g>`;
  }

  function alignmentMarks(layout, row, column) {
    const { tileWidth, tileHeight, rows, columns } = layout;
    const xs = [];
    const ys = [];
    if (column > 0) xs.push(overlap / 2);
    if (column < columns - 1) xs.push(tileWidth - overlap / 2);
    if (row > 0) ys.push(overlap / 2);
    if (row < rows - 1) ys.push(tileHeight - overlap / 2);
    return xs.flatMap(x => [tileHeight / 4, tileHeight * 3 / 4].map(y => crosshair(x, y)))
      .concat(ys.flatMap(y => [tileWidth / 4, tileWidth * 3 / 4].map(x => crosshair(x, y)))).join("");
  }

  function clearPages() {
    pages?.remove();
    pageStyle?.remove();
    document.documentElement.classList.remove("bp-printing");
  }

  function printPages() {
    const layout = selectedLayout();
    if (layout.count > maxPrintPages) return;
    const { width, height, tileWidth, tileHeight, rows, columns } = layout;
    clearPages();
    pageStyle = document.createElement("style");
    pageStyle.textContent = `@page {size: ${width}mm ${height}mm; margin: 0;}`;
    document.head.append(pageStyle);
    pages = document.createElement("div");
    pages.className = "bp-pages";
    const format = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });
    const sheetLabel = showDimensions
      ? `Cardboard sheet · ${format.format(model.sheetWidth)} × ${format.format(model.sheetHeight)} mm`
      : "Cardboard sheet";
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const index = row * columns + col + 1;
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
        svg.setAttribute("width", `${width}mm`);
        svg.setAttribute("height", `${height}mm`);
        svg.innerHTML = `<g font-family="Arial, sans-serif" font-size="2.7" fill="#25272a">
          <text x="${margin}" y="${margin - 3}">${sheetLabel}</text>
          <text x="${width - margin}" y="${margin - 3}" text-anchor="end">Row ${row + 1}/${rows} · Column ${col + 1}/${columns}</text>
          </g>
          <svg x="${margin}" y="${margin}" width="${tileWidth}" height="${tileHeight}" viewBox="0 0 ${tileWidth} ${tileHeight}" overflow="hidden">
            <g transform="translate(${padding - col * layout.stepX} ${padding - row * layout.stepY})">${template("bp-tile-" + index)}</g>
            ${alignmentMarks(layout, row, col)}
          </svg>
          <rect x="${margin}" y="${margin}" width="${tileWidth}" height="${tileHeight}" fill="none" stroke="#798087" stroke-width=".15" stroke-dasharray=".65 .9"/>
          <g transform="translate(${margin} ${height - margin + 4})">
            <path d="M 0 -1 V 1 M 0 0 H 50 M 50 -1 V 1" fill="none" stroke="#25272a" stroke-width=".25"/>
            <text x="53" y="1" font-family="Arial, sans-serif" font-size="2.7" fill="#25272a">50 mm</text>
            <g transform="translate(${tileWidth - 100} -3)" color="#25272a">${printKey}</g>
          </g>`;
        pages.append(svg);
      }
    }
    document.body.append(pages);
    document.documentElement.classList.add("bp-printing");
    dialog.close();
    requestAnimationFrame(() => window.print());
  }

  function createDialog() {
    dialog = document.createElement("dialog");
    dialog.className = "bp-dialog";
    dialog.setAttribute("aria-labelledby", "bp-heading");
    dialog.innerHTML = `<div class="bp-header">
      <h2 id="bp-heading">Print template</h2>
      <button type="button" class="bp-close" aria-label="Close print settings"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
      </div>
      <div class="bp-body"><div class="bp-options">
        <label>Paper size<select name="paper"><option value="A4">A4 · 210 × 297 mm</option><option value="A3">A3 · 297 × 420 mm</option><option value="Letter">US Letter · 8.5 × 11 in</option></select></label>
        <label>Orientation<select name="orientation"><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select></label>
      </div>
      <div class="bp-plan"><svg class="bp-preview" aria-hidden="true"></svg>
        <div aria-live="polite"><strong class="bp-count"></strong><span class="bp-grid-size"></span><span class="bp-overlap"></span></div></div>
      <div class="bp-key"><svg viewBox="0 0 100 6" role="img" aria-label="Solid cut lines, dashed fold lines, striped glue tabs, and broken diagonal marks for material to cut away.">${printKey}</svg></div>
      <p class="bp-limit" role="status" hidden>This generator supports up to ${maxPrintPages} sheets per print job. Choose larger paper or reduce the box dimensions to print this template.</p>
      <p class="bp-instructions">In the print dialog, select the same paper size and <strong>100% scale</strong>. Measure the 50 mm line on the first sheet to check the scale.</p>
      <p class="bp-assembly">Trim the dotted page borders. Overlap matching crosshairs and tape or glue the sheets together.</p></div>
      <div class="bp-actions"><button type="button" class="bp-cancel">Cancel</button><button type="button" class="bp-submit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M7 8V3h10v5M7 17H4V9h16v8h-3M7 14h10v7H7zM16 11h1"/></svg>Print template</button></div>`;
    document.body.append(dialog);
    dialog.querySelector(".bp-close").addEventListener("click", () => dialog.close());
    dialog.querySelector(".bp-cancel").addEventListener("click", () => dialog.close());
    dialog.querySelector(".bp-submit").addEventListener("click", printPages);
    dialog.addEventListener("change", showLayout);
    dialog.addEventListener("click", event => {
      if (event.target !== dialog) return;
      const bounds = dialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
    });
  }

  window.addEventListener("afterprint", clearPages);
  window.openTemplatePrint = (currentModel, { dimensions = true } = {}) => {
    if (!currentModel || ![currentModel.sheetWidth, currentModel.sheetHeight].every(n => Number.isFinite(n) && n > 0)) return;
    model = currentModel;
    showDimensions = dimensions;
    if (!dialog) createDialog();
    showLayout();
    dialog.showModal();
  };
})();
