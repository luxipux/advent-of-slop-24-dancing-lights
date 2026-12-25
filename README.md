# Noise Complaint

**Play: https://luxipux.github.io/advent-of-slop-24-dancing-lights/**

It is late on December 24th in an old tenement in Kraków, and 23 neighbours are trying to sleep. Hum, sing, whistle or clap.
Every note is a knock on somebody's window. Wake twelve of them and the rest will get up by themselves, because nobody
sleeps next to a band. Then the lights go out, one window is left, and it is yours.

Made for day 24 of [Advent of AI Slop](https://advent-of-slop.quesma.com/day/24/), "Dancing lights". It takes about a
minute and a half. Better with sound, better still with headphones, best with somebody who is trying to sleep next door.

![A snowy tenement at night with 24 lit windows. A beam of light leaves every window, and they all cross in one star above the roof](public/preview.png)

## Who lives here

The building is an advent calendar. Flats 1 to 23 are the main characters of the
[23 slops](https://advent-of-slop.quesma.com/) I made earlier this month: the fish in a Santa hat, the pelican on its
bike, the plate of pierogi, IT. They have all moved in, each of them plays something, and after the show you can visit
every window and go to the page where its tenant came from.

## How to play

1. **Make some noise.** Low notes light up the bottom of the house and high notes the top, from left to right. A clap
   wakes whoever is closest to getting up. So does "shhh", which nobody has ever appreciated.
2. **No microphone?** Press the windows. On a keyboard the three rows of letters are the three floors, and Space is
   a clap.
3. **Hum a few notes and stop.** The building repeats them, one window per note, and keeps them for later.
4. **Watch.** At the end the whole house plays your tune back to you and then a carol, with 24 spotlights, one from
   every window.
5. **Answer the door.** It is a complaint. It says what you did, with your tune as Exhibit A.
6. **Send it to somebody.** The day asked with whom you would like to share it first. The link makes the building play
   your tune for them.

You can also **play it a song from a file**. Then everybody gets up at once and the building dances to that. The song
stays on your computer. The paperwork does not go away.

**Slow phone?** "Flat view" swaps the 3D street for photographs of it, also in the middle of the night, and remembers
your choice. The 3D code is not even downloaded while you stay there. **Too much light?** "Calm lights" makes everything
slow. It is on from the start if your system asks for less motion.

## What is real and what is not

- The lights really listen. The page finds the pitch of your voice many times a second, and that decides which window
  lights up and how brightly. The band playing from your loudspeakers does not wake anybody, or at least it tries not to.
- Nothing you sing is recorded or sent. A shared link holds the tune as window numbers and, if you want, a first name,
  both after the `#`, so they are never sent to a server.
- The wide lights never flash more than three times a second, not even in the loudest bar. There is a test for that.
- The building was tuned with bots that hum, clap, whistle, sing all over the scale or hold one note forever
  (`tests/house.test.ts`). They all get their light show. Only the one who says nothing does not.
- It was tested with made-up voices, not with a choir. If your microphone disagrees, the windows still work with a finger.
- Quiet hours are from 22:00 to 6:00. Nobody in this building has ever read the sign.

## Sources

- Drawn with [Three.js](https://threejs.org/) (MIT licence).
- The carol is ["Shchedryk"](https://en.wikipedia.org/wiki/Shchedryk_(song)) by Mykola Leontovych (1916, public domain),
  known in English as the tune of "Carol of the Bells". Shortened, and arranged for a fish, a grandmother and 22 others.
- The letters are [Barlow Condensed](https://fonts.google.com/specimen/Barlow+Condensed) by Jeremy Tribby, from
  [Fontsource](https://fontsource.org/fonts/barlow-condensed) (SIL Open Font License 1.1, see
  `public/OFL-barlow-condensed.txt`), and [Special Elite](https://fonts.google.com/specimen/Special+Elite) by
  Astigmatic, from [Fontsource](https://fontsource.org/fonts/special-elite) (Apache License 2.0, see
  `public/LICENSE-special-elite.txt`).
- No outside models, pictures or sounds. The house, the neighbours, the snow and the band are made in code. The pictures
  in the flat view are photographs of the 3D one, taken with `tools/photograph.js`.

## How it was made

- **Brainstorm, design, rules, music, 3D, sound, checks and publishing:** Claude Opus 5.6.
- **Review of the plan before the build, and of the finished page:** Grok 4.7, as a second agent.
- **Agent:** Claude Code, running in OpenBot.
- **Tokens:** the number was not recorded, so it is not given here.

## Development

```sh
pnpm install
pnpm dev      # http://localhost:5173/
pnpm test     # the night, the ear, the carol, the lights, the links and the photographs
pnpm build    # typecheck and build to dist/
```

Add `?flat` to the address to start in the flat view. It is also what you get without WebGL. The night is in
`src/house.ts`, the lights in `src/desk.ts`, and neither knows anything about the picture. The two pictures are in
`src/view/`.
