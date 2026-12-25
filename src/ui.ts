// The page around the building: the door plate, the buttons, what the neighbours say, and the paperwork.
import { TENANTS, home } from './tenants.ts';
import type { Pane } from './view/api.ts';

export type Mode = 'title' | 'night' | 'show' | 'form' | 'visit';
export interface Switches {
  flat: boolean;
  sound: boolean;
  calm: boolean;
}
export interface Hooks {
  mic(): void;
  hands(): void;
  file(f: File): void;
  evidence(): void;
  clap(): void;
  hush(): void;
  skip(): void;
  again(): void;
  toggle(what: keyof Switches): void;
  visit(flat: number): void;
  leave(): void;
}

type Props = Record<string, string | number | boolean | EventListener | undefined>;
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === false) continue;
    if (typeof v === 'function') e.addEventListener(k, v);
    else if (k === 'class') e.className = String(v);
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  e.append(...kids);
  return e;
}

export class Ui {
  readonly stage = el('div', { class: 'stage' });
  readonly form = el('div', { class: 'report', hidden: true });
  private readonly root = document.documentElement;
  private readonly switches = el('div', { class: 'switches', role: 'group', 'aria-label': 'Settings' });
  private readonly flat: HTMLButtonElement;
  private readonly sound: HTMLButtonElement;
  private readonly calm: HTMLButtonElement;
  private readonly title: HTMLElement;
  private readonly mic: HTMLButtonElement;
  private readonly note = el('p', { class: 'note' });
  private readonly found = el('div', { class: 'found', hidden: true });
  private readonly count = el('b', {}, '0');
  private readonly tally = el('div', { class: 'tally' });
  private readonly hint = el('p', { class: 'hint', 'aria-live': 'polite' });
  private readonly level = el('i');
  private readonly you = el('div', { class: 'you', 'aria-hidden': 'true' });
  private readonly bottom: HTMLElement;
  private readonly skip: HTMLButtonElement;
  private readonly talk = el('div', { class: 'talk', 'aria-live': 'polite' });
  private readonly card = el('div', { class: 'card', hidden: true });
  private readonly line = el('p', { class: 'line', 'aria-live': 'polite' });
  private readonly toast = el('p', { class: 'toast', role: 'status', hidden: true });
  private toastTimer = 0;
  private hinted = '';

  constructor(host: HTMLElement, private readonly on: Hooks) {
    const tick = (what: keyof Switches): EventListener => () => on.toggle(what);
    this.flat = el('button', { type: 'button', click: tick('flat') });
    this.sound = el('button', { type: 'button', click: tick('sound') });
    this.calm = el('button', { type: 'button', click: tick('calm') });
    this.switches.append(this.flat, this.sound, this.calm);
    const pick = el('input', { type: 'file', accept: 'audio/*,video/mp4,video/webm', hidden: true });
    pick.addEventListener('change', () => {
      const f = pick.files?.[0];
      pick.value = '';
      if (f) on.file(f);
    });
    this.mic = el('button', { type: 'button', class: 'main', click: () => on.mic() }, 'Make some noise');
    this.title = el(
      'header', { class: 'title' },
      el('div', { class: 'plate' }, el('h1', {}, 'Noise ', el('span', {}, 'Complaint')), el('b', { class: 'number', 'aria-hidden': 'true' }, '24')),
      el('p', { class: 'lead' }, 'It is late on December 24th and 23 neighbours are trying to sleep. Hum, sing, whistle or clap. Every note is a knock on somebody’s window.'),
      this.found,
      el('div', { class: 'go' }, this.mic, el('button', { type: 'button', click: () => on.hands() }, 'No microphone')),
      el('p', { class: 'small' }, 'The microphone is only used here, in your browser. Nothing is recorded or sent. ', el('button', { type: 'button', class: 'link', click: () => pick.click() }, 'Or play it a song from a file'), '.'),
      pick,
      this.note,
    );
    this.tally.append(this.count, el('span', {}, 'of 23 awake'));
    this.you.append(this.level);
    this.skip = el('button', { type: 'button', class: 'quiet', 'aria-label': 'Skip to the complaint form', click: () => on.skip() }, 'Skip');
    this.bottom = el(
      'div', { class: 'bottom' },
      this.hint,
      el('div', { class: 'moves' }, el('button', { type: 'button', click: () => on.clap() }, 'Clap'), el('button', { type: 'button', click: () => on.hush() }, 'Shhh!')),
    );
    host.append(this.stage, this.talk, this.tally, this.you, this.line, this.bottom, this.card, this.title, this.form, this.switches, this.skip, this.toast);
  }

