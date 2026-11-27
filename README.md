# 回音鬼域 Echo Hollow

A first-person horror game played in the dark. You cannot see anything: every sound you make sends out rays that fly,
bounce off the walls and fade, so the maze shows itself only where your footsteps reach. The things that live here
are blind too. They hunt by sound.

Each run is ten floors of random maze. Every floor hides keys at its dead ends. Keys open the cages your friends are
locked in, and the exit. Each friend you free follows you and gets you past one kind of obstacle:

| Friend | Power | Obstacle |
|---|---|---|
| 阿岩 | smashes rubble (loudly) | 落石 rubble |
| 小焰 | burns thorns | 荊棘 thorns |
| 鐵叔 | bends iron bars | 鐵柵 bars |
| 鈴姑 | lifts seals without a sound | 符印 seals |
| 燕兒 | carries you over chasms | 深淵 chasms |
| 阿漁 | swims you through deep water (with splashing) | 深水 deep water |

Sixteen kinds of thing hunt you, two new ones a floor. Most are slower than you, and some glow, so you can watch
them coming: the sleeping giant, the ghoul, the warden on patrol, the brood, the burrower digging through walls, and
the lantern bearer, who is deaf but sees - step into its light and it calls everything near. Others are fast, and
each has a weakness: the blind hound will not enter water or climb, and a thrown stone distracts it; the charger is
dazed when it runs into a wall; the dropper lands on its back, and you can jump on it; wisps burst when you clap
close by; the brood's crawlers can be stamped flat and drown in water. And some just wait: the skull wraith that
never stops following, the screamer, the drowned, the lurker, the mimic that makes your footsteps elsewhere, and the
shade that creeps closer only while you are quiet.

Rooms have crates to climb: jump onto a low one, then a high one. Things on the ground cannot reach you up there,
and some keys are kept on top.

- **Look** (click the view, then the mouse; arrows turn; drag on a phone) and **walk** (WASD, or the stick on a phone): every step echoes. In water the echo is blue and loud; on rotten
  boards it creaks.
- **Hold your breath** (Shift, or 屏息): slow, quiet steps.
- **Jump** (Space, or 跳): onto crates, and onto things small enough to crush.
- **Clap** (Q or right click, or 拍手): lights a whole corridor, and tells everything near where you are.
- **Throw a stone** (click / E, or 丟石): a loud sound somewhere else, to call the things away.
- Walk into an obstacle or a cage and your friends do the rest. Red echoes are theirs; gold echoes mark the exit,
  keys and cages.

If one of them reaches you, you will see its face. Dying keeps the keys and friends you found and sends you back to
the start of the floor. A map in the corner remembers what your echoes have shown you.

Wear headphones: every sound is placed left or right and fades with distance.

The game is in 中文 and English: it follows the browser's language, and the button on the title screen switches
(or add `?lang=en` / `?lang=zh` to the address).

## Files

- `js/main.js` the game: the run, player, friends, the fifteen kinds of thing, input and screens; `js/gen.js` the
  maze generator (it plays every floor out to check it can be finished); `js/cast.js` the friends and the things; `js/i18n.js` the two languages;
  `js/world.js` the tile grid, movement and path-finding; `js/echo.js` the sound rays and the marks they leave on
  walls; `js/scene3d.js` the three.js view, lit only by where sound has passed; `js/audio.js` all sound, made with
  the Web Audio API (no recordings).
- `assets/` the paintings (floor, the thing, title, chapter cards), made by `tools/art.py`; `assets/models` the 3D
  models.
- `tools/check.mjs` builds every floor of many runs and checks each can be finished.

## Art and licences

The pictures were painted on a local GPU with the open model
[Animagine XL 4.0](https://huggingface.co/cagliostrolab/animagine-xl-4.0) (CreativeML Open RAIL++-M) through
diffusers, from the prompts in `tools/art.py`. 3D models: CC0 packs by Kenney (Graveyard Kit, Mini Dungeon, Mini
Characters) and Quaternius (Ultimate Monsters); licences in `assets/models`. Everything else, code and sound, is
original; the code is MIT licensed. Inspired by the idea of seeing by echoes (as in RAC7's *Dark Echo*); the levels,
art, sound and code here are new.
