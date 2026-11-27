// Who lives in the hollow: the friends you free (each one gets you past one kind of obstacle) and the fifteen kinds
// of thing that hunt you. Words come as { zh, en } pairs (i18n.js). Models: Kenney (CC0) and Quaternius (CC0).

// map letter of the obstacle each friend handles; verb is what the note says when they do it
export const FRIENDS = [
  { id: 'rock', file: 'chars/character-a.glb', tile: 'r', name: { zh: '阿岩', en: 'Rocky' }, obstacle: { zh: '落石', en: 'Rubble' },
    power: { zh: '擊碎落石（很大聲）', en: 'smash rubble (loudly)' }, verb: { zh: '一拳擊碎了落石', en: 'smashes the rubble with one blow' } },
  { id: 'flame', file: 'chars/character-b.glb', tile: 'v', name: { zh: '小焰', en: 'Ember' }, obstacle: { zh: '荊棘', en: 'Thorns' },
    power: { zh: '燒掉荊棘', en: 'burn away thorns' }, verb: { zh: '把荊棘燒成了灰', en: 'burns the thorns to ash' } },
  { id: 'iron', file: 'chars/character-c.glb', tile: 'b', name: { zh: '鐵叔', en: 'Uncle Iron' }, obstacle: { zh: '鐵柵', en: 'Iron bars' },
    power: { zh: '扳開鐵柵', en: 'bend iron bars apart' }, verb: { zh: '扳開了鐵柵', en: 'bends the bars apart' } },
  { id: 'bell', file: 'chars/character-d.glb', tile: 'q', name: { zh: '鈴姑', en: 'Sister Bell' }, obstacle: { zh: '符印', en: 'A seal' },
    power: { zh: '無聲地解開符印', en: 'lift seals without a sound' }, verb: { zh: '輕輕解開了符印', en: 'quietly lifts the seal' } },
  { id: 'swift', file: 'chars/character-e.glb', tile: 'x', name: { zh: '燕兒', en: 'Swallow' }, obstacle: { zh: '深淵', en: 'A chasm' },
    power: { zh: '帶你跳過深淵', en: 'carry you over chasms' } },
  { id: 'fish', file: 'chars/character-f.glb', tile: 'w', name: { zh: '阿漁', en: 'Fisher' }, obstacle: { zh: '深水', en: 'Deep water' },
    power: { zh: '帶你游過深水（會濺水）', en: 'swim you through deep water (splashing)' } },
];

