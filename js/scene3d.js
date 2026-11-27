// The 3D view. Nothing in it is lit: every surface - walls, floor, graves, the things - shows only where sound has
// just passed, by sampling the reveal map (a top-down picture of where the echoes have flown), and fades back into
// the dark. The echoes themselves are glowing lines skimming the floor; where they strike a wall a pale stroke runs
// up its face. Models: CC0 packs by Kenney (Graveyard Kit, Mini Dungeon) and Quaternius (Ultimate Monsters), the
// same ones Prismwander uses.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { T } from './world.js?v=2';
import { COL } from './echo.js?v=2';

const WALL_H = 1.2, RAY_Y = 0.12, MAX_RAYS = 4000, MAX_MARKS = 3000;
// each kind of thing: its model, how tall it stands (in tiles), how high it floats, and its walk / idle / run clips
export const KINDS = {
  player: { file: 'grave/character-keeper.glb', h: 0.95 },
  M: { file: 'quat/Giant.glb', h: 1.7 },
  W: { file: 'grave/character-zombie.glb', h: 1.0 },
  T: { file: 'quat/Ghost_Skull.glb', h: 0.75, float: 0.45 },
  L: { file: 'grave/character-vampire.glb', h: 1.05 },
  C: { file: 'quat/Demon.glb', h: 1.15 },
  P: { file: 'quat/Ghost.glb', h: 0.7, float: 0.35 },
};
const PROPS = ['grave/gravestone-cross.glb', 'grave/gravestone-round.glb', 'grave/pillar-obelisk.glb', 'grave/urn-round.glb', 'dungeon/column.glb',
  'dungeon/barrel.glb', 'grave/rocks-tall.glb', 'grave/lantern-candle.glb'];

