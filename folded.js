(() => {
  let nextId = 0;
  const instanceIds = new WeakMap();

  window.renderFoldedBox = function renderFoldedBox(svg, { length, width, height, thickness }) {
    if (![length, width, height, thickness].every(n => Number.isFinite(n) && n > 0)) {
      svg.replaceChildren();
      return;
    }

    if (!instanceIds.has(svg)) instanceIds.set(svg, 'folded-' + ++nextId);
    const id = instanceIds.get(svg);
    const rim = 2 * thickness;
    const l = length + 2 * rim;
    const w = width + 2 * rim;
    const h = height + thickness;
    const project = ([x, y, z]) => [0.94 * x - 0.79 * y, 0.36 * x + 0.49 * y - z];
    const point = coords => project(coords).map(n => n.toFixed(2)).join(',');
    const points = corners => corners.map(point).join(' ');
    const paint = name => 'url(#' + id + '-' + name + ')';
    const face = (corners, fill) => `<polygon points="${points(corners)}" fill="${fill}" stroke="#cb9d64" stroke-width=".8" vector-effect="non-scaling-stroke"/>`;
    const grain = corners => `<polygon points="${points(corners)}" fill="${paint('grain')}"/>`;
    const crease = corners => `<polyline points="${points(corners)}" fill="none" stroke="#996f41" stroke-width=".8" stroke-dasharray="2.4 2" vector-effect="non-scaling-stroke"/>`;
    const ring = (inset, z) => [[inset, inset, z], [l-inset, inset, z], [l-inset, w-inset, z], [inset, w-inset, z]];
    const outerFoot = ring(0, 0);
    const outerLip = ring(0, h);
    const innerLip = ring(rim, h);
    const floor = ring(rim, thickness);
    const side = (a, b, i, j) => [a[i], a[j], b[j], b[i]];

    const interiorLeft = side(floor, innerLip, 3, 0);
    const interiorRight = side(floor, innerLip, 0, 1);
    const front = side(outerFoot, outerLip, 2, 3);
    const end = side(outerFoot, outerLip, 1, 2);
    const viewWidth = 0.94 * l + 0.79 * w;
    const viewHeight = 0.36 * l + 0.49 * w + h;
    const pad = Math.max(viewWidth, viewHeight) * 0.035;
    const fiber = Math.max(viewWidth, viewHeight) * 0.064;

    svg.setAttribute('viewBox', [-0.79*w-pad, -h-pad, viewWidth+2*pad, viewHeight+2*pad].join(' '));
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', `Folded cardboard tray, ${length} by ${width} by ${height} millimeters`);
    svg.innerHTML = `
      <defs>
        <linearGradient id="${id}-floor" x2=".28" y2="1">
          <stop stop-color="#745438"/><stop offset="1" stop-color="#a68152"/>
        </linearGradient>
        <linearGradient id="${id}-front" x2=".15" y2="1">
          <stop stop-color="#b38b58"/><stop offset="1" stop-color="#977143"/>
        </linearGradient>
        <linearGradient id="${id}-end" x2="0" y2="1">
          <stop stop-color="#8f693f"/><stop offset="1" stop-color="#785733"/>
        </linearGradient>
        <pattern id="${id}-grain" width="${fiber}" height="${fiber}" patternUnits="userSpaceOnUse" viewBox="0 0 16 16">
          <path d="M1 4l1.5 .5 M10 7l.9 -.4 M5 13l1 .1" fill="none" stroke="#493a29" opacity=".27" stroke-width=".55"/>
          <path d="M5 6l1 .2 M12 14l2 .5" fill="none" stroke="#edd6a7" opacity=".24" stroke-width=".5"/>
        </pattern>
      </defs>
      <g stroke-linejoin="round">
        ${face(floor, paint('floor'))}${grain(floor)}
        ${face(interiorLeft, '#80603d')}${grain(interiorLeft)}
        ${face(interiorRight, '#b08a5b')}${grain(interiorRight)}
        ${crease([floor[3], floor[0], floor[1]])}
        ${face(front, paint('front'))}${grain(front)}
        ${face(end, paint('end'))}${grain(end)}
        ${outerLip.map((_, i) => face(side(outerLip, innerLip, i, (i+1)%4), ['#dec193','#d1ab79','#e3c697','#cba879'][i])).join('')}
      </g>`;
  };
})();
