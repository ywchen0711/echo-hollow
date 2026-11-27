// The 3D view. Nothing in it is lit: every surface - walls, floor, graves, the things - shows only where sound has
// just passed, by sampling the reveal map (a top-down picture of where the echoes have flown), and fades back into
// the dark. The echoes themselves are glowing lines skimming the floor; where they strike a wall a pale stroke runs
// up its face. Models: CC0 packs by Kenney (Graveyard Kit, Mini Dungeon) and Quaternius (Ultimate Monsters), the
// same ones Prismwander uses.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { T, HEIGHT } from './world.js?v=6';
import { COL } from './echo.js?v=6';
import { MONSTERS } from './cast.js?v=6';

const WALL_H = 1.8, EYE = 0.72, RAY_Y = 0.12, MAX_RAYS = 4000, MAX_MARKS = 3000;
const PROPS = ['grave/gravestone-cross.glb', 'grave/gravestone-round.glb', 'grave/pillar-obelisk.glb', 'grave/urn-round.glb', 'dungeon/column.glb',
  'dungeon/barrel.glb', 'grave/rocks-tall.glb', 'grave/lantern-candle.glb'];

export class Scene3D {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0x000000);
    this.camera = new THREE.PerspectiveCamera(72, 1, 0.03, 200); this.camera.rotation.order = 'YXZ';
    this.u = { uReveal: { value: null }, uSize: { value: new THREE.Vector2(1, 1) }, uBase: { value: 0.0 }, uGain: { value: 1.7 }, uPlayer: { value: new THREE.Vector2() } };
    this.models = {}; this.loader = new GLTFLoader();
    this.camT = new THREE.Vector3(); this.camShake = 0;
    this.resize();
  }
  resize() { const w = innerWidth, h = innerHeight; this.r.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  // a material lit only by the reveal map (base: how much shows with no sound at all); cut: a wall that opens up
  // where it stands between the camera and the player, leaving only its foot
  mat(params, base = 0, cut = false) {
    const m = new THREE.MeshBasicMaterial(params), u = this.u, selfU = { value: base }; m.userData.selfU = selfU;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uReveal = u.uReveal; sh.uniforms.uSize = u.uSize; sh.uniforms.uGain = u.uGain; sh.uniforms.uSelf = selfU; sh.uniforms.uPlayer = u.uPlayer;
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
  async make(path, h, base = 0, tint = null) {
    const g = await this.load(path); if (!g) return null;
    const o = SkeletonUtils.clone(g.scene), selfs = [];
    o.traverse((c) => { if (c.isMesh) { const s = c.material, col = s.color ? s.color.clone() : new THREE.Color(0xffffff); if (tint != null) col.multiply(new THREE.Color(tint));
      c.material = this.mat({ map: s.map || null, color: col, vertexColors: !!c.geometry.attributes.color }, base); c.frustumCulled = false; selfs.push(c.material.userData.selfU); } });
    const box = new THREE.Box3().setFromObject(o), k = h / Math.max(0.01, box.max.y - box.min.y);
    const wrap = new THREE.Group(); o.scale.setScalar(k); o.position.y = -box.min.y * k; wrap.add(o);
    const mixer = new THREE.AnimationMixer(o), clips = g.animations || [];
    const clip = (...names) => clips.find((a) => names.some((n) => a.name.toLowerCase().includes(n)));
    const acts = {};
    for (const [k2, names] of Object.entries({ idle: ['idle', 'flying_idle', 'static'], walk: ['walk', 'flying_idle'], run: ['run', 'sprint', 'fast_flying', 'walk'], crouch: ['crouch', 'walk'], act: ['attack-melee-right', 'punch', 'headbutt', 'weapon', 'pick-up', 'jump'] })) {
      const c = clip(...names); if (c) acts[k2] = mixer.clipAction(c);
    }
    wrap.userData = { mixer, acts, cur: null, selfs, base };
    this.play(wrap, 'idle');
    return wrap;
  }
  play(o, name) {
    const d = o && o.userData; if (!d || !d.acts) return; if (d.busy > performance.now()) return;
    const a = d.acts[name] || d.acts.idle; if (!a || d.cur === a) return;
    a.reset().fadeIn(0.2).play(); if (d.cur) d.cur.fadeOut(0.2); d.cur = a;
  }
  // a one-off action (a friend breaking something), then back to whatever comes next
  act(o) { const d = o && o.userData; if (!d || !d.acts || !d.acts.act) return; d.busy = 0; this.play(o, 'act'); d.busy = performance.now() + 800; }
  // the way a one-tile barrier should face: across the corridor it stands in
  across(i) { const c = this.world.cells, open = (j) => c[j] !== 1 && c[j] !== undefined; return open(i - 1) || open(i + 1) ? Math.PI / 2 : 0; }
  async build(world, reveal, floorImg, things, keys, extra = {}) {
    const S = this.scene; for (const c of [...S.children]) S.remove(c);
    for (const c of [...this.camera.children]) this.camera.remove(c); S.add(this.camera); this.scareObj = null;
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
    const walls = new THREE.InstancedMesh(box, this.mat({ map: wallTex, color: 0x6f6a66 }), cells.length), m4 = new THREE.Matrix4();
    cells.forEach(([x, y], i) => walls.setMatrixAt(i, m4.makeTranslation(x + 0.5, WALL_H / 2, y + 0.5))); S.add(walls);
    // water, rotten boards, doors, the exit
    const tile = (col, y0, mat) => { const geo = new THREE.PlaneGeometry(1, 1), list = []; for (let i = 0; i < c.length; i++) if (c[i] === col) list.push(i);
      if (!list.length) return; const im = new THREE.InstancedMesh(geo, mat, list.length); const q = new THREE.Matrix4(), r = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
      list.forEach((i, k) => im.setMatrixAt(k, q.makeTranslation((i % W) + 0.5, y0, Math.floor(i / W) + 0.5).multiply(r))); S.add(im); };
    tile(2, 0.02, this.mat({ color: 0x2a4a66, transparent: true, opacity: 0.9 }));
    tile(5, 0.015, this.mat({ color: 0x5a4030 }));
    tile(3, 0.02, this.mat({ color: 0xc9a45a }, 0.08));
    tile(12, 0.025, this.mat({ color: 0x0c1e30 }));
    // crates to climb: low and high
    for (const [code, h, col] of [[14, 0.5, 0x6e5a44], [15, 1.0, 0x5e4c3a]]) {
      const list = []; for (let i = 0; i < c.length; i++) if (c[i] === code) list.push(i); if (!list.length) continue;
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.96, h, 0.96), this.mat({ map: wallTex, color: col }), list.length), q = new THREE.Matrix4();
      list.forEach((i, k) => im.setMatrixAt(k, q.makeTranslation((i % W) + 0.5, h / 2, Math.floor(i / W) + 0.5))); S.add(im);
    }
    tile(11, 0.03, new THREE.MeshBasicMaterial({ color: 0x000000 }));   // a chasm: no floor at all
    // the obstacles, one object per tile so a friend can clear it
    this.tileObjs = new Map();
    const at = (o, i) => { o.position.set((i % W) + 0.5, 0, Math.floor(i / W) + 0.5); S.add(o); this.tileObjs.set(i, o); };
    const sealTex = (() => { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 160; const x = cv.getContext('2d');
      x.fillStyle = '#3a0e0a'; x.fillRect(0, 0, 128, 160); x.strokeStyle = '#c9a45a'; x.lineWidth = 4; x.strokeRect(8, 8, 112, 144);
      x.fillStyle = '#e0b860'; x.font = 'bold 84px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('\u5c01', 64, 82);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    for (let i = 0; i < c.length; i++) {
      if (c[i] === 7) { const g = new THREE.Group(), a = await this.make('dungeon/rocks.glb', 0.75), b = await this.make('grave/rocks.glb', 0.95);
        if (a) { a.rotation.y = i; g.add(a); } if (b) { b.rotation.y = i * 2.3; b.position.x = 0.12; g.add(b); } at(g, i); }
      if (c[i] === 8) { const g = new THREE.Group(), m = this.mat({ color: 0x55603a }), cone = new THREE.ConeGeometry(0.05, 0.9, 5);
        for (let k = 0; k < 14; k++) { const s2 = new THREE.Mesh(cone, m); s2.position.set(Math.sin(k * 2.4) * 0.35, 0.35, Math.cos(k * 3.7) * 0.35); s2.rotation.set(Math.sin(k) * 0.9, 0, Math.cos(k * 1.3) * 0.9); g.add(s2); }
        at(g, i); }
      if (c[i] === 9) { const g = new THREE.Group(), m = this.mat({ color: 0x8c8c94 }, 0.04), bar = new THREE.CylinderGeometry(0.035, 0.035, 1.15, 6);
        for (let k = 0; k < 6; k++) { const s2 = new THREE.Mesh(bar, m); s2.position.set(-0.42 + k * 0.17, 0.57, 0); g.add(s2); }
        const rail = new THREE.Mesh(new THREE.BoxGeometry(1, 0.06, 0.06), m); rail.position.y = 0.95; g.add(rail); const r2 = rail.clone(); r2.position.y = 0.2; g.add(r2);
        g.rotation.y = this.across(i); at(g, i); }
      if (c[i] === 10) { const g = new THREE.Group(), pl = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.0), this.mat({ map: sealTex, side: THREE.DoubleSide }, 0.3));
        pl.position.y = 0.6; g.add(pl); g.rotation.y = this.across(i); at(g, i); }
    }
    // the cage, with a friend in it
    this.cageObjs = [];
    for (const cg of world.cages) {
      if (world.cells[cg.i] !== 13) continue;
      const g = new THREE.Group(), m = this.mat({ color: 0x9a8a70 }, 0.06), bar = new THREE.CylinderGeometry(0.03, 0.03, 1.1, 5);
      for (let k = 0; k < 16; k++) { const side = k >> 2, t = (k & 3) / 3 - 0.5, s2 = new THREE.Mesh(bar, m); s2.position.set(side < 2 ? t * 0.84 : (side === 2 ? -0.42 : 0.42), 0.55, side < 2 ? (side ? 0.42 : -0.42) : t * 0.84); g.add(s2); }
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.9), m); top.position.y = 1.1; g.add(top);
      g.position.set(cg.x / T, 0, cg.y / T); S.add(g);
      const f = extra.cageFriend ? await this.make(extra.cageFriend.file, 0.8, 0.12) : null; if (f) { f.position.copy(g.position); S.add(f); }
      this.cageObjs.push({ i: cg.i, bars: g, friend: f });
    }
    // friends already with you
    this.partyObjs = [];
    for (const f of extra.party || []) { const o = await this.make(f.file, 0.8, 0.1); if (o) { S.add(o); this.partyObjs.push(o); } }
    this.doors = [];
    for (let i = 0; i < c.length; i++) if (c[i] === 4) { const d = new THREE.Mesh(box, this.mat({ color: 0x4a2a1a })); d.position.set((i % W) + 0.5, WALL_H / 2, Math.floor(i / W) + 0.5); d.userData.i = i; S.add(d); this.doors.push(d); }
    // graves and pillars where the map has 'o'
    let seed = world.w * 31 + world.h;
    for (let i = 0; i < c.length; i++) if (c[i] === 6) { seed = (seed * 16807) % 2147483647; const p = await this.make(PROPS[seed % PROPS.length], 0.8 + (seed % 5) * 0.12); if (p) { p.position.set((i % W) + 0.5, 0, Math.floor(i / W) + 0.5); p.rotation.y = (seed % 8) * 0.8; S.add(p); } }
    // keys glint a little on their own
    this.keyObjs = [];
    for (const k of keys) { const o = await this.make('dungeon/key.glb', 0.35, 0.25); if (o) { o.position.set(k.x / T, 0.35 + (k.z || 0), k.y / T); S.add(o); this.keyObjs.push([k, o]); } }
    // the player and the things
    await Promise.all(things.map((m) => this.addThing(m)));
    this.load(MONSTERS.b.file);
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
  async addThing(m) {
    const K = MONSTERS[m.kind]; m.obj = await this.make(K.file, K.h * (m.scale || 1), K.glow || 0, K.tint ?? null);
    if (m.obj && K.lantern) { const l = await this.make('grave/lantern-candle.glb', 0.32, 1.3); if (l) { l.position.set(0.28, 0.42, 0.22); m.obj.add(l); } }
    if (m.obj && !m.gone) this.scene.add(m.obj);
  }
  hAt(x, z) { const W = this.world.w, cx = Math.floor(x), cz = Math.floor(z); return cx < 0 || cz < 0 || cx >= W || cz >= this.world.h ? 0 : HEIGHT[this.world.cells[cz * W + cx]]; }
  removeThing(m) { m.gone = true; if (m.obj) this.scene.remove(m.obj); }
  clearTile(i) { const o = this.tileObjs.get(i); if (o) { this.scene.remove(o); this.tileObjs.delete(i); } }
  // a cage opens: the bars go, the friend inside joins the line behind you
  freeFriend(i) { const c = this.cageObjs.find((o) => o.i === i); if (!c) return; this.scene.remove(c.bars); if (c.friend) { this.partyObjs.push(c.friend); this.act(c.friend); } }
  // a friend at work
  partyAct(k) { this.act(this.partyObjs[k]); }
  openDoor(i) { const d = this.doors.find((o) => o.userData.i === i); if (d) this.scene.remove(d); }
  draw(dt, st) {
    const { P, things, echoes, stones, face } = st, w = this.world;
    (st.followers || []).forEach((f, i) => { const o = this.partyObjs[i]; if (!o) return;
      const dx = f.x / T - o.position.x, dz = f.y / T - o.position.z; o.position.set(f.x / T, this.hAt(f.x / T, f.y / T), f.y / T);
      if (Math.abs(dx) + Math.abs(dz) > 0.002) o.rotation.y = Math.atan2(dx, dz);
      this.play(o, Math.abs(dx) + Math.abs(dz) > 0.002 ? 'walk' : 'idle'); o.userData.mixer.update(dt); });
    for (const c of this.cageObjs) if (c.friend && !this.partyObjs.includes(c.friend)) c.friend.userData.mixer.update(dt);
    for (const m of things) {
      const o = m.obj; if (!o) continue; const K = MONSTERS[m.kind];
      const dx = m.x - (m.px ?? m.x), dy = m.y - (m.py ?? m.y); m.px = m.x; m.py = m.y;
      o.position.set(m.x / T, (m.fy ?? K.float ?? 0) + (K.float ? Math.sin(performance.now() / 400 + m.x) * 0.06 + this.hAt(m.x / T, m.y / T) : 0), m.y / T);
      if (m.flip) { o.rotation.z = Math.PI; o.position.y += K.h; } else o.rotation.z = 0;
      if (Math.abs(dx) + Math.abs(dy) > 0.01) o.rotation.y = Math.atan2(dx, dy);
      const sp = Math.hypot(dx, dy) / Math.max(dt, 1e-3);
      this.play(o, sp > 60 ? 'run' : sp > 5 ? 'walk' : 'idle'); o.userData.mixer.update(dt);
      // a glimpse: for a moment it shows itself in the dark
      const gl = Math.max(K.glow || 0, m.glow || 0, m.lit || 0); for (const u of o.userData.selfs) u.value = gl; if (m.glow > 0) m.glow -= dt * 1.5;
    }
    for (const [k, o] of this.keyObjs) { o.visible = !k.got; o.rotation.y += dt * 1.5; }
    // echoes
    let n = 0, hn = 0;
    for (const r of echoes.r) {
      if (n >= MAX_RAYS * 2) break;
      const [cr, cg, cb] = COL[r.col], a = Math.min(1, r.e) * 0.9, h = r.hist;
      for (let i = 0; i + 3 < h.length && n < MAX_RAYS * 2; i += 2) {
        const o = n * 6, ax = h[i] / T, az = h[i + 1] / T, bx = h[i + 2] / T, bz = h[i + 3] / T; this.rayPos.set([ax, RAY_Y + this.hAt(ax, az), az, bx, RAY_Y + this.hAt(bx, bz), bz], o);
        const f = a * (0.35 + 0.65 * (i + 2) / h.length); this.rayCol.set([cr / 255 * f, cg / 255 * f, cb / 255 * f, cr / 255 * f, cg / 255 * f, cb / 255 * f], o); n++;
      }
      this.headPos.set([r.x / T, RAY_Y + this.hAt(r.x / T, r.y / T), r.y / T], hn * 3); this.headCol.set([cr / 255 * a * 0.6, cg / 255 * a * 0.6, cb / 255 * a * 0.6], hn * 3); hn++;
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
    // the camera is your eyes: a little bob as you walk, lower while you hold your breath, a shake when something is near
    this.u.uPlayer.value.set(P.x / T, P.y / T);
    this.bob = (this.bob || 0) + (P.moving ? dt * (P.sneak ? 5 : 8) : 0);
    const sh = this.camShake > 0 ? (Math.random() - 0.5) * this.camShake * 0.12 : 0; this.camShake = Math.max(0, this.camShake - dt);
    const eye = (P.dead ? EYE * 0.6 : P.sneak ? EYE * 0.8 : EYE) + (P.z || 0) + (P.moving && !(P.vz) ? Math.sin(this.bob) * 0.025 : 0);
    this.camera.position.set(P.x / T + sh, eye + sh * 0.5, P.y / T + sh);
    this.camera.rotation.set(st.pitch || 0, -(st.yaw || 0) - Math.PI / 2, (P.dead ? 0.25 : 0) + sh * 0.3);
    // the jump scare: its face, right in yours
    if (this.scareObj) {
      const o = this.scareObj, t = (o.userData.t += dt), k = Math.min(1, t / 0.16);
      o.position.set((Math.random() - 0.5) * 0.05, -o.userData.face + (Math.random() - 0.5) * 0.04, -(2.2 - 1.5 * k * k));
      o.visible = t < 0.2 || Math.random() > 0.18;   // it flickers, like a bad bulb
      for (const u of o.userData.selfs) u.value = 0.55 + Math.random() * 0.35;
      o.userData.mixer.update(dt);
    }
    this.r.render(this.scene, this.camera);
  }
  // something lunges at you: its model, lit, rushing at the camera
  async scare(file) {
    const o = await this.make(file, 1.0, 0.7, 0xc89088); if (!o) return;
    const box = new THREE.Box3().setFromObject(o); o.userData.face = (box.max.y - box.min.y) * 0.72; o.userData.t = 0;
    this.camera.add(o); this.scareObj = o; this.act(o);
  }
}
