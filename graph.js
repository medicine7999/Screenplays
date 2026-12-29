{
const NS = 'http://www.w3.org/2000/svg';
const mk = (t, a = {}, p) => { const e = document.createElementNS(NS, t); for (const k in a) if (a[k] !== '' && a[k] != null) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
const txt = (p, x, y, s, cls) => { const e = mk('text', { x, y, class: cls || '' }, p); e.textContent = s; return e; };

function build(fig, G) {
  const svg = mk('svg', { viewBox: `0 0 ${G.w} ${G.h}`, class: 'gsvg' });
  fig.appendChild(svg);
  const panel = document.createElement('div'); panel.className = 'gpanel'; fig.appendChild(panel);
  const defs = mk('defs', {}, svg);
  const colors = new Set(G.edges.map(e => e.color));
  colors.forEach(c => { const m = mk('marker', { id: 'm' + G.id + c.slice(1), viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs); mk('path', { d: 'M0,1 L9,5 L0,9 z', fill: c }, m); });
  const decoL = mk('g', { class: 'deco' }, svg);
  (G.deco || []).forEach(d => {
    if (d.t === 'text') txt(decoL, d.x, d.y, d.s, d.c || 'dt');
    else if (d.t === 'bar') mk('line', { x1: d.x1, y1: d.y, x2: d.x2, y2: d.y, stroke: d.color, 'stroke-width': d.w || 10, 'stroke-linecap': 'round', 'stroke-opacity': .85 }, decoL);
    else if (d.t === 'line') mk('line', { x1: d.x1, y1: d.y1, x2: d.x2, y2: d.y2, stroke: d.color || '#d9cfbd', 'stroke-width': d.w || 2, 'stroke-dasharray': d.dash || '' }, decoL);
    else if (d.t === 'rect') mk('rect', { x: d.x, y: d.y, width: d.width, height: d.height, rx: 6, fill: 'none', stroke: '#8c8c8c', 'stroke-dasharray': '4 4' }, decoL);
  });
  const edgeL = mk('g', {}, svg), nodeL = mk('g', {}, svg);
  const N = {}; G.nodes.forEach(n => { n.hx = n.x; n.hy = n.y; n.vx = 0; n.vy = 0; N[n.id] = n; });
  G.edges.forEach(e => {
    e.a = N[e.s]; e.b = N[e.t];
    e.rest = Math.hypot(e.a.x - e.b.x, e.a.y - e.b.y);
    e.g = mk('g', { class: 'edge ' + (e.kind || 'rel') }, edgeL);
    e.hit = mk('path', { fill: 'none', stroke: 'transparent', 'stroke-width': 16 }, e.g);
    e.p = mk('path', { fill: 'none', stroke: e.color, 'stroke-width': e.kind === 'clue' ? 1.6 : 2, 'stroke-dasharray': e.dashed ? '6 5' : '', 'marker-end': e.arrow === false ? '' : `url(#m${G.id}${e.color.slice(1)})` }, e.g);
    if (e.label && e.kind !== 'clue') {
      e.lg = mk('g', {}, e.g);
      const w = e.label.length * 13 + 16;
      e.lr = mk('rect', { width: w, height: 20, rx: 10, x: -w / 2, y: -10, fill: '#fbf8f1', stroke: e.color, 'stroke-dasharray': e.dashed ? '6 5' : '' }, e.lg);
      txt(e.lg, 0, 5, e.label, 'el');
    }
    e.g.addEventListener('click', ev => { ev.stopPropagation(); select({ edge: e }); });
  });
  G.nodes.forEach(n => {
    n.g = mk('g', { class: 'node' }, nodeL);
    if (n.color2) {
      mk('path', { d: `M0,${-n.r} A${n.r},${n.r} 0 0,0 0,${n.r} Z`, fill: n.color, 'fill-opacity': .18 }, n.g);
      mk('path', { d: `M0,${-n.r} A${n.r},${n.r} 0 0,1 0,${n.r} Z`, fill: n.color2, 'fill-opacity': .18 }, n.g);
      mk('circle', { r: n.r, fill: 'none', stroke: n.color, 'stroke-width': 2 }, n.g);
    } else mk('circle', { r: n.r, fill: n.color, 'fill-opacity': n.solid ? .85 : .13, stroke: n.color, 'stroke-width': 2, 'stroke-dasharray': n.dashed ? '5 4' : '' }, n.g);
    const lines = [n.label, ...(n.sub || [])], lh = n.solid ? 15 : 17, y0 = -(lines.length - 1) * lh / 2 + 5;
    lines.forEach((s, i) => txt(n.g, 0, y0 + i * lh, s, (i ? 'ns' : 'nl') + (n.solid ? ' inv' : '')));
    (n.marks || []).forEach((m, i) => { mk('circle', { cx: n.r * .72, cy: -n.r * .72, r: 6, fill: '#fbf8f1', stroke: '#8c8c8c', 'stroke-dasharray': '2 2', 'stroke-width': 1.5 }, n.g); });
    n.g.addEventListener('pointerdown', ev => { ev.preventDefault(); drag = n; moved = false; svg.setPointerCapture(ev.pointerId); kick(); });
  });
  let drag = null, moved = false, sel = null, raf = 0;
  const pt = ev => { const p = svg.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); };
  svg.addEventListener('pointermove', ev => { if (!drag) return; const p = pt(ev); if (Math.hypot(p.x - drag.x, p.y - drag.y) > 2) moved = true; drag.x = Math.max(drag.r, Math.min(G.w - drag.r, p.x)); drag.y = Math.max(drag.r, Math.min(G.h - drag.r, p.y)); drag.vx = drag.vy = 0; kick(); });
  let upAt = 0;
  const up = () => { if (!drag) return; const n = drag; drag = null; upAt = Date.now(); if (!moved) select({ node: n }); kick(); };
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  svg.addEventListener('click', () => { if (Date.now() - upAt > 350) select(null); });
  function curve(e) {
    const a = e.a, b = e.b, dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
    const bend = e.bend ?? 30, mx = (a.x + b.x) / 2 - uy * bend, my = (a.y + b.y) / 2 + ux * bend;
    const ra = a.r + 3, rb = b.r + 6;
    const sa = Math.hypot(mx - a.x, my - a.y) || 1, sb = Math.hypot(mx - b.x, my - b.y) || 1;
    const x1 = a.x + (mx - a.x) / sa * ra, y1 = a.y + (my - a.y) / sa * ra, x2 = b.x + (mx - b.x) / sb * rb, y2 = b.y + (my - b.y) / sb * rb;
    return [x1, y1, mx, my, x2, y2];
  }
  function draw() {
    G.edges.forEach(e => {
      const [x1, y1, cx, cy, x2, y2] = curve(e);
      const d = `M${x1},${y1} Q${cx},${cy} ${x2},${y2}`; e.p.setAttribute('d', d); e.hit.setAttribute('d', d);
      if (e.lg) e.lg.setAttribute('transform', `translate(${.25 * x1 + .5 * cx + .25 * x2},${.25 * y1 + .5 * cy + .25 * y2})`);
    });
    G.nodes.forEach(n => n.g.setAttribute('transform', `translate(${n.x},${n.y})`));
  }
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function step() {
    raf = 0; let energy = 0;
    G.nodes.forEach(n => { n.fx = .06 * (n.hx - n.x); n.fy = .06 * (n.hy - n.y); });
    G.edges.forEach(e => { if (e.kind === 'clue') return; const dx = e.b.x - e.a.x, dy = e.b.y - e.a.y, L = Math.hypot(dx, dy) || 1, f = .03 * (L - e.rest) / L; e.a.fx += f * dx; e.a.fy += f * dy; e.b.fx -= f * dx; e.b.fy -= f * dy; });
    G.nodes.forEach(n => {
      if (n === drag) return;
      if (still && !drag) { n.x = n.hx; n.y = n.hy; return; }
      n.vx = (n.vx + n.fx) * .82; n.vy = (n.vy + n.fy) * .82; n.x += n.vx; n.y += n.vy;
      energy += Math.abs(n.vx) + Math.abs(n.vy) + Math.abs(n.hx - n.x) + Math.abs(n.hy - n.y);
    });
    draw();
    if (drag || energy > .05) kick(); else { G.nodes.forEach(n => { if (n !== drag) { n.x = n.hx; n.y = n.hy; } }); draw(); }
  }
  function kick() { if (!raf) raf = requestAnimationFrame(step); }
  function row(h, a, b) { const p = document.createElement('p'); if (a) { const s = document.createElement('b'); s.textContent = a; p.appendChild(s); } p.appendChild(document.createTextNode(b)); h.appendChild(p); }
  function select(s) {
    sel = s; panel.textContent = '';
    const on = new Set(), onE = new Set();
    if (s && s.node) { on.add(s.node); G.edges.forEach(e => { if (e.a === s.node || e.b === s.node) { onE.add(e); on.add(e.a); on.add(e.b); } }); }
    if (s && s.edge) { onE.add(s.edge); on.add(s.edge.a); on.add(s.edge.b); }
    svg.classList.toggle('dim', !!s);
    G.nodes.forEach(n => n.g.classList.toggle('on', on.has(n)));
    G.edges.forEach(e => e.g.classList.toggle('on', onE.has(e)));
    if (!s) { row(panel, '', G.hint); panel.classList.add('hint'); return; }
    panel.classList.remove('hint');
    if (s.node) {
      const n = s.node, h = document.createElement('h4'); h.textContent = n.label + (n.sub ? '　' + n.sub.join(' · ') : ''); panel.appendChild(h);
      (n.detail || []).forEach(t => row(panel, '', t));
      const rel = G.edges.filter(e => e.kind !== 'clue' && (e.a === n || e.b === n) && e.label);
      rel.forEach(e => row(panel, e.a === n ? `→ ${e.b.label}　` : `← ${e.a.label}　`, e.label + (e.info ? '：' + e.info : '')));
      const cl = G.edges.filter(e => e.kind === 'clue' && (e.a === n || e.b === n));
      cl.forEach(e => row(panel, e.a === n ? '埋下　' : '揭开　', e.label + (e.info ? '（' + e.info + '）' : '')));
      if (n.anchor) { const a = document.createElement('a'); a.href = '#' + n.anchor; a.textContent = '跳到这一幕 →'; a.className = 'jump'; panel.appendChild(a); }
    } else {
      const e = s.edge, h = document.createElement('h4'); h.textContent = `${e.a.label} → ${e.b.label}`; panel.appendChild(h);
      row(panel, e.kind === 'clue' ? '线索　' : '', e.label + (e.info ? (e.kind === 'clue' ? '（' + e.info + '）' : '：' + e.info) : ''));
    }
  }
  draw(); select(null);
}
document.querySelectorAll('figure.graph').forEach(f => { const G = (window.GRAPHS || {})[f.dataset.graph]; if (G) build(f, G); });
}
