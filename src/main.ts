// The night. The building listens, the desk makes light of it, the picture shows it, and this file carries messages.
import '@fontsource/barlow-condensed/latin-500.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/special-elite/latin-400.css';
import './style.css';
import { Sound } from './audio.ts';
import { Desk } from './desk.ts';
import { Ear, SILENCE } from './ear.ts';
import { facade } from './facade.ts';
import { House, type Event } from './house.ts';
import { fillIn } from './paper.ts';
import { FLATS, STEP, STEPS, YOU } from './rules.ts';
import { loop } from './score.ts';
import { TENANTS } from './tenants.ts';
import { readHash } from './tune.ts';
import { Ui, type Mode, type Switches } from './ui.ts';
import type { View } from './view/api.ts';

const app = document.querySelector<HTMLElement>('#app')!;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const query = new URLSearchParams(location.search);
const sent = readHash(location.hash);
const memory = {
  get: (k: string): string | null => {
    try {
      return localStorage.getItem(`noise-${k}`);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string): void => {
    try {
      localStorage.setItem(`noise-${k}`, v);
    } catch {
      // A private window. You will have to choose again.
    }
  },
};
const switches: Switches = {
  flat: query.has('flat') || memory.get('view') === 'flat',
  sound: memory.get('sound') !== 'off',
  calm: (memory.get('calm') ?? (still ? 'on' : 'off')) === 'on',
};
const tall = (): boolean => innerWidth < innerHeight;

const sound = new Sound();
sound.on = switches.sound;
let desk = new Desk();
desk.calm = switches.calm;
let house = titleHouse();
let ear = new Ear();
let mode: Mode = 'title';
let view: View | null = null;
let loading = 0;
let mic = false;
/** This night belongs to somebody else. */
let heard = false;
let photo: HTMLCanvasElement | null = null;
let last = performance.now();
let ending = 0;
let singing = 0;
let silent = 0;
let hushed = false;
let wokenBy = -1;
let sinceWake = 9;
/** The window you are visiting, and where its little solo is. */
let guest = -1;
let solo = { t: 0, step: 0 };
let song: (() => number) | null = null;

const ui = new Ui(app, {
  mic: () => void withMic(),
  hands: () => begin(false),
  file: (f) => void play(f),
  evidence: () => {
    begin(false);
    heard = true;
    house.evidence(sent.tune);
  },
  clap: () => {
    sound.hands();
    house.clap();
  },
  hush: () => {
    sound.finger();
    house.hush();
  },
  skip: () => house.skip(),
  again: () => {
    if (heard) history.replaceState(null, '', location.pathname + location.search);
    if (mic || !heard) begin(mic);
    else home();
  },
  toggle,
  visit,
  leave: () => {
    guest = -1;
    setMode('form');
  },
});

/** A few lights are on behind the title. */
function titleHouse(): House {
  const h = new House(tall());
  for (const i of [8, 3, 13, 20, 6, 16]) {
    h.flats[i]!.awake = true;
    h.flats[i]!.charge = 1;
  }
  return h;
}

function setMode(m: Mode): void {
  mode = m;
  ui.mode(m);
  view?.go(m === 'visit' ? guest : m === 'title' ? 'title' : m === 'night' ? 'play' : m === 'show' ? 'show' : 'report');
}

function home(): void {
  sound.stopSong();
  house = titleHouse();
  desk = new Desk();
  desk.calm = switches.calm;
  heard = false;
  ui.evidence('', 0);
  setMode('title');
}

function toggle(what: keyof Switches): void {
  switches[what] = !switches[what];
  ui.set(switches);
  if (what === 'sound') {
    sound.set(switches.sound);
    memory.set('sound', switches.sound ? 'on' : 'off');
  } else if (what === 'calm') {
    desk.calm = switches.calm;
    memory.set('calm', switches.calm ? 'on' : 'off');
  } else {
    memory.set('view', switches.flat ? 'flat' : '3d');
    void mount();
  }
}

/** Builds the picture. The 3D code is only downloaded when somebody wants to see it. */
async function mount(): Promise<void> {
  const turn = ++loading;
  if (!view) ui.ready(false);
  const old = view;
  let next: View | null = null;
  let excuse = '';
  if (!switches.flat) {
    try {
      const { Street } = await import('./view/index.ts');
      if (turn !== loading) return;
      const weak = matchMedia('(pointer: coarse)').matches || ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;
      next = new Street(ui.stage, { low: weak });
      old?.dispose();
    } catch (e) {
      if (turn !== loading) return;
      console.warn(e);
      excuse = 'This browser could not light the 3D street, so here is the flat one. The neighbours are the same.';
    }
  }
  if (!next) {
    const { Paper } = await import('./view/flat.ts');
    if (turn !== loading) return;
    old?.dispose();
    next = new Paper(ui.stage);
  }
  switches.flat = next.kind === 'flat';
  ui.set(switches);
  if (excuse) ui.tell(excuse);
  next.still = still;
  next.onLost = () => {
    if (view !== next) return;
    switches.flat = true;
    ui.tell('The graphics driver has left the building. Here is the flat view, your night goes on.');
    void mount();
  };
  next.onSlow = () => ui.tell('The street is heavy for this device. “Flat view” is much lighter and keeps your night.');
  view = next;
  loading = 0;
  settle();
  setMode(mode);
  last = performance.now();
  ui.ready(true);
}

/** The window changed its shape: the building may need more floors. */
function settle(): void {
  const f = facade(tall());
  if (f.cols !== house.plan.cols) house.plan = f;
  view?.plan(house.plan);
  view?.resize();
  sound.place(house.plan.at.map((p) => p[0]));
}

function begin(withMic: boolean): void {
  if (!view) return;
  // The officer's typewriter has to be here before the officer is.
  void document.fonts.load('400 16px "Special Elite"');
  sound.wake();
  sound.stopSong();
  if (!withMic && mic) sound.closeMic();
  mic = withMic;
  ear = new Ear();
  house = new House(tall());
  const before = desk;
  desk = new Desk();
  desk.calm = before.calm;
  desk.goodNight(before);
  heard = hushed = false;
  photo = null;
  song = null;
  ending = singing = silent = 0;
  wokenBy = guest = -1;
  sinceWake = 9;
  settle();
  ui.awake(0);
  setMode('night');
}

async function withMic(): Promise<void> {
  ui.micNote('');
  if (!navigator.mediaDevices?.getUserMedia) return ui.micNote('This browser will not share its microphone here. “No microphone” works just as well.');
  try {
    await sound.openMic();
    begin(true);
  } catch (e) {
    const name = (e as Error).name;
    ui.micNote(
      name === 'NotAllowedError' ? 'The microphone is blocked for this page. Allow it in the address bar, or choose “No microphone”.'
      : name === 'NotFoundError' ? 'There is no microphone here. Choose “No microphone” and use your fingers.'
      : 'The microphone did not start. Another app may be holding it. “No microphone” works just as well.',
    );
  }
}

async function play(f: File): Promise<void> {
  ui.micNote('Listening ahead…');
  try {
    song = await sound.load(await f.arrayBuffer());
  } catch {
    return ui.micNote('That file would not play. An MP3, WAV, OGG or M4A should.');
  }
  ui.micNote('');
  const start = song;
  begin(false);
  song = start;
  house = new House(tall(), start());
  settle();
}

function visit(flat: number): void {
  guest = flat;
  solo = { t: 0, step: 0 };
  setMode('visit');
  ui.visit(flat);
}

function finish(): void {
  sound.stopSong();
  fillIn(ui.form, house, sent.cc, heard, photo, { again: () => (heard ? again() : begin(mic)), meet: () => visit(8), tell: (t) => ui.tell(t) });
  setMode('form');
  sound.stamp();
  ui.form.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
}

function again(): void {
  history.replaceState(null, '', location.pathname + location.search);
  home();
}

// What the building says ----------------------------------------------------------------------------------------------

function pass(e: Event): void {
  desk.take(e);
  switch (e.type) {
    case 'note':
      return sound.play(e.note.who, e.note.midi, e.note.len, e.note.vel * 0.8, e.wait);
    case 'echo':
      return sound.echo(e.flat, e.len, e.vel, e.wait, e.solo);
    case 'touch':
      if (e.sound) sound.touch(e.flat, e.vel);
      return;
    case 'wake':
      wokenBy = e.flat;
      sinceWake = 0;
      sound.lamp(e.flat);
      if (view && house.phase !== 'song') ui.shout(e.flat, TENANTS[e.flat]!.up, view.spot(e.flat));
      return;
    case 'sleep':
      sound.yawn(e.flat);
      if (view) ui.shout(e.flat, 'Finally. Good night.', view.spot(e.flat));
      return;
    case 'hush':
      if (!hushed) ui.tell('“Shhh” is also a noise.');
      hushed = true;
      return;
    case 'phase':
      if (e.phase === 'dark') sound.blackout();
      if (e.phase === 'done') {
        ending = 3.4;
        setTimeout(() => mode === 'show' && sound.knock(), house.log.song ? 600 : 1300);
      }
      if (e.phase !== 'alive') {
        if (mode !== 'show') setMode('show');
        ui.say({ dark: 'And there goes the fuse.', solo: 'One window left. It is yours.', answer: 'They know it by heart now.', carol: '', done: 'Somebody is at the door.' }[e.phase as string] ?? '');
      }
  }
}

function tip(): string {
  const n = house.awake;
  if (house.phase === 'alive') return n < 18 ? 'They keep each other up now. You can stop, or make it worse.' : 'You could stop now. They cannot.';
  if (n > 0 && sinceWake < 3.2 && wokenBy >= 0) return `Flat ${wokenBy + 1}: ${TENANTS[wokenBy]!.who.toLowerCase()}. ${n < 12 ? `${12 - n} more and the rest will wake by themselves.` : ''}`;
  if (mic && silent > 7) return 'I hear nothing. Is the right microphone on? You can also tap the windows.';
  if (n === 0) return mic ? 'Hum one long note. Low notes knock downstairs, high notes upstairs.' : matchMedia('(pointer: coarse)').matches ? 'Knock on the windows. Twice, they are asleep.' : 'Knock on the windows, or play the keys from Z to I. Twice, they are asleep.';
  if (n < 5) return mic ? 'Now sing them something. They will remember it.' : 'Play them something. They will remember it.';
  if (house.log.claps === 0) return mic ? 'Clapping counts, too.' : 'Clapping counts, too. The space bar claps.';
  if (house.log.hushes === 0) return 'Too loud? Try telling them “shhh”.';
  return 'Louder. Somebody up there is still asleep.';
}

// Every frame -----------------------------------------------------------------------------------------------------------

function frame(now: number): void {
  requestAnimationFrame(frame);
  const dt = Math.min(0.06, Math.max(0, (now - last) / 1000));
  last = now;
  if (view && !loading && !document.hidden) step(dt);
}

function step(dt: number): void {
  const own = sound.own();
  const live = mic && mode === 'night';
  const x = live ? sound.samples() : null;
  const h = x ? ear.listen(x, sound.rate, dt, own) : SILENCE;
  if (live) {
    singing = h.level > 0.08 ? 0.35 : Math.max(0, singing - dt);
    silent = h.level > 0.05 ? 0 : silent + dt;
    sound.duck(singing > 0 ? 1 : 0);
  } else if (mode !== 'night') sound.duck(0);
  sinceWake += dt;
  const bands = house.phase === 'song' ? sound.listen(dt) : undefined;
  if (mode === 'night' || mode === 'show') {
    if (house.phase === 'song' && mode === 'night') setMode('show');
    house.tick(dt, h, bands).forEach(pass);
    if (mode === 'night') {
      ui.awake(house.awake);
      ui.hear(h.level, mic);
      ui.tip(tip());
    }
    const k = house.carolBar;
    if (k === 2) ui.say('“Shchedryk”, Mykola Leontovych, 1916');
    if (k === 6 || k === 27) ui.say('');
    if (k === 23) ui.say('That counts as the first star.');
    if (!photo && (k === 23 || (house.phase === 'song' && house.songLeft < 6))) photo = view!.picture(1080, house.plan.cols < 8 ? 1190 : 620);
    if (house.phase === 'done' && ending > 0 && (ending -= dt) <= 0) finish();
  } else if (mode === 'visit') {
    solo.t += dt;
    while (solo.step * STEP < solo.t) {
      const s = solo.step++;
      for (const n of loop(guest, Math.floor(s / STEPS), s % STEPS)) pass({ type: 'note', note: n, wait: 0 });
    }
  }
  const wave = live && h.level > 0.05 ? sound.heard : sound.wave;
  desk.over = mode === 'visit' ? guest : desk.over;
  desk.frame(house, dt, wave, h.level, bands);
  view!.frame(desk, dt);
}

// Hands -----------------------------------------------------------------------------------------------------------------

const KEYS = ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI'];
const knock = (i: number): void => {
  house.tap(i);
  house.finger = i;
};
addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement) return;
  if (mode === 'visit' && e.key === 'Escape') {
    guest = -1;
    return setMode('form');
  }
  if (mode === 'visit' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) return visit((guest + (e.key === 'ArrowRight' ? 1 : FLATS - 1)) % FLATS);
  if (mode !== 'night') return;
  if (e.code === 'Space') {
    e.preventDefault();
    sound.hands();
    house.clap();
    return;
  }
  const i = KEYS.indexOf(e.code);
  if (i >= 0) knock(i);
});
addEventListener('keyup', (e) => {
  if (house.finger === KEYS.indexOf(e.code)) house.finger = null;
});
addEventListener('blur', () => (house.finger = null));
ui.stage.addEventListener('pointerdown', (e) => {
  if (!view) return;
  const i = view.hit(e.clientX, e.clientY);
  if (i < 0) return;
  if (mode === 'night') knock(i);
  else if (mode === 'visit' || mode === 'form') visit(i);
});
ui.stage.addEventListener('pointermove', (e) => {
  if (!view || mode === 'title' || mode === 'show') return;
  desk.over = e.pointerType === 'mouse' ? view.hit(e.clientX, e.clientY) : -1;
  ui.stage.style.cursor = desk.over >= 0 ? 'pointer' : '';
});
for (const t of ['pointerup', 'pointercancel', 'pointerleave'] as const) ui.stage.addEventListener(t, () => (house.finger = null));
document.addEventListener('visibilitychange', () => {
  sound.pause(document.hidden);
  last = performance.now();
});
addEventListener('resize', () => settle());
// Somebody pasted a tune into a tab that was already open here.
addEventListener('hashchange', () => {
  if (readHash(location.hash).tune.length) location.reload();
});

ui.set(switches);
ui.evidence(sent.cc, sent.tune.length);
setMode('title');
void mount();
requestAnimationFrame(frame);

if (import.meta.env.DEV) Object.assign(window, { noise: { get house() { return house; }, get desk() { return desk; }, get view() { return view; }, get mode() { return mode; }, sound, step, visit, begin, setMode, YOU } });
