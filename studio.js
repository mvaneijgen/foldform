(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const defaults = { length: 200, width: 140, height: 40, thickness: 3 };
  const presets = [
    { value: 1.5, note: "E-flute · Fine corrugated board" },
    { value: 3, note: "B-flute · Single-wall corrugated" },
    { value: 4, note: "C-flute · Single-wall corrugated" },
    { value: 5, note: "A-flute · Single-wall corrugated" },
    { value: 7, note: "BC-flute · Double-wall corrugated" },
    { value: "custom", note: "Enter the measured board thickness." }
  ];
  const fields = ["length", "width", "height"];
  const format = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });
  const icon = name => '<svg class="icon" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
  let selected = defaults.thickness;
  let model;
  let zoom = 100;
  let panX = 0;
  let panY = 0;
  let drag = null;
  const area = byId("drawing-area");
  const drawing = byId("drawing");

  function addStepper(parent, key, label) {
    const row = document.createElement("div");
    row.className = "field-row";
    row.innerHTML = '<label for="' + key + '">' + label + '</label><div class="stepper">' +
      '<button type="button" aria-label="Decrease ' + key + '">−</button>' +
      '<input id="' + key + '" type="number" inputmode="decimal" min="0.01" step="any" value="' + defaults[key] + '" aria-label="' + label + ' in millimeters">' +
      '<span class="unit" aria-hidden="true">mm</span><button type="button" aria-label="Increase ' + key + '">+</button></div>';
    parent.append(row);
    const input = byId(key);
    const increment = key === "thickness" ? 0.1 : 1;
    function nudge(direction) {
      const current = Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : 0;
      input.value = Number(Math.max(0.01, current + increment * direction).toFixed(3));
      update();
    }
    const [minus, plus] = row.querySelectorAll("button");
    minus.addEventListener("click", () => nudge(-1));
    plus.addEventListener("click", () => nudge(1));
    input.addEventListener("input", update);
    input.addEventListener("keydown", event => {
      if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        event.preventDefault();
        nudge(event.key === "ArrowUp" ? 1 : -1);
      }
    });
  }
  for (const key of fields) addStepper(byId("size-inputs"), key, key[0].toUpperCase()+key.slice(1));
  addStepper(byId("custom-row"), "thickness", "Thickness");

  for (const preset of presets) {
    const button = document.createElement("button");
    button.className = "preset";
    button.type = "button";
    button.textContent = preset.value === "custom" ? "Custom" : preset.value + " mm";
    button.title = preset.note;
    button.addEventListener("click", () => {
      if (selected !== "custom" && preset.value === "custom") byId("thickness").value = selected;
      selectPreset(preset.value);
      update();
      if (selected === "custom") { byId("thickness").focus(); byId("thickness").select(); }
    });
    byId("presets").append(button);
  }

  function selectPreset(value) {
    selected = value;
    Array.from(byId("presets").children).forEach((button,index) =>
      button.setAttribute("aria-pressed", String(presets[index].value === selected)));
    byId("custom-row").hidden = value !== "custom";
    byId("material-note").innerHTML = icon("layers") + presets.find(preset => preset.value === value).note;
  }
  function draw() {
    const dimensions = byId("dimensions").checked;
    drawing.innerHTML = model ? window.BoxTemplate.renderTemplate(model,{ dimensions }) : "";
    byId("panel-dimensions").hidden = !model || !dimensions;
    applyZoom();
  }
  function update() {
    const input = Object.fromEntries(fields.map(key => [key, byId(key).valueAsNumber]));
    input.thickness = selected === "custom" ? byId("thickness").valueAsNumber : selected;
    try {
      model = window.BoxTemplate.makeTemplate(input);
      const flapSize = span => format.format(span) + " × " + format.format(model.height);
      byId("length-panel").textContent = flapSize(model.baseLength);
      byId("width-panel").textContent = flapSize(model.baseWidth);
      byId("corner-panel").textContent = flapSize(model.height);
      byId("sheet-size").innerHTML = format.format(model.sheetWidth) + " × " + format.format(model.sheetHeight) + " <small>mm</small>";
      const volume = model.length * model.width * model.height / 1e6;
      const capacity = volume < 0.1 ? format.format(volume * 1000) + " <small>mL</small>" : format.format(volume) + " <small>L</small>";
      byId("volume").innerHTML = capacity;
      byId("folded-caption").textContent = fields.map(key => format.format(input[key])).join(" × ") + " mm";
      window.renderFoldedBox(byId("folded-art"), model);
      byId("template-error").hidden = true;
    } catch (error) {
      model = null;
      byId("template-error").textContent = error.message;
      byId("template-error").hidden = false;
      byId("sheet-size").textContent = "—";
      byId("volume").textContent = "—";
      byId("folded-caption").textContent = "Check box settings";
      byId("folded-art").replaceChildren();
    }
    byId("print-open").disabled = !model;
    draw();
  }
  function applyZoom() {
    const factor = zoom / 100;
    const frame = drawing.firstElementChild?.viewBox.baseVal;
    const width = drawing.clientWidth;
    const height = drawing.clientHeight;
    const scale = frame?.width > 0 && frame.height > 0
      ? factor * Math.min(width / frame.width, height / frame.height)
      : 0;
    const limitX = scale ? Math.max(0, (frame.width * scale - width) / 2) : 0;
    const limitY = scale ? Math.max(0, (frame.height * scale - height) / 2) : 0;
    panX = Math.min(limitX, Math.max(-limitX, panX));
    panY = Math.min(limitY, Math.max(-limitY, panY));
    drawing.style.transform = "translate(" + panX + "px," + panY + "px) scale(" + factor + ")";
    byId("zoom-level").textContent = zoom + "%";
    byId("zoom-out").disabled = !model || zoom <= 50;
    byId("zoom-in").disabled = !model || zoom >= 300;
    byId("fit").disabled = !model;
    area.classList.toggle("zoomed", zoom > 100 && (limitX > 0 || limitY > 0));
  }
  function fit() { zoom = 100; panX = 0; panY = 0; applyZoom(); }
  byId("zoom-out").addEventListener("click", () => { zoom -= 25; applyZoom(); });
  byId("zoom-in").addEventListener("click", () => { zoom += 25; applyZoom(); });
  byId("fit").addEventListener("click", fit);
  area.addEventListener("pointerdown", event => {
    if (!area.classList.contains("zoomed") || event.button !== 0 || event.target.closest(".zoom-tools")) return;
    drag = { id:event.pointerId, x:event.clientX - panX, y:event.clientY - panY };
    area.setPointerCapture(event.pointerId);
    area.classList.add("dragging");
  });
  area.addEventListener("pointermove", event => {
    if (drag?.id !== event.pointerId) return;
    panX = event.clientX - drag.x; panY = event.clientY - drag.y; applyZoom();
  });
  area.addEventListener("lostpointercapture", () => { drag = null; area.classList.remove("dragging"); });
  area.addEventListener("keydown", event => {
    if (!area.classList.contains("zoomed") || event.target !== area || !event.key.startsWith("Arrow")) return;
    event.preventDefault();
    if (event.key === "ArrowUp") panY += 24;
    if (event.key === "ArrowDown") panY -= 24;
    if (event.key === "ArrowLeft") panX += 24;
    if (event.key === "ArrowRight") panX -= 24;
    applyZoom();
  });
  byId("dimensions").addEventListener("change",draw);
  byId("reset").addEventListener("click", () => {
    for (const [field, value] of Object.entries(defaults)) byId(field).value = value;
    selectPreset(defaults.thickness); fit(); update();
  });
  function expand(on) {
    const preview = byId("preview");
    preview.classList.toggle("expanded", on);
    document.body.classList.toggle("has-expanded",on);
    for (const element of document.querySelectorAll(".topbar, .sidebar, .result-strip, #panel-dimensions, .tool-version")) element.inert = on;
    if (on) { preview.setAttribute("role","dialog"); preview.setAttribute("aria-modal","true"); }
    else { preview.removeAttribute("role"); preview.removeAttribute("aria-modal"); }
    byId("expand").setAttribute("aria-pressed",String(on));
    byId("expand").setAttribute("aria-label",on ? "Close expanded preview" : "Expand preview");
    byId("expand").title = byId("expand").getAttribute("aria-label");
    byId("expand").innerHTML = icon(on ? "x" : "expand");
    byId("expand").focus(); fit();
  }
  byId("expand").addEventListener("click", () => expand(!byId("preview").classList.contains("expanded")));
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && byId("preview").classList.contains("expanded")) expand(false);
  });
  byId("guide-open").addEventListener("click", () => byId("guide").showModal());
  byId("guide-close").addEventListener("click", () => byId("guide").close());
  byId("print-open").addEventListener("click", () => {
    if (model) window.openTemplatePrint(model, {dimensions:byId("dimensions").checked});
  });
  selectPreset(defaults.thickness);
  update();
  new ResizeObserver(applyZoom).observe(drawing);
})();