  mode(m: Mode): void {
    this.root.dataset['mode'] = m;
    this.title.hidden = m !== 'title';
    this.form.hidden = m !== 'form';
    this.card.hidden = true;
    this.talk.replaceChildren();
    if (m !== 'night') this.hint.textContent = this.hinted = '';
    if (m === 'title' || m === 'form' || m === 'visit') this.say('');
  }

  ready(yes: boolean): void {
    this.root.dataset['ready'] = yes ? 'yes' : 'no';
  }

  set(s: Switches): void {
    this.flat.textContent = s.flat ? '3D view' : 'Flat view';
    this.flat.title = s.flat ? 'Show the 3D street' : 'A lighter picture for slow phones';
    this.sound.textContent = s.sound ? 'Sound on' : 'Sound off';
    this.sound.setAttribute('aria-pressed', String(s.sound));
    this.calm.textContent = s.calm ? 'Calm lights on' : 'Calm lights';
    this.calm.setAttribute('aria-pressed', String(s.calm));
    this.calm.title = 'Slower lights, no flashes';
  }

  /** A link with a tune in it. */
  evidence(cc: string, notes: number): void {
    this.found.hidden = notes === 0;
    if (!notes) return;
    this.found.replaceChildren(
      el('p', {}, cc ? `${cc}, somebody woke up a whole building and wanted you to hear it first.` : 'Somebody woke up a whole building with a tune. This is the evidence.'),
      el('button', { type: 'button', class: 'main', click: () => this.on.evidence() }, 'Hear the evidence'),
    );
    this.mic.classList.remove('main');
  }

  awake(n: number): void {
    const s = String(n);
    if (this.count.textContent === s) return;
    this.count.textContent = s;
    this.tally.classList.remove('bump');
    void this.tally.offsetWidth;
    this.tally.classList.add('bump');
  }

  hear(level: number, mic: boolean): void {
    this.you.hidden = !mic;
    this.level.style.transform = `scaleX(${Math.min(1, level).toFixed(3)})`;
  }

  tip(text: string): void {
    if (text === this.hinted) return;
    this.hinted = text;
    this.hint.textContent = text;
  }

  say(text: string): void {
    if (this.line.textContent !== text) this.line.textContent = text;
  }

  /** What somebody shouts out of the window. */
  shout(flat: number, text: string, at: Pane): void {
    const b = el('p', { style: '' }, text);
    this.talk.append(b);
    while (this.talk.children.length > 2) this.talk.firstElementChild!.remove();
    const w = b.offsetWidth;
    const x = Math.min(innerWidth - w / 2 - 8, Math.max(w / 2 + 8, at.x + at.w / 2));
    const above = at.y - b.offsetHeight - 6;
    const y = above > 56 ? above : at.y + at.h + 6;
    b.style.left = `${x}px`;
    b.style.top = `${y}px`;
    // Nobody talks over the last one. It is the only house rule they keep.
    for (const o of [...this.talk.children] as HTMLElement[])
      if (o !== b && Math.abs(o.offsetLeft - x) < (o.offsetWidth + w) / 2 + 6 && Math.abs(o.offsetTop - y) < o.offsetHeight + 8) o.remove();
    b.style.setProperty('--hue', `#${TENANTS[flat]!.lamp.toString(16).padStart(6, '0')}`);
    b.classList.add('on');
    setTimeout(() => b.remove(), 2600);
  }

  /** The card of the neighbour you are visiting. */
  visit(flat: number): void {
    const t = TENANTS[flat]!;
    const next = (flat + 1) % 23;
    this.card.hidden = false;
    this.card.replaceChildren(
      el('b', { class: 'number' }, String(flat + 1)),
      el('div', {},
        el('h2', { tabindex: '-1' }, t.who),
        el('p', {}, `“${t.says}”`),
        flat < 23 ? el('p', { class: 'small' }, `Moved in on December ${flat + 1} from `, el('a', { href: home(flat), target: '_blank', rel: 'noopener' }, t.title), '.') : el('p', { class: 'small' }, 'Moved in on December 24, for one night.'),
      ),
      el('div', { class: 'moves' }, el('button', { type: 'button', click: () => this.on.visit(next) }, 'Next window'), el('button', { type: 'button', click: () => this.on.leave() }, 'Back to the street')),
    );
  }

  tell(text: string): void {
    this.toast.textContent = text;
    this.toast.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => (this.toast.hidden = true), 6500);
  }

  micNote(text: string): void {
    this.note.textContent = text;
  }
}
