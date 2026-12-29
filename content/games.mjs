// Editorial copy. Facts that a game can change late (length, tagline, sizes) are
// overridden by its own press/game.json when tools/sync.mjs finds one.
export const OWNER = 'nearbycoder';
export const SITE = 'https://nearbycoder.github.io/numbers-go-up/';

export const GAMES = [
  {
    slug: 'bigger-than-the-barn', key: 'barn', title: 'Bigger Than the Barn', lines: ['Bigger Than', 'the Barn'], short: 'Barn',
    premise: 'You are a dragon the size of a chicken, and everything you steal makes you bigger.',
    more: 'One valley, never swapped out. The barn that towers over you on the first morning is somewhere to sit by the afternoon.',
    verb: 'Swoop and grab', view: '3D, open world', length: '3 to 5 hours, with an ending',
    enamel: '#F2A72E', digit: '#2A1106', accent: '#8A2412',
    gauge: { label: 'Your size, in chickens', from: 1, to: 1000, log: true },
    mood: 'Make me enormous', why: 'You start by stealing spoons. You finish by being the weather.',
  },
  {
    slug: 'ten-foot-drifts', key: 'drifts', title: 'Ten Foot Drifts', lines: ['Ten Foot Drifts'], short: 'Drifts',
    premise: 'It snowed for ninety days, and you have the only working snowplough.',
    more: 'A whole county is under there: roads, car roofs, a bandstand. What you clear stays clear, and the lights come back on behind you.',
    verb: 'Plough', view: '3D, open world', length: '3 to 5 hours, with an ending',
    enamel: '#E3ECF5', digit: '#0F2242', accent: '#FF9D1E',
    gauge: { label: 'Days of snow to shift', from: 90, to: 0 },
    mood: 'I want to tidy something', why: 'It is the pleasure of a clean edge, across an entire county.',
  },
  {
    slug: 'down-by-friday', key: 'friday', title: 'Down by Friday', lines: ['Down', 'by', 'Friday'], short: 'Friday',
    premise: 'The building has to be down by Friday. You have one crane and a very heavy ball.',
    more: 'Read the building, take out the right wall, and the rest does itself. Miss Friday and nothing is lost, but Monday is different.',
    verb: 'Swing', view: '2D physics, in levels', length: '3 to 5 hours, with an ending',
    enamel: '#C2412A', digit: '#FFF1DF', accent: '#FFD23B',
    gauge: { label: 'Storeys to bring down', from: 1, to: 100 },
    mood: 'Let me break something', why: 'A crane, a ball and a tower that takes a moment to decide.',
  },
  {
    slug: 'ten-thousand-starlings', key: 'starlings', title: 'Ten Thousand Starlings', lines: ['Ten Thousand', 'Starlings'], short: 'Starlings',
    premise: 'You are one starling at dusk. By the end, there are ten thousand of you.',
    more: 'Your finger is a thought the flock follows. Move slowly and it pools, flick and it whips, circle and it blooms.',
    verb: 'Lead a flock', view: '2D, painted sky', length: '3 to 5 hours, with an ending',
    enamel: '#6A4488', digit: '#FFF0E2', accent: '#FFC48A',
    gauge: { label: 'Birds', from: 1, to: 10000, log: true },
    mood: 'I have five minutes', why: 'An evening lasts a few minutes. Then everyone goes to roost.',
  },
  {
    slug: 'bail-out-the-sea', key: 'sea', title: 'Bail Out the Sea', lines: ['Bail Out', 'the Sea'], short: 'Sea',
    premise: 'The sea is 1,000 metres deep. You have a bucket.',
    more: 'There is a drowned city down there. A weathervane sticks out. Every metre you throw over the wall uncovers something else.',
    verb: 'Scoop and fling', view: '3D, a world that drains', length: '3 to 5 hours, with an ending',
    enamel: '#0B7F8B', digit: '#E9FFF8', accent: '#FF5B45',
    gauge: { label: 'Metres of sea left', from: 1000, to: 0 },
    mood: 'Give me a ridiculous job', why: 'Yes, all of it. Yes, with the bucket.',
  },
  {
    slug: 'new-land-smell', key: 'land', title: 'New Land Smell', lines: ['New', 'Land', 'Smell'], short: 'Land',
    premise: 'You are a volcano, it is your first day, and there is nothing here but sea.',
    more: 'Lava runs where the ground lets it, cools, and is yours for good. Then moss, then birds, then people with luggage.',
    verb: 'Erupt and steer lava', view: '3D, island diorama', length: '3 to 5 hours, with an ending',
    enamel: '#241E1C', digit: '#FF6A2B', accent: '#FF5A1C',
    gauge: { label: 'Your age, in days', from: 1, to: 365000, log: true },
    mood: 'Let me make something', why: 'You draw the coast with lava, and people move in.',
  },
  {
    slug: 'one-good-breath', key: 'breath', art: 'keyart', crop: '1000x1000+1150+0', title: 'One Good Breath', lines: ['One Good', 'Breath'], short: 'Breath',
    premise: 'The moon fell down. You blow glass. Start small.',
    more: 'Blow, keep it turning so it does not sag, let go when it looks right. Everything you make stays, and lights the village.',
    verb: 'Blow and turn glass', view: '3D, workshop close up', length: '3 to 5 hours, with an ending',
    enamel: '#2436B4', digit: '#F3F1FF', accent: '#FFA23C',
    gauge: { label: 'Width of your glass', from: 0.016, to: 60, log: true, metres: true },
    mood: 'Calm me down', why: 'You cannot fail. Every accident is a style that somebody wants.',
  },
  {
    slug: 'the-long-way-round', key: 'round', art: 'shot-1', crop: '96%x96%+0+0', title: 'The Long Way Round', lines: ['The Long', 'Way Round'], short: 'Round',
    premise: 'Every comet you throw keeps going round forever, and pays you every time it comes home.',
    more: 'Each world plays a note as a comet passes. Throw enough of them and the sky is a piece of music that only you have.',
    verb: 'Throw comets', view: '2D, brass orrery', length: '3 to 5 hours, with an ending',
    enamel: '#12493D', digit: '#E8BC62', accent: '#DDAA4B',
    gauge: { label: 'Years until it comes back', from: 1, to: 400, log: true },
    mood: 'Something to listen to', why: 'Your old throws play the tune. You keep adding to it.',
  },
];

