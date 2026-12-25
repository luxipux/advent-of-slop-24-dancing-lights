// The form itself: on the page, and as a picture you can keep.
import { drawTune, facts, type Facts } from './report.ts';
import { TENANTS } from './tenants.ts';
import { NAME, cleanName, tuneHash } from './tune.ts';
import { el } from './ui.ts';
import type { House } from './house.ts';

export interface PaperHooks {
  again(): void;
  meet(): void;
  tell(text: string): void;
}

const day = (): string => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** @param heard true if this was somebody else's tune */
export function fillIn(host: HTMLElement, h: House, cc: string, heard: boolean, photo: HTMLCanvasElement | null, on: PaperHooks): void {
  const f = facts(h, heard);
  const tune = el('canvas', { width: 1040, height: 240, role: 'img', 'aria-label': `The tune, ${f.tune.length} notes, drawn as lit windows` });
  drawTune(tune.getContext('2d')!, f.tune, 0, 0, 1040, 240);
  const name = el('input', { id: 'cc', type: 'text', maxlength: NAME, autocomplete: 'off', placeholder: 'Grandma', value: heard ? '' : cc });
  const out = el('p', { class: 'small', role: 'status' });
  const link = (): string => location.origin + location.pathname + tuneHash(f.tune, name.value);
  const sheets = matchMedia('(pointer: coarse)').matches && !!navigator.share;
  const send = async (): Promise<void> => {
    const to = cleanName(name.value);
    const text = `${to ? `${to}, listen` : 'Listen'} to what I woke the whole building with:`;
    if (sheets) {
      try {
        await navigator.share({ title: 'Noise Complaint', text, url: link() });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    if (await copy(link())) out.textContent = `Link copied. Send it to ${to || 'whoever should hear it first'}. It holds only the tune${to ? ' and the name' : ''}.`;
    else {
      const box = el('input', { type: 'text', readonly: true, value: link(), 'aria-label': 'Link' });
      out.replaceChildren('Copy this link: ', box);
      box.select();
    }
  };
  const save = async (): Promise<void> => {
    const c = await draw(f, cleanName(name.value), photo);
    c.toBlob((b) => {
      if (!b) return on.tell('This browser would not make a picture.');
      const a = el('a', { href: URL.createObjectURL(b), download: 'noise-complaint.png' });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }, 'image/png');
  };
  const sheet = el(
    'article', { class: 'paper' },
    el('p', { class: 'head' }, el('span', {}, 'Form 24/12'), el('span', {}, day())),
    el('h2', { tabindex: '-1' }, 'Noise complaint'),
    el('dl', {}, ...f.rows.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)])),
    el('figure', {}, tune, el('figcaption', {}, f.tune.length ? 'Exhibit A: the tune, as seen from the street' : 'Exhibit A: no tune was found, only a song')),
    el('h3', {}, 'What the neighbours said'),
    el('ul', {}, ...f.said.map((s) => el('li', {}, el('b', {}, `Flat ${s.flat + 1}, ${TENANTS[s.flat]!.who.toLowerCase()}. `), s.text))),
    el('p', { class: 'accused' }, el('i', {}, 'Accused: '), 'flat 24, you ', el('strong', { class: 'stamp' }, 'Dismissed', el('small', {}, 'please continue'))),
    el('div', { class: 'cc' }, el('label', { for: 'cc' }, 'Who should hear it first?'), el('div', {}, name, el('button', { type: 'button', click: () => void send() }, sheets ? 'Send them the tune' : 'Copy the link')), out),
    el('div', { class: 'moves' },
      el('button', { type: 'button', class: 'main', click: () => on.again() }, heard ? 'My turn to make noise' : 'Wake them again'),
      el('button', { type: 'button', click: () => on.meet() }, 'Meet the neighbours'),
      el('button', { type: 'button', click: () => void save() }, 'Save a picture')),
  );
  if (f.tune.length === 0) sheet.querySelector('.cc')!.remove();
  host.replaceChildren(sheet);
  host.scrollTop = 0;
}

function lines(x: CanvasRenderingContext2D, text: string, w: number): string[] {
  const out: string[] = [];
  let cur = '';
  for (const word of text.split(' ')) {
    const next = cur ? `${cur} ${word}` : word;
    if (cur && x.measureText(next).width > w) {
      out.push(cur);
      cur = word;
    } else cur = next;
  }
  if (cur) out.push(cur);
  return out;
}

/** 1080 by 1350, the size phones like. A house with six floors gets a taller photo, and a taller sheet. */
export async function draw(f: Facts, cc: string, photo: HTMLCanvasElement | null): Promise<HTMLCanvasElement> {
  await Promise.all(['700 80px "Barlow Condensed"', '400 30px "Special Elite"'].map((s) => document.fonts.load(s)));
  const c = document.createElement('canvas');
  c.width = 1080;
  const extra = photo ? photo.height - 620 : 0;
  c.height = 1350 + extra;
  const x = c.getContext('2d')!;
  x.fillStyle = '#0a1024';
  x.fillRect(0, 0, 1080, c.height);
  if (photo) x.drawImage(photo, 0, 0);
  x.translate(0, extra);
  const L = 70;
  x.fillStyle = '#f1ead9';
  x.save();
  x.translate(540, 950);
  x.rotate(-0.012);
  x.shadowColor = '#000a';
  x.shadowBlur = 40;
  x.fillRect(-508, -400, 1016, 860);
  x.restore();
  x.fillStyle = '#1c2340';
  x.font = '400 24px "Special Elite"';
  x.fillText('Form 24/12', L, 610);
  x.textAlign = 'right';
  x.fillText(day(), 1010, 610);
  x.textAlign = 'left';
  x.font = '700 92px "Barlow Condensed"';
  x.fillText('Noise complaint', L - 3, 700);
  let y = 752;
  for (const [k, v] of f.rows.slice(0, 4)) {
    x.font = '400 24px "Special Elite"';
    x.fillStyle = '#5b5f74';
    x.fillText(k, L, y);
    x.fillStyle = '#1c2340';
    const l = lines(x, v, 640);
    l.forEach((s, i) => x.fillText(s, L + 270, y + i * 30));
    y += 36 + (l.length - 1) * 30;
  }
  if (f.tune.length) {
    drawTune(x, f.tune, L, y - 6, 940, 196);
    y += 226;
  }
  x.fillStyle = '#1c2340';
  x.font = '400 25px "Special Elite"';
  for (const s of f.said) {
    const l = lines(x, `Flat ${s.flat + 1}: ${s.text}`, 900);
    if (y + 32 * l.length > 1200) break;
    for (const t of l) x.fillText(t, L, (y += 32));
    y += 10;
  }
  x.fillText('Accused: flat 24', L, cc ? 1250 : 1282);
  if (cc) x.fillText(`To be heard first by ${cc}`, L, 1284);
  x.fillStyle = '#5b5f74';
  x.font = '400 20px "Special Elite"';
  x.fillText('luxipux.github.io/advent-of-slop-24-dancing-lights', L, 1326);
  x.save();
  x.translate(856, 1268);
  x.rotate(-0.16);
  x.strokeStyle = x.fillStyle = '#b8232fd9';
  x.lineWidth = 6;
  x.strokeRect(-165, -62, 330, 104);
  x.textAlign = 'center';
  x.font = '700 66px "Barlow Condensed"';
  x.fillText('DISMISSED', 0, 2);
  x.font = '700 28px "Barlow Condensed"';
  x.fillText('please continue', 0, 31);
  x.restore();
  return c;
}