export class Scene3D {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0x000000);
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
    this.u = { uReveal: { value: null }, uSize: { value: new THREE.Vector2(1, 1) }, uBase: { value: 0.0 }, uGain: { value: 1.7 }, uPlayer: { value: new THREE.Vector2() } };
    this.models = {}; this.loader = new GLTFLoader();
    this.camT = new THREE.Vector3(); this.camShake = 0;
    this.resize();
  }
  resize() { const w = innerWidth, h = innerHeight; this.r.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  // a material lit only by the reveal map (base: how much shows with no sound at all); cut: a wall that opens up
  // where it stands between the camera and the player, leaving only its foot
  mat(params, base = 0, cut = false) {
    const m = new THREE.MeshBasicMaterial(params), u = this.u;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uReveal = u.uReveal; sh.uniforms.uSize = u.uSize; sh.uniforms.uGain = u.uGain; sh.uniforms.uSelf = { value: base }; sh.uniforms.uPlayer = u.uPlayer;
      if (cut) sh.defines = { ...(sh.defines || {}), CUT: 1 };
      sh.vertexShader = 'uniform vec2 uSize;\nvarying vec2 vRevUV;\nvarying vec3 vWorld;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        vec4 rwp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          rwp = instanceMatrix * rwp;
        #endif
        rwp = modelMatrix * rwp;
        vRevUV = vec2(rwp.x / uSize.x, 1.0 - rwp.z / uSize.y); vWorld = rwp.xyz;`);
      sh.fragmentShader = 'uniform sampler2D uReveal;\nuniform float uGain;\nuniform float uSelf;\nuniform vec2 uPlayer;\nvarying vec2 vRevUV;\nvarying vec3 vWorld;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        #ifdef CUT
          vec2 rel = vWorld.xz - uPlayer;
          if (vWorld.y > 0.12 && rel.y > -0.2 && rel.y < 4.5 && abs(rel.x) < 1.6 + rel.y * 0.35) discard;
        #endif`).replace('#include <opaque_fragment>', `#include <opaque_fragment>
        float rv = texture2D(uReveal, vRevUV).a;
        gl_FragColor.rgb *= clamp(uSelf + rv * uGain, 0.0, 1.4);`);
    };
    return m;
  }
  async load(path) {
    if (!this.models[path]) this.models[path] = new Promise((res) => this.loader.load('assets/models/' + path, (g) => res(g), undefined, () => res(null)));
    return this.models[path];
  }
  // a copy of a model at a height (tiles), its materials turned to reveal-lit ones; with its animation mixer
  async make(path, h, base = 0) {
    const g = await this.load(path); if (!g) return null;
    const o = SkeletonUtils.clone(g.scene);
    o.traverse((c) => { if (c.isMesh) { const s = c.material; c.material = this.mat({ map: s.map || null, color: s.color ? s.color.clone() : 0xffffff, vertexColors: !!c.geometry.attributes.color }, base); c.frustumCulled = false; } });
    const box = new THREE.Box3().setFromObject(o), k = h / Math.max(0.01, box.max.y - box.min.y);
    const wrap = new THREE.Group(); o.scale.setScalar(k); o.position.y = -box.min.y * k; wrap.add(o);
    const mixer = new THREE.AnimationMixer(o), clips = g.animations || [];
    const clip = (...names) => clips.find((a) => names.some((n) => a.name.toLowerCase().includes(n)));
    const acts = {};
    for (const [k2, names] of Object.entries({ idle: ['idle', 'flying_idle', 'static'], walk: ['walk', 'flying_idle'], run: ['run', 'sprint', 'fast_flying', 'walk'], crouch: ['crouch', 'walk'] })) {
      const c = clip(...names); if (c) acts[k2] = mixer.clipAction(c);
    }
    wrap.userData = { mixer, acts, cur: null };
    this.play(wrap, 'idle');
    return wrap;
  }
  play(o, name) {
    const d = o && o.userData; if (!d || !d.acts) return; const a = d.acts[name] || d.acts.idle; if (!a || d.cur === a) return;
    a.reset().fadeIn(0.2).play(); if (d.cur) d.cur.fadeOut(0.2); d.cur = a;
  }
  async build(world, reveal, floorImg, things, keys) {
    const S = this.scene; for (const c of [...S.children]) S.remove(c);
    this.world = world;
    this.revealTex = new THREE.CanvasTexture(reveal); this.revealTex.minFilter = this.revealTex.magFilter = THREE.LinearFilter;
    this.u.uReveal.value = this.revealTex; this.u.uSize.value.set(world.w, world.h);
    // the floor
    const ftex = new THREE.CanvasTexture(floorImg); ftex.wrapS = ftex.wrapT = THREE.RepeatWrapping; ftex.repeat.set(world.w / 6, world.h / 6); ftex.colorSpace = THREE.SRGBColorSpace;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(world.w, world.h), this.mat({ map: ftex, color: 0x9a948c }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(world.w / 2, 0, world.h / 2); S.add(floor);
    // walls: only the ones that face a floor
    const wallTex = ftex.clone(); wallTex.repeat.set(1, 1.5); wallTex.needsUpdate = true;
    const box = new THREE.BoxGeometry(1, WALL_H, 1), cells = [];
    const W = world.w, H = world.h, c = world.cells, open = (x, y) => x >= 0 && y >= 0 && x < W && y < H && c[y * W + x] !== 1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (c[y * W + x] === 1 && (open(x + 1, y) || open(x - 1, y) || open(x, y + 1) || open(x, y - 1))) cells.push([x, y]);
    const walls = new THREE.InstancedMesh(box, this.mat({ map: wallTex, color: 0x6f6a66 }, 0, true), cells.length), m4 = new THREE.Matrix4();
    cells.forEach(([x, y], i) => walls.setMatrixAt(i, m4.makeTranslation(x + 0.5, WALL_H / 2, y + 0.5))); S.add(walls);
    // water, rotten boards, doors, the exit
    const tile = (col, y0, mat) => { const geo = new THREE.PlaneGeometry(1, 1), list = []; for (let i = 0; i < c.length; i++) if (c[i] === col) list.push(i);
      if (!list.length) return; const im = new THREE.InstancedMesh(geo, mat, list.length); const q = new THREE.Matrix4(), r = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
      list.forEach((i, k) => im.setMatrixAt(k, q.makeTranslation((i % W) + 0.5, y0, Math.floor(i / W) + 0.5).multiply(r))); S.add(im); };
    tile(2, 0.02, this.mat({ color: 0x2a4a66, transparent: true, opacity: 0.9 }));
    tile(5, 0.015, this.mat({ color: 0x5a4030 }));
    tile(3, 0.02, this.mat({ color: 0xc9a45a }, 0.08));
    this.doors = [];
    for (let i = 0; i < c.length; i++) if (c[i] === 4) { const d = new THREE.Mesh(box, this.mat({ color: 0x4a2a1a })); d.position.set((i % W) + 0.5, WALL_H / 2, Math.floor(i / W) + 0.5); d.userData.i = i; S.add(d); this.doors.push(d); }
    // graves and pillars where the map has 'o'
    let seed = world.w * 31 + world.h;
    for (let i = 0; i < c.length; i++) if (c[i] === 6) { seed = (seed * 16807) % 2147483647; const p = await this.make(PROPS[seed % PROPS.length], 0.8 + (seed % 5) * 0.12); if (p) { p.position.set((i % W) + 0.5, 0, Math.floor(i / W) + 0.5); p.rotation.y = (seed % 8) * 0.8; S.add(p); } }
    // keys glint a little on their own
    this.keyObjs = [];
    for (const k of keys) { const o = await this.make('dungeon/key.glb', 0.35, 0.25); if (o) { o.position.set(k.x / T, 0.35, k.y / T); S.add(o); this.keyObjs.push([k, o]); } }
    // the player and the things
    this.player = await this.make(KINDS.player.file, KINDS.player.h, 0.18); S.add(this.player);
    for (const m of things) { const K = KINDS[m.kind]; m.obj = await this.make(K.file, K.h * (m.scale || 1)); if (m.obj) S.add(m.obj); }
    // echoes: lines, glowing heads, wall strokes
    const lineMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.rayGeo = new THREE.BufferGeometry(); this.rayPos = new Float32Array(MAX_RAYS * 12); this.rayCol = new Float32Array(MAX_RAYS * 12);
    this.rayGeo.setAttribute('position', new THREE.BufferAttribute(this.rayPos, 3).setUsage(THREE.DynamicDrawUsage)); this.rayGeo.setAttribute('color', new THREE.BufferAttribute(this.rayCol, 3).setUsage(THREE.DynamicDrawUsage));
    const rays = new THREE.LineSegments(this.rayGeo, lineMat); rays.frustumCulled = false; S.add(rays);
    this.markGeo = new THREE.BufferGeometry(); this.markPos = new Float32Array(MAX_MARKS * 6); this.markCol = new Float32Array(MAX_MARKS * 6);
    this.markGeo.setAttribute('position', new THREE.BufferAttribute(this.markPos, 3).setUsage(THREE.DynamicDrawUsage)); this.markGeo.setAttribute('color', new THREE.BufferAttribute(this.markCol, 3).setUsage(THREE.DynamicDrawUsage));
    const marks = new THREE.LineSegments(this.markGeo, lineMat); marks.frustumCulled = false; S.add(marks);
    const dot = document.createElement('canvas'); dot.width = dot.height = 32; const dg = dot.getContext('2d'), rg = dg.createRadialGradient(16, 16, 0, 16, 16, 16);
    rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); dg.fillStyle = rg; dg.fillRect(0, 0, 32, 32);
    this.headGeo = new THREE.BufferGeometry(); this.headPos = new Float32Array(MAX_RAYS * 3); this.headCol = new Float32Array(MAX_RAYS * 3);
    this.headGeo.setAttribute('position', new THREE.BufferAttribute(this.headPos, 3).setUsage(THREE.DynamicDrawUsage)); this.headGeo.setAttribute('color', new THREE.BufferAttribute(this.headCol, 3).setUsage(THREE.DynamicDrawUsage));
    const heads = new THREE.Points(this.headGeo, new THREE.PointsMaterial({ size: 0.16, map: new THREE.CanvasTexture(dot), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    heads.frustumCulled = false; S.add(heads);
    // stones in flight
    this.stoneObjs = [];
  }
  openDoor(i) { const d = this.doors.find((o) => o.userData.i === i); if (d) this.scene.remove(d); }
  draw(dt, st) {
    const { P, things, echoes, stones, face } = st, w = this.world;
    // the player
    if (this.player) {
      this.player.position.set(P.x / T, 0, P.y / T);
      if (face) this.player.rotation.y = Math.atan2(face.x, face.y);
      this.play(this.player, P.moving ? (P.sneak ? 'crouch' : 'walk') : 'idle');
      this.player.userData.mixer.update(dt * (P.sneak ? 0.6 : 1)); this.player.visible = !P.dead;
    }
    for (const m of things) {
      const o = m.obj; if (!o) continue; const K = KINDS[m.kind];
      const dx = m.x - (m.px ?? m.x), dy = m.y - (m.py ?? m.y); m.px = m.x; m.py = m.y;
      o.position.set(m.x / T, (K.float || 0) + (K.float ? Math.sin(performance.now() / 400 + m.x) * 0.06 : 0), m.y / T);
      if (Math.abs(dx) + Math.abs(dy) > 0.01) o.rotation.y = Math.atan2(dx, dy);
      const sp = Math.hypot(dx, dy) / Math.max(dt, 1e-3);
      this.play(o, sp > 60 ? 'run' : sp > 5 ? 'walk' : 'idle'); o.userData.mixer.update(dt);
    }
    for (const [k, o] of this.keyObjs) { o.visible = !k.got; o.rotation.y += dt * 1.5; }
    // echoes
    let n = 0, hn = 0;
    for (const r of echoes.r) {
      if (n >= MAX_RAYS * 2) break;
      const [cr, cg, cb] = COL[r.col], a = Math.min(1, r.e) * 0.9, h = r.hist;
      for (let i = 0; i + 3 < h.length && n < MAX_RAYS * 2; i += 2) {
        const o = n * 6; this.rayPos.set([h[i] / T, RAY_Y, h[i + 1] / T, h[i + 2] / T, RAY_Y, h[i + 3] / T], o);
        const f = a * (0.35 + 0.65 * (i + 2) / h.length); this.rayCol.set([cr / 255 * f, cg / 255 * f, cb / 255 * f, cr / 255 * f, cg / 255 * f, cb / 255 * f], o); n++;
      }
      this.headPos.set([r.x / T, RAY_Y, r.y / T], hn * 3); this.headCol.set([cr / 255 * a * 0.6, cg / 255 * a * 0.6, cb / 255 * a * 0.6], hn * 3); hn++;
    }
    this.rayGeo.setDrawRange(0, n * 2); this.rayGeo.attributes.position.needsUpdate = true; this.rayGeo.attributes.color.needsUpdate = true;
    this.headGeo.setDrawRange(0, hn); this.headGeo.attributes.position.needsUpdate = true; this.headGeo.attributes.color.needsUpdate = true;
    let mn = 0;
    for (const m of echoes.marks) {
      if (mn >= MAX_MARKS) break; const [cr, cg, cb] = COL[m.col], a = m.a, x = m.x / T, z = m.y / T, top = WALL_H * (0.35 + 0.6 * a);
      this.markPos.set([x, 0.02, z, x, top, z], mn * 6); this.markCol.set([cr / 255 * a, cg / 255 * a, cb / 255 * a, 0, 0, 0], mn * 6); mn++;
    }
    this.markGeo.setDrawRange(0, mn * 2); this.markGeo.attributes.position.needsUpdate = true; this.markGeo.attributes.color.needsUpdate = true;
    // stones
    while (this.stoneObjs.length < stones.length) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0xbdb6aa })); this.scene.add(s); this.stoneObjs.push(s); }
    this.stoneObjs.forEach((o, i) => { const s = stones[i]; o.visible = !!s; if (s) o.position.set(s.x / T, 0.3 + Math.sin((1 - s.t / 0.55) * Math.PI) * 0.8, s.y / T); });
    this.revealTex.needsUpdate = true;
    // the camera follows from above and behind, a little late
    const tgt = new THREE.Vector3(P.x / T, 0, P.y / T); this.u.uPlayer.value.set(P.x / T, P.y / T);
    this.camT.lerp(tgt, 1 - Math.pow(0.002, dt));
    const sh = this.camShake > 0 ? (Math.random() - 0.5) * this.camShake * 0.4 : 0; this.camShake = Math.max(0, this.camShake - dt);
    this.camera.position.set(this.camT.x + sh, 7.2, this.camT.z + 7.4 + sh); this.camera.lookAt(this.camT.x, 0.3, this.camT.z + 0.2);
    this.r.render(this.scene, this.camera);
  }
  // a screen point onto the floor, in world units (for aiming stones)
  pick(sx, sy) {
    const v = new THREE.Vector3((sx / innerWidth) * 2 - 1, -(sy / innerHeight) * 2 + 1, 0.5).unproject(this.camera).sub(this.camera.position).normalize();
    const t = -this.camera.position.y / v.y; return { x: (this.camera.position.x + v.x * t) * T, y: (this.camera.position.z + v.z * t) * T };
  }
}