// the things, in the order they first appear (two new kinds a floor). glow: how much it shows in the dark on its own
// (the slow ones you can watch coming); the fast ones each have a weakness, told in their description
export const MONSTERS = {
  M: { file: 'quat/Giant.glb', h: 1.7, glow: 0.22, name: { zh: '沉睡巨人', en: 'Sleeping Giant' },
    desc: { zh: '慢。睡著時一動不動，聽見聲音就醒來追。牠微微發光，遠遠就看得到。', en: 'Slow. Still while it sleeps; wakes to hunt what it hears. It glows faintly: you can see it coming.' } },
  W: { file: 'grave/character-zombie.glb', h: 1.0, glow: 0.12, name: { zh: '屍鬼', en: 'Ghoul' },
    desc: { zh: '慢。到處遊蕩，聽見什麼就追什麼。', en: 'Slow. Wanders about, and shuffles after whatever it hears.' } },
  K: { file: 'grave/character-ghost.glb', h: 1.05, glow: 0.5, lantern: true, name: { zh: '提燈人', en: 'Lantern Bearer' },
    desc: { zh: '慢慢提著燈走。牠看得見——被燈光照到，牠會叫來附近所有東西。', en: 'Walks slowly with a lantern. It can see: step into its light and it calls everything near.' } },
  H: { file: 'quat/Velociraptor.glb', h: 0.9, name: { zh: '盲眼獵犬', en: 'Blind Hound' },
    desc: { zh: '非常快，循著氣味追你。弱點：不肯下水，也上不了高處；丟出的石子會讓牠分心很久。', en: 'Very fast, and follows your scent. Weakness: it will not enter water or climb, and a thrown stone distracts it for long.' } },
  T: { file: 'quat/Ghost_Skull.glb', h: 0.75, float: 0.45, name: { zh: '骷髏幽魂', en: 'Skull Wraith' },
    desc: { zh: '很慢，但從不停下，連屏息的腳步都聽得見。會飄，高處和深淵都擋不住牠。', en: 'Very slow, but never stops, and hears even held-breath steps. It floats: ledges and chasms do not stop it.' } },
  R: { file: 'quat/Skeleton_Blocky.glb', h: 1.1, glow: 0.3, name: { zh: '巡守骷髏', en: 'Warden' },
    desc: { zh: '聾的，發著光沿走廊來回巡邏。看準時機再過。', en: 'Deaf; walks its corridor back and forth, glowing. Time your way past.' } },
  L: { file: 'grave/character-vampire.glb', h: 1.05, name: { zh: '尖叫吸血鬼', en: 'Screamer' },
    desc: { zh: '不會動。一聽見聲音就尖叫，叫醒附近所有東西。', en: 'Never moves. When it hears you, it screams, and wakes everything near.' } },
  A: { file: 'quat/Glub_Evolved.glb', h: 0.8, float: 0.1, name: { zh: '水鬼', en: 'Drowned' },
    desc: { zh: '只活在水裡。別在牠的水邊濺起水花。', en: 'Lives only in water. Do not splash near it.' } },
  C: { file: 'quat/Demon.glb', h: 1.15, name: { zh: '衝鋒惡魔', en: 'Charger' },
    desc: { zh: '蓄力後朝聲音猛衝，快得嚇人。弱點：撞上牆會頭昏三秒，那時牠會發光、碰不了你。', en: 'Winds up, then rushes at the sound, terribly fast. Weakness: hitting a wall dazes it for three seconds - it glows and cannot hurt you.' } },
  X: { file: 'quat/Armabee.glb', h: 0.8, name: { zh: '垂吊者', en: 'Dropper' },
    desc: { zh: '掛在頭頂，底下一有聲音就落下來，落地後很快。弱點：落地時會翻倒兩秒，跳起來踩牠就能打倒牠。', en: 'Hangs overhead and drops on any sound beneath; fast once down. Weakness: it lands on its back for two seconds - jump on it to crush it.' } },
  P: { file: 'quat/Ghost.glb', h: 0.7, float: 0.35, name: { zh: '鬼火', en: 'Wisps' },
    desc: { zh: '成群，很快，只聽得見大聲響。弱點：在附近拍手，牠們就會散掉。', en: 'In packs, quick, hearing only loud noise. Weakness: clap close by and they burst apart.' } },
  G: { file: 'quat/Squidle.glb', h: 0.8, float: 0.2, name: { zh: '潛伏觸手', en: 'Lurker' },
    desc: { zh: '躲著不動。在牠身邊發出任何聲音，牠就撲上來。', en: 'Lies in wait. Make any sound beside it and it lunges.' } },
  I: { file: 'grave/character-skeleton.glb', h: 1.0, name: { zh: '模仿者', en: 'Mimic' },
    desc: { zh: '會發出和你一模一樣的白色腳步聲。牠自己走路沒有聲音。', en: 'Makes white footsteps just like yours. Its own steps make no sound.' } },
  B: { file: 'quat/Mushroom_King.glb', h: 1.3, glow: 0.25, name: { zh: '母巢', en: 'Brood' },
    desc: { zh: '不會動；聽見聲音就放出小爬蟲。爬蟲很快，但跳起來踩得死，掉進水裡也會淹死。', en: 'Never moves; lets loose crawlers at what it hears. Crawlers are fast, but a jump crushes them and water drowns them.' } },
  Z: { file: 'quat/Ninja.glb', h: 1.0, tint: 0x222222, name: { zh: '影子', en: 'Shade' },
    desc: { zh: '你安靜的時候，它就慢慢靠近。發出聲音，它就停下。', en: 'While you are quiet, it creeps closer. Make a sound and it stops.' } },
  U: { file: 'quat/Yeti.glb', h: 1.4, glow: 0.2, name: { zh: '掘地者', en: 'Burrower' },
    desc: { zh: '非常慢，但穿牆而過，朝聲音挖過來。', en: 'Very slow, but digs through the walls towards sound.' } },
  b: { file: 'quat/Mushnub.glb', h: 0.45, spawn: true, name: { zh: '小爬蟲', en: 'Crawler' } },
};
export const INTRO = [['M', 'W'], ['K', 'H'], ['T', 'R'], ['L', 'A'], ['C', 'X'], ['P', 'G'], ['I', 'B'], ['Z', 'U']];
export const MONSTER_KEYS = 'MWKHTRLACXPGIBZU';
