// Takes the photographs for the flat view out of the 3D one. Only for the dev server:
// play until everybody is awake, load this file into the page and call photograph(address).
import { ALBUM, STREET, TILE, floors, tileAt } from '/src/view/photo.ts';

window.photograph = async (address) => {
  const { view: v, desk: d } = window.noise;
  const name = v.f.cols > 4 ? 'wide' : 'tall';
  const a = ALBUM[name];
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
  // No film, no dark corners: the pieces have to fit together.
  const film = v.lens.film;
  film.fragmentShader = film.fragmentShader.replace('(1. - smoothstep(.12, .6, r2 * 1.1) * .5)', '1.').replaceAll('* .004', '* 0.').replace(/c \+= \(hash[^;]*;/, '');
  film.needsUpdate = true;
  const [beams, ring, star, bulbs, , smoke, trails, flakes] = v.light.group.children;
  for (const m of [beams, ring, star, bulbs, smoke, trails, flakes]) m.visible = false;
  for (const e of v.rooms.eyes) e.node.size.y = 1;
  v.rooms.eyes.length = 0;

  const set = ({ open = 0, lamp = 0, crowd = 0, pose = 0, only = -1 }) => {
    for (let i = 0; i < 24; i++) {
      const on = only < 0 || only === i;
      d.open[i] = on ? open : 0;
      d.lamp[i] = on ? lamp : 0;
      d.hit[i] = on ? 0.85 * open : 0;
      d.count[i] = 1 + pose;
      d.note[i] = pose ? 0.3 : 0.8;
      d.glow[i] = d.flash[i] = d.beam[i] = 0;
    }
    d.star = d.clap = 0;
    d.over = -1;
    d.power = 1;
    d.crowd = crowd;
    d.swing = 1;
    d.bars = pose ? 1.62 : 0.38;
  };
  const shoot = (x0, y0, w, h, px) => {
    const W = Math.round(w * px);
    const H = Math.round(h * px);
    if (v.canvas.width !== W || v.canvas.height !== H) {
      v.gl.setSize(W, H, false);
      v.lens.resize(W, H);
      v.wet(W, H);
    }
    v.signals.send(d, v.f, v.g);
    v.rooms.update(d, v.signals, 0);
    v.at = { x: x0 + w / 2, y: y0 + h / 2, h, eye: a.eye };
    const c = v.camera;
    const k = 1 / a.away;
    c.position.set(0, a.eye, a.away);
    c.updateMatrixWorld();
    c.projectionMatrix.makePerspective(x0 * k, (x0 + w) * k, (y0 + h - a.eye) * k, (y0 - a.eye) * k, 1, 400);
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    v.draw();
    return v.canvas;
  };
  const sheet = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const sizes = [];
  const send = async (c, file, quality) => {
    const blob = await new Promise((r) => c.toBlob(r, 'image/webp', quality));
    sizes.push([file, c.width, c.height, blob.size]);
    await fetch(`${address}/${file}`, { method: 'POST', body: new Blob([blob], { type: 'text/plain' }) });
  };

  set({});
  const night = sheet(Math.round(a.w * a.px), Math.round(a.h * a.px));
  night.getContext('2d').drawImage(shoot(a.x0, a.y0, a.w, a.h, a.px), 0, 0);
  await send(night, `${name}-night.webp`, 0.78);

  const low = Math.round((STREET - a.y0) * a.px);
  const street = sheet(night.width, low * 3);
  [{ crowd: 1 }, { crowd: 1, open: 1, lamp: 0.95 }, { crowd: 1, open: 1, lamp: 0.95, pose: 1 }].forEach((s, i) => {
    set(s);
    street.getContext('2d').drawImage(shoot(a.x0, a.y0, a.w, a.h, a.px), 0, night.height - low, night.width, low, 0, low * i, night.width, low);
  });
  await send(street, `${name}-street.webp`, 0.78);

  set({ open: 1 });
  const r = floors(v.f);
  const open = sheet(Math.round(r.w * a.px), Math.round(r.h * a.px));
  open.getContext('2d').drawImage(shoot(r.x0, r.y0, r.w, r.h, a.px), 0, 0);
  await send(open, `${name}-open.webp`, 0.78);

  const tw = Math.round(TILE.w * TILE.px);
  const th = Math.round(TILE.h * TILE.px);
  const lit = sheet(tw * TILE.cols, th * (48 / TILE.cols));
  const g = lit.getContext('2d');
  const one = sheet(tw, th);
  const o = one.getContext('2d');
  for (let i = 0; i < 24; i++)
    for (const pose of [0, 1]) {
      set({ open: 1, lamp: 0.9, pose, only: i });
      const [x, y] = tileAt(a, ...v.f.at[i]);
      o.globalCompositeOperation = 'copy';
      o.drawImage(shoot(x - TILE.w / 2, y - TILE.h / 2, TILE.w, TILE.h, TILE.px), 0, 0);
      // Soft edges, so that nobody finds the scissors.
      o.globalCompositeOperation = 'destination-in';
      for (const [x1, y1, soft] of [[tw, 0, 0.03], [0, th, 0.05]]) {
        const fade = o.createLinearGradient(0, 0, x1, y1);
        for (const [at, k] of [[0, 0], [soft, 1], [1 - soft, 1], [1, 0]]) fade.addColorStop(at, `rgba(0,0,0,${k})`);
        o.fillStyle = fade;
        o.fillRect(0, 0, tw, th);
      }
      const n = i * 2 + pose;
      g.drawImage(one, (n % TILE.cols) * tw, Math.floor(n / TILE.cols) * th);
    }
  await send(lit, `${name}-lit.webp`, 0.76);
  return sizes;
};
