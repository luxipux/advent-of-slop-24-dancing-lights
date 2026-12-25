// The neighbours. Flats 1 to 23 are the slops I made for the first 23 days. They all moved in here.
export interface Tenant {
  who: string;
  /** The first thing they say. */
  up: string;
  /** What they told the officer. */
  says: string;
  /** The slop they come from. */
  title: string;
  slug: string;
  /** The colour of their lamp. */
  lamp: number;
}

const t = (who: string, lamp: number, title: string, slug: string, up: string, says: string): Tenant => ({ who, lamp, title, slug, up, says });

export const TENANTS: readonly Tenant[] = [
  t('Fish in a Santa hat', 0x3fc4ff, 'Living fishtank', '01-living-fishtank', 'Blub. What.', 'I have a three-second memory and I am still annoyed.'),
  t('Grandma, knitting', 0xffa348, "Grandma's Knitting Corner", '02-ugly-sweater', 'Good. The sweater is not ugly enough yet.', 'I dropped a stitch. I have not dropped a stitch since 1961.'),
  t('Snow globe', 0xb4a0ff, 'Snowfall at the Thais Depot', '03-snow-globe', 'Somebody shook me.', 'It always snows in here. It does not always dance.'),
  t('Pot of borscht', 0xff6a3c, "Grandma's Wigilia Kitchen", '04-cooking-a-dish', 'Who turned up the heat?', 'I have never boiled in three-four time before.'),
  t('Pelican on a bike', 0xff46c8, 'The Neon Museum of Pelicans on Bicycles', '05-pelican-on-a-bike', 'Ding ding. Coming through.', 'I was cycling indoors. Legally, that is parking.'),
  t('Wooden robot', 0xffc05a, "Goldberg's Toy Factory", '06-goldbergs-toy-factory', 'Marbles on the stairs. Again.', 'One marble is missing. Has the suspect checked their ears?'),
  t('Chilli plants', 0xb4ff5a, 'Seasonal foliage', '07-seasonal-foliage', 'Is it spring?', 'We photosynthesised at three in the morning. We want an apology.'),
  t('Orc, language student', 0xff8420, 'Grunt Academy', '08-learning-languages', 'Zug zug?', 'Zug zug. (Translation: I wish to report a noise.)'),
  t('Cat in a tree', 0xffcf70, 'Feline havoc', '09-feline-havoc', 'I was awake. I was judging.', 'The tree fell over by itself. The music did it.'),
  t('Electric guitar', 0x4a7dff, 'Fretfire', '10-musical-instrument', 'FINALLY.', 'Too quiet. I would like to complain about that.'),
  t('Ctrl and Z', 0xfff0d2, 'Monument to Ctrl+Z', '11-building-monuments', 'Undo. Undo. UNDO.', 'We pressed undo. It came back louder.'),
  t('Boxing philosopher', 0x84ccff, 'Dialectic Fighter', '12-philosophers-fighting', 'I punch, therefore I am.', 'If one tenant sings and everybody hears it, who pays the fine?'),
  t('Battery', 0xffe52e, 'What charges you?', '13-energy-sources', 'I was on three percent!', 'I went to bed on 3%. I am now on 140%. Is that safe?'),
  t('Kid from the back seat', 0xff5a50, 'Are We There Yet?', '14-backseat-driver', 'ARE WE THERE YET?', 'I am not tired. I am not tired. I am not ti'),
  t('Detective', 0x3fd8b4, 'Public Detective', '15-who-hummed', 'Somebody hummed.', 'I followed the humming to flat 24. I also live here, so it took a minute.'),
  t('Pigeon with a trumpet', 0xff96b0, 'The Missing Last Note', '16-interactive-map', 'Toot toot to', 'I was going to finish my note, but'),
  t('High diver', 0x2ce0ea, 'No Twist Button', '17-sport-simulation', 'Is that my music?', 'I jumped when it started. I have not landed yet.'),
  t('Plate of pierogi', 0xffb07a, 'Not Before the First Star', '18-tower-defense', 'There were twelve of us.', 'There were twelve of us. Now there are eleven. Please write that down.'),
  t('Carp in the bath', 0x8ff5cc, 'Carp in the Tub', '19-your-own-sims', 'What day is it? Just asking.', 'It is December 24th. I would much rather sing than have dinner.'),
  t('Karaoke singer', 0xff3a66, 'Sing & Snip', '20-vibe-karaoking', "That's MY song.", 'The building is not flat. The singing was.'),
  t('Stone temple', 0xffb020, 'Seventeen Minutes', '21-temple-of-light', 'We open once a year. Not today.', 'The sun visits for seventeen minutes a year, and it knocks first.'),
  t('Island in a pocket watch', 0x34f0a4, 'Tick Tock Extinct', '22-pocket-ecosystem', 'Three species got up to dance.', 'Three species got up to dance. Two of them made it.'),
  t('IT', 0x8c50ff, 'Not a Creature Was Stirring', '23-seasonal-thing', '(it was already awake)', '(no face, no statement, two arms, clapping)'),
  t('You', 0xfff2c4, 'Noise Complaint', '24-dancing-lights', 'Oh.', 'It was me.'),
];

export const home = (i: number): string => `https://luxipux.github.io/advent-of-slop-${TENANTS[i]!.slug}/`;
