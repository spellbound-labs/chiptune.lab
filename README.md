# CHIPTUNE.LAB

**Chiptune tracks for your game or app. Create them, edit them, use them.**

CHIPTUNE.LAB is a free 8/16-bit music studio that runs in the browser. Describe a track to the agent, pick one of 136 songs or drop in an audio file; shape the result in a full piano-roll studio; add sound effects from a library of 64 chip sounds; then export a WAV, a MIDI file, or a small project file that your own game or app can play live with a 27 KB script.

No install, no build step, no samples: every sound is synthesised with the Web Audio API.

![The studio: library on the left, 3D stage, piano roll and sound inspector](docs/studio.jpg)

## Contents

- [Create](#create)
- [Edit](#edit)
- [Sound effects](#sound-effects)
- [Use the track in your game or app](#use-the-track-in-your-game-or-app)
- [Run it](#run-it)
- [The agent, inside and outside Claude](#the-agent-inside-and-outside-claude)
- [The 3D stage](#the-3d-stage)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [How it is built](#how-it-is-built)
- [Limits](#limits)
- [Licence](#licence)

## Create

There are three ways to get a first version of a track.

**1. Ask the agent.** Agent mode hides almost everything except the songs, a simplified timeline and a chat box. Type something like `epic rpg boss theme, 150 bpm` and you get a complete arrangement: lead, harmony, arpeggio, bass and drums over an intro, verses, a chorus and a break.

![Agent mode: a chat box, the songs and a simplified timeline](docs/agent.jpg)

**2. Start from the library.** 136 songs, searchable by name, mood, world or tempo, and grouped by game genre or by mood:

| | |
|---|---|
| 24 styles | Hand-tuned recipes such as Overworld Sunrise, Final Boss, Cyber Heist or Seaside Bossa |
| 100 songbook entries | 8 moods (epic, chill, uplifting, dark, playful, tense, dreamy, funky) crossed with 10 game genres (RPG, arcade, platformer, racing, shmup, puzzle, fighting, horror, adventure, strategy) |
| 12 blueprints | Original pieces written with the anatomy of well-known 8-bit classics: their form, harmony, bass movement and drum feel, never their notes |

Songs are not recordings. Each one is a recipe played by a procedural composer, so **Generate a new track** and **Recompose** give you a fresh take in the same style every time, in 8-bit or 16-bit flavour, with an energy slider.

**3. Convert a song you already have.** Drop in an audio file and the converter detects the tempo and the key, transcribes the lead, the bass and the drum hits, and hands you an editable chip track. A quick "crush" option simply bit-reduces the original audio instead.

## Edit

Everything you create is a normal project, so you can keep changing it, by asking or by hand.

**By asking.** In agent mode, follow-ups such as "double-time the drums", "key change, up a tone" or "move it to space" edit the current track. The agent works through the same operations you have in the studio: read and write notes, generate a part in a given style, change tempo, key or scale, swap an instrument, edit the song structure, add a track, change the world.

**By hand.** Custom mode opens the same track in the full studio:

- **Piano roll** with draw and erase tools, note length and velocity, chord stamping, ghost notes from the other tracks, copy and paste, undo and redo.
- **Patterns and song order**: four-bar patterns (Intro, A, A2, B, Break, B2…) arranged into a song, with duplicate, delete and one-click auto-arrange.
- **31 chip instruments**: pulse waves with selectable duty, 4-bit wavetables, noise, two-operator FM and drum kits. Each has an envelope, vibrato, glide, pitch slides, duty morphing and a tracker-style chord arpeggio.
- **Mixer** with volume, mute and solo per track, plus bit depth, low-pass and echo on the master, and tempo, swing, key and transpose for the whole song.
- **DNA**: the recipe behind the track (scale, chord progression, bass, drum and arpeggio styles), which you can tweak and recompose from.
- **Quick tools**: regenerate one part, add a drum fill, humanise velocities, shift an octave, make a variation.

Switch between Agent and Custom at any time: an agent-made track can be finished by hand, and a hand-made track can be handed back to the agent.

## Sound effects

The library has a second tab, **Sounds**: 64 chip sound effects for games and apps, in eight families.

| Family | Sounds |
|---|---|
| Interface | Click, Tick, Hover, Select, Confirm, Cancel, Error, Type |
| Pickups | Coin, Gem, Key, Heart, Ring, Star, Extra life, Chest |
| Movement | Jump, Double jump, Land, Dash, Step, Swim, Climb, Slide |
| Weapons | Laser, Blaster, Charge shot, Sword, Bow, Throw, Reload, Missile |
| Impacts | Hit, Hurt, Explosion, Big explosion, Crash, Break, Stomp, Block |
| Power-ups | Power-up, Level up, Shield on, Speed boost, Magic, Heal, Warp, Transform |
| Alerts | Alarm, Low health, Countdown, Time up, Siren, Radar, Message, Ghost |
| Stingers | Win, Game over, Stage clear, Secret, Start, Pause, Bonus, New record |

![The Sounds tab: the selected sound with its waveform, pitch and length, above the library](docs/sounds.jpg)

Click a sound to hear it. Then:

- **Variation** makes a close cousin: the same gesture with another pitch, pace and colour. Click again for another one.
- **Pitch** and **Length** tune it by ear.
- **Keep** stores your version in *My sounds*, in the browser.
- **Save .wav** exports the sound you hear, and **Export all · .zip** gives you every sound as a WAV, sorted in folders, with a `sounds.json` holding their definitions.

Like the music, the sounds are synthesised, not sampled: each one is a few lines of data (wave, pitch glide or jumps, envelope, filter). The stingers are short original jingles.

## Use the track in your game or app

The **Export** menu gives you an audio pack with three files:

| File | What it is | Use it for |
|---|---|---|
| `my-track.wav` | The rendered song, 44.1 kHz | Any engine or app that plays audio |
| `my-track.mid` | The notes, one MIDI track per part | Your DAW or your own tools |
| `my-track.chiptune.json` | The project itself, a few dozen kilobytes | Reopening it in CHIPTUNE.LAB, versioning it, or playing it live |

### Play a project file live

`js/audio.js` is the whole synth and has no dependencies. Load it next to a project file and your page plays the track with no audio file at all, looping until you stop it:

```html
<script src="js/audio.js"></script>
<script>
  const music = new CL.Engine();

  fetch('my-track.chiptune.json')
    .then(r => r.json())
    .then(song => music.setSong(song));

  // browsers only start audio after a click or a key press
  startButton.onclick = () => music.play();
  // later: music.stop();
</script>
```

A working copy of this is in [`examples/embed.html`](examples/embed.html), with a sample project next to it and four sound-effect buttons.

### Play sound effects

`js/sfx.js` is the sound-effect synth and its library. It needs nothing else:

```html
<script src="js/sfx.js"></script>
<script>
  const ctx = new AudioContext();
  jumpButton.onclick = () => CL.SFX.play(ctx, 'jump');
  // options: when (context time), pitch (semitones), len (×), vol, dest (an AudioNode)
  CL.SFX.play(ctx, 'coin', { pitch: 3, vol: 0.8 });
  // a definition from sounds.json, or one you kept, plays the same way
  CL.SFX.play(ctx, mySound);
</script>
```

`CL.SFX.render(sound)` returns an `AudioBuffer` if you prefer to pre-render, and `CL.SFX.mutate(sound, seed)` gives you the same variations as the button, repeatable from a seed.

### Render it yourself

The same script can render a project to an audio buffer, for example to cache it or to build your own export:

```js
const buffer = await CL.renderSong(song, { loops: 2 });   // an AudioBuffer
const wav = CL.wavBytes(buffer);                          // bytes of a .wav file
const midi = CL.midiBytes(song);                          // bytes of a .mid file
```

### The project format

A project is plain JSON:

```jsonc
{
  "name": "Cyber Heist", "bpm": 140, "swing": 0, "steps": 64,   // 64 sixteenth notes = 4 bars per pattern
  "key": 10, "scale": "minor",
  "fx": { "bits": 16, "lp": 18000, "echo": 0.14, "echoTime": 3, "echoFb": 0.3, "vol": 0.9 },   // master bit depth, low-pass, echo
  "world": { "theme": "city", "night": true, "seed": 12301 },
  "tracks": [ { "id": "t1", "name": "Lead", "role": "lead", "color": "#ff4d7e", "vol": 0.8, "pan": 0, "inst": { /* synth settings */ } } ],
  "patterns": [ { "name": "A", "n": { "t1": [ { "s": 0, "p": 70, "l": 2, "v": 0.9 } ] } } ],   // s: step, p: MIDI pitch, l: length, v: velocity
  "order": [0, 1, 1, 2]                                                                      // pattern indices, in song order
}
```

## Run it

There is nothing to build.

```bash
git clone https://github.com/spellbound-labs/chiptune.lab.git
cd chiptune.lab
python3 -m http.server 8000      # or any static file server
```

Then open `http://localhost:8000`. Opening `index.html` straight from disk also works for the studio; the embed example needs a server because it fetches a JSON file.

The page loads three.js r128 from cdnjs and its typefaces from Google Fonts, so it needs a connection the first time. It targets current desktop browsers; the layout also adapts to a phone.

Your current track, your saved tracks, your kept sounds and your layout are kept in the browser's local storage. Nothing is uploaded anywhere: audio conversion runs in the page.

## The agent, inside and outside Claude

CHIPTUNE.LAB was built as a [Claude](https://claude.ai) artifact, and the agent's reasoning is done by Claude through the artifact runtime.

- **Opened inside Claude**, the agent reads the song, plans, and edits notes, parts, instruments and structure itself, with three effort levels (Fast, Smart, Deep).
- **Opened anywhere else**, including from this repository, there is no model to call. A built-in composer answers instead: it understands a mood, a kind of game, a blueprint, and simple steering such as faster, slower, higher, lower or another take, and it tells you that it is the one answering.

Everything else, the library, the generator, the converter, the studio, the sound effects and the exports, works the same in both cases. The agent does not create sound effects yet: it works on tracks.

## The 3D stage

Each track plays in a small voxel world rendered with three.js: 12 worlds (forest, castle, volcano, space, synthwave, ocean, haunted, snow, desert, city, clouds, candy), each with two skies. Every part of the song is a character on a ring around the island, and the upcoming notes travel down a lane towards it, so the stage doubles as a readable view of the arrangement.

It is a visual companion, not a requirement: glow, shadows, orbit and the note lanes can each be switched off, and the **Stage** button hides the 3D entirely and gives the space to the piano roll.

## Keyboard shortcuts

| Key | Action |
|---|---|
| Space | Play / stop |
| / | Search the library |
| 1 to 8 | Select a track |
| Letter keys | Play notes on the selected track |
| Z / X | Octave down / up for the letter keys |
| Arrows | Move the selected notes (Shift + up/down: one octave) |
| Delete | Delete the selected notes |
| Ctrl/Cmd + A, C, V | Select all, copy, paste |
| Ctrl/Cmd + Z, Shift + Z or Y | Undo, redo |

## How it is built

Plain JavaScript, no framework, no bundler. Six scripts share one global, `CL`:

| File | Size | Role |
|---|---|---|
| `js/audio.js` | 27 KB | The chip synth, the playback engine, offline rendering, WAV, MIDI and ZIP writers |
| `js/compose.js` | 60 KB | Scales, progressions, phrase and rhythm generators, the 24 styles, the songbook, the blueprints |
| `js/sfx.js` | 19 KB | The sound-effect synth and its 64 sounds; works on its own |
| `js/convert.js` | 17 KB | Audio to chip: tempo, key, pitch tracking, drum onsets |
| `js/world.js` | 60 KB | The 3D stage |
| `js/app.js` | 109 KB | The interface, the piano roll, the sounds tab, the agent tools, import and export |

`audio.js` works on its own. `compose.js` only needs `audio.js`, so you can also compose tracks in your own code:

```js
const song = CL.compose('keygen');                    // a style, songbook or blueprint id
const other = CL.compose('boss', 42, { sys: '16' });  // same recipe, another seed, 16-bit flavour
```

## Limits

- The converter is a transcription, not a remix: it works best on material with a clear melody and bass, and it has mostly been tested on chip-like audio.
- The exported WAV ends with a short tail and is not trimmed to loop seamlessly. For a loop, use the two-loop export and cut it, or play the project file live, which loops by itself.
- The LLM-driven agent only runs inside Claude, as described above.
- The sound effects were tuned from their rendered waveforms and levels; expect to adjust pitch and length to taste.

## Licence

[MIT](LICENSE). Use it, fork it, ship music made with it.

A tool by [sb.labs](https://github.com/spellbound-labs), sibling of [VFX.LAB](https://github.com/spellbound-labs/vfx.lab).
