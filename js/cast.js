// Who lives in the hollow: the friends you free (each one gets you past one kind of obstacle) and the fifteen kinds
// of thing that hunt you. Models: Kenney (CC0) and Quaternius (CC0).

// map letter of the obstacle each friend handles; verb is what the note says when they do it
export const FRIENDS = [
  { id: 'rock', name: '阿岩', file: 'chars/character-a.glb', tile: 'r', obstacle: '落石', power: '擊碎落石（很大聲）', verb: '一拳擊碎了落石' },
  { id: 'flame', name: '小焰', file: 'chars/character-b.glb', tile: 'v', obstacle: '荊棘', power: '燒掉荊棘', verb: '把荊棘燒成了灰' },
  { id: 'iron', name: '鐵叔', file: 'chars/character-c.glb', tile: 'b', obstacle: '鐵柵', power: '扳開鐵柵', verb: '扳開了鐵柵' },
  { id: 'bell', name: '鈴姑', file: 'chars/character-d.glb', tile: 'q', obstacle: '符印', power: '無聲地解開符印', verb: '輕輕解開了符印' },
  { id: 'swift', name: '燕兒', file: 'chars/character-e.glb', tile: 'x', obstacle: '深淵', power: '帶你跳過深淵' },
  { id: 'fish', name: '阿漁', file: 'chars/character-f.glb', tile: 'w', obstacle: '深水', power: '帶你游過深水（會濺水）' },
];

// the things, in the order they first appear (two new kinds a floor)
export const MONSTERS = {
  M: { name: '沉睡巨人', file: 'quat/Giant.glb', h: 1.7, desc: '睡著時一動不動；聽見聲音就醒來追，追丟了又睡回去。' },
  W: { name: '屍鬼', file: 'grave/character-zombie.glb', h: 1.0, desc: '到處遊蕩，聽見什麼就追什麼。' },
  T: { name: '骷髏幽魂', file: 'quat/Ghost_Skull.glb', h: 0.75, float: 0.45, desc: '走得很慢卻從不停下，連屏息的腳步都聽得見。飄得過深淵和深水。' },
  H: { name: '盲眼獵犬', file: 'quat/Velociraptor.glb', h: 0.9, desc: '一聽見聲音就衝過去，然後循著你走過的氣味追。' },
  L: { name: '尖叫吸血鬼', file: 'grave/character-vampire.glb', h: 1.05, desc: '不會動。一聽見聲音就尖叫，叫醒附近所有東西。' },
  R: { name: '巡守骷髏', file: 'quat/Skeleton_Blocky.glb', h: 1.1, desc: '聾的。沿著走廊來回巡邏，看準時機再過。' },
  C: { name: '衝鋒惡魔', file: 'quat/Demon.glb', h: 1.15, desc: '蓄力之後朝聲音直衝；撞上牆會愣一下。' },
  A: { name: '水鬼', file: 'quat/Glub_Evolved.glb', h: 0.8, float: 0.1, desc: '只活在水裡，在水中快得嚇人。別在牠的水邊濺起水花。' },
  P: { name: '鬼火', file: 'quat/Ghost.glb', h: 0.7, float: 0.35, desc: '三個一群，很快，但只聽得見大聲響。' },
  X: { name: '垂吊者', file: 'quat/Armabee.glb', h: 0.8, desc: '掛在頭頂的黑暗裡；底下一有聲音就落下來。' },
  I: { name: '模仿者', file: 'grave/character-skeleton.glb', h: 1.0, desc: '會發出和你一模一樣的白色腳步聲。牠自己走路沒有聲音。' },
  G: { name: '潛伏觸手', file: 'quat/Squidle.glb', h: 0.8, float: 0.2, desc: '躲著不動。在牠身邊發出任何聲音，牠就撲上來。' },
  Z: { name: '影子', file: 'quat/Ninja.glb', h: 1.0, tint: 0x222222, desc: '你安靜的時候，它就靠近。發出聲音，它就停下。' },
  B: { name: '母巢', file: 'quat/Mushroom_King.glb', h: 1.3, desc: '不會動；聽見聲音就放出一群小爬蟲。' },
  U: { name: '掘地者', file: 'quat/Yeti.glb', h: 1.4, desc: '穿牆而過，慢慢朝聲音挖過來。' },
  b: { name: '小爬蟲', file: 'quat/Mushnub.glb', h: 0.45, spawn: true },
};
export const INTRO = [['M', 'W'], ['T', 'H'], ['L', 'R'], ['C', 'A'], ['P', 'X'], ['I', 'G'], ['Z', 'B'], ['U']];
export const MONSTER_KEYS = 'MWTHLRCAPXIGZBU';