// use: which game shows this technique best; any other game that has the pair is the fallback.
export const TECHNIQUES = [
  { n: 1, name: 'Procedural noise', does: 'Grain, stains and wobble, made by arithmetic, so no surface is one flat colour.', use: 'new-land-smell', words: ['noise', 'procedural'] },
  { n: 2, name: 'Normal mapping', does: 'Cracks and bumps that catch the light but add no geometry.', use: 'down-by-friday', words: ['normal'] },
  { n: 3, name: 'Roughness map', does: 'Worn metal shines where hands have been and stays dull where they have not.', use: 'the-long-way-round', words: ['rough'] },
  { n: 4, name: 'Ambient occlusion', does: 'Corners and crevices go dark, so things sit on the ground instead of over it.', use: 'ten-foot-drifts', words: ['ambient', 'occlusion', 'ao', 'ssao'] },
  { n: 5, name: 'Soft shadows', does: 'Sharp where an object touches the ground, softer the further the shadow falls.', use: 'bigger-than-the-barn', words: ['shadow'] },
  { n: 6, name: 'Subsurface scattering', does: 'Light goes into wings, snow, leaves and wax, and comes out warmer.', use: 'ten-thousand-starlings', words: ['subsurface', 'sss', 'scatter'] },
  { n: 7, name: 'Planar reflection', does: 'The whole scene drawn a second time, upside down, in the water.', use: 'bail-out-the-sea', words: ['reflect', 'planar'] },
  { n: 8, name: 'Water caustics', does: 'The bright moving net that light throws through water and glass.', use: 'one-good-breath', words: ['caustic'] },
  { n: 9, name: 'Fresnel rim light', does: 'Edges turned away from you catch more light, which lifts the hero off the background.', use: 'bigger-than-the-barn', words: ['fresnel', 'rim'] },
  { n: 10, name: 'Volumetric fog', does: 'Air you can see, so far away looks far away and light has a shape.', use: 'ten-foot-drifts', words: ['fog', 'volumetric'] },
  { n: 11, name: 'Emissive bloom', does: 'Lava, lamps and embers spill a little light past their own edges.', use: 'new-land-smell', words: ['bloom', 'emissive'] },
  { n: 12, name: 'ACES tone mapping', does: 'The film curve: bright light rolls off gently instead of clipping to white.', use: 'one-good-breath', words: ['aces', 'tone', 'filmic'] },
];
