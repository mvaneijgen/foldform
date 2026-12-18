// All construction coordinates use millimetres. Fold allowances assume scored board.
(() => {
  "use strict";

  function makeTemplate(input) {
    const read = key => {
      const value = Number(input[key]);
      if (!Number.isFinite(value) || value <= 0) {
        throw new Error(`Enter a positive ${key}.`);
      }
      return value;
    };
    const length = read("length");
    const width = read("width");
    const height = read("height");
    const thickness = read("thickness");
    if (height <= thickness) throw new Error("Height must exceed board thickness so the inner walls can fold down.");

    // Paired tabs go into the longer faces. For deeper boxes, each wall
    // carries one tab and receives one from the preceding wall.
    const paired = 2 * height <= Math.max(length, width) + 1e-8;
    if (!paired && height > Math.min(length, width) + 1e-8) {
      throw new Error("The square tabs need more room. Make both base dimensions at least the height, or one dimension at least twice the height.");
    }
    const tabLayout = paired ? (length >= width ? "ends" : "sides") : "rotating";

    // From each outer wall's score centre to the clear inner face: 1½ board
    // thicknesses, or 2½ where the rollover encloses a third layer (the tab).
    const baseLength = length + thickness * (tabLayout === "ends" ? 3 : 5);
    const baseWidth = width + thickness * (tabLayout === "sides" ? 3 : 5);
    const flapPairDepth = 2 * height;
    const sheetWidth = baseLength + 2 * flapPairDepth;
    const sheetHeight = baseWidth + 2 * flapPairDepth;
    if (!Number.isFinite(sheetWidth + sheetHeight)) throw new Error("Dimensions exceed the drawing range.");
    return {length, width, height, thickness, tabLayout, tabsOnEnds: tabLayout === "ends", baseLength, baseWidth,
      baseX: flapPairDepth, baseY: flapPairDepth, sheetWidth, sheetHeight};
  }

  const decimal = value => String(Number(value.toFixed(5)));
  let patternSerial = 0;

  function measurement(value, unit) {
    const divisor = unit === "cm" ? 10 : unit === "in" ? 25.4 : 1;
    const digits = unit === "in" ? 3 : 2;
    return String(Number((value / divisor).toFixed(digits)));
  }

  function templateContent(model, options = {}) {
    const {sheetWidth: sw, sheetHeight: sh, baseLength: bl, baseWidth: bw,
      baseX: bx, baseY: by, height: h} = model;
    const print = !!options.print;
    const dimensions = options.dimensions !== false;
    const unit = ["mm", "cm", "in"].includes(options.unit) ? options.unit : "mm";
    const serial = ++patternSerial;
    const patternId = "tab-hatch-" + serial;
    const wasteId = "waste-hatch-" + serial;
    const size = Math.max(sw, sh);
    const ink = print ? "#141414" : "#dfb474";
    const crease = print ? "#395363" : "#79b6cb";
    const lineStyle = (isFold = false) => {
      const stroke = isFold ? crease : ink;
      const weight = print ? (isFold ? 0.22 : 0.3) : (isFold ? 1.15 : 1.6);
      const dashed = isFold ? ` stroke-dasharray="${print ? "2 1.4" : "4 3"}"` : "";
      return `fill="none" stroke="${stroke}" stroke-width="${weight}" stroke-linejoin="round"${dashed}${print ? "" : ' vector-effect="non-scaling-stroke"'}`;
    };
    const hatch = print ? 3.5 : size * 0.0105;
    const hatchStyle = `stroke="${print ? "#b6b6b6" : "#c5a06c"}" stroke-opacity="${print ? 0.8 : 0.69}" stroke-width="${print ? 0.18 : 0.8}"${print ? "" : ' vector-effect="non-scaling-stroke"'}`;
    const wastePitch = print ? 6 : size * 0.023;
    const wasteStroke = print ? 'stroke="#aaa" stroke-width=".18" stroke-dasharray="1 .9"' : 'stroke="#b77c70" stroke-width=".75" stroke-opacity=".63" vector-effect="non-scaling-stroke"';
    const parts = [`<defs>
      <pattern id="${patternId}" width="${hatch}" height="${hatch}" patternUnits="userSpaceOnUse"><path d="M${-hatch/2},${1.5*hatch} L${1.5*hatch},${-hatch/2}" fill="none" ${hatchStyle}/></pattern>
      <pattern id="${wasteId}" width="${wastePitch}" height="${wastePitch}" patternUnits="userSpaceOnUse"><path d="M0,0 L${wastePitch},${wastePitch}" fill="none" ${wasteStroke}/></pattern>
      </defs>`];
    const fills = [];
    const lines = [];
    const labels = [];
    const rect = (x,y,w,height,style) => `<rect x="${x}" y="${y}" width="${w}" height="${height}" ${style}/>`;
    const path = (d,style) => `<path d="${d}" ${style}/>`;
    const face = (color, opacity) => `fill="${color}" fill-opacity="${opacity}"`;
    const mono = "ui-monospace, SFMono-Regular, Consolas, monospace";
    const label = (x,y,angle,text,fs,color,weight=500,tracking=0.07) =>
      `<text transform="translate(${x} ${y}) rotate(${angle})" text-anchor="middle" dominant-baseline="central" font-family="${mono}" font-size="${fs}" font-weight="${weight}" letter-spacing="${fs*tracking}" fill="${color}">${text}</text>`;

    const dimText = (a,b) => `${measurement(a,unit)} × ${measurement(b,unit)} ${unit}`;
    const sheetStyle = print ? 'fill="none" stroke="#828282" stroke-width=".18" stroke-dasharray=".35 .8"' :
      'fill="#75624a" fill-opacity=".09" stroke="#827971" stroke-width="1" vector-effect="non-scaling-stroke"';
    parts.push(rect(0,0,sw,sh,sheetStyle));
    const panelLabels = (name, detail, x, y, angle, width, depth) => {
      const longest = Math.max(name.length, dimensions ? detail.length : 0);
      const fs = Math.min(print ? 3.6 : size*0.028, depth*(dimensions ? 0.31 : 0.44), width/(longest*0.73+1));
      if (fs <= 0) return;
      const textColor = print ? "#393939" : "#dfcdb1";
      const titleColor = print ? "#666" : "#c8b69b";
      let markup = label(0,dimensions ? -fs*0.65 : 0,0,name,fs,titleColor,500);
      if (dimensions) markup += label(0,fs*0.7,0,detail,fs,textColor,500,0);
      labels.push(`<g transform="translate(${x} ${y}) rotate(${angle})">${markup}</g>`);
    };

    // Each corner contains one retained h × h square, regardless of which wall carries its hinge.
    // Draw both hatches in sheet coordinates so their direction is consistent in every corner.
    for (const sx of [-1,1]) {
      for (const sy of [-1,1]) {
        const x = sx < 0 ? bx : bx+bl;
        const y = sy < 0 ? by : by+bw;
        const point = (u,v) => `${x+sx*u},${y+sy*v}`;
        const waste = `M${point(h,0)} L${point(bx,0)} L${point(bx,by)} L${point(0,by)} L${point(0,h)} L${point(h,h)} Z`;
        if (!print) fills.push(path(waste,face("#994f42",0.18)));
        fills.push(path(waste,`fill="url(#${wasteId})"`));
        const wasteFs = Math.min(print ? 3 : size*0.019,bx/7,(by-h)*0.43);
        labels.push(label(x+sx*bx/2,y+sy*(by+h)/2,0,"CUT AWAY",wasteFs,print ? "#737373" : "#d59789"));
        const tabX = sx < 0 ? x-h : x, tabY = sy < 0 ? y-h : y;
        if (!print) fills.push(rect(tabX,tabY,h,h,face("#b09164",0.20)));
        fills.push(rect(tabX,tabY,h,h,`fill="url(#${patternId})"`));
        if (dimensions) {
          const value = measurement(h,unit);
          const tabSize = `${value} × ${value}`;
          const fs = Math.min(print ? 3.3 : size*0.021,h/(tabSize.length*0.65+0.8),h*0.30);
          const cx = tabX+h/2, cy = tabY+h/2;
          const textWidth = Math.max(tabSize.length,unit.length)*fs*0.63+fs*0.6;
          labels.push(rect(cx-textWidth/2,cy-1.10*fs,textWidth,fs*2.2,`fill="${print ? "white" : "#3e362b"}"`));
          labels.push(label(cx,cy-fs*0.42,0,tabSize,fs,print ? "#393939" : "#e4caa2",500,0));
          labels.push(label(cx,cy+fs*0.58,0,unit,fs*0.77,print ? "#666" : "#d1bb9d",400,0));
        }
      }
    }

    if (!print) fills.push(rect(bx,by,bl,bw,face("#be986a",0.30)));
    const tabDirections = (pairedLayout, singleDirection) => {
      if (model.tabLayout === "rotating") return [singleDirection];
      return model.tabLayout === pairedLayout ? [-1,1] : [];
    };
    const walls = [
      {span:bl, tabs:tabDirections("sides",-1),
        matrix:`1 0 0 -1 ${bx} ${by}`, labelAt:v=>[bx+bl/2, by-v, 0]},
      {span:bl, tabs:tabDirections("sides",1),
        matrix:`1 0 0 1 ${bx} ${by+bw}`, labelAt:v=>[bx+bl/2, by+bw+v, 0]},
      {span:bw, tabs:tabDirections("ends",1),
        matrix:`0 1 -1 0 ${bx} ${by}`, labelAt:v=>[bx-v, by+bw/2, -90]},
      {span:bw, tabs:tabDirections("ends",-1),
        matrix:`0 1 1 0 ${bx+bl} ${by}`, labelAt:v=>[bx+bl+v, by+bw/2, -90]}
    ];

    for (const {span,tabs,matrix,labelAt} of walls) {
      const group = content => `<g transform="matrix(${matrix})">${content.join("")}</g>`;
      const wallFills = [];
      const wallLines = [];
      const returnEdge = `M0,${h} V${2*h} H${span} V${h}`;
      if (!print) {
        wallFills.push(rect(0,0,span,h,face("#c19b6c",0.23)));
        wallFills.push(path(returnEdge+" Z",face("#b18a5e",0.18)));
      }
      wallLines.push(path(returnEdge,lineStyle()));
      wallLines.push(path(`M0,0 H${span} M0,${h} H${span}`,lineStyle(true)));

      for (const direction of tabs) {
        const hinge = direction < 0 ? 0 : span;
        // Last edge cuts away from the adjacent wall; the hinge stays joined.
        wallLines.push(path(`M${hinge},${h} h${direction*h} V0 H${hinge}`,lineStyle()));
        wallLines.push(path(`M${hinge},0 V${h}`,lineStyle(true)));
      }
      fills.push(group(wallFills));
      lines.push(group(wallLines));
      panelLabels("OUTER WALL",dimText(span,h),...labelAt(h/2),span,h);
      panelLabels("INNER WALL",dimText(span,h),...labelAt(h*1.5),span,h);
    }

    const fontSize = Math.min(print ? 4 : size*0.036,bl/4,bw/5);
    const cx = bx+bl/2, cy = by+bw/2;
    labels.push(label(cx,cy-(dimensions ? fontSize*0.65 : 0),0,"BASE",fontSize,print ? "#555" : "#e3ceac",600,0.12));
    if (dimensions) {
      const baseSize = dimText(bl,bw);
      const fs = Math.min(print ? 3.6 : size*0.024, bl/(baseSize.length*0.78),bw/5);
      labels.push(label(cx,cy+fontSize*0.78,0,baseSize,fs,print ? "#393939" : "#cdbb9f",400,0));
    }
    parts.push(...fills,...lines,...labels);
    if (dimensions && !print) {
      const offset = size*0.047;
      const fs = size*0.025;
      const measure = (span,text,transform) => {
        const gap = Math.min(span*0.48,(text.length*0.31+0.9)*fs);
        const tick = size*0.008;
        const d = `M0,${-tick} V${tick} M0,0 H${span/2-gap} M${span/2+gap},0 H${span} M${span},${-tick} V${tick}`;
        return `<g transform="${transform}">${path(d,'fill="none" stroke="#787e7d" stroke-width="1" vector-effect="non-scaling-stroke"')}${label(span/2,0,0,text,fs,"#b6b8b2",500,0.02)}</g>`;
      };
      parts.push(measure(sw,`${measurement(sw,unit)} ${unit}`,`translate(0 ${-offset})`));
      parts.push(measure(sh,`${measurement(sh,unit)} ${unit}`,`translate(${sw+offset} ${sh}) rotate(-90)`));
    }
    return parts.join("");
  }

  function renderTemplate(model, options = {}) {
    const {sheetWidth: w, sheetHeight: h} = model;
    const margin = Math.max(w,h)*0.018;
    const guides = options.dimensions !== false && !options.print ? margin*3.5 : 0;
    const frame = options.print ? [0,0,w,h] : [-margin,-margin-guides,w+2*margin+guides,h+2*margin+guides];
    const units = options.print ? `width="${decimal(w)}mm" height="${decimal(h)}mm"` : 'width="100%" height="100%"';
    const description = `Full cardboard sheet for a ${model.length} by ${model.width} by ${model.height} millimetre double-wall box. Solid cut lines separate the four marked waste areas. Fold dashed lines and keep the four hatched square glue tabs.`;
    return `<svg xmlns="http://www.w3.org/2000/svg" ${units} viewBox="${frame.map(decimal).join(" ")}" role="img" aria-label="${description}"><title>One-piece box template</title>${templateContent(model, options)}</svg>`;
  }

  window.BoxTemplate = {makeTemplate, renderTemplate, templateContent};
})();
