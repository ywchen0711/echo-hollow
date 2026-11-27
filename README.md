# 回音鬼域 Echo Hollow

A horror game played in the dark. You cannot see anything: every sound you make sends out rays that fly, bounce off
the walls and fade, so the place shows itself only where your footsteps reach. The things that live here are blind
too. They hunt by sound.

- **Walk** (arrows / WASD, or the stick on a phone): every step echoes. In water the echo is blue and loud; on rotten
  boards it creaks.
- **Hold your breath** (Shift, or 屏息): slow, quiet steps.
- **Clap** (Space, or 拍手): lights a whole room, and tells everything in it where you are.
- **Throw a stone** (click / E, or 丟石): a loud sound somewhere else, to call the things away.
- Red echoes are theirs. Gold echoes mark the exit and keys.

Eight levels and an ending. Wear headphones: every sound is placed left or right and fades with distance.

## Files

- `js/main.js` the game: player, the things, input, drawing and screens; `js/echo.js` the sound rays and the marks
  they leave on walls; `js/world.js` the tile grid, movement and path-finding; `js/scene3d.js` the three.js view (lit only by where sound has passed); `js/gen.js` levels 9-20, generated from fixed seeds; `js/levels.js` the eight hand-made maps and their
  words; `js/audio.js` all sound, made with the Web Audio API (no recordings).
- `assets/` the paintings (floor, the thing, title, chapter cards), made by `tools/art.py`.
- `tools/check.mjs` checks that every level can be walked from start to exit.

## Art and licences

The pictures were painted on a local GPU with the open model
[Animagine XL 4.0](https://huggingface.co/cagliostrolab/animagine-xl-4.0) (CreativeML Open RAIL++-M) through
diffusers, from the prompts in `tools/art.py`. Everything else, code and sound, is original; the code is MIT licensed.
Inspired by the idea of seeing by echoes (as in RAC7's *Dark Echo*); the levels, art, sound and code here are new.

3D models: CC0 packs by Kenney (Graveyard Kit, Mini Dungeon) and Quaternius (Ultimate Monsters); licences in `assets/models`.
