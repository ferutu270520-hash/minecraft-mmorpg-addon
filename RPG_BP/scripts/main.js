import { world, system, EntityDamageCause, ItemStack, EquipmentSlot, DisplaySlotId, ObjectiveSortOrder, BlockPermutation } from "@minecraft/server";
import * as MC from "@minecraft/server"; // 環境によって無いかもしれない機能は MC.〇〇 で安全に使う
import { ActionFormData, ModalFormData, FormCancelationReason } from "@minecraft/server-ui";

// =====================================================================
//  設定
// =====================================================================
const T = {
  BOOK: "rpg:status_book",
  KEY: "rpg:boss_key",
  DKEY: "rpg:dungeon_key",
  KNIGHT: "rpg:dark_knight",
  BOSS: "rpg:shadow_lord",
  NPC: "rpg:quest_master",
  SLIME: "rpg:slime",
  KING: "rpg:king_slime",
  MAGE: "rpg:skeleton_mage",
  INFERNO: "rpg:inferno_lord",
  VOID: "rpg:void_warden",
  EGG: "rpg:pet_egg",
  HPBAR: "rpg:hp_bar",
  CHEST: "rpg:treasure_chest",
  MIMIC: "rpg:mimic",
  WHISTLE: "rpg:mount_whistle",
};
const REBIRTH_STAT = 3;      // 転生1回ごとの全ステータス+
const REBIRTH_XP = 0.1;      // 転生1回ごとの経験値+10%
const MOUNT_MAX = 5;

// ライフスキル
const LIFE = {
  mine: { name: "採掘", desc: "鉱石を掘ると成長。ドロップ2倍＆宝石が見つかることも" },
  farm: { name: "農業", desc: "実った作物を収穫すると成長。収穫2倍＆金の作物が見つかることも" },
  fish: { name: "釣り", desc: "魚を釣ると成長。釣果2倍＆お宝が釣れることも" },
};
const ORES = {
  "minecraft:coal_ore": 2, "minecraft:deepslate_coal_ore": 2, "minecraft:copper_ore": 2, "minecraft:deepslate_copper_ore": 2,
  "minecraft:iron_ore": 4, "minecraft:deepslate_iron_ore": 4, "minecraft:gold_ore": 6, "minecraft:deepslate_gold_ore": 6,
  "minecraft:redstone_ore": 4, "minecraft:deepslate_redstone_ore": 4, "minecraft:lit_redstone_ore": 4, "minecraft:lit_deepslate_redstone_ore": 4,
  "minecraft:lapis_ore": 5, "minecraft:deepslate_lapis_ore": 5, "minecraft:diamond_ore": 12, "minecraft:deepslate_diamond_ore": 12,
  "minecraft:emerald_ore": 12, "minecraft:deepslate_emerald_ore": 12, "minecraft:nether_gold_ore": 4, "minecraft:quartz_ore": 3,
  "minecraft:ancient_debris": 20,
};
const ORE_DROP = {
  coal: "minecraft:coal", copper: "minecraft:raw_copper", iron: "minecraft:raw_iron", gold: "minecraft:raw_gold", redstone: "minecraft:redstone",
  lapis: "minecraft:lapis_lazuli", diamond: "minecraft:diamond", emerald: "minecraft:emerald", quartz: "minecraft:quartz", nether_gold: "minecraft:gold_nugget",
};
const CROPS = {
  "minecraft:wheat": ["growth", 7, "minecraft:wheat"], "minecraft:carrots": ["growth", 7, "minecraft:carrot"],
  "minecraft:potatoes": ["growth", 7, "minecraft:potato"], "minecraft:beetroot": ["growth", 7, "minecraft:beetroot"],
  "minecraft:nether_wart": ["age", 3, "minecraft:nether_wart"], "minecraft:melon_block": [null, 0, "minecraft:melon_slice"],
  "minecraft:pumpkin": [null, 0, "minecraft:pumpkin"], "minecraft:sweet_berry_bush": ["growth", 3, "minecraft:sweet_berries"],
};
const FISH = ["minecraft:cod", "minecraft:salmon", "minecraft:tropical_fish", "minecraft:pufferfish"];

// ユニーク武器（ボスからまれにドロップ）
const UNIQUE = {
  "rpg:demon_blade":   { name: "§6魔王の大剣",   from: "rpg:shadow_lord",  chance: 0.15, stats: { str: 8, vit: 4 },  effect: "攻撃時15%で闇の爆発（追加ダメージ）" },
  "rpg:slime_scepter": { name: "§6スライムの王笏", from: "rpg:king_slime",  chance: 0.25, stats: { int: 5, vit: 3 },  effect: "使うと周りの敵をネバネバにして鈍足＋ダメージ" },
  "rpg:inferno_staff": { name: "§6炎獄の杖",     from: "rpg:inferno_lord", chance: 0.2,  stats: { int: 10, agi: 3 }, effect: "使うと炎の弾を撃つ（MP3）／攻撃した敵を燃やす" },
  "rpg:void_blade":    { name: "§6虚空の刃",     from: "rpg:void_warden",  chance: 0.2,  stats: { str: 10, agi: 6 }, effect: "攻撃した敵を衰弱させる（ウィザー）" },
  // v2.14 職業専用（レイド「深淵の覇王」から、自分の職業の物が出る）
  "rpg:holy_sword":    { name: "§6聖剣グランセイバー", cls: "warrior", from: null, chance: 0, stats: { str: 12, vit: 8 }, effect: "剣士専用：攻撃時20%で聖光（周りの敵に追加ダメージ＋HP回復）" },
  "rpg:astral_staff":  { name: "§6星霜の杖",     cls: "mage",    from: null, chance: 0, stats: { int: 16, agi: 2 }, effect: "魔法使い専用：攻撃すると近くの敵2体に雷が連鎖する" },
  "rpg:gale_bow":      { name: "§6疾風の弓",     cls: "archer",  from: null, chance: 0, stats: { agi: 12, str: 6 }, effect: "弓使い専用：右クリックで矢を5本撃つ／持っている間、矢のダメージ+20%" },
  "rpg:saint_rod":     { name: "§6聖女の錫杖",   cls: "priest",  from: null, chance: 0, stats: { int: 12, vit: 8 }, effect: "僧侶専用：攻撃すると近くの仲間のHPを回復する" },
  "rpg:shadow_dagger": { name: "§6影縫いの短剣", cls: "thief",   from: null, chance: 0, stats: { agi: 14, str: 4 }, effect: "盗賊専用：背後からの攻撃ダメージ+60%・攻撃した敵を鈍足にする" },
};
// チュートリアル
const TUTORIAL = [
  { text: "ステータスの書を使ってメニューを開こう", done: (p) => get(p, "tut_open") >= 1 },
  { text: "メニューの「ステータス」でポイントを振ろう", done: (p) => STAT_KEYS.some((k) => get(p, k) > 0) },
  { text: "ファイアボールの巻物を手に持って使ってみよう", done: (p) => get(p, "tut_skill") >= 1 },
  { text: "遺跡の中央のポータルからダンジョンに入って、モンスターを3体倒そう", done: (p) => get(p, "kills") >= 3 },
  { text: "レベル3になって、メニューの「職業」を選ぼう", done: (p) => clsIndex(p) >= 0 },
  { text: "ギルド受付（NPC）に話しかけよう", done: (p) => get(p, "tut_guild") >= 1 },
  { text: "ギルド受付でクエストかストーリーを始めよう", done: (p) => get(p, "quest", -1) >= 0 || get(p, "sstarted") >= 1 || get(p, "story") > 0 },
];
// 季節イベント（日本時間の月）
const SEASONS = {
  12: ["冬祭り", "宝箱が出やすい＆ログインボーナス+100G"], 1: ["冬祭り", "宝箱が出やすい＆ログインボーナス+100G"],
  3: ["春祭り", "経験値+10%"], 4: ["春祭り", "経験値+10%"],
  7: ["夏祭り", "お金+20%"], 8: ["夏祭り", "お金+20%"],
  10: ["ハロウィン", "敵がお菓子（パンプキンパイ）を落とす"],
};
const STASH_MAX = 27;

// v1.7
Object.assign(T, { INN: "rpg:innkeeper", FORTUNE: "rpg:fortune_teller", VQUEST: "rpg:villager_quest", WARP: "rpg:warp_stone" });
// 装備のセット効果（そのボス・敵が落とす装備に付くことがある）
const SETS = {
  knight:  { name: "闇の騎士", from: ["rpg:dark_knight", "rpg:shadow_lord"], b2: { str: 4, vit: 4 }, b4: { str: 10 }, desc4: "攻撃したダメージの5%でHP回復" },
  slime:   { name: "スライム", from: ["rpg:slime", "rpg:king_slime"], b2: { vit: 6 }, b4: { vit: 10 }, desc4: "HPが少しずつ回復" },
  inferno: { name: "炎獄",     from: ["rpg:inferno_lord", "minecraft:blaze"], b2: { int: 6 }, b4: { int: 12 }, desc4: "炎と溶岩が効かない" },
  void:    { name: "虚空",     from: ["rpg:void_warden", "rpg:skeleton_mage", "minecraft:enderman"], b2: { agi: 6 }, b4: { agi: 12 }, desc4: "移動速度がさらにアップ" },
  overlord: { name: "覇王",   from: ["rpg:abyss_overlord"], b2: { str: 5, int: 5, agi: 5 }, b4: { vit: 14 }, desc4: "最大HP+8・レイドの範囲攻撃のダメージ-25%" },
};
const SET_BY_NAME = Object.fromEntries(Object.entries(SETS).map(([k, s]) => [s.name, k]));
// 困っている村人のお願い
const SUBQUESTS = [
  { id: "minecraft:iron_ingot", n: 5, name: "鉄インゴット", gold: 150, xp: 120 },
  { id: "minecraft:wheat", n: 16, name: "小麦", gold: 80, xp: 80 },
  { id: "minecraft:bone", n: 8, name: "骨", gold: 90, xp: 90 },
  { id: "minecraft:string", n: 6, name: "糸", gold: 90, xp: 90 },
  { id: "minecraft:rotten_flesh", n: 12, name: "腐った肉", gold: 70, xp: 80 },
  { id: "minecraft:coal", n: 10, name: "石炭", gold: 80, xp: 80 },
  { id: "minecraft:slime_ball", n: 4, name: "スライムボール", gold: 120, xp: 110 },
  { id: "minecraft:leather", n: 5, name: "革", gold: 100, xp: 100 },
  { id: "minecraft:cooked_beef", n: 6, name: "ステーキ", gold: 110, xp: 100 },
  { id: "minecraft:gold_ingot", n: 3, name: "金インゴット", gold: 200, xp: 150 },
];
const FORTUNES = [
  ["大吉", "今日は経験値+20%！", { xp: 1.2 }],
  ["中吉", "今日はお金+20%！", { gold: 1.2 }],
  ["小吉", "今日は装備ドロップ率+20%！", { drop: 1.2 }],
  ["吉", "今日は経験値・お金+10%", { xp: 1.1, gold: 1.1 }],
  ["末吉", "ささやかな幸運…お守りに50G", { bonus: 50 }],
  ["凶", "今日は気をつけて…（でも明日はいいことあるかも）", {}],
];
const INN_COST = 30, FORTUNE_COST = 20, WARP_COST = 30;

// 管理者設定の初期値（管理者メニューで変更できます）
const DEFAULT_CFG = {
  xp: 100, gold: 100, drop: 100, enemy: 100, eventMin: 15,
  events: true, sidebar: true, hpbar: true, autoloot: true, personal: true, lite: false, noVanilla: true,
  hideHud: true, xpSync: true,
};
const BOSS_TYPES = ["rpg:shadow_lord", "rpg:king_slime", "rpg:inferno_lord", "rpg:void_warden", "rpg:abyss_overlord"];
// ボスの召喚アイテム： [召喚するボス, 使えるディメンション(nullならどこでも), 名前]
const SUMMON_ITEMS = {
  "rpg:boss_key":      ["rpg:shadow_lord", null, "影の魔王"],
  "rpg:slime_crown":   ["rpg:king_slime", null, "キングスライム"],
  "rpg:inferno_sigil": ["rpg:inferno_lord", "minecraft:nether", "炎獄の王"],
  "rpg:void_sigil":    ["rpg:void_warden", "minecraft:the_end", "虚空の番人"],
};
const BOSS_MIN_LV = { "rpg:shadow_lord": 15, "rpg:king_slime": 5, "rpg:inferno_lord": 30, "rpg:void_warden": 40 };
const BOSS_GEAR = { "rpg:abyss_overlord": [3, 0], "rpg:shadow_lord": [2, 0.3], "rpg:king_slime": [1, 0.3], "rpg:inferno_lord": [2, 0.45], "rpg:void_warden": [2, 0.6] }; // [最低レア度, 1段上がる確率]

const PETS = [
  { name: "スライムの相棒", type: "rpg:pet_slime", role: "攻撃型：敵にかみつく。レベルで攻撃力アップ" },
  { name: "光の精霊",       type: "rpg:pet_fairy", role: "回復型：5秒ごとに飼い主を回復" },
  { name: "小さなゴーレム", type: "rpg:pet_golem", role: "守り型：硬くて強い。飼い主に防御バフ" },
];
const PET_MAX_LV = 30;
// ペットの進化（Lv15・Lv30）と、進化すると使えるスキル
const PET_EVO_LV = [15, 30];
const PET_EVO = [
  { names: ["スライムの相棒", "ビッグスライム", "キングスライムJr."], skill: "ネバネバ爆弾", desc: "周りの敵にダメージを与えて動きを遅くする" },
  { names: ["光の精霊", "癒しの妖精", "聖なる大精霊"],             skill: "癒しの光",     desc: "飼い主と近くの仲間のHPを回復（第2進化で再生効果も）" },
  { names: ["小さなゴーレム", "鉄壁ゴーレム", "守護神ゴーレム"],   skill: "大地の咆哮",   desc: "周りの敵にダメージを与え、飼い主と仲間の防御を上げる" },
];
const PET_SKILL_CD = 20; // 秒
function petEvo(lv) { return lv >= PET_EVO_LV[1] ? 2 : lv >= PET_EVO_LV[0] ? 1 : 0; }
function petName(p) { const t = get(p, "pet_type", -1); return PET_EVO[t]?.names[petEvo(get(p, "pet_lv", 1))] ?? PETS[t]?.name ?? ""; }
function petSkill(p, e) {
  const t = get(p, "pet_type", -1), lv = get(p, "pet_lv", 1), evo = petEvo(lv);
  if (evo < 1) return;
  const dim = e.dimension, loc = e.location;
  if (t === 0 || t === 2) {
    const list = monstersAround(dim, loc, t === 0 ? 5 : 4);
    if (!list.length) return;
    const dmg = (t === 0 ? 4 + lv * 0.6 : 3 + lv * 0.4) * evo;
    for (const m of list) {
      try { m.applyDamage(dmg, { cause: EntityDamageCause.entityAttack, damagingEntity: e }); m.addEffect("slowness", 60, { amplifier: t === 0 ? 2 : 1 }); } catch (err) {}
    }
    if (t === 2) for (const m of partyNear(p, 10)) { try { m.addEffect("resistance", 120, { amplifier: evo - 1, showParticles: false }); } catch (err) {} }
    for (let i = 0; i < 10; i++) particle(dim, t === 0 ? "minecraft:villager_happy" : "minecraft:huge_explosion_emitter", { x: loc.x + Math.random() * 6 - 3, y: loc.y + 0.3, z: loc.z + Math.random() * 6 - 3 });
    sound(dim, t === 0 ? "mob.slime.big" : "mob.irongolem.hit", loc);
    notify(p, `§a${petName(p)}の「${PET_EVO[t].skill}」！ §f${list.length}体に命中`, 30);
  } else if (t === 1) {
    const party = partyNear(p, 8).filter((m) => { const h = m.getComponent("minecraft:health"); return h && h.currentValue < h.effectiveMax; });
    if (!party.length) return;
    for (const m of party) { healTarget(m, (3 + lv * 0.3) * evo); if (evo >= 2) { try { m.addEffect("regeneration", 100, { amplifier: 0 }); } catch (err) {} } }
    sound(dim, "random.orb", loc);
    notify(p, `§a${petName(p)}の「${PET_EVO[t].skill}」！ §f${party.length}人を回復`, 30);
  }
}

const RECIPES = [
  { name: "MP回復薬",   out: "rpg:mp_potion",    lv: 1, mats: [["minecraft:lapis_lazuli", 2, "ラピスラズリ"], ["minecraft:sugar", 1, "砂糖"]], desc: "MPを30回復" },
  { name: "HP回復薬",   out: "rpg:hp_potion",    lv: 1, mats: [["minecraft:apple", 1, "リンゴ"], ["minecraft:gold_nugget", 2, "金塊のかけら"]], desc: "HPを10回復" },
  { name: "力の料理",   out: "rpg:power_food",   lv: 3, mats: [["rpg:beast_horn", 1, "獣の角"], ["minecraft:bread", 2, "パン"]], desc: "3分間 攻撃力アップ" },
  { name: "守りの料理", out: "rpg:guard_food",   lv: 3, mats: [["minecraft:baked_potato", 3, "ベイクドポテト"], ["rpg:wolf_fang", 1, "狼の牙"]], desc: "3分間 防御力アップ" },
  { name: "疾風の秘薬", out: "rpg:swift_elixir", lv: 5, mats: [["minecraft:sugar", 3, "砂糖"], ["rpg:beast_horn", 1, "獣の角"]], desc: "3分間 移動速度アップ" },
  { name: "経験の秘薬", out: "rpg:xp_elixir",    lv: 8, mats: [["minecraft:emerald", 2, "エメラルド"], ["minecraft:lapis_lazuli", 4, "ラピスラズリ"]], desc: "経験値を大量に獲得" },
  // ↓生産エリアの素材を使う料理・薬（ライフスキルが高いほど効果が長い）
  { name: "具だくさんシチュー", out: "rpg:hearty_stew", lv: 2, life: ["farm", 3], mats: [["minecraft:carrot", 3, "ニンジン"], ["minecraft:potato", 3, "ジャガイモ"], ["minecraft:beetroot", 2, "ビートルート"]], desc: "HP12回復＋再生＋おなかいっぱい" },
  { name: "焼き魚定食",   out: "rpg:fish_meal",    lv: 2, life: ["fish", 3], mats: [["minecraft:cooked_cod", 2, "焼き鱈"], ["minecraft:wheat", 2, "小麦"]], desc: "再生＋水中呼吸＋おなかいっぱい" },
  { name: "狩人の弁当",   out: "rpg:hunter_bento", lv: 4, life: ["farm", 5], mats: [["minecraft:cooked_rabbit", 2, "焼き兎肉"], ["minecraft:bread", 1, "パン"]], desc: "攻撃力＋移動速度アップ" },
  { name: "鉱夫の強壮薬", out: "rpg:miner_tonic",  lv: 4, life: ["mine", 5], mats: [["minecraft:coal", 4, "石炭"], ["minecraft:redstone", 2, "レッドストーン"], ["minecraft:wheat", 1, "小麦"]], desc: "採掘速度アップ＋暗視" },
  { name: "上級HP回復薬", out: "rpg:hp_potion_hi", lv: 6, mats: [["rpg:hp_potion", 2, "HP回復薬"], ["rpg:spirit_dust", 1, "精霊の粉"]], desc: "HPを30回復" },
  { name: "上級MP回復薬", out: "rpg:mp_potion_hi", lv: 6, mats: [["rpg:mp_potion", 2, "MP回復薬"], ["rpg:spirit_dust", 1, "精霊の粉"]], desc: "MPを80回復" },
  { name: "耐火の霊薬",   out: "rpg:flame_ward",   lv: 10, mats: [["rpg:flame_core", 1, "炎のコア"], ["minecraft:potato", 4, "ジャガイモ"]], desc: "8分間 炎と溶岩が平気になる" },
  { name: "虚空の霊薬",   out: "rpg:void_tonic",   lv: 12, mats: [["rpg:void_shard", 1, "虚空の欠片"], ["minecraft:carrot", 4, "ニンジン"]], desc: "5分間 防御アップ＋ゆっくり落下" },
];
const CONSUMABLES = new Set(RECIPES.map((r) => r.out));

const GUILD_COST = 1000, GUILD_MAX = 20;
const ARENA_TIME = 180 * 20;
const MAX_LEVEL = 100;
const POINTS_PER_LEVEL = 3;
const PARTY_MAX = 4;
const CLASS_CHANGE_COST = 300;
const ADV_LEVEL = 20;
const ADV_COST = 500;
const SKILL_RESET_COST = 200;
const SKILL_MAX_RANK = 5;
const HOME_COOLDOWN = 60 * 20;
const MARKET_MAX = 40, MARKET_PER_PLAYER = 5, MARKET_FEE = 0.05;
const STATS = { str: "STR（攻撃力）", vit: "VIT（体力）", agi: "AGI（素早さ）", int: "INT（魔力）" };
const STAT_KEYS = Object.keys(STATS);


const XP_BY_TYPE = {
  [T.BOSS]: 300, [T.KNIGHT]: 40, "rpg:slime": 5, "rpg:king_slime": 150, "rpg:skeleton_mage": 14,
  "rpg:inferno_lord": 500, "rpg:void_warden": 800, "rpg:mimic": 60,
  "minecraft:zombie": 8, "minecraft:husk": 8, "minecraft:drowned": 8,
  "minecraft:skeleton": 8, "minecraft:stray": 8, "minecraft:bogged": 8,
  "minecraft:spider": 7, "minecraft:cave_spider": 7, "minecraft:creeper": 10,
  "minecraft:witch": 15, "minecraft:enderman": 15, "minecraft:blaze": 15,
};
const MOB_JP = {
  [T.KNIGHT]: "闇の騎士", [T.BOSS]: "影の魔王",
  "rpg:slime": "スライム", "rpg:king_slime": "キングスライム", "rpg:skeleton_mage": "スケルトン魔導士",
  "rpg:inferno_lord": "炎獄の王", "rpg:void_warden": "虚空の番人", "rpg:mimic": "ミミック", "rpg:abyss_overlord": "深淵の覇王",
  "minecraft:zombie": "ゾンビ", "minecraft:husk": "ハスク", "minecraft:drowned": "ドラウンド",
  "minecraft:skeleton": "スケルトン", "minecraft:stray": "ストレイ", "minecraft:bogged": "ボグド",
  "minecraft:spider": "クモ", "minecraft:cave_spider": "洞窟グモ", "minecraft:creeper": "クリーパー",
  "minecraft:witch": "ウィッチ", "minecraft:enderman": "エンダーマン", "minecraft:blaze": "ブレイズ",
  "minecraft:slime": "スライム", "minecraft:phantom": "ファントム", "minecraft:pillager": "ピリジャー",
  "minecraft:zombie_villager_v2": "村人ゾンビ", "minecraft:magma_cube": "マグマキューブ",
  "minecraft:vindicator": "ヴィンディケーター", "minecraft:evocation_illager": "エヴォーカー", "minecraft:wither_skeleton": "ウィザースケルトン",
  "minecraft:guardian": "ガーディアン", "minecraft:elder_guardian": "エルダーガーディアン", "minecraft:ghast": "ガスト", "minecraft:piglin_brute": "ピグリンブルート",
  "minecraft:hoglin": "ホグリン", "minecraft:zoglin": "ゾグリン", "minecraft:silverfish": "シルバーフィッシュ", "minecraft:endermite": "エンダーマイト",
  "minecraft:vex": "ヴェックス", "minecraft:ravager": "ラヴェジャー", "minecraft:shulker": "シュルカー", "minecraft:warden": "ウォーデン",
  "minecraft:breeze": "ブリーズ", "minecraft:bogged": "ボグド", "minecraft:creaking": "クリーキング", "minecraft:zombie_pigman": "ゾンビピグリン",
};

const CLASSES = [
  { key: "warrior", name: "剣士",     adv: "聖騎士",     main: "str", sub: "vit", skill: "brave",     ult: "holyblade",    desc: "近接ダメージ+20%・受けるダメージ-10%／STRとVITが伸びる",  advDesc: "近接ダメージ+35%・受けるダメージ-20%／STRとVITが大きく伸びる", adv2: "バーサーカー", ult2: "rampage", adv2Desc: "近接ダメージ+50%・受けるダメージ-5%／STRが大きく伸びる" },
  { key: "mage",    name: "魔法使い", adv: "大魔導士",   main: "int", sub: "int", skill: "meteor",    ult: "blizzard",     desc: "魔法ダメージ+30%・MP回復1.5倍／INTが大きく伸びる", advDesc: "魔法ダメージ+50%・MP回復2倍／INTがさらに伸びる", adv2: "精霊術師", ult2: "elemstorm", adv2Desc: "魔法ダメージ+40%・MP回復2.5倍／INTが大きく伸びる" },
  { key: "archer",  name: "弓使い",   adv: "レンジャー", main: "agi", sub: "str", skill: "arrowrain", ult: "snipe",        desc: "弓ダメージ+30%・会心ダメージ1.8倍／AGIとSTRが伸びる",    advDesc: "弓ダメージ+50%・会心ダメージ2倍／AGIとSTRが大きく伸びる", adv2: "魔弾の射手", ult2: "volley", adv2Desc: "弓ダメージ+45%・会心ダメージ2倍／AGIとSTRが大きく伸びる" },
  { key: "priest",  name: "僧侶",     adv: "司教",       main: "int", sub: "vit", skill: "sanctuary", ult: "resurrection", desc: "回復量+50%・自分と仲間を少しずつ回復／INTとVITが伸びる",        advDesc: "回復量+100%・回復の輪が強くなる／INTとVITが大きく伸びる", adv2: "ドルイド", ult2: "gaia", adv2Desc: "回復量+60%・回復の輪がとても強くなる／INTとVITが大きく伸びる" },
  { key: "thief",   name: "盗賊",     adv: "アサシン",   main: "agi", sub: "str", skill: "shadowstep", ult: "assassinate", desc: "会心率+10%・会心ダメージ1.8倍・獲得ゴールド+15%／AGIとSTRが伸びる", advDesc: "会心率+15%・会心ダメージ2倍・獲得ゴールド+25%／AGIとSTRが大きく伸びる", adv2: "怪盗", ult2: "phantom", adv2Desc: "会心率+12%・獲得ゴールド+40%・盗む確率アップ／AGIが大きく伸びる" },
];
// 職業のスコアボード番号（基本職は1〜、上位職は11〜。5つ目の職業を足しても重ならないように）
function clsScore(i, adv) { return i < 0 ? 0 : i + (adv ? 11 : 1); }

const SKILLS = {
  step:         { name: "ステップ",       item: "rpg:skill_step",         lv: 1,  mp: 6,  cd: 40,  desc: "向いている方向へすばやく移動" },
  fireball:     { name: "ファイアボール", item: "rpg:skill_fireball",     lv: 1,  mp: 8,  cd: 40,  desc: "視線の先の敵に炎の弾" },
  heal:         { name: "ヒール",         item: "rpg:skill_heal",         lv: 3,  mp: 12, cd: 160, desc: "自分と近くの仲間を回復" },
  whirlwind:    { name: "旋風斬り",       item: "rpg:skill_whirlwind",    lv: 5,  mp: 15, cd: 120, desc: "周りの敵をまとめて斬る" },
  thunder:      { name: "サンダー",       item: "rpg:skill_thunder",      lv: 10, mp: 30, cd: 300, desc: "遠くの敵に雷を落とす" },
  brave:        { name: "ブレイブハート", item: "rpg:skill_brave",        lv: 5,  mp: 20, cd: 600, cls: "warrior", desc: "10秒間 攻撃力と防御力アップ" },
  meteor:       { name: "メテオ",         item: "rpg:skill_meteor",       lv: 8,  mp: 35, cd: 400, cls: "mage",    desc: "隕石で範囲に大ダメージ" },
  arrowrain:    { name: "アローレイン",   item: "rpg:skill_arrowrain",    lv: 5,  mp: 25, cd: 300, cls: "archer",  desc: "矢の雨で範囲に連続ダメージ" },
  sanctuary:    { name: "サンクチュアリ", item: "rpg:skill_sanctuary",    lv: 5,  mp: 30, cd: 600, cls: "priest",  desc: "仲間全員を回復＋再生効果" },
  holyblade:    { name: "ホーリーブレード", item: "rpg:skill_holyblade",  lv: 20, mp: 40, cd: 400, cls: "warrior", adv: true, desc: "聖なる剣で周囲を斬り、自分も回復" },
  blizzard:     { name: "ブリザード",     item: "rpg:skill_blizzard",     lv: 20, mp: 45, cd: 500, cls: "mage",    adv: true, desc: "吹雪で範囲に連続ダメージ＋鈍足" },
  snipe:        { name: "スナイプ",       item: "rpg:skill_snipe",        lv: 20, mp: 35, cd: 300, cls: "archer",  adv: true, desc: "遠くの敵1体に超強力な一撃" },
  resurrection: { name: "リザレクション", item: "rpg:skill_resurrection", lv: 20, mp: 50, cd: 900, cls: "priest",  adv: true, desc: "仲間を全回復＋強力なバリア" },
  shadowstep:   { name: "影討ち",         item: "rpg:skill_shadowstep",   lv: 5,  mp: 20, cd: 240, cls: "thief",   desc: "見ている敵の背後に回りこんで斬りつけ、少しの間 姿を消す" },
  rampage:      { name: "狂戦士化",       item: "rpg:skill_rampage",      lv: 20, mp: 40, cd: 600, cls: "warrior", adv: true, path: 2, desc: "12秒間 力が増して近接ダメージ+30%、攻撃でHPを吸い取る" },
  elemstorm:    { name: "エレメンタルストーム", item: "rpg:skill_elemstorm", lv: 20, mp: 45, cd: 500, cls: "mage", adv: true, path: 2, desc: "炎・氷・雷の精霊が周りの敵を6回攻撃する" },
  volley:       { name: "魔弾連射",       item: "rpg:skill_volley",       lv: 20, mp: 35, cd: 300, cls: "archer",  adv: true, path: 2, desc: "見ている敵に魔弾を10連射する" },
  gaia:         { name: "大地の恵み",     item: "rpg:skill_gaia",         lv: 20, mp: 50, cd: 700, cls: "priest",  adv: true, path: 2, desc: "8秒間、仲間を回復し続け、周りの敵を鈍らせてダメージ" },
  phantom:      { name: "怪盗乱舞",       item: "rpg:skill_phantom",      lv: 20, mp: 40, cd: 500, cls: "thief",   adv: true, path: 2, desc: "近くの敵6体へ次々と飛び移って斬り、お金を盗む" },
  assassinate:  { name: "暗殺",           item: "rpg:skill_assassinate",  lv: 20, mp: 40, cd: 500, cls: "thief",   adv: true, desc: "敵1体に大ダメージ。弱った敵（ボス以外）はその場で倒す" },
};
// 職業ごとのパッシブ（いつでも自動で効く）
const PASSIVES = {
  warrior: ["不屈",     "HPが30%以下のとき近接ダメージ+50%（上位職は+80%）"],
  mage:    ["魔力循環", "スキル・武器スキルを使ったとき、15%の確率でMPを使わない（上位職は25%）"],
  archer:  ["狩人の目", "10ブロック以上離れた敵への弓ダメージ+25%（上位職は+40%）"],
  priest:  ["神の加護", "HPが20%以下になると、HPが半分まで回復する（5分に1回・上位職は3分に1回）"],
  thief:   ["早業",     "近接攻撃のとき8%の確率で、魔物からお金を盗む（上位職は12%・敵のレベルが高いほど多い）"],
};
function passiveText(key) { const v = PASSIVES[key]; return v ? `§dパッシブ「${v[0]}」§7: ${v[1]}` : ""; }
const priestCd = new Map();
function mageFree(p) { return clsKey(p) === "mage" && Math.random() < (isAdv(p) ? 0.25 : 0.15); }
const SKILL_BY_ITEM = Object.fromEntries(Object.entries(SKILLS).map(([k, s]) => [s.item, k]));

// クエスト（順番は変えない：受けているクエストを番号で保存しているため）。label の（ ）は出てくるダンジョン
const QUESTS = [
  { name: "ゴブリン退治",   targets: ["rpg:goblin", "rpg:goblin_archer"], label: "ゴブリン系（ゴブリンの巣）", count: 5, lv: 5, xp: 120, gold: 90 },
  { name: "狼の群れ",       targets: ["rpg:gray_wolf"], label: "グレイウルフ（草原の洞窟・ゴブリンの巣）", count: 5, lv: 1, xp: 60, gold: 50 },
  { name: "サソリ狩り",     targets: ["rpg:scorpion"], label: "大サソリ（古代の採石場）", count: 5, lv: 22, xp: 500, gold: 380 },
  { name: "闇の騎士討伐",   targets: [T.KNIGHT], label: "闇の騎士（亡者の墓所・魔王の城）", count: 3, lv: 17, xp: 420, gold: 320, gear: 2 },
  { name: "影の魔王を討て", targets: [T.BOSS], label: "影の魔王（魔王の城）", count: 1, lv: 28, xp: 1500, gold: 1200, gear: 3 },
  { name: "スライム退治",   targets: ["rpg:slime"], label: "スライム（草原の洞窟）", count: 8, lv: 1, xp: 50, gold: 40 },
  { name: "魔導士の脅威",   targets: ["rpg:skeleton_mage"], label: "スケルトン魔導士（亡者の墓所）", count: 4, lv: 17, xp: 420, gold: 320 },
  { name: "スライムの王",   targets: ["rpg:king_slime"], label: "キングスライム（草原の洞窟）", count: 1, lv: 1, xp: 200, gold: 150, gear: 1 },
  { name: "炎獄の王を討て", targets: ["rpg:inferno_lord"], label: "炎獄の王（炎獄の火山）", count: 1, lv: 44, xp: 3500, gold: 2500, gear: 3 },
  { name: "虚空の番人を討て", targets: ["rpg:void_warden"], label: "虚空の番人（虚空の神殿）", count: 1, lv: 54, xp: 5000, gold: 3500, gear: 3 },
  { name: "角ウサギ狩り",   targets: ["rpg:horn_rabbit"], label: "角ウサギ（草原の洞窟）", count: 8, lv: 1, xp: 50, gold: 40 },
  { name: "トレント伐採",   targets: ["rpg:treant"], label: "トレント（迷いの森の祠）", count: 5, lv: 11, xp: 260, gold: 200 },
  { name: "岩ゴーレム討伐", targets: ["rpg:rock_golem"], label: "岩ゴーレム（古代の採石場）", count: 4, lv: 22, xp: 520, gold: 400 },
  { name: "オーク討伐",     targets: ["rpg:orc"], label: "オーク（魔王の城）", count: 6, lv: 28, xp: 800, gold: 600 },
  { name: "リッチを祓え",   targets: ["rpg:lich"], label: "リッチ（死者の聖堂）", count: 3, lv: 36, xp: 1200, gold: 900 },
  { name: "炎のインプ退治", targets: ["rpg:flame_imp"], label: "炎のインプ（炎獄の火山）", count: 8, lv: 44, xp: 1800, gold: 1300 },
  { name: "虚空の歩き手",   targets: ["rpg:void_walker"], label: "虚空の歩き手（虚空の神殿）", count: 3, lv: 54, xp: 2500, gold: 1800 },
  { name: "ゴブリンの巣の主", targets: ["rpg:giant_boar"], label: "ギガントボア（ゴブリンの巣）", count: 1, lv: 5, xp: 400, gold: 300, gear: 1 },
  { name: "森の主",         targets: ["rpg:elder_treant"], label: "エルダートレント（迷いの森の祠）", count: 1, lv: 11, xp: 800, gold: 600, gear: 2 },
  { name: "採石場の主",     targets: ["rpg:ancient_golem"], label: "エンシェントゴーレム（古代の採石場）", count: 1, lv: 22, xp: 1300, gold: 1000, gear: 2 },
  { name: "聖堂の主",       targets: ["rpg:death_knight"], label: "デスナイト（死者の聖堂）", count: 1, lv: 36, xp: 2600, gold: 2000, gear: 3 },
];

const DAILY_POOL = [
  { text: "ゴブリン系を10体倒す",     type: "kill", targets: ["rpg:goblin", "rpg:goblin_archer"], n: 10, gold: 80,  xp: 100 },
  { text: "グレイウルフを8体倒す",    type: "kill", targets: ["rpg:gray_wolf"], n: 8, gold: 80, xp: 100 },
  { text: "角ウサギを8体倒す",        type: "kill", targets: ["rpg:horn_rabbit"], n: 8, gold: 70,  xp: 90 },
  { text: "ダンジョンを2回踏破する",  type: "dungeon", n: 2, gold: 300, xp: 450 },
  { text: "闇の騎士を3体倒す",        type: "kill", targets: [T.KNIGHT], n: 3, gold: 150, xp: 200 },
  { text: "モンスターを30体倒す",     type: "anykill", n: 30, gold: 120, xp: 150 },
  { text: "スキルを15回使う",         type: "skill", n: 15, gold: 80,  xp: 100 },
  { text: "ダンジョンを1回踏破",     type: "dungeon", n: 1, gold: 200, xp: 300 },
  { text: "装備強化に1回挑戦する",    type: "enhance", n: 1, gold: 60,  xp: 80 },
  { text: "スライムを10体倒す",       type: "kill", targets: ["rpg:slime"], n: 10, gold: 70, xp: 90 },
  { text: "アイテムを3回生産する",    type: "craft", n: 3, gold: 80,  xp: 100 },
  { text: "PvPアリーナで1回戦う",     type: "pvp", n: 1, gold: 100, xp: 120 },
  { text: "遺跡の納品依頼を1回こなす",  type: "deliver", n: 1, gold: 100, xp: 120 },
  { text: "トレントか岩ゴーレムを5体倒す", type: "kill", targets: ["rpg:treant", "rpg:rock_golem"], n: 5, gold: 110, xp: 140 },
];

const STORY = [
  { title: "第1章 旅立ち",
    intro: ["§fようこそ、冒険者さん。\nわたしはギルドの受付です。", "§f遺跡の中央にあるポータルの先に、\nいくつものダンジョンが眠っています。\nその奥から、魔物があふれ出しそうなのです…", "§fまずは腕を磨いてください。\n§e目標：レベル3になる"],
    goal: { type: "level", n: 3 }, goalText: "レベル3になる",
    outro: ["§fもうレベル3に！\n頼もしいですね。"], reward: { gold: 100, xp: 0 } },
  { title: "第2章 闇の兆し",
    intro: ["§fポータルの先の「草原の洞窟」で、\nスライムの王が暴れているそうです。", "§f中央のポータルに立って洞窟を選び、\n退治してきてください。\n§e目標：キングスライムを倒す"],
    goal: { type: "kill", target: T.KING, n: 1 }, goalText: "草原の洞窟のキングスライムを倒す（遺跡のポータルから）",
    outro: ["§f王冠に紫の紋章が…\nこれは「影の魔王」の印です！", "§f魔物たちは何者かに操られているようですね。"], reward: { gold: 150, xp: 150 } },
  { title: "第3章 職業の誓い",
    intro: ["§f魔王に挑むには、\n自分の戦い方を決めなくてはなりません。", "§fメニューの「職業」から道を選び、\n鍛えてください。\n§e目標：職業を選んでレベル8になる"],
    goal: { type: "class", n: 8 }, goalText: "職業を選んでレベル8になる",
    outro: ["§f見違えるようです。\nその力、本物ですね。"], reward: { gold: 200, xp: 200, gear: 1 } },
  { title: "第4章 試練の門",
    intro: ["§f魔王の居場所は、\nダンジョンの奥に眠る古い地図に\n記されていると聞きます。", "§fポータルからダンジョンに挑み、\n踏破してください。\n§e目標：ダンジョン（どれでも）を踏破"],
    goal: { type: "dungeon" }, goalText: "ダンジョンを踏破する（遺跡のポータルから）",
    outro: ["§f地図に描かれていたのは…\nポータルの先にある「魔王の城」！", "§f力をつけたら、決戦の時です。"], reward: { gold: 300, xp: 400, gear: 2 } },
  { title: "最終章 影の魔王",
    intro: ["§fポータルから「魔王の城」（Lv30〜）へ向かい、\n影の魔王を討ち果たしてください。", "§f仲間と力を合わせて…\nどうかご無事で。\n§e目標：影の魔王を倒す"],
    goal: { type: "kill", target: T.BOSS, n: 1 }, goalText: "魔王の城の影の魔王を倒す（Lv30〜）",
    outro: ["§fやりました…！\n魔王は倒れ、世界に光が戻りました。", "§fあなたこそ真の§6「勇者」§fです。\n本当にありがとう！"],
    reward: { gold: 1000, xp: 1500, gear: 3, title: "勇者" } },
  // ---- 第2部：星喰いの王（v2.8で追加）----
  { title: "第6章 燃える空",
    intro: ["§f勇者さま、大変です！\n魔王を倒してから、夜空の星が\nひとつ、またひとつと消えているのです。", "§f星を食らう何者かが、\n「炎獄の火山」の奥で力をたくわえているとか。", "§fまずは火山の番兵、\n獄炎の騎士を倒して様子を探ってください。\n§e目標：獄炎の騎士を5体倒す"],
    goal: { type: "kill", target: "rpg:hell_knight", n: 5 }, goalText: "炎獄の火山で獄炎の騎士を5体倒す（Lv46〜）",
    outro: ["§f騎士たちは「炎獄の主」に\n仕えていたようですね。", "§f主は火山のいちばん奥に\nいるはずです。"],
    reward: { gold: 600, xp: 1000, gear: 2 } },
  { title: "第7章 炎獄の主",
    intro: ["§f炎獄の火山の最奥で、\n炎獄の主を討ってください。", "§f主は、消えた星の光を\n体に宿していると聞きます…\n§e目標：炎獄の主を倒す"],
    goal: { type: "kill", target: T.INFERNO, n: 1 }, goalText: "炎獄の火山の炎獄の主を倒す",
    outro: ["§f主が残した炎の欠片が\nポータルの先、「虚空の神殿」を\n指し示しています…"],
    reward: { gold: 800, xp: 1500, gear: 2 } },
  { title: "第8章 天への塔",
    intro: ["§f虚空の神殿に挑む前に、\n力を極めなくてはなりません。", "§f天までのびる「試練の塔」。\nその15階に、古い星の地図が\n眠っているそうです。\n§e目標：試練の塔で15階までのぼる"],
    goal: { type: "tower", n: 15 }, goalText: "試練の塔で15階までのぼる（遺跡のポータルから）",
    outro: ["§f星の地図によると…\n星喰いの王を守る「虚空の番人」を\n先に倒さなくてはならないようです。"],
    reward: { gold: 1000, xp: 2000, acc: 2 } },
  { title: "第9章 虚空の番人",
    intro: ["§fポータルから「虚空の神殿」（Lv56〜）へ向かい、\n虚空の番人を倒してください。", "§f番人が倒れれば、\n星喰いの王への道が開くはずです。\n§e目標：虚空の番人を倒す"],
    goal: { type: "kill", target: T.VOID, n: 1 }, goalText: "虚空の神殿の虚空の番人を倒す",
    outro: ["§f番人の奥から、\nおそろしい気配が近づいてきます…", "§fついに最後の戦いです。\n準備ができたら、話しかけてください。"],
    reward: { gold: 1200, xp: 2500, gear: 3 } },
  { title: "終章 星喰いの王",
    intro: ["§f番人の倒れた神殿の奥に、\n星喰いの王の待つ決戦の間が開きました。", "§f仲間を集め、万全の準備で\n挑んでください。§c（Lv45以上がおすすめ）\n§e目標：星喰いの王を倒す"],
    goal: { type: "final" }, goalText: "星喰いの王を倒す（ストーリー画面から決戦の間へ）",
    outro: ["§f…星が、ひとつずつ\n夜空に戻っていきます。", "§fあなたは世界だけでなく、\n空までも救ったのですね。", "§f§6「星を救いし者」§f…\nその名は、永遠に語りつがれるでしょう。"],
    reward: { gold: 3000, xp: 5000, gear: 3, acc: 3, title: "星を救いし者" } },
];
const MAIN_STORY_LEN = 5; // 第1部（影の魔王）の章の数
const FINAL_LV = 70;

// 実績（達成すると称号がもらえる）。並び順を変えないこと（保存データと対応）
const ACH = [
  { name: "初めの一歩",   desc: "レベル5になる",              title: "駆け出し",   check: (p) => get(p, "level", 1) >= 5 },
  { name: "一人前",       desc: "レベル20になる",             title: "ベテラン",   check: (p) => get(p, "level", 1) >= 20 },
  { name: "英雄の器",     desc: "レベル50になる",             title: "英雄",       check: (p) => get(p, "level", 1) >= 50 },
  { name: "討伐者",       desc: "モンスターを100体倒す",      title: "ハンター",   check: (p) => get(p, "kills") >= 100 },
  { name: "殲滅者",       desc: "モンスターを1000体倒す",     title: "殲滅者",     check: (p) => get(p, "kills") >= 1000 },
  { name: "騎士狩り",     desc: "闇の騎士を30体倒す",         title: "騎士狩り",   check: (p) => get(p, "k_knight") >= 30 },
  { name: "魔王殺し",     desc: "影の魔王を倒す",             title: "魔王殺し",   check: (p) => get(p, "k_boss") >= 1 },
  { name: "迷宮探索者",   desc: "ダンジョンを1回クリア",      title: "探索者",     check: (p) => get(p, "clears") >= 1 },
  { name: "迷宮の覇者",   desc: "ダンジョンを10回クリア",     title: "迷宮の覇者", check: (p) => get(p, "clears") >= 10 },
  { name: "名匠",         desc: "装備を+10まで強化する",      title: "名匠",       check: (p) => get(p, "f_enh10") >= 1 },
  { name: "大富豪",       desc: "10000Gを持つ",               title: "大富豪",     check: (p) => getGold(p) >= 10000 },
  { name: "覚醒",         desc: "上位職になる",               title: "覚醒者",     check: (p) => get(p, "adv") >= 1 },
  { name: "真の勇者",     desc: "ストーリー第1部（影の魔王）をクリア", title: "勇者", check: (p) => get(p, "story") >= MAIN_STORY_LEN },
  { name: "皆勤賞",       desc: "7日連続でログイン",          title: "皆勤賞",     check: (p) => get(p, "streak") >= 7 },
  { name: "商人",         desc: "取引所で品物を売る",         title: "商人",       check: (p) => get(p, "f_sold") >= 1 },
  { name: "仲間と共に",   desc: "パーティを組む",             title: "仲間思い",   check: (p) => get(p, "f_party") >= 1 },
  { name: "討伐隊",       desc: "レイド「深淵の覇王」をクリア", title: "討伐隊",   check: (p) => get(p, "f_wb") >= 1 || get(p, "raid_clears") >= 1 },
  { name: "日課の達人",   desc: "デイリーを全部達成する",     title: "努力家",     check: (p) => get(p, "f_dailyall") >= 1 },
  { name: "スライムの王を倒す", desc: "キングスライムを倒す",  title: "スライムハンター", check: (p) => get(p, "k_king") >= 1 },
  { name: "炎獄の征服者", desc: "炎獄の王を倒す",             title: "炎獄の征服者", check: (p) => get(p, "k_inferno") >= 1 },
  { name: "虚空の覇者",   desc: "虚空の番人を倒す",           title: "虚空の覇者", check: (p) => get(p, "k_void") >= 1 },
  { name: "テイマー",     desc: "ペットをLv10にする",         title: "テイマー",   check: (p) => get(p, "pet_lv") >= 10 },
  { name: "職人",         desc: "アイテムを50回生産する",     title: "職人",       check: (p) => get(p, "crafts") >= 50 },
  { name: "ギルドの一員", desc: "ギルドに入る",               title: "ギルド員",   check: (p) => !!guildOf(p) },
  { name: "闘士",         desc: "PvPアリーナで10勝する",      title: "闘士",       check: (p) => get(p, "pvp_w") >= 10 },
  { name: "チャンピオン", desc: "PvPレート1200に到達",        title: "チャンピオン", check: (p) => get(p, "pvp", 1000) >= 1200 },
  { name: "転生者",       desc: "1回転生する",                title: "転生者",     check: (p) => get(p, "reb") >= 1 },
  { name: "輪廻の果て",   desc: "5回転生する",                title: "輪廻の王",   check: (p) => get(p, "reb") >= 5 },
  { name: "ライフマスター", desc: "ライフスキルのどれかをLv20に", title: "達人",     check: (p) => Object.keys(LIFE).some((k) => get(p, `life_${k}_lv`, 1) >= 20) },
  { name: "宝探し",       desc: "宝箱を10個開ける",           title: "トレジャーハンター", check: (p) => get(p, "chests") >= 10 },
  { name: "騎手",         desc: "マウントを最大まで強化",     title: "騎士",       check: (p) => get(p, "mount_lv", 1) >= MOUNT_MAX },
  { name: "深淵踏破",     desc: "深淵の回廊をクリア",         title: "深淵の踏破者", check: (p) => get(p, "k_abyss") >= 1 },
  { name: "ユニーク所持", desc: "ユニーク武器を手に入れる",   title: "選ばれし者", check: (p) => get(p, "f_unique") >= 1 },
  { name: "精鋭狩り",     desc: "ダンジョンの精鋭を10体倒す", title: "精鋭狩り",   check: (p) => get(p, "k_elite") >= 10 },
  { name: "旅立ちの準備", desc: "チュートリアルを終える",     title: "新米冒険者", check: (p) => get(p, "tut") >= TUTORIAL.length },
  { name: "旅人",         desc: "ダンジョンを全10種類踏破する", title: "旅人",     check: (p) => get(p, "dg_types") >= 10 },
  { name: "セットコレクター", desc: "セット効果(4つ)を発動",  title: "収集家",     check: (p) => get(p, "f_set4") >= 1 },
  { name: "守護者",       desc: "迷宮探索を5回踏破する",      title: "迷宮の守護者", check: (p) => get(p, "f_raid") >= 1 || get(p, "maze_clears") >= 5 },
  { name: "月間王者",     desc: "シーズンランキングで3位以内", title: "月間王者",   check: (p) => get(p, "f_season") >= 1 },
  { name: "遺跡の人気者", desc: "旅人のお願いを10回聞く",     title: "人気者",     check: (p) => get(p, "sq_done") >= 10 },
  { name: "探検家",       desc: "6種類のダンジョンを踏破する", title: "探検家",   check: (p) => get(p, "dg_types") >= 6 },
  { name: "詠唱者",       desc: "組み合わせ詠唱を50回成功",   title: "詠唱者",     check: (p) => get(p, "combos") >= 50 },
  { name: "会心の一撃",   desc: "クリティカルを100回出す",    title: "急所狙い",   check: (p) => get(p, "crits") >= 100 },
  { name: "大きなバッグ", desc: "バッグの容量を54以上にする", title: "収納上手",   check: (p) => bagCap(p) >= 54 },
  // ↓ここから "ach2" に保存（v2.5）
  { name: "巣の覇者",     desc: "ゴブリンの巣の主 ギガントボアを倒す", title: "巣の覇者", check: (p) => get(p, "k_boar") >= 1 },
  { name: "森の覇者",     desc: "迷いの森の祠の主 エルダートレントを倒す", title: "森の覇者", check: (p) => get(p, "k_treant") >= 1 },
  { name: "採石場の覇者", desc: "採石場の主 エンシェントゴーレムを倒す", title: "採石場の覇者", check: (p) => get(p, "k_agolem") >= 1 },
  { name: "聖堂の覇者",   desc: "聖堂の主 デスナイトを倒す", title: "聖堂の覇者", check: (p) => get(p, "k_dknight") >= 1 },
  { name: "魔物博士",     desc: "魔物図鑑をすべて埋める",     title: "魔物博士",   check: (p) => bestiaryDone(p) >= BESTIARY.length },
  { name: "働き者",       desc: "遺跡の納品依頼を10回こなす",   title: "働き者",     check: (p) => get(p, "dlv_done") >= 10 },
  { name: "遺跡の英雄",   desc: "遺跡での評判を「遺跡の英雄」にする", title: "遺跡の英雄", check: (p) => get(p, "rep") >= 1500 },
  { name: "極上の逸品",   desc: "極上の装備を作る",           title: "匠",         check: (p) => get(p, "f_gokujo") >= 1 },
  { name: "迷宮を統べる者", desc: "ダンジョンで魔物を500体倒す", title: "迷宮を統べる者", check: (p) => get(p, "k_night") >= 500 },
  { name: "炎の狩人",     desc: "炎獄の火山の魔物を50体倒す",     title: "炎の狩人",   check: (p) => bk(p, "rpg:flame_imp") + bk(p, "rpg:magma_beast") + bk(p, "rpg:hell_knight") >= 50 },
  { name: "虚空の狩人",   desc: "虚空の神殿の魔物を50体倒す",     title: "虚空の狩人", check: (p) => bk(p, "rpg:void_slime") + bk(p, "rpg:void_eye") + bk(p, "rpg:void_walker") >= 50 },
  { name: "試練の突破者", desc: "転職の試練を乗り越えて上位職になる", title: "試練の突破者", check: (p) => get(p, "f_trial") >= 1 },
  { name: "週間の覇者",   desc: "ウィークリーチャレンジを全部達成する", title: "週間の覇者", check: (p) => get(p, "wk_alldone") >= 1 },
  { name: "大商人",       desc: "買い取り屋で合計10000G分売る",  title: "大商人",     check: (p) => get(p, "sold_g") >= 10000 },
  { name: "塔の挑戦者",   desc: "試練の塔で10階までのぼる",    title: "塔の挑戦者", check: (p) => get(p, "tower_best") >= 10 },
  { name: "塔の覇者",     desc: "試練の塔で30階までのぼる",    title: "天空の覇者", check: (p) => get(p, "tower_best") >= 30 },
  { name: "解体屋",       desc: "装備を50個分解する",          title: "解体屋",     check: (p) => get(p, "salvaged") >= 50 },
  { name: "絆の力",       desc: "ギルドクエストの報酬を受け取る", title: "絆の力",   check: (p) => get(p, "gq_done") >= 1 },
  { name: "星を救いし者", desc: "ストーリー第2部（星喰いの王）をクリア", title: "星を救いし者", check: (p) => get(p, "story") >= STORY.length },
  { name: "装身具の収集家", desc: "アクセサリーを20個手に入れる", title: "収集家",   check: (p) => get(p, "acc_got") >= 20 },
  { name: "名工",         desc: "特殊効果を5回付け替える",       title: "名工",     check: (p) => get(p, "fx_smith") >= 5 },
  { name: "最強の相棒",   desc: "ペットを最終進化させる",        title: "最強の相棒", check: (p) => get(p, "pet_type", -1) >= 0 && get(p, "pet_lv", 1) >= PET_EVO_LV[1] },
  { name: "トレジャーハンター", desc: "迷宮の宝物庫を10回見つける", title: "トレジャーハンター", check: (p) => get(p, "f_treasure") >= 1 || get(p, "maze_tr") >= 10 },
  { name: "釣りの名人",   desc: "釣り大会で優勝する",            title: "釣りの名人", check: (p) => get(p, "f_fishking") >= 1 },
  { name: "影に生きる者", desc: "盗賊の「早業」で合計1000G盗む",  title: "怪盗",       check: (p) => get(p, "stolen_g") >= 1000 },
  { name: "お得意さま",   desc: "旅の行商人で合計10000G使う",    title: "お得意さま", check: (p) => get(p, "mer_spent") >= 10000 },
  { name: "福引き好き",   desc: "福引きを50回引く",              title: "福引き好き", check: (p) => get(p, "lotto_n") >= 50 },
  { name: "福の神",       desc: "福引きで特賞を当てる",          title: "福の神",     check: (p) => get(p, "f_lotto0") >= 1 },
  { name: "ギルドの誇り", desc: "ギルド対抗戦で入賞して報酬を受け取る", title: "ギルドの誇り", check: (p) => get(p, "gw_win") >= 1 },
  { name: "対抗戦の英雄", desc: "ギルド対抗戦でMVPになる",       title: "対抗戦の英雄", check: (p) => get(p, "f_gwmvp") >= 1 },
];

const SHOP = [
  ["パン ×8", "minecraft:bread", 8, 30],
  ["鉄インゴット ×4", "minecraft:iron_ingot", 4, 60],
  ["エンダーパール ×2", "minecraft:ender_pearl", 2, 80],
  ["ダイヤモンド ×1", "minecraft:diamond", 1, 200],
  ["ペットの卵", T.EGG, 1, 500],
  ["愛馬の呼び笛（マウント）", T.WHISTLE, 1, 300],
  ["MP回復薬", "rpg:mp_potion", 1, 40],
  ["ステータスの書", T.BOOK, 1, 10],
];

const RARITY = [
  { name: "コモン",     c: "§f", n: 1, min: 1, max: 2, w: 60, mat: "iron",      pre: [""] },
  { name: "レア",       c: "§9", n: 2, min: 2, max: 4, w: 30, mat: "iron",      pre: ["鋭い", "頑丈な", "輝く"] },
  { name: "エピック",   c: "§5", n: 3, min: 3, max: 6, w: 9,  mat: "diamond",   pre: ["魔性の", "竜殺しの", "深淵の"] },
  { name: "レジェンド", c: "§6", n: 4, min: 5, max: 8, w: 1,  mat: "netherite", pre: ["英雄の", "神域の", "星詠みの"] },
];
// エピック（25%）・レジェンド（必ず）の装備につく特殊効果
const WEAPON_FX = {
  "吸血": "攻撃で与えたダメージの8%だけHPが回復する",
  "連撃": "15%の確率で、もう一度斬りつける（近接）",
  "処刑": "HPが30%以下の敵へのダメージ+40%",
  "会心": "会心率+8%",
};
const ARMOR_FX = {
  "守護": "10%の確率で魔物の攻撃を無効にする",
  "反撃": "魔物から受けたダメージの30%を相手に返す",
  "再生": "5秒ごとにHPが1回復する",
};
// アクセサリー（指輪2つ・首飾り1つ。アイテムではなくメニューの中で付ける）
const ACC_FX = {
  "幸運": "装備のドロップ率+15%",
  "知恵": "獲得経験値+10%",
  "金運": "獲得ゴールド+10%",
  "吸血": WEAPON_FX["吸血"],
  "再生": ARMOR_FX["再生"],
};
const ACC_BASE = {
  ring: [["力の指輪", "str"], ["守りの指輪", "vit"], ["疾風の指輪", "agi"], ["賢者の指輪", "int"]],
  neck: [["勇者の首飾り", "str"], ["大樹の首飾り", "vit"], ["星の首飾り", "agi"], ["月の首飾り", "int"]],
};
const ACC_SLOTS = [["ring", "指輪（左）"], ["ring", "指輪（右）"], ["neck", "首飾り"]];
const ACC_BAG_MAX = 30;
const GEAR_TYPES = [["sword", "剣"], ["axe", "斧"], ["bow", "弓"], ["helmet", "兜"], ["chestplate", "鎧"], ["leggings", "脚甲"], ["boots", "靴"]];
const MAT_JP = { iron: "鉄", diamond: "ダイヤ", netherite: "ネザライト" };
const ENH_RATE = [100, 95, 90, 80, 70, 60, 50, 40, 30, 20];

// ダンジョン（Lv1〜99を10段階）。boss は "king"/"lord"/"abyss"/"elite"/"final" か、ボスの種類のID
const DIFFS = [
  { name: "草原の洞窟",   sub: "スライムとけものの巣",     req: 1,  lv: 2,  waves: 3, per: 5,  boss: "king",              time: 360, gold: 100,  xp: 100,  gear: 1,
    pool: ["rpg:slime", "rpg:horn_rabbit"], late: ["rpg:gray_wolf", "rpg:slime"] },
  { name: "ゴブリンの巣", sub: "群れる小鬼たち",           req: 6,  lv: 7,  waves: 3, per: 6,  boss: "rpg:giant_boar",    time: 360, gold: 180,  xp: 220,  gear: 1,
    pool: ["rpg:goblin", "rpg:gray_wolf"], late: ["rpg:goblin_archer", "rpg:goblin"] },
  { name: "迷いの森の祠", sub: "森の精と古木",             req: 12, lv: 13, waves: 4, per: 7,  boss: "rpg:elder_treant",  time: 420, gold: 300,  xp: 400,  gear: 1,
    pool: ["rpg:treant", "rpg:wisp", "rpg:goblin_archer"], late: ["rpg:gray_wolf", "rpg:wisp"] },
  { name: "亡者の墓所",   sub: "眠らない死者たち",         req: 18, lv: 19, waves: 4, per: 8,  boss: "elite",             time: 420, gold: 450,  xp: 650,  gear: 2,
    pool: ["minecraft:zombie", "minecraft:skeleton", "minecraft:spider", "minecraft:husk"], late: ["rpg:dark_knight", "rpg:skeleton_mage", "minecraft:stray"] },
  { name: "古代の採石場", sub: "岩と砂と盗賊",             req: 24, lv: 25, waves: 4, per: 8,  boss: "rpg:ancient_golem", time: 480, gold: 600,  xp: 900,  gear: 2,
    pool: ["rpg:rock_golem", "rpg:scorpion", "rpg:bandit"], late: ["rpg:skeleton_mage", "rpg:bandit"] },
  { name: "魔王の城",     sub: "影の魔王の居城",           req: 30, lv: 32, waves: 5, per: 10, boss: "lord",              time: 540, gold: 850,  xp: 1300, gear: 2,
    pool: ["rpg:dark_knight", "rpg:skeleton_mage", "rpg:orc"], late: ["minecraft:witch", "minecraft:vindicator", "rpg:demon_eye"] },
  { name: "死者の聖堂",   sub: "呪われた騎士団",           req: 38, lv: 40, waves: 5, per: 10, boss: "rpg:death_knight",  time: 540, gold: 1200, xp: 2000, gear: 3,
    pool: ["rpg:lich", "rpg:dark_knight", "minecraft:wither_skeleton"], late: ["rpg:demon_eye", "rpg:orc"] },
  { name: "炎獄の火山",   sub: "燃えさかる地の底",         req: 46, lv: 48, waves: 5, per: 11, boss: "rpg:inferno_lord",  time: 600, gold: 1700, xp: 2800, gear: 3,
    pool: ["rpg:flame_imp", "rpg:magma_beast"], late: ["rpg:hell_knight", "minecraft:blaze"] },
  { name: "虚空の神殿",   sub: "星のない闇",               req: 56, lv: 58, waves: 6, per: 11, boss: "rpg:void_warden",   time: 660, gold: 2300, xp: 3800, gear: 3,
    pool: ["rpg:void_slime", "rpg:void_eye", "rpg:void_walker"], late: ["minecraft:enderman", "rpg:void_walker"] },
  { name: "深淵の回廊",   sub: "終わりなき深淵（4人推奨）", req: 68, lv: 70, waves: 6, per: 12, boss: "abyss",             time: 720, gold: 3200, xp: 5500, gear: 3, scale: true,
    pool: ["rpg:dark_knight", "rpg:lich", "rpg:hell_knight", "rpg:void_walker"], late: ["rpg:mimic", "minecraft:evocation_illager", "minecraft:wither_skeleton"] },
];
// ストーリー終章の決戦（ストーリー画面から挑む）
const FINAL_DG = { name: "星喰いの王", title: "決戦「星喰いの王」", sub: "決戦", final: true, req: 45, lv: 60, waves: 1, per: 6, boss: "final", time: 600, gold: 2000, xp: 3000, gear: 3,
  pool: ["rpg:void_walker", "rpg:void_eye"], late: [] };
// 挑戦ごとにランダムでつく「特性」（敵が強くなるかわりに報酬アップ）
const AFFIXES = {
  swift:  { name: "俊敏", desc: "敵の足が速い",           bonus: 0.15, color: "§b" },
  tough:  { name: "堅牢", desc: "敵が硬い",               bonus: 0.2,  color: "§7" },
  horde:  { name: "大群", desc: "敵の数が1.5倍",          bonus: 0.25, color: "§c" },
  elite:  { name: "精鋭", desc: "精鋭がまじる",           bonus: 0.25, color: "§4" },
  golden: { name: "黄金", desc: "お金が1.5倍（敵は普通）", bonus: 0,    color: "§6" },
};
function rollAffixes(tier) {
  const n = tier < 1 ? 0 : tier < 4 ? (Math.random() < 0.5 ? 1 : 0) : Math.random() < 0.4 ? 2 : 1;
  return shuffle(Object.keys(AFFIXES)).slice(0, n);
}
function affixText(list) { return list?.length ? list.map((k) => `${AFFIXES[k].color}[${AFFIXES[k].name}]`).join("") : "§7特性なし"; }
function affixMult(list) { return 1 + (list ?? []).reduce((a, k) => a + AFFIXES[k].bonus, 0); }
// 踏破したダンジョンの記録（ビットで保存）
function clearedTier(p, i) { return (get(p, "dg_clr") & (1 << i)) !== 0; }
function markCleared(p, i) {
  const m = get(p, "dg_clr") | (1 << i);
  set(p, "dg_clr", m);
  let n = 0; for (let k = 0; k < DIFFS.length; k++) if (m & (1 << k)) n++;
  set(p, "dg_types", n);
  if (i + 1 > get(p, "dg_best")) set(p, "dg_best", i + 1);
}

const OBJ = {
  lv:     ["rpg_lv", "Lv"],
  rank:   ["rpg_rank", "§6§lレベルランキング"],
  gold:   ["rpg_gold", "所持金"],
  kills:  ["rpg_kills", "討伐数"],
  clears: ["rpg_clears", "ダンジョン踏破"],
  cls:    ["rpg_class", "職業"],
  ach:    ["rpg_ach", "実績数"],
  streak: ["rpg_streak", "連続ログイン"],
  pvp:    ["rpg_pvp", "PvPレート"],
  guild:  ["rpg_guild", "ギルド経験値"],
  petlv:  ["rpg_petlv", "ペットLv"],
  reb:    ["rpg_rebirth", "転生回数"],
  next:   ["rpg_next", "§b§l次のレベルまで（XP）"],
  questpg:["rpg_questpg", "§d§lクエスト進行"],
  guildpg:["rpg_guildpg", "§3§lギルドランキング"],
  me:     ["rpg_me", "§6§lステータス"],
  xpin:   ["rpg_xpin", "XP受取箱"],
};

// =====================================================================
//  共通ヘルパー
// =====================================================================
const LONG = 20000000;
let cfgCache = null;
function cfg() {
  if (cfgCache) return cfgCache;
  let saved = {};
  try { saved = JSON.parse(world.getDynamicProperty("rpg:cfg") ?? "{}"); } catch (e) {}
  cfgCache = { ...DEFAULT_CFG, ...saved };
  return cfgCache;
}
function saveCfg(c) { cfgCache = { ...DEFAULT_CFG, ...c }; world.setDynamicProperty("rpg:cfg", JSON.stringify(cfgCache)); }
function enemyK() { return 0.06 * cfg().enemy / 100; } // 敵レベル1ごとの強さ
function isAdmin(p) {
  try { if (p.hasTag("rpg_admin")) return true; } catch (e) {}
  try { const lvl = p.playerPermissionLevel; if (lvl === 2) return true; } catch (e) {} // 2 = オペレーター（3 = カスタムはOPではない）
  try { if (typeof p.isOp === "function" && p.isOp()) return true; } catch (e) {}
  return false;
}
// プレイヤーの保存データは、読んだ値をメモリに覚えておく（ゲームへの問い合わせを大きく減らす）
//  ・書き込みは必ず set() を通るので、覚えた値と保存データがずれることはない
//  ・ログアウトしたプレイヤーの分は pruneMaps で捨てる
const propCache = new Map();
function propsOf(p) {
  let c = propCache.get(p.id);
  if (!c) { c = new Map(); propCache.set(p.id, c); }
  return c;
}
function get(p, key, def = 0) {
  const c = propsOf(p);
  let v = c.get(key);
  if (v === undefined && !c.has(key)) { v = p.getDynamicProperty("rpg:" + key); c.set(key, v); }
  return typeof v === "number" ? v : def;
}
function set(p, key, value) { p.setDynamicProperty("rpg:" + key, value); propsOf(p).set(key, value); }
function inc(p, key, n = 1) { set(p, key, get(p, key) + n); }
function valid(e) {
  if (!e) return false;
  const v = e.isValid;
  return typeof v === "function" ? v.call(e) : !!v;
}
function sleep(t) { return new Promise((res) => system.runTimeout(res, t)); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); }
function isMonster(e) {
  try { return e.getComponent("minecraft:type_family")?.hasTypeFamily("monster") ?? false; } catch (err) { return false; }
}
function mobName(e) { return MOB_JP[e.typeId] ?? e.typeId.split(":")[1]; }
function lvColor(lv) { return lv < 10 ? "§a" : lv < 20 ? "§e" : lv < 35 ? "§6" : lv < 50 ? "§c" : "§4"; }
// 頭上に「Lv○ 名前」を表示（レベルはエリアで決まる）
function nameMob(e) {
  const lv = levelOf(e);
  e.nameTag = `${lvColor(lv)}Lv${lv} §f${mobName(e)}`;
  if (BOSS_TYPES.includes(e.typeId)) refreshBossBar(e);
  else e.setDynamicProperty("rpg:autoname", true);
}
// 名前をつけてからボスバーを出し直す（名前が「unknown」にならないように）
//  ・プレイヤーの画面に名前が届く前にボスバーが出ると「unknown」になるので、少し時間をおいてもう一度出し直す
// ボスバーの付け直しは、同じ敵には3秒に1回まで（何重にも重ならないように）
const bossBarAt = new Map();
function refreshBossBar(e) {
  let id; try { id = e.id; } catch (err) { return; }
  const now = system.currentTick;
  if (now - (bossBarAt.get(id) ?? -999) < 60) return;
  bossBarAt.set(id, now);
  if (bossBarAt.size > 200) for (const [k, t] of bossBarAt) if (now - t > 600) bossBarAt.delete(k);
  const toggle = () => {
    try { if (!valid(e)) return; e.triggerEvent("rpg:bossbar_off"); } catch (err) { return; }
    system.runTimeout(() => { try { if (valid(e)) e.triggerEvent("rpg:bossbar_on"); } catch (err) {} }, 2);
  };
  toggle();
  system.runTimeout(toggle, 40);
}
// 名前つきのモンスター・野良の敵・エリアボスは自然に消えないので、近くに誰もいなくなったら片付ける
//  （モンスターの検索は1つのディメンションにつき1回だけ）
function sweepNamed() {
  for (const d of ["overworld", "nether", "the_end"]) {
    let dim;
    try { dim = world.getDimension(d); } catch (e) { continue; }
    const players = dim.getPlayers();
    let mobs = [];
    try { mobs = dim.getEntities({ families: ["monster"] }); } catch (e) {}
    for (const m of mobs) {
      try {
        if (!m.hasTag("rpg_field") && m.getDynamicProperty("rpg:autoname") !== true) continue;
        const loc = m.location;
        if (players.some((pl) => dist(pl.location, loc) < 88)) continue;
        m.remove();
      } catch (e) {}
    }
  }
}
// アドオンが出したエンティティ（村人NPC・動物・ダンジョンの敵など）には目印をつける
const RPG_OK = "rpg_ok";
function spawnRpg(dim, type, loc) {
  const e = dim.spawnEntity(type, loc);
  try { e.addTag(RPG_OK); } catch (err) {}
  return e;
}
// バニラの魂・ポータルの粒は「向き」の変数がないとエラーになるので、
// リソースパックに入れた同じ見た目の粒（rpg:soul / rpg:portal）に置き換えて出す
const FX_ALIAS = { "minecraft:soul_particle": "rpg:soul", "minecraft:portal_reverse_particle": "rpg:portal" };
function spawnFx(dim, id, loc) { dim.spawnParticle(FX_ALIAS[id] ?? id, loc); }
function particle(dim, id, loc) {
  if (cfgCache?.lite && Math.random() < 0.6) return;
  try { spawnFx(dim, id, loc); } catch (e) {}
}
function sound(dim, id, loc) { try { dim.playSound(id, loc); } catch (e) {} }
// ===== 効果音（v2.13）：バニラの音を、高さ・大きさ・時間差を変えて重ねて使う =====
// [音のID, 高さ, 大きさ, 何tick後に鳴らすか]
const SFX = {
  levelup:      [["random.levelup", 1, 1], ["note.chime", 1.5, 0.7, 4], ["note.chime", 2, 0.7, 8]],
  quest_done:   [["note.pling", 1, 0.9], ["note.pling", 1.26, 0.9, 3], ["note.pling", 1.5, 0.9, 6], ["note.pling", 2, 0.9, 10]],
  quest_step:   [["note.pling", 1.5, 0.6], ["note.pling", 2, 0.6, 3]],
  event_start:  [["note.flute", 0.8, 1], ["note.flute", 1, 1, 5], ["note.flute", 1.2, 1, 10], ["note.chime", 1.6, 0.8, 15]],
  discover:     [["note.chime", 1, 0.8], ["note.chime", 1.26, 0.8, 4], ["note.chime", 1.5, 0.8, 8], ["random.levelup", 1.4, 0.4, 12]],
  reward:       [["note.iron_xylophone", 1.5, 0.8], ["note.iron_xylophone", 2, 0.8, 3], ["random.orb", 1.2, 0.6, 6]],
  rest:         [["note.harp", 0.8, 0.7], ["note.harp", 1, 0.7, 6], ["note.harp", 1.2, 0.7, 12]],
  class_up:     [["random.totem", 1, 0.8], ["beacon.power", 1.2, 1, 6], ["note.chime", 2, 0.8, 10]],
  upgrade:      [["smithing_table.use", 1.2, 0.7], ["note.chime", 1.8, 0.6, 3]],
  achieve:      [["random.toast", 1, 1], ["note.pling", 2, 0.5, 4]],
  coin:         [["note.iron_xylophone", 2, 0.6], ["note.iron_xylophone", 1.6, 0.5, 2]],
  ui_ok:        [["random.click", 1.6, 0.5]],
  page:         [["item.book.page_turn", 1.1, 0.45]],
  info:         [["note.chime", 1.8, 0.4]],
  area:         [["note.harp", 1.5, 0.4], ["note.harp", 2, 0.35, 3]],
  arrive:       [["note.bell", 1.5, 0.6], ["note.bell", 2, 0.6, 3]],
  pet:          [["mob.allay.item_given", 1.2, 0.8]],
  rare:         [["random.totem", 1.4, 0.5], ["note.chime", 1.8, 1], ["note.chime", 2, 1, 4]],
  legend:       [["random.totem", 1, 0.8], ["beacon.activate", 1.5, 1], ["note.chime", 2, 1, 6]],
  boss:         [["mob.wither.spawn", 0.85, 0.8], ["mob.enderdragon.growl", 0.7, 0.6, 10]],
  bloodmoon:    [["mob.wither.spawn", 0.6, 0.6], ["ambient.weather.thunder", 0.8, 0.8, 6]],
  warp:         [["mob.endermen.portal", 1.2, 0.8], ["note.chime", 1.4, 0.6, 4]],
  enhance_ok:   [["random.anvil_use", 1.2, 0.7], ["note.chime", 1.6, 0.8, 3], ["note.chime", 2, 0.8, 6]],
  enhance_fail: [["random.break", 0.8, 1], ["note.bass", 0.6, 1, 2]],
  craft:        [["smithing_table.use", 1, 0.8], ["random.anvil_use", 1.4, 0.4, 3]],
  salvage:      [["random.anvil_land", 1.5, 0.4], ["random.pop", 0.8, 0.6, 2]],
  equip:        [["armor.equip_generic", 1, 1], ["note.chime", 1.8, 0.5, 2]],
  bag:          [["random.pop", 1.4, 0.6]],
  merchant:     [["note.bell", 1, 0.8], ["note.bell", 1.5, 0.8, 4]],
  fail:         [["mob.wither.death", 1.3, 0.5], ["note.bass", 0.5, 1, 4]],
  heal:         [["random.orb", 0.8, 0.6], ["note.chime", 1.6, 0.6, 2]],
  crit:         [["note.xylophone", 2, 0.45]],
};
function sfxOff(p) { try { return get(p, "sfx_off") >= 1; } catch (e) { return false; } }
function sfx(p, key) {
  const L = SFX[key];
  if (!L || !p || sfxOff(p)) return;
  for (const [id, pitch = 1, volume = 1, delay = 0] of L) {
    const play = () => { try { if (valid(p)) p.playSound(id, { pitch, volume }); } catch (e) {} };
    if (delay) system.runTimeout(play, delay); else play();
  }
}
function sfxAt(dim, loc, key) {
  const L = SFX[key];
  if (!L) return;
  for (const [id, pitch = 1, volume = 1, delay = 0] of L) {
    const play = () => { try { dim.playSound(id, loc, { pitch, volume }); } catch (e) {} };
    if (delay) system.runTimeout(play, delay); else play();
  }
}
function bar(cur, max, len = 8) {
  const n = Math.max(0, Math.min(len, Math.floor((cur / Math.max(1, max)) * len)));
  return "§a" + "|".repeat(n) + "§8" + "|".repeat(len - n);
}
function mmss(ticks) {
  const s = Math.max(0, Math.ceil(ticks / 20));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
function dayNum() { return Math.floor((Date.now() + 9 * 3600 * 1000) / 86400000); } // 日本時間の日付
function seeded(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hudHold = new Map();
// タイトル表示（表示中は個人ボードの更新を止める）
const titleHold = new Map();
// タイトルはバニラの表示で出す。字幕の先頭にHP・MPゲージの情報を載せ、リソースパック側で取り除いて表示する
function showTitle(p, title, opts = {}) {
  if (!p) return;
  const fi = opts.fadeInDuration ?? 10, fo = opts.fadeOutDuration ?? 20;
  const len = fi + (opts.stayDuration ?? 70) + fo;
  const until = system.currentTick + len;
  titleInfo.set(p.id, { t: String(title ?? ""), s: String(opts.subtitle ?? ""), until, fi, fo, first: true });
  titleHold.set(p.id, until);
  try { pushScreen(p, true); } catch (e) {}
}
function notify(p, msg, ticks = 40) {
  try { p.onScreenDisplay.setActionBar(msg); } catch (e) {}
  hudHold.set(p.id, system.currentTick + ticks);
}
function titleAll(title, subtitle) {
  for (const p of allPlayers()) {
    try { showTitle(p, title, { subtitle, fadeInDuration: 5, stayDuration: 60, fadeOutDuration: 10 }); } catch (e) {}
  }
}
async function show(p, form, tries = 0) {
  try {
    const r = await form.show(p);
    if (r.canceled && r.cancelationReason === FormCancelationReason.UserBusy && tries < 10) {
      await sleep(10);
      return show(p, form, tries + 1);
    }
    return r;
  } catch (e) { return undefined; }
}
// ボタンの文字が長いときは「（…）」の手前で改行し、カッコの中を灰色の2行目にする
function btnLabel(label) {
  if (typeof label !== "string" || label.includes("\n")) return label;
  const plain = label.replace(/§./g, "");
  const i = label.indexOf("（");
  if (plain.length <= 14 || i <= 0 || !label.endsWith("）")) return label;
  return label.slice(0, i) + "\n§8" + label.slice(i);
}
async function menu(p, title, body, items) {
  const f = new ActionFormData().title(title).body(body);
  for (const [label] of items) f.button(btnLabel(label));
  sfx(p, "page");
  const r = await show(p, f);
  if (!r || r.canceled || r.selection === undefined) return;
  const fn = items[r.selection]?.[1];
  if (fn) return fn();
}
async function pages(p, title, lines) {
  for (let i = 0; i < lines.length; i++) {
    const f = new ActionFormData().title(title).body(lines[i]).button(i < lines.length - 1 ? "次へ" : "OK");
    const r = await show(p, f);
    if (!r || r.canceled) return false;
  }
  return true;
}
function inventory(p) { return p.getComponent("minecraft:inventory")?.container; }
// インベントリに入らなかった物は足元に落とす。落とした物はオートルートで拾い直さない
//  （拾い直すと「入らない→落とす→拾う」が止まらなくなり、スクリプトが固まってゲームが落ちていた）
const noLoot = new Set();
function dropNoLoot(dim, item, loc) {
  try {
    const e = dim.spawnItem(item, loc);
    if (e) { noLoot.add(e.id); if (noLoot.size > 500) noLoot.clear(); }
    return e;
  } catch (err) { return undefined; }
}
function give(p, item) {
  const left = inventory(p)?.addItem(item);
  if (left) dropNoLoot(p.dimension, left, p.location);
}
function countItem(p, id) {
  const c = inventory(p); let n = 0;
  if (!c) return 0;
  for (let i = 0; i < c.size; i++) { const it = c.getItem(i); if (it?.typeId === id) n += it.amount; }
  return n;
}
function hasItem(p, id) { return countItem(p, id) > 0; }
function removeItem(p, id, n = 1) {
  const c = inventory(p);
  if (!c || countItem(p, id) < n) return false;
  for (let i = 0; i < c.size && n > 0; i++) {
    const it = c.getItem(i);
    if (it?.typeId !== id) continue;
    const take = Math.min(n, it.amount);
    n -= take;
    if (it.amount > take) { it.amount -= take; c.setItem(i, it); } else c.setItem(i, undefined);
  }
  return true;
}
function mainhand(p) { return p.getComponent("minecraft:equippable")?.getEquipment(EquipmentSlot.Mainhand); }
function itemLabel(item) { return item.nameTag ?? item.typeId.replace("minecraft:", "").replace("rpg:", ""); }

// =====================================================================
//  スコアボード
// =====================================================================
const sb = {};
function setupScoreboard() {
  for (const [k, [id, name]] of Object.entries(OBJ)) {
    try { sb[k] = world.scoreboard.getObjective(id) ?? world.scoreboard.addObjective(id, name); } catch (e) {}
  }
  applyDisplay();
}
function sidebarOn() { return cfg().sidebar && world.getDynamicProperty("rpg:sidebar") !== false; }
function applyDisplay() {
  try {
    if (sb.lv) {
      world.scoreboard.setObjectiveAtDisplaySlot(DisplaySlotId.BelowName, { objective: sb.lv });
      world.scoreboard.setObjectiveAtDisplaySlot(DisplaySlotId.List, { objective: sb.lv, sortOrder: ObjectiveSortOrder.Descending });
    }
    if (cfg().personal) { world.scoreboard.clearObjectiveAtDisplaySlot(DisplaySlotId.Sidebar); sidebarShown = null; return; }
    if (dgOwner >= 0) { sidebarShown = "dungeon"; return; }
    if (sidebarOn()) updatePanel(true);
    else { world.scoreboard.clearObjectiveAtDisplaySlot(DisplaySlotId.Sidebar); sidebarShown = null; }
  } catch (e) {}
}

// ---- 情報ボード（右のスコアボード） ----
//  1人のとき：自分専用のステータス画面
//  2人以上のとき：ランキング／次のレベルまで／クエスト進行／ギルド／PvP を順番に表示
let sidebarShown = null, panelPage = 0, panelCount = 0;
const panelPrev = {};
function setLines(key, entries) {
  const obj = sb[key];
  if (!obj) return;
  const id = OBJ[key][0];
  const prev = panelPrev[id] ?? new Set(), now = new Set();
  for (const [name, val] of entries) { now.add(name); setScore(obj, name, val); }
  for (const n of prev) if (!now.has(n)) { try { obj.removeParticipant(n); scoreCache.delete(obj.id + "|" + n); } catch (e) {} }
  panelPrev[id] = now;
}
function showSidebar(key) {
  if (sidebarShown === key) return;
  try { world.scoreboard.setObjectiveAtDisplaySlot(DisplaySlotId.Sidebar, { objective: sb[key], sortOrder: ObjectiveSortOrder.Descending }); sidebarShown = key; } catch (e) {}
}
function personalLines(p) {
  const lv = get(p, "level", 1), xp = get(p, "xp"), need = needXp(lv), reb = get(p, "reb");
  const hp = p.getComponent("minecraft:health");
  const g = guildOf(p);
  const qi = get(p, "quest", -1), Q = QUESTS[qi];
  const si = get(p, "story");
  ensureDaily(p);
  const dq = todayDaily().filter((q, i) => get(p, "dq_p" + i) >= q.n).length;
  const mini = get(p, "board_mini") >= 1;
  const lines = [
    `§e§lLv.${lv}§r §f${clsName(p)}${reb ? ` §d転生${reb}` : ""}`,
    lv >= MAX_LEVEL ? "§6レベルMAX！転生できます" : `${bar(xp, need, 10)} §7あと§f${need - xp}XP`,
    ...(hideHudOn() ? [] : [`§cHP §f${Math.ceil(hp?.currentValue ?? 0)}  §9MP §f${getMp(p)}/${maxMp(p)}`]),
    `§6所持金 §f${getGold(p)}G`,
    `§3ギルド §f${g ? `${g.name} Lv${guildLevel(g)}` : "なし"}`,
    `§dクエスト §f${Q ? `${Q.name} ${Math.min(get(p, "qprog"), Q.count)}/${Q.count}` : "なし"}`,
    `§5ストーリー §f${si >= STORY.length ? "クリア！" : STORY[si].title.split(" ")[0] + (storyReady(p) ? " §a報告" : "")}`,
    `§aデイリー §f${dq}/3`,
    `§7${areaName(p)}`,
    ...(getNav(p) ? [navText(p) || "§b到着！"] : []),
  ];
  if (mini) { // 小さく：レベル・経験値・所持金・場所（・ナビ）だけ
    const gi = lines.findIndex((l) => l.startsWith("§6所持金")), ai = lines.findIndex((l) => l.startsWith("§7" + areaName(p)));
    if (gi >= 0 && ai > gi) lines.splice(gi + 1, ai - gi - 1);
  }
  const t = get(p, "tut");
  if (t < TUTORIAL.length) lines.splice(1, 0, `§e案内 ${t + 1}/${TUTORIAL.length}`);
  // ダンジョン中・アリーナ中は、その情報を上に出す
  const Dp = dungeonOfPlayer(p.id);
  if (Dp && Dp.state !== "loading") {
    const D = Dp;
    lines.unshift(D.d.tower ? `§5§l試練の塔§r §e${D.wave}階 §c敵${D.mobs.size + D.queue.length} §b${mmss(D.endTick - system.currentTick)}` : D.hudText && !D.d.raid ? `§6§l${dgTitle(D)}§r ${D.hudText}` : `§6§l${dgTitle(D)}§r §eW${D.wave}/${D.d.waves} §c敵${D.mobs.size + D.queue.length} §b${mmss(D.endTick - system.currentTick)}`);
  }
  const M = arena.match;
  if (M && (M.a === p.id || M.b === p.id)) {
    const o = M.a === p.id ? M.b : M.a;
    lines.unshift(`§c§lPvP§r §fあなた${Math.ceil(M.hp[p.id])} §7vs §e相手${Math.ceil(M.hp[o])}`);
  }
  const ev = activeEventText();
  if (ev) lines.push(ev);
  return lines;
}
// 個人ボード：プレイヤーごとに別々の内容を、右側に表示（リソースパックの画面設定で実現）
const PANEL_MARK = "§u§r§u§r";
const boardLast = new Map();
function updatePersonal() {
  for (const p of allPlayers()) {
    try {
      if (get(p, "board_off") >= 1) boardLast.set(p.id, "");
      else boardLast.set(p.id, "§6§l- " + p.name + " -§r\n" + personalLines(p).join("§r\n"));
      pushScreen(p);
    } catch (e) {}
  }
}
// ===== 画面のタイトル欄の使い方（v2.12） =====
// タイトル：PANEL_MARK＋個人ボード の文字、または普通のタイトル（印なし＝バニラの表示）
// 字幕：先頭34文字が HP・MPゲージの情報（RPGG h段階 m段階 HP欄12文字 MP欄12文字）、その後ろが普通の字幕
// リソースパック（RPG_RP/ui/hud_screen.json）がこれを読んで、ボード・ゲージ・タイトルを描く
const GAUGE_LEN = 34;
const titleInfo = new Map();
const screenLast = new Map();
function gaugeField(label, cur, max) {
  let t = `${label} ${cur}/${max}`;
  if (t.length > 12) t = `${label} ${cur}`;
  t = t.slice(0, 12);
  const pad = 12 - t.length, l = Math.floor(pad / 2);
  return " ".repeat(l) + t + " ".repeat(pad - l);
}
function gaugeStep(cur, max) { return cur <= 0 ? 0 : Math.max(1, Math.min(20, Math.ceil((cur / Math.max(1, max)) * 20))); }
function gaugePrefix(p) {
  if (!hideHudOn()) return "RPGX" + " ".repeat(GAUGE_LEN - 4);
  const h = p.getComponent("minecraft:health");
  const cur = Math.max(0, Math.ceil(h?.currentValue ?? 0)), max = Math.max(1, Math.ceil(h?.effectiveMax ?? 20));
  const mp = Math.max(0, getMp(p)), mmax = Math.max(1, maxMp(p));
  const two = (n) => String(n).padStart(2, "0");
  return "RPGGh" + two(gaugeStep(cur, max)) + "m" + two(gaugeStep(mp, mmax)) + gaugeField("HP", cur, max) + gaugeField("MP", mp, mmax);
}
// 変わったときだけ送る（同じ内容でも2秒ごとに保持のため送り直す）
function pushScreen(p, force = false) {
  const now = system.currentTick;
  const gp = gaugePrefix(p);
  const info = titleInfo.get(p.id);
  let title, sub, stay = 60, idle = false;
  let fi = 0, fo = 0;
  if (info && info.until > now) {
    title = info.t || " "; sub = gp + info.s;
    // 最初はフェードあり。ゲージ更新で送り直すときはフェードインなし（ちらつき防止）
    fi = info.first ? info.fi : 0; fo = Math.min(info.fo, Math.max(0, info.until - now - fi - 1));
    stay = Math.max(1, info.until - now - fi - fo); info.first = false;
  }
  else {
    if (info) titleInfo.delete(p.id);
    const board = cfg().personal ? (boardLast.get(p.id) ?? "") : "";
    title = PANEL_MARK + board; sub = gp;
    idle = !board && !hideHudOn(); // 出すものがないときは1回だけ空を送る
  }
  const l = screenLast.get(p.id);
  if (!force && l && l[0] === title && l[1] === sub && (idle || stay < 60 || now - l[2] < 40)) return;
  try { p.onScreenDisplay.setTitle(title, { fadeInDuration: fi, stayDuration: stay, fadeOutDuration: fo, subtitle: sub }); screenLast.set(p.id, [title, sub, now]); } catch (e) {}
}
// HP・MPゲージは素早く追従させる（0.2秒ごと、変わったときだけ送る）
system.runInterval(() => {
  for (const p of allPlayers()) { try { if (hideHudOn() || titleInfo.has(p.id)) pushScreen(p); } catch (e) {} }
}, 4);
function updatePanel(force = false) {
  if (cfg().personal) return;
  if (dgOwner >= 0 || !sidebarOn()) return;
  const players = allPlayers();
  if (players.length === 0) return;
  if (players.length === 1) {
    const lines = personalLines(players[0]);
    // 同じ文字列が並ばないよう、末尾に見えない色コードをつけて区別
    setLines("me", lines.map((l, i) => [l + "§" + "0123456789abcdef"[i % 16], lines.length - i]));
    showSidebar("me");
    return;
  }
  panelCount++;
  if (force || panelCount % 4 === 0) panelPage = force ? panelPage : (panelPage + 1) % 5;
  const page = ["rank", "next", "questpg", "guildpg", "pvp"][panelPage];
  if (page === "next") setLines("next", players.map((p) => [`§f${p.name} §7Lv${get(p, "level", 1)}`, Math.max(0, needXp(get(p, "level", 1)) - get(p, "xp"))]));
  if (page === "questpg") {
    const e = players.filter((p) => get(p, "quest", -1) >= 0).map((p) => { const Q = QUESTS[get(p, "quest")]; return [`§f${p.name} §7${Q.name}/${Q.count}`, Math.min(get(p, "qprog"), Q.count)]; });
    setLines("questpg", e.length ? e : [["§7受注中のクエストなし", 0]]);
  }
  if (page === "guildpg") {
    const gs = Object.values(loadGuilds()).sort((a, b) => (b.exp ?? 0) - (a.exp ?? 0)).slice(0, 8);
    setLines("guildpg", gs.length ? gs.map((g) => [`§b${g.name} §7Lv${guildLevel(g)}`, g.exp ?? 0]) : [["§7ギルドはまだありません", 0]]);
  }
  showSidebar(page);
}
function score(obj, p) { try { return obj?.getScore(p); } catch (e) { return undefined; } }
const scoreCache = new Map();
function setScore(obj, p, v) {
  if (!obj) return;
  const key = obj.id + "|" + (typeof p === "string" ? p : p.id);
  if (scoreCache.get(key) === v) return;
  try { obj.setScore(p, v); scoreCache.set(key, v); } catch (e) {}
}
function getGold(p) { const s = score(sb.gold, p); return s !== undefined ? s : get(p, "gold"); }
function setGold(p, n) { n = Math.max(0, Math.floor(n)); set(p, "gold", n); setScore(sb.gold, p, n); }
function addGold(p, n) { setGold(p, getGold(p) + n); }

// =====================================================================
//  職業・装備・ステータス
// =====================================================================
function clsIndex(p) { return get(p, "cls", -1); }
function clsKey(p) { return CLASSES[clsIndex(p)]?.key; }
function isAdv(p) { return clsIndex(p) >= 0 && get(p, "adv") >= 1; }
function advPath(p) { return isAdv(p) ? (get(p, "adv") === 2 ? 2 : 1) : 0; } // 1=1つ目の上位職 / 2=2つ目の上位職（v2.14）
function advName(c, path) { return path === 2 ? c.adv2 : c.adv; }
function clsName(p) { const c = CLASSES[clsIndex(p)]; return c ? (isAdv(p) ? advName(c, advPath(p)) : c.name) : "なし"; }
function classBonus(p, k) {
  const c = CLASSES[clsIndex(p)];
  if (!c) return 0;
  const lv = get(p, "level", 1), adv = isAdv(p);
  let b = 0;
  if (c.main === k) b += Math.floor(lv / (adv ? 2 : 3));
  if (c.sub === k) b += Math.floor(lv / (adv ? 4 : 5));
  return b;
}
const equipCache = new Map();
const WEAPON_RE = /(sword|_axe|bow|trident|mace)$/;
function enhOf(item) {
  for (const l of item.getLore()) { const m = l.match(/強化 \+(\d+)/); if (m) return parseInt(m[1]); }
  return 0;
}
function isRpgGear(item) { return !!item && item.getLore().some((l) => l.includes("レア度")); }
function readBonus(item, out) {
  if (!item) return;
  const enh = enhOf(item);
  for (const line of item.getLore()) {
    const m = line.match(/(STR|VIT|AGI|INT) \+(\d+)/);
    if (m) out[m[1].toLowerCase()] += parseInt(m[2]) + enh;
  }
}
const equipSig = new Map();
function refreshEquip(p) {
  const out = { str: 0, vit: 0, agi: 0, int: 0 };
  try {
    const eq = p.getComponent("minecraft:equippable");
    if (eq) {
      const main = eq.getEquipment(EquipmentSlot.Mainhand);
      const slots = [main, ...[EquipmentSlot.Head, EquipmentSlot.Chest, EquipmentSlot.Legs, EquipmentSlot.Feet].map((s) => eq.getEquipment(s))];
      const sig = slots.map((it) => it ? `${it.typeId}~${it.nameTag ?? ""}~${it.getLore().join("/")}` : "-").join("|") + "|acc" + get(p, "acc_v");
      if (equipSig.get(p.id) === sig && equipCache.has(p.id)) return equipCache.get(p.id);
      equipSig.set(p.id, sig);
      if (main && (WEAPON_RE.test(main.typeId) || UNIQUE[main.typeId])) readBonus(main, out);
      const pieces = [];
      if (main && (WEAPON_RE.test(main.typeId) || UNIQUE[main.typeId])) pieces.push(main);
      for (const s of [EquipmentSlot.Head, EquipmentSlot.Chest, EquipmentSlot.Legs, EquipmentSlot.Feet]) { const it = eq.getEquipment(s); readBonus(it, out); if (it) pieces.push(it); }
      // セット効果
      const counts = {};
      for (const it of pieces) for (const l of it.getLore()) { const m = l.match(/セット: (.+)$/); if (m && SET_BY_NAME[m[1]]) counts[SET_BY_NAME[m[1]]] = (counts[SET_BY_NAME[m[1]]] ?? 0) + 1; }
      out.sets = counts; out.set4 = [];
      // 特殊効果（同じ効果を2つ以上つけると重なる。効くのは3つまで → fxOf）
      out.fx = {};
      for (const it of pieces) for (const l of it.getLore()) { const m = l.match(/特殊効果: (.+)$/); if (m) out.fx[m[1]] = (out.fx[m[1]] ?? 0) + 1; }
      for (const [k, n] of Object.entries(counts)) {
        if (n >= 2) for (const [st, v] of Object.entries(SETS[k].b2)) out[st] += v;
        if (n >= 4) { for (const [st, v] of Object.entries(SETS[k].b4)) out[st] += v; out.set4.push(k); }
      }
      // アクセサリー
      for (const a of loadAcc(p).eq) {
        if (!a) continue;
        for (const [k, v] of Object.entries(a.s ?? {})) out[k] += v;
        if (a.fx) out.fx[a.fx] = (out.fx[a.fx] ?? 0) + 1;
      }
      if (out.set4.length && !get(p, "f_set4")) set(p, "f_set4", 1);
    }
  } catch (e) {}
  equipCache.set(p.id, out);
  return out;
}
function equipOf(p) { return equipCache.get(p.id) ?? refreshEquip(p); }
// 同じ特殊効果は3つまで重なる（装備4つ＋アクセサリー3つで重ねすぎると強すぎるため）
const FX_STACK_MAX = 3;
function fxOf(p, name) { return Math.min(FX_STACK_MAX, (equipOf(p).fx ?? {})[name] ?? 0); }
function extra(p, k) { return equipOf(p)[k] + classBonus(p, k) + Math.min(10, get(p, "reb")) * REBIRTH_STAT; }
function stat(p, k) { return get(p, k) + extra(p, k); }

function needXp(lv) { return Math.floor(20 * Math.pow(lv, 1.6)) + 30; }
// 戦闘力：強さのめやす（レベル・ステータス・装備・職業・スキル・転生をまとめた数字）
function combatPower(p) {
  const lv = get(p, "level", 1), reb = get(p, "reb");
  const st = STAT_KEYS.reduce((a, k) => a + stat(p, k), 0);
  return Math.round(lv * 12 + st * 8 + spUsed(p) * 10 + (isAdv(p) ? 150 : clsIndex(p) >= 0 ? 50 : 0) + reb * 300);
}
function hpBoostLevel(p) { return Math.min(20, Math.floor(stat(p, "vit") / 2)) + (hasSet4(p, "overlord") ? 2 : 0); }
function hasSet4(p, k) { return (equipOf(p).set4 ?? []).includes(k); }
function speedLevel(p) { return Math.min(6, Math.floor(stat(p, "agi") / 5) + (hasSet4(p, "void") ? 1 : 0)); }
// 能力が高くなりすぎないように、80を超えた分は半分だけ効く
function soft(v, cap = 80) { return v <= cap ? v : cap + (v - cap) * 0.5; }
function strBonus(p) { return soft(stat(p, "str")) * 0.5; }
function maxMp(p) { return Math.round(20 + (get(p, "level", 1) - 1) * 2 + soft(stat(p, "int")) * 3); }
function getMp(p) { return Math.min(get(p, "mp", maxMp(p)), maxMp(p)); }
function magicMult(p) { return clsKey(p) === "mage" ? (isAdv(p) ? (advPath(p) === 2 ? 1.4 : 1.5) : 1.3) : 1; }
function healMult(p) { return clsKey(p) === "priest" ? (isAdv(p) ? (advPath(p) === 2 ? 1.6 : 2.0) : 1.5) : 1; }
function meleeMult(p) { return (clsKey(p) === "warrior" ? (isAdv(p) ? (advPath(p) === 2 ? 0.5 : 0.35) : 0.2) : 0) + (rampageOn(p) ? 0.3 : 0); }
function bowMult(p) { return clsKey(p) === "archer" ? (isAdv(p) ? (advPath(p) === 2 ? 0.45 : 0.5) : 0.3) : 0; }

function ensureEffect(p, id, level) {
  const cur = p.getEffect(id);
  if (cur && cur.duration < 1000000) return;
  if (level <= 0) { if (cur) p.removeEffect(id); return; }
  if (!cur || cur.amplifier !== level - 1) {
    if (cur) p.removeEffect(id);
    p.addEffect(id, LONG, { amplifier: level - 1, showParticles: false });
  }
}
function applyStats(p) {
  try { ensureEffect(p, "health_boost", hpBoostLevel(p)); ensureEffect(p, "speed", speedLevel(p)); } catch (e) {}
  try { if (hasSet4(p, "inferno")) p.addEffect("fire_resistance", 60, { showParticles: false }); } catch (e) {}
}
function applyTitle(p) {
  const t = p.getDynamicProperty("rpg:title");
  const g = guildOf(p);
  try { p.nameTag = `${typeof t === "string" && t ? `§6[${t}]§r ` : ""}${p.name}${g ? ` §b<${g.name}>` : ""}`; } catch (e) {}
}

// スキルツリー
function rankOf(p, key) { return get(p, "sk_" + key); }
function spUsed(p) { return Object.keys(SKILLS).reduce((a, k) => a + rankOf(p, k), 0); }
function spFree(p) { return Math.max(0, get(p, "level", 1) - 1 - spUsed(p)); }
function power(p, key) { return 1 + 0.15 * rankOf(p, key); }
function skillMp(p, key) { return Math.round(SKILLS[key].mp * (1 - 0.05 * rankOf(p, key))); }
function skillCd(p, key) { return Math.round(SKILLS[key].cd * (1 - 0.08 * rankOf(p, key))); }
function canUseSkill(p, s) { return (!s.cls || s.cls === clsKey(p)) && (!s.adv || (isAdv(p) && (s.path ?? 1) === advPath(p))); }

// =====================================================================
//  ワールドイベント状態
// =====================================================================
let worldEvent = null; // { type, endTick, id? }
let nextEventTick = 0;
function xpMult() { return (worldEvent?.type === "xp2" ? 2 : 1) * timeXpMult(); }
function goldMult() { return (worldEvent?.type === "gold2" ? 2 : 1) * timeGoldMult(); }

// ---- 時間・季節イベント ----
function jstNow() { return new Date(Date.now() + 9 * 3600 * 1000); }
function isWeekend() { const d = jstNow().getUTCDay(); return d === 0 || d === 6; }
function season() { return SEASONS[jstNow().getUTCMonth() + 1]; }
function timeXpMult() { return (isWeekend() ? 1.2 : 1) * (season()?.[0] === "春祭り" ? 1.1 : 1); }
function timeGoldMult() { return (isWeekend() ? 1.2 : 1) * (season()?.[0] === "夏祭り" ? 1.2 : 1); }
function timeDropMult() { return (isWeekend() ? 1.2 : 1) * (worldEvent?.type === "drop2" ? 2 : 1); }
function activeEventText() {
  if (worldEvent) return `§d${eventName(worldEvent.type)} ${mmss(worldEvent.endTick - system.currentTick)}`;
  if (isWeekend()) return "§e週末ボーナス（XP・お金・ドロップ+20%）";
  const s = season();
  return s ? `§a${s[0]}開催中` : "";
}
function eventsOn() { return cfg().events && world.getDynamicProperty("rpg:events") !== false; }

// =====================================================================
//  経験値
// =====================================================================
function addXp(p, amount) {
  try { ensureSeason(p); inc(p, "s_xp", Math.round(amount)); } catch (e) {}
  let lv = get(p, "level", 1);
  if (lv >= MAX_LEVEL) return;
  let xp = get(p, "xp") + amount;
  let ups = 0;
  while (lv < MAX_LEVEL && xp >= needXp(lv)) { xp -= needXp(lv); lv++; ups++; }
  set(p, "xp", lv >= MAX_LEVEL ? 0 : xp);
  if (ups > 0) {
    set(p, "level", lv);
    inc(p, "points", ups * POINTS_PER_LEVEL);
    set(p, "mp", maxMp(p));
    showTitle(p, "§6§lLEVEL UP!", { subtitle: `§fLv.${lv}  §d+${ups * POINTS_PER_LEVEL}ポイント §b+${ups}SP`, fadeInDuration: 5, stayDuration: 40, fadeOutDuration: 10 });
    sfx(p, "levelup");
    p.sendMessage(`§6レベルが §e${lv} §6に上がった！ §7ステータスポイントとスキルポイント(SP)を使おう`);
    for (const s of Object.values(SKILLS)) {
      if (s.lv > lv - ups && s.lv <= lv && canUseSkill(p, s)) p.sendMessage(`§b新スキル「${s.name}」が使えるようになった！ §7スキル画面で受け取ろう`);
    }
    if (lv >= ADV_LEVEL && lv - ups < ADV_LEVEL && clsIndex(p) >= 0) p.sendMessage("§6上位職に転職できるようになった！ §7メニューの「職業」から");
  }
}

// =====================================================================
//  敵のレベル
// =====================================================================
function areaLevel() { return 1; } // 外の世界は安全（敵はダンジョンにだけ出る）
function levelOf(e) {
  try {
    const v = e.getDynamicProperty("rpg:lv");
    if (typeof v === "number") return v;
    let lv = areaLevel(e.dimension, e.location) + Math.floor(Math.random() * 3) - 1;
    if (e.typeId === T.KNIGHT) lv += 2;
    if (BOSS_MIN_LV[e.typeId]) lv = Math.max(lv, BOSS_MIN_LV[e.typeId]);
    lv = Math.max(1, lv);
    e.setDynamicProperty("rpg:lv", lv);
    return lv;
  } catch (err) { return 1; }
}

// =====================================================================
//  実績
// =====================================================================
// 実績の保存：1つの数字に入るのは約50個までなので、45個目からは "ach2" に保存
function achSlot(i) { return i < 44 ? ["ach", i] : ["ach2", i - 44]; }
function hasAch(p, i) { const [k, b] = achSlot(i); return Math.floor(get(p, k) / Math.pow(2, b)) % 2 === 1; }
function achCount(p) { let n = 0; for (let i = 0; i < ACH.length; i++) if (hasAch(p, i)) n++; return n; }
function checkAch(p) {
  for (let i = 0; i < ACH.length; i++) {
    if (hasAch(p, i)) continue;
    let ok = false;
    try { ok = ACH[i].check(p); } catch (e) {}
    if (!ok) continue;
    { const [k, b] = achSlot(i); set(p, k, get(p, k) + Math.pow(2, b)); }
    world.sendMessage(`§6★ ${p.name} が実績「${ACH[i].name}」を達成！ §7称号 [${ACH[i].title}] を獲得`);
    sfx(p, "achieve");
    inc(p, "ticket");
    notify(p, `§6実績達成！ 「${ACH[i].name}」 §e福引き券+1 §7メニューの実績から称号をつけられます`, 80);
  }
  setScore(sb.ach, p, achCount(p));
}

// =====================================================================
//  デイリー・ログインボーナス
// =====================================================================
let dailyCache = { day: -1, list: [] };
function todayDaily() {
  if (dailyCache.day === dayNum()) return dailyCache.list;
  // 日付から決まる乱数なので、全員同じお題になる
  const rnd = seeded(dayNum() * 7919);
  const order = [...DAILY_POOL.keys()].map((i) => [rnd(), i]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  dailyCache = { day: dayNum(), list: order.slice(0, 3).map((i) => DAILY_POOL[i]) };
  return dailyCache.list;
}
function ensureDaily(p) {
  const d = dayNum();
  if (get(p, "dq_day", -1) !== d) {
    set(p, "dq_day", d);
    for (let i = 0; i < 3; i++) set(p, "dq_p" + i, 0);
    set(p, "dq_c", 0); set(p, "dq_all", 0);
  }
}
function dailyEvent(p, type, typeId, monster) {
  try { weeklyEvent(p, type, typeId, monster); } catch (e) {}
  try { guildQuestEvent(p, type, monster, typeId); } catch (e) {}
  ensureDaily(p);
  const list = todayDaily();
  list.forEach((q, i) => {
    let match = false;
    if (q.type === "kill") match = type === "kill" && q.targets.includes(typeId);
    else if (q.type === "anykill") match = type === "kill" && monster;
    else match = q.type === type;
    if (!match) return;
    const v = get(p, "dq_p" + i);
    if (v >= q.n) return;
    set(p, "dq_p" + i, v + 1);
    if (v + 1 >= q.n) { p.sendMessage(`§b【デイリー】「${q.text}」達成！ §7メニューのデイリーで報酬を受け取ろう`); sfx(p, "quest_step"); }
  });
}
// =====================================================================
//  ウィークリーチャレンジ（毎週月曜0時・日本時間に入れ替わり、全員同じお題）
// =====================================================================
const WEEKLY_POOL = [
  { text: "モンスターを300体倒す",       type: "anykill", n: 300, gold: 600, xp: 900 },
  { text: "ダンジョンを3回踏破",       type: "dungeon", n: 3,   gold: 800, xp: 1200 },
  { text: "ダンジョンの主（ギガントボアなど）を2体倒す",         type: "areaboss", n: 2,  gold: 900, xp: 1300 },
  { text: "遺跡の納品依頼を5回こなす",     type: "deliver", n: 5,   gold: 600, xp: 800 },
  { text: "装備強化に10回挑戦する",      type: "enhance", n: 10,  gold: 500, xp: 700 },
  { text: "アイテムを15回生産する",      type: "craft",   n: 15,  gold: 500, xp: 700 },
  { text: "スキルを100回使う",           type: "skill",   n: 100, gold: 500, xp: 700 },
  { text: "PvPアリーナで5回戦う",        type: "pvp",     n: 5,   gold: 600, xp: 800 },
  { text: "闇の騎士を20体倒す",          type: "kill", targets: [T.KNIGHT], n: 20, gold: 700, xp: 1000 },
  { text: "ゴブリン系を50体倒す",        type: "kill", targets: ["rpg:goblin", "rpg:goblin_archer"], n: 50, gold: 600, xp: 900 },
];
const WEEKLY_N = 2;
function weekNum() { return Math.floor((dayNum() + 3) / 7); } // 1970/1/1は木曜なので、+3で月曜はじまり
let weeklyCache = { week: -1, list: [] };
function thisWeekly() {
  const w = weekNum();
  if (weeklyCache.week === w) return weeklyCache.list;
  const rnd = seeded(w * 104729 + 17);
  const order = [...WEEKLY_POOL.keys()].map((i) => [rnd(), i]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  weeklyCache = { week: w, list: order.slice(0, WEEKLY_N).map((i) => WEEKLY_POOL[i]) };
  return weeklyCache.list;
}
function ensureWeekly(p) {
  const w = weekNum();
  if (get(p, "wk_week", -1) !== w) {
    set(p, "wk_week", w);
    for (let i = 0; i < WEEKLY_N; i++) set(p, "wk_p" + i, 0);
    set(p, "wk_c", 0); set(p, "wk_all", 0);
  }
}
function weeklyEvent(p, type, typeId, monster) {
  ensureWeekly(p);
  thisWeekly().forEach((q, i) => {
    let match = false;
    if (q.type === "kill") match = type === "kill" && q.targets.includes(typeId);
    else if (q.type === "anykill") match = type === "kill" && monster;
    else match = q.type === type;
    if (!match) return;
    const v = get(p, "wk_p" + i);
    if (v >= q.n) return;
    set(p, "wk_p" + i, v + 1);
    if (v + 1 >= q.n) { p.sendMessage(`§d【ウィークリー】「${q.text}」達成！ §7デイリーの画面から報酬を受け取ろう`); sfx(p, "quest_done"); }
  });
}
function weeklyReadyCount(p) {
  ensureWeekly(p);
  let n = 0;
  thisWeekly().forEach((q, i) => { if (get(p, "wk_p" + i) >= q.n && !(Math.floor(get(p, "wk_c") / Math.pow(2, i)) % 2)) n++; });
  return n;
}
async function weeklyMenu(p) {
  ensureWeekly(p);
  const list = thisWeekly(), lv = get(p, "level", 1);
  const claimed = (i) => Math.floor(get(p, "wk_c") / Math.pow(2, i)) % 2 === 1;
  const mult = 1 + lv / 10;
  const items = list.map((q, i) => {
    const v = get(p, "wk_p" + i), done = v >= q.n;
    const g = Math.round(q.gold * mult), x = Math.round(q.xp * mult);
    const label = claimed(i) ? `§8${q.text}\n§8受け取り済み` : done ? `§2${q.text}\n§2タップで報酬を受け取る` : `${q.text}\n§8${v}/${q.n}  §6${g}G §b${x}XP`;
    return [label, () => {
      if (claimed(i)) return weeklyMenu(p);
      if (get(p, "wk_p" + i) < q.n) { p.sendMessage("§7まだ達成していません"); return weeklyMenu(p); }
      set(p, "wk_c", get(p, "wk_c") + Math.pow(2, i));
      addGold(p, g);
      addXp(p, x);
      sfx(p, "quest_done");
      notify(p, `§dウィークリー報酬 §6+${g}G §b+${x}XP`);
      if (list.every((_, k) => claimed(k)) && !get(p, "wk_all")) {
        set(p, "wk_all", 1); inc(p, "wk_alldone");
        give(p, makeGear(Math.random() < 0.15 ? 3 : 2, lv));
        give(p, new ItemStack("rpg:xp_elixir", 2)); addTickets(p, 3, "ウィークリー全達成");
        showTitle(p, "§d§lウィークリー全達成！", { subtitle: "§fエピック以上の装備＋経験の秘薬×2", fadeInDuration: 5, stayDuration: 60, fadeOutDuration: 10 });
        world.sendMessage(`§d${p.name} が今週のウィークリーチャレンジをすべて達成した！`);
        sfx(p, "achieve");
        checkAch(p);
      }
      return weeklyMenu(p);
    }];
  });
  items.push(["戻る", () => dailyMenu(p)]);
  // 次の月曜0時（日本時間）まで
  const now = Date.now() + 9 * 3600 * 1000;
  const left = (weekNum() + 1) * 7 * 86400000 - 3 * 86400000 - now;
  return menu(p, "§lウィークリーチャレンジ",
    `§7毎週月曜0時（日本時間）に入れ替わります。残り ${Math.floor(left / 86400000)}日${Math.floor((left % 86400000) / 3600000)}時間\n§7デイリーより大変なぶん、報酬も大きめ。全部達成するとエピック以上の装備！\n§7報酬はレベルが高いほど増えます。`, items);
}

function loginCheck(p) {
  const today = dayNum(), last = get(p, "login_day", -1);
  if (last === today) return;
  const streak = last === today - 1 ? get(p, "streak") + 1 : 1;
  set(p, "login_day", today);
  set(p, "streak", streak);
  setScore(sb.streak, p, streak);
  const gold = 50 * Math.min(streak, 7) + (season()?.[0] === "冬祭り" ? 100 : 0);
  addGold(p, gold);
  // 銀行の利息（1日1%・最大500G、最大7日分）
  const bank = get(p, "bank");
  if (bank > 0 && last >= 0) {
    const days = Math.min(7, today - last);
    const interest = Math.min(500, Math.floor(bank * 0.01)) * days;
    if (interest > 0) { set(p, "bank", bank + interest); p.sendMessage(`§6【銀行】利息 +${interest}G がつきました（預金 ${bank + interest}G）`); }
  }
  let extraText = "";
  if (streak % 7 === 0) {
    give(p, new ItemStack("rpg:xp_elixir", 1));
    give(p, makeGear(streak >= 14 ? 2 : 1, get(p, "level", 1)));
    extraText = " ＋経験の秘薬＋レア装備";
  }
  showTitle(p, "§e§lログインボーナス", { subtitle: `§f${streak}日連続！ §6${gold}G${extraText}`, fadeInDuration: 5, stayDuration: 60, fadeOutDuration: 10 });
  p.sendMessage(`§e【ログインボーナス】${streak}日連続ログイン！ §6+${gold}G${extraText} §7（7日ごとに特別報酬）`);
  sfx(p, "reward");
}

// =====================================================================
//  パーティ
// =====================================================================
const parties = new Map();
const memberOf = new Map();
const invites = new Map();
let partySeq = 1;
function saveParties() {
  const o = {};
  for (const [id, pt] of parties) o[id] = { leader: pt.leader, members: [...pt.members] };
  try { world.setDynamicProperty("rpg:parties", JSON.stringify(o)); } catch (e) {}
}
function loadParties() {
  let o = {};
  try { o = JSON.parse(world.getDynamicProperty("rpg:parties") ?? "{}"); } catch (e) {}
  for (const [k, v] of Object.entries(o)) {
    const id = Number(k);
    if (!v.members?.length || v.members.length < 2) continue;
    parties.set(id, { leader: v.leader, members: new Set(v.members) });
    for (const m of v.members) memberOf.set(m, id);
    partySeq = Math.max(partySeq, id + 1);
  }
}
// 同じtick内ではプレイヤー一覧を使い回す（getAllPlayers の呼び出しを大幅に削減）
let plCache = [], plMap = new Map(), plTick = -1;
function allPlayers() {
  if (plTick !== system.currentTick) {
    plCache = world.getAllPlayers();
    plMap = new Map(plCache.map((p) => [p.id, p]));
    plTick = system.currentTick;
  }
  return plCache;
}
function playerById(id) { allPlayers(); return plMap.get(id); }
function partyOf(p) { const id = memberOf.get(p.id); return id !== undefined ? parties.get(id) : undefined; }
function sameParty(a, b) { const x = memberOf.get(a.id); return x !== undefined && x === memberOf.get(b.id); }
function partyNear(p, range = 32) {
  const party = partyOf(p);
  if (!party) return [p];
  return allPlayers().filter((m) => party.members.has(m.id) &&
    (m.id === p.id || (m.dimension.id === p.dimension.id && dist(m.location, p.location) <= range)));
}
function partyMessage(party, msg) { for (const id of party.members) playerById(id)?.sendMessage(msg); }
function leaveParty(playerId, name = "メンバー") { leavePartyInner(playerId, name); saveParties(); }
function leavePartyInner(playerId, name) {
  const pid = memberOf.get(playerId);
  if (pid === undefined) return;
  const party = parties.get(pid);
  memberOf.delete(playerId);
  if (!party) return;
  party.members.delete(playerId);
  if (party.members.size <= 1) {
    for (const id of party.members) { memberOf.delete(id); playerById(id)?.sendMessage("§7パーティは解散しました"); }
    parties.delete(pid);
    return;
  }
  partyMessage(party, `§7${name} がパーティを抜けました`);
  if (party.leader === playerId) {
    party.leader = [...party.members][0];
    partyMessage(party, `§e${playerById(party.leader)?.name ?? "?"} が新しいリーダーです`);
  }
}

// =====================================================================
//  メニュー（ステータスの書）
// =====================================================================
function summary(p) {
  const lv = get(p, "level", 1);
  let ev = "";
  if (worldEvent) ev = `\n§d開催中: ${eventName(worldEvent.type)}（残り ${mmss(worldEvent.endTick - system.currentTick)}）`;
  const reb = get(p, "reb");
  return `§eLv.${lv}${reb ? ` §d転生${reb}` : ""} §f${clsName(p)}  §c戦闘力 ${combatPower(p)}  §bMP ${getMp(p)}/${maxMp(p)}  §6${getGold(p)}G\n` +
    (lv >= MAX_LEVEL ? "§6レベルMAX" : `§7次のレベルまで ${needXp(lv) - get(p, "xp")} XP`) +
    `\n§7今いる場所: ${areaName(p)}` + ev;
}
function dailyReadyCount(p) {
  ensureDaily(p);
  let n = 0;
  todayDaily().forEach((q, i) => { if (get(p, "dq_p" + i) >= q.n && !(Math.floor(get(p, "dq_c") / Math.pow(2, i)) % 2)) n++; });
  return n;
}
async function mainMenu(p) {
  claimPayout(p);
  set(p, "tut_open", 1);
  const items = [];
  const tut = get(p, "tut");
  if (tut < TUTORIAL.length) items.push([`§e§lチュートリアル（${tut + 1}/${TUTORIAL.length}）\n§r§8${TUTORIAL[tut].text}`, () => tutorialMenu(p)]);
  const inv = invites.get(p.id);
  if (inv !== undefined && parties.has(inv)) items.push(["§bパーティ招待が届いています！", () => inviteForm(p)]);
  const Dm = dungeonOfPlayer(p.id);
  if (Dm) items.push([`§6§l${dgTitle(Dm)}（戻る・抜ける）`, () => dungeonInsideMenu(p, Dm)]);
  else items.push([nearPortal(p, 6) ? "§d§lダンジョンを選ぶ（ポータル）" : "§dダンジョン §7(遺跡のポータルへ案内)", () => {
    if (nearPortal(p, 6)) return dungeonMenu(p);
    const v = loadVillageCached();
    if (!v) { p.sendMessage("§7始まりの遺跡がまだないので、ここから入場できます（管理者メニューで遺跡を建てられます）"); return dungeonMenu(p); }
    setNav(p, { name: "遺跡のポータル", dim: v.dim, x: v.x + 0.5, y: v.y, z: v.z + 0.5 });
  }]);
  items.push([`冒険バッグ §7(${loadBag(p).length}/${bagCap(p)})`, () => bagMenu(p)]);
  items.push(["持ち物の整理（自動売却・自動でバッグへ）", () => invMenu(p)]);
  items.push([`アクセサリー §7(${loadAcc(p).eq.filter(Boolean).length}/3)`, () => accMenu(p)]);
  items.push(["ステータス", () => statusMenu(p)]);
  items.push([clsIndex(p) < 0 ? "§2職業を選ぶ" : (!isAdv(p) && get(p, "level", 1) >= ADV_LEVEL ? "§6職業（上位職に転職できます）" : "職業"), () => classMenu(p)]);
  items.push([`スキル${spFree(p) > 0 ? ` §b(SP ${spFree(p)})` : ""}`, () => skillMenu(p)]);
  items.push(["クエスト／ストーリー", () => questMenu(p)]);
  const dr = dailyReadyCount(p) + weeklyReadyCount(p);
  items.push([`デイリー／ウィークリー${dr > 0 ? ` §a(受取 ${dr})` : ""}`, () => dailyMenu(p)]);
  items.push(["実績・称号", () => achMenu(p)]);
  items.push([`魔物図鑑 §7(${bestiaryDone(p)}/${BESTIARY.length})`, () => bestiaryMenu(p)]);
  items.push([`遺跡の納品依頼 §7(評判: ${REP_RANKS[repRank(p)][1]})`, () => deliveryMenu(p)]);
  items.push([get(p, "pet_type", -1) >= 0 ? `ペット §7(Lv.${get(p, "pet_lv", 1)})` : "ペット", () => petMenu(p)]);
  items.push([`工房（生産） §7(Lv.${get(p, "craft_lv", 1)})`, () => craftMenu(p)]);
  items.push(["ライフスキル（採掘・農業・釣り）", () => lifeMenu(p)]);
  items.push([get(p, "mount_own") ? `マウント §7(Lv.${get(p, "mount_lv", 1)})` : "マウント", () => mountMenu(p)]);
  if (get(p, "level", 1) >= MAX_LEVEL) items.push(["§6§l転生する", () => rebirthMenu(p)]);
  items.push(["パーティ", () => partyMenu(p)]);
  items.push([guildInvites.has(p.id) ? "§bギルド（招待が届いています）" : "ギルド", () => guildMenuG(p)]);
  items.push([arena.queue.includes(p.id) ? "§ePvPアリーナ（待機中）" : "PvPアリーナ", () => arenaMenu(p)]);
  items.push([getNav(p) ? `ナビ §b(${getNav(p).name})` : "ナビ（目的地）", () => navMenu(p)]);
  items.push(["ワープ", () => warpMenu(p, false)]);
  items.push(["シーズンランキング", () => seasonMenu(p)]);
  items.push([`操作モード §7(${["自動", "PC", "スマホ"][ctrlMode(p) + 1]}${ctrlMode(p) < 0 ? `：${isMobile(p) ? "スマホ" : "PC"}と判定` : ""})`, () => menu(p, "§l操作モード",
    "§f武器スキルの出し方を選べます。\n\n§ePC§f：武器を持って右クリック（弓・槍はしゃがんで右クリック）\n§eスマホ§f：武器を持ってしゃがむ（しゃがみボタンを押す）\n§e自動§f：使っている機械に合わせて自動で切り替え\n\n§7※スマホモードでは、しゃがむたびに武器スキルが出ます。しゃがんで移動したいときは、武器以外を持つか、PCモードにしてください。",
    [["自動", () => { set(p, "ctrl", -1); ctrlCache.delete(p.id); p.sendMessage(`§a操作モード：自動（${isMobile(p) ? "スマホ" : "PC"}と判定）`); }],
     ["PC（右クリック）", () => { set(p, "ctrl", 0); ctrlCache.delete(p.id); p.sendMessage("§a操作モード：PC（右クリックで武器スキル）"); }],
     ["スマホ（しゃがむ）", () => { set(p, "ctrl", 1); ctrlCache.delete(p.id); p.sendMessage("§a操作モード：スマホ（しゃがむと武器スキル）"); }],
     ["戻る", () => mainMenu(p)]])]);
  items.push(["スポーン地点に戻る", () => homeConfirm(p)]);
  if (cfg().personal) items.push([get(p, "board_off") ? "情報ボードを表示する" : "情報ボードを隠す", () => {
    const off = get(p, "board_off") ? 0 : 1;
    set(p, "board_off", off);
    boardLast.set(p.id, "");
    try { pushScreen(p, true); } catch (e) {}
    p.sendMessage(off ? "§7情報ボードを隠しました" : "§7情報ボードを表示します");
  }]);
  items.push([get(p, "sfx_off") ? "効果音をオンにする" : "効果音をオフにする", () => {
    const off = get(p, "sfx_off") ? 0 : 1;
    set(p, "sfx_off", off);
    p.sendMessage(off ? "§7アドオンの効果音をオフにしました" : "§7アドオンの効果音をオンにしました");
    if (!off) sfx(p, "ui_ok");
  }]);
  if (cfg().personal && !get(p, "board_off")) items.push([get(p, "board_mini") ? "情報ボードを全部表示" : "情報ボードを小さく", () => {
    const mini = get(p, "board_mini") ? 0 : 1;
    set(p, "board_mini", mini);
    p.sendMessage(mini ? "§7情報ボードを小さくしました（レベル・所持金・場所など）" : "§7情報ボードを全部表示します");
  }]);
  items.push(["閉じる", null]);
  return menu(p, "§lメニュー", summary(p), items);
}
async function statusMenu(p) {
  equipSig.delete(p.id);
  refreshEquip(p);
  const lv = get(p, "level", 1), xp = get(p, "xp"), need = needXp(lv), pts = get(p, "points");
  const hp = p.getComponent("minecraft:health");
  const body = [
    `§eレベル: §f${lv}${lv >= MAX_LEVEL ? " §6(MAX)" : ""}   §e職業: §f${clsName(p)}   §c戦闘力: §f${combatPower(p)}`,
    lv >= MAX_LEVEL ? "" : `§e経験値: §f${xp} / ${need}  ${bar(xp, need, 10)}`,
    `§eHP: §f${Math.ceil(hp?.currentValue ?? 0)} / ${20 + hpBoostLevel(p) * 4}   §bMP: §f${getMp(p)} / ${maxMp(p)}`,
    `§c攻撃ボーナス: §f+${strBonus(p).toFixed(1)}   §a移動速度: §f+${speedLevel(p) * 20}%`,
    `§6所持金: §f${getGold(p)}G   §7討伐数: ${get(p, "kills")}`,
    "§7（ ）内は装備と職業のボーナス",
    ...Object.entries(equipOf(p).sets ?? {}).map(([k, n]) => `§dセット「${SETS[k].name}」 ${n}/4 ${n >= 4 ? "§a" + SETS[k].desc4 : n >= 2 ? "§a2セット効果発動中" : "§8(2つで効果)"}`),
    ...(Object.keys(equipOf(p).fx ?? {}).length ? [`§c特殊効果: §f${Object.entries(equipOf(p).fx).map(([k, n]) => `${k}×${Math.min(n, FX_STACK_MAX)}${n > FX_STACK_MAX ? "§8(上限)§f" : ""}`).join("  ")}`] : []),
    "",
    `§d残りポイント: §f${pts}`,
  ].join("\n");
  const items = STAT_KEYS.map((k) => [
    `${STATS[k]}: ${get(p, k)}${extra(p, k) ? ` §2(+${extra(p, k)})` : ""}\n${pts > 0 ? "§2タップで +1" : "§8ポイントなし"}`,
    () => {
      if (get(p, "points") <= 0) { p.sendMessage("§cポイントが足りません"); return statusMenu(p); }
      inc(p, k); inc(p, "points", -1);
      sfx(p, "ui_ok");
      applyStats(p);
      return statusMenu(p);
    },
  ]);
  if (pts > 1) items.push(["§dポイントをまとめて振る", () => bulkStats(p)]);
  items.push(["戻る", () => mainMenu(p)]);
  return menu(p, "§lステータス", body, items);
}

// スライダーでまとめてポイントを振る
function bulkStatsForm(pts, legacy) {
  const f = new ModalFormData().title("ポイントをまとめて振る");
  STAT_KEYS.forEach((k, i) => {
    const label = `${i === 0 ? `§d残りポイント: ${pts}\n§7合計が残りポイント以下になるように選んでください\n\n` : ""}§f${STATS[k]}`;
    if (legacy) f.slider(label, 0, pts, 1, 0); else f.slider(label, 0, pts, { valueStep: 1, defaultValue: 0 });
  });
  return f;
}
async function bulkStats(p) {
  const pts = get(p, "points");
  if (pts <= 0) return statusMenu(p);
  let f;
  try { f = bulkStatsForm(pts, false); } catch (e) { f = bulkStatsForm(pts, true); }
  let r = await show(p, f);
  if (r === undefined) { try { r = await show(p, bulkStatsForm(pts, true)); } catch (e) {} }
  if (!r || r.canceled || !r.formValues) return statusMenu(p);
  const add = r.formValues.map((v) => Math.max(0, Math.floor(Number(v) || 0)));
  const sum = add.reduce((a, b) => a + b, 0);
  if (sum <= 0) return statusMenu(p);
  if (sum > get(p, "points")) { p.sendMessage(`§c合計 ${sum} は残りポイント（${get(p, "points")}）より多いです`); return bulkStats(p); }
  STAT_KEYS.forEach((k, i) => { if (add[i]) inc(p, k, add[i]); });
  inc(p, "points", -sum);
  applyStats(p);
  sfx(p, "upgrade");
  p.sendMessage(`§a${STAT_KEYS.map((k, i) => add[i] ? `${k.toUpperCase()}+${add[i]}` : "").filter(Boolean).join(" ")} を振りました`);
  return statusMenu(p);
}

// ---- 職業 ----
async function classMenu(p) {
  const ci = clsIndex(p), lv = get(p, "level", 1);
  let body;
  if (ci < 0) body = "職業を選ぶと、レベルが上がるほどステータスにボーナスがつき、専用スキルが使えるようになります。\n§7最初の1回は無料です。";
  else body = `§e現在の職業: ${clsName(p)}\n§7${isAdv(p) ? (advPath(p) === 2 ? CLASSES[ci].adv2Desc : CLASSES[ci].advDesc) : CLASSES[ci].desc}\n${passiveText(CLASSES[ci].key)}\n\n§f転職（基本職の変更）: ${CLASS_CHANGE_COST}G\n§7※転職すると上位職は解除されます`;
  const items = [];
  if (ci >= 0 && !isAdv(p)) {
    const inTrial = get(p, "trial") === ci + 1;
    const st = inTrial ? trialStatus(p) : null;
    if (inTrial) body += `\n\n§6【${CLASSES[ci].adv}への試練】\n` + st.lines.join("\n");
    items.push([`${lv >= ADV_LEVEL ? "§6" : "§8"}${inTrial ? (st.ok ? "§a試練を達成！上位職に転職する" : "上位職への試練（挑戦中）") : `上位職「${CLASSES[ci].adv}」への試練を受ける`}\n§8Lv${ADV_LEVEL}以上・試練の達成・${ADV_COST}G`, () => advanceClass(p)]);
  }
  if (ci >= 0 && isAdv(p)) {
    const c = CLASSES[ci], other = advPath(p) === 2 ? 1 : 2;
    items.push([`§6上位職の道を変える（${advName(c, other)}へ）\n§8${ADV_SWITCH_COST}G`, () => switchAdvPath(p, other)]);
  }
  CLASSES.forEach((c, i) => items.push([`${i === ci ? "§2[現在] " : ""}${c.name}\n§8${c.desc}`, () => chooseClass(p, i)]));
  items.push(["戻る", () => mainMenu(p)]);
  return menu(p, "§l職業", body, items);
}
async function chooseClass(p, i) {
  const ci = clsIndex(p);
  if (i === ci) return classMenu(p);
  const c = CLASSES[i], s = SKILLS[c.skill], cost = ci < 0 ? 0 : CLASS_CHANGE_COST;
  return menu(p, "確認", `§e${c.name}§fになりますか？\n§7${c.desc}\n${passiveText(c.key)}\n§f専用スキル: §b${s.name}§f（Lv${s.lv}〜）\n§7${s.desc}\n§f上位職: §6${c.adv}§f（Lv${ADV_LEVEL}〜）${cost ? `\n\n§6費用: ${cost}G（所持 ${getGold(p)}G）` : ""}`, [
    ["§aはい", () => {
      if (cost && getGold(p) < cost) return p.sendMessage("§cお金が足りません");
      if (cost) addGold(p, -cost);
      set(p, "cls", i); set(p, "adv", 0);
      setScore(sb.cls, p, clsScore(i, false));
      showTitle(p, `§e${c.name}`, { subtitle: "§fになった！", fadeInDuration: 5, stayDuration: 40, fadeOutDuration: 10 });
      sfx(p, "class_up");
      p.sendMessage(`§e${c.name}になった！ §7専用スキル「${s.name}」はLv${s.lv}からスキル画面で受け取れます`);
      applyStats(p);
    }],
    ["戻る", () => classMenu(p)],
  ]);
}
async function advanceClass(p) {
  const ci = clsIndex(p), c = CLASSES[ci];
  if (!c || isAdv(p)) return;
  if (get(p, "level", 1) < ADV_LEVEL) { p.sendMessage(`§cLv${ADV_LEVEL}以上で転職できます`); return classMenu(p); }
  const u = SKILLS[c.ult];
  if (get(p, "trial") !== ci + 1) {
    return menu(p, "転職の試練", `§6${c.adv}§fになるには、試練を乗り越える必要があります。\n\n` + TRIALS[c.key].map((t) => `§f・${t[3]}`).join("\n") + `\n\n§7試練を受けたあとに倒した数だけ数えます。\n§7エリアボスは、そのエリアで魔物をたくさん倒すと現れます。`, [
      ["§6試練を受ける", () => { startTrial(p); return classMenu(p); }],
      ["戻る", () => classMenu(p)],
    ]);
  }
  const ts = trialStatus(p);
  if (!ts.ok) return menu(p, "転職の試練（挑戦中）", ts.lines.join("\n") + "\n\n§7すべて達成すると転職できます", [["戻る", () => classMenu(p)]]);
  const u2 = SKILLS[c.ult2];
  const become = (path) => {
      if (getGold(p) < ADV_COST) return p.sendMessage("§cお金が足りません");
      if (!trialStatus(p).ok) return p.sendMessage("§c試練の条件がそろっていません");
      for (const [kind, id, n] of TRIALS[c.key]) if (kind === "item") removeItem(p, id, n);
      addGold(p, -ADV_COST);
      set(p, "adv", path); set(p, "trial", 0); set(p, "f_trial", 1);
      setScore(sb.cls, p, clsScore(ci, true));
      for (let i = 0; i < 20; i++) particle(p.dimension, "minecraft:totem_particle", { x: p.location.x, y: p.location.y + 1, z: p.location.z });
      showTitle(p, `§6§l${advName(c, path)}`, { subtitle: "§fに覚醒した！", fadeInDuration: 5, stayDuration: 60, fadeOutDuration: 10 });
      world.sendMessage(`§6${p.name} が上位職「${advName(c, path)}」に覚醒した！`);
      sfx(p, "class_up");
      applyStats(p);
      checkAch(p);
  };
  return menu(p, "上位職への転職", `§f上位職は2つの道から選べます。\n\n§6${c.adv}§f\n§7${c.advDesc}\n§f奥義: §b${u.name}§7（${u.desc}）\n\n§c${c.adv2}§f\n§7${c.adv2Desc}\n§f奥義: §b${u2.name}§7（${u2.desc}）\n\n§7あとから職業メニューで道を変えることもできます（${ADV_SWITCH_COST}G）\n§6費用: ${ADV_COST}G（所持 ${getGold(p)}G）`, [
    [`§6${c.adv}になる`, () => become(1)],
    [`§c${c.adv2}になる`, () => become(2)],
    ["戻る", () => classMenu(p)],
  ]);
}

// ---- スキル（スキルツリー）----
async function skillMenu(p) {
  const lv = get(p, "level", 1);
  const items = Object.entries(SKILLS).map(([key, s]) => {
    const clsLabel = s.cls ? CLASSES.find((c) => c.key === s.cls)[s.adv ? (s.path === 2 ? "adv2" : "adv") : "name"] : "";
    const usable = lv >= s.lv && canUseSkill(p, s);
    const r = rankOf(p, key);
    return [`${usable ? "§1" : "§8"}${s.name} §r${r > 0 ? `§6R${r}` : ""} Lv${s.lv}${s.cls ? ` §5[${clsLabel}]` : ""}\n§8${s.desc}`, () => skillDetail(p, key)];
  });
  items.push(["§6武器スキル（右クリック）一覧", () => menu(p, "§l武器スキル",
    "§f武器を持って§b右クリック§f（スマホは§bしゃがむ§f）と、その武器のスキルが出ます（MPを使います）。\n§f§l左クリック／タップ§r§fは通常攻撃で、武器ごとに特徴があります。\n§7武器の強化値・レア度が高いほど、スキルの威力が上がります。\n\n" +
    Object.entries(TYPE_SKILL).map(([t, k]) => `§e${WTYPE_JP[t]}§f：${WSKILL[k].name}${WSKILL[k].sneak ? "（しゃがんで右クリック）" : ""} §7MP${WSKILL[k].mp}\n§8  ${WSKILL[k].desc}`).join("\n") +
    "\n\n§6ユニーク武器\n" + Object.entries(UNIQUE_SKILL).map(([id, k]) => `§6${UNIQUE[id].name.replace(/§./g, "")}§f：${WSKILL[k].name}`).join("\n") +
    "\n\n§f§l通常攻撃の特徴\n§r§e剣§f：3回目の攻撃が強打（三連撃）\n§e斧§f：たまに敵の攻撃力を下げる\n§e杖§f：INT（魔力）で殴る\n§eメイス§f：たまに敵を気絶させる\n§e弓§f：ふつうに矢を撃つ",
    [["戻る", () => skillMenu(p)]])]);
  items.push(["§b呪文の触媒（組み合わせ詠唱）", () => menu(p, "§l組み合わせ詠唱",
    "§f「呪文の触媒」を持って、3回続けて使うと魔法が出ます。\n§bR§f＝ふつうに使う　§dL§f＝しゃがんで使う\n§7（巻物がなくても、覚えたスキルなら使えます）\n\n" + COMBO_HELP.map(([k, v]) => `§e${k}  §f${v}`).join("\n"),
    [["触媒を受け取る", () => { if (!hasItem(p, "rpg:spell_focus")) give(p, new ItemStack("rpg:spell_focus", 1)); return skillMenu(p); }], ["戻る", () => skillMenu(p)]])]);
  items.push([`§cスキルリセット（${SKILL_RESET_COST}G）`, () => skillReset(p)]);
  items.push(["戻る", () => mainMenu(p)]);
  return menu(p, "§lスキル",
    `§bスキルポイント: ${spFree(p)}§7（レベルアップで1もらえる）\n§7スキルを選ぶと、巻物の受け取りやランク強化ができます。\nランク1ごとに 威力+15% ／ MP-5% ／ クールダウン-8%（最大R${SKILL_MAX_RANK}）`, items);
}
async function skillDetail(p, key) {
  const s = SKILLS[key], lv = get(p, "level", 1), r = rankOf(p, key);
  const clsLabel = s.cls ? CLASSES.find((c) => c.key === s.cls)[s.adv ? (s.path === 2 ? "adv2" : "adv") : "name"] : "";
  const usable = lv >= s.lv && canUseSkill(p, s);
  const body = `§e${s.name}§f  ランク ${r}/${SKILL_MAX_RANK}\n§7${s.desc}\n\n§f必要: Lv${s.lv}${s.cls ? `・${clsLabel}` : ""}\n§b消費MP: ${skillMp(p, key)}   §fクールダウン: ${(skillCd(p, key) / 20).toFixed(1)}秒\n§c威力: ${Math.round(power(p, key) * 100)}%\n\n§bスキルポイント: ${spFree(p)}`;
  const items = [];
  items.push(["巻物を受け取る", () => {
    if (!usable) { p.sendMessage(s.cls && !canUseSkill(p, s) ? `§c${clsLabel}専用のスキルです` : `§cLv${s.lv}になると覚えられます`); return skillDetail(p, key); }
    if (hasItem(p, s.item)) { p.sendMessage("§7もう持っています"); return skillDetail(p, key); }
    give(p, new ItemStack(s.item, 1));
    sfx(p, "ui_ok");
    p.sendMessage(`§b「${s.name}」の巻物を受け取った！ 手に持って使うと発動します`);
    return skillDetail(p, key);
  }]);
  if (r < SKILL_MAX_RANK) {
    items.push([`${usable && spFree(p) > 0 ? "§2" : "§8"}ランクアップ（SP 1）`, () => {
      if (!usable) { p.sendMessage("§cまだ使えないスキルは強化できません"); return skillDetail(p, key); }
      if (spFree(p) <= 0) { p.sendMessage("§cスキルポイントが足りません"); return skillDetail(p, key); }
      inc(p, "sk_" + key);
      sfx(p, "upgrade");
      notify(p, `§6${s.name} がランク${r + 1}になった！`);
      return skillDetail(p, key);
    }]);
  }
  items.push(["戻る", () => skillMenu(p)]);
  return menu(p, "§lスキル詳細", body, items);
}
async function skillReset(p) {
  return menu(p, "スキルリセット", `すべてのスキルランクを0に戻し、スキルポイントを返します。\n§6費用: ${SKILL_RESET_COST}G（所持 ${getGold(p)}G）`, [
    ["§cリセットする", () => {
      if (getGold(p) < SKILL_RESET_COST) { p.sendMessage("§cお金が足りません"); return skillMenu(p); }
      addGold(p, -SKILL_RESET_COST);
      for (const k of Object.keys(SKILLS)) set(p, "sk_" + k, 0);
      p.sendMessage("§eスキルランクをリセットしました");
      return skillMenu(p);
    }],
    ["戻る", () => skillMenu(p)],
  ]);
}

// ---- クエスト表示 ----
function questText(p) {
  const qi = get(p, "quest", -1);
  if (qi < 0) return "§7受注中のクエストはありません。";
  const Q = QUESTS[qi], prog = get(p, "qprog");
  return `§e受注中: ${Q.name}\n§f${Q.label}を倒す: ${prog} / ${Q.count}` + (prog >= Q.count ? "\n§a達成！ギルド受付に報告しよう" : "");
}
async function questMenu(p) {
  const items = [];
  if (get(p, "quest", -1) >= 0) items.push(["クエストをあきらめる", () => abandon(p, () => questMenu(p))]);
  items.push(["戻る", () => mainMenu(p)]);
  return menu(p, "§lクエスト／ストーリー", "§l§6【ストーリー】§r\n" + storyText(p) + "\n\n§l§6【クエスト】§r\n" + questText(p) + "\n\n§7どちらもギルド受付で進めます", items);
}
async function abandon(p, back) {
  return menu(p, "確認", "本当にあきらめますか？（進行状況は消えます）", [
    ["§cあきらめる", () => { set(p, "quest", -1); set(p, "qprog", 0); p.sendMessage("§7クエストをあきらめました"); return back(); }],
    ["やめておく", back],
  ]);
}

// ---- デイリー ----
async function dailyMenu(p) {
  ensureDaily(p);
  const list = todayDaily(), lv = get(p, "level", 1);
  const claimed = (i) => Math.floor(get(p, "dq_c") / Math.pow(2, i)) % 2 === 1;
  const mult = 1 + lv / 10;
  const items = list.map((q, i) => {
    const v = get(p, "dq_p" + i), done = v >= q.n;
    const label = claimed(i) ? `§8${q.text}\n§8受け取り済み` : done ? `§2${q.text}\n§2タップで報酬を受け取る` : `${q.text}\n§8${v}/${q.n}`;
    return [label, () => {
      if (claimed(i)) return dailyMenu(p);
      if (!done) { p.sendMessage("§7まだ達成していません"); return dailyMenu(p); }
      set(p, "dq_c", get(p, "dq_c") + Math.pow(2, i));
      addGold(p, Math.round(q.gold * mult));
      addXp(p, Math.round(q.xp * mult));
      sfx(p, "info");
      notify(p, `§bデイリー報酬 §6+${Math.round(q.gold * mult)}G §b+${Math.round(q.xp * mult)}XP`);
      if ([0, 1, 2].every(claimed) && !get(p, "dq_all")) {
        set(p, "dq_all", 1); set(p, "f_dailyall", 1);
        addGold(p, 300); addTickets(p, 1, "デイリー全達成");
        showTitle(p, "§b§lデイリー全達成！", { subtitle: "§f300G＋福引き券", fadeInDuration: 5, stayDuration: 50, fadeOutDuration: 10 });
        sfx(p, "achieve");
        checkAch(p);
      }
      return dailyMenu(p);
    }];
  });
  const wr = weeklyReadyCount(p);
  items.push([`§d§lウィークリーチャレンジ${wr > 0 ? ` §r§a(受取 ${wr})` : ""}`, () => weeklyMenu(p)]);
  items.push(["戻る", () => mainMenu(p)]);
  const now = Date.now() + 9 * 3600 * 1000;
  const left = 86400000 - (now % 86400000);
  return menu(p, "§lデイリー",
    `§7毎日0時（日本時間）に入れ替わります。残り ${Math.floor(left / 3600000)}時間${Math.floor((left % 3600000) / 60000)}分\n§7報酬はレベルが高いほど増えます。3つ全部で特別報酬！\n§e連続ログイン: ${get(p, "streak")}日`, items);
}

// ---- 実績・称号 ----
async function achMenu(p) {
  checkAch(p);
  const lines = ACH.map((a, i) => `${hasAch(p, i) ? "§a■" : "§8□"} ${a.name}§7 - ${a.desc} §6[${a.title}]`);
  const cur = p.getDynamicProperty("rpg:title");
  return menu(p, "§l実績・称号", `§e達成: ${achCount(p)} / ${ACH.length}   §f称号: ${typeof cur === "string" && cur ? `§6[${cur}]` : "§7なし"}\n\n` + lines.join("\n"), [
    ["称号を選ぶ", () => titleMenu(p)],
    ["戻る", () => mainMenu(p)],
  ]);
}
async function titleMenu(p) {
  const owned = ACH.filter((a, i) => hasAch(p, i)).map((a) => a.title);
  const uniq = [...new Set([...owned, ...extraTitles(p)])];
  const items = uniq.map((t) => [`§6[${t}]`, () => { p.setDynamicProperty("rpg:title", t); applyTitle(p); p.sendMessage(`§e称号を [${t}] にしました`); }]);
  items.push(["称号をはずす", () => { p.setDynamicProperty("rpg:title", undefined); applyTitle(p); p.sendMessage("§7称号をはずしました"); }]);
  items.push(["戻る", () => achMenu(p)]);
  return menu(p, "§l称号を選ぶ", uniq.length ? "名前の上に表示する称号を選んでください" : "§7まだ称号を持っていません。実績を達成しよう！", items);
}

// ---- スポーン地点に戻る ----
const homeCd = new Map();
async function homeConfirm(p) {
  const left = (homeCd.get(p.id) ?? 0) - system.currentTick;
  if (left > 0) { p.sendMessage(`§cあと${Math.ceil(left / 20)}秒で使えます`); return; }
  const sp = p.getSpawnPoint?.();
  return menu(p, "§lスポーン地点に戻る",
    `${sp ? "§fベッドなどで設定した§eリスポーン地点§fに戻ります。" : "§fワールドの§e初期スポーン地点§fに戻ります。"}\n\n§73秒間動かずにいると移動します（動くとキャンセル）。\n使ったあと60秒は再使用できません。${dungeonOfPlayer(p.id) ? "\n§cダンジョン中に使うと脱落します！" : ""}`,
    [["§a戻る", () => startHome(p)], ["やめる", () => mainMenu(p)]]);
}
function startHome(p) {
  const start = { ...p.location };
  let count = 3;
  const tick = () => {
    if (!valid(p)) return;
    if (dist(p.location, start) > 0.8) { notify(p, "§c動いたのでキャンセルしました"); return; }
    if (count > 0) {
      notify(p, `§bスポーン地点へ移動まで… ${count}`, 25);
      particle(p.dimension, "minecraft:portal_reverse_particle", { x: p.location.x, y: p.location.y + 1, z: p.location.z });
      count--;
      system.runTimeout(tick, 20);
      return;
    }
    teleportHome(p);
  };
  tick();
}
function teleportHome(p) {
  homeCd.set(p.id, system.currentTick + HOME_COOLDOWN);
  const sp = p.getSpawnPoint?.();
  try {
    if (sp) {
      p.teleport({ x: sp.x + 0.5, y: sp.y + 0.1, z: sp.z + 0.5 }, { dimension: sp.dimension });
    } else {
      const ws = world.getDefaultSpawnLocation();
      const ow = world.getDimension("overworld");
      const safeY = ws.y < 32000 ? ws.y + 0.1 : 200;
      p.teleport({ x: ws.x + 0.5, y: safeY, z: ws.z + 0.5 }, { dimension: ow });
      if (safeY === 200) {
        p.addEffect("slow_falling", 300, { amplifier: 0, showParticles: false });
        system.runTimeout(() => {
          try {
            const top = ow.getTopmostBlock({ x: ws.x, z: ws.z });
            if (top) { p.teleport({ x: ws.x + 0.5, y: top.location.y + 1, z: ws.z + 0.5 }, { dimension: ow }); p.removeEffect("slow_falling"); }
          } catch (e) {}
        }, 20);
      }
    }
    sfx(p, "warp");
    notify(p, "§bスポーン地点に戻った！");
  } catch (e) { p.sendMessage("§cテレポートできませんでした"); }
}

// ---- パーティ ----
async function partyMenu(p) {
  const party = partyOf(p);
  if (!party) {
    return menu(p, "§lパーティ",
      "まだパーティに入っていません。\n\n§7パーティを組むと：\n・近くの仲間が倒した敵の経験値を50%もらえる\n・クエスト／ストーリー／デイリーの討伐数を共有\n・回復スキルが仲間にも届く\n・一緒にダンジョンに挑める\n・仲間どうしの攻撃ダメージは無効",
      [
        ["パーティを作る", () => {
          const id = partySeq++;
          parties.set(id, { leader: p.id, members: new Set([p.id]) });
          memberOf.set(p.id, id);
          set(p, "f_party", 1);
          saveParties();
          p.sendMessage("§aパーティを作りました。仲間を招待しよう！");
          return partyMenu(p);
        }],
        ["戻る", () => mainMenu(p)],
      ]);
  }
  const lines = [...party.members].map((id) => {
    const m = playerById(id);
    if (!m) return "§8(オフライン)";
    const hp = m.getComponent("minecraft:health");
    return `${id === party.leader ? "§6[L] " : "§f・"}${m.name} §7Lv.${get(m, "level", 1)} ${clsName(m)}  §cHP ${Math.ceil(hp?.currentValue ?? 0)}`;
  });
  return menu(p, "§lパーティ", `メンバー (${party.members.size}/${PARTY_MAX})\n` + lines.join("\n"), [
    ["招待する", () => invite(p)],
    ["§cパーティを抜ける", () => { leaveParty(p.id, p.name); p.sendMessage("§7パーティを抜けました"); return mainMenu(p); }],
    ["戻る", () => mainMenu(p)],
  ]);
}
async function invite(p) {
  const party = partyOf(p);
  if (!party) return;
  if (party.members.size >= PARTY_MAX) { p.sendMessage("§cパーティは満員です"); return partyMenu(p); }
  const cands = allPlayers().filter((m) => m.id !== p.id && !memberOf.has(m.id));
  if (cands.length === 0) { p.sendMessage("§7招待できるプレイヤーがいません（パーティ未加入の人だけ招待できます）"); return partyMenu(p); }
  const f = new ModalFormData().title("招待").dropdown("招待するプレイヤー", cands.map((m) => m.name));
  const r = await show(p, f);
  if (!r || r.canceled || !r.formValues) return partyMenu(p);
  const target = cands[r.formValues[0]];
  if (!target || !valid(target)) return partyMenu(p);
  invites.set(target.id, memberOf.get(p.id));
  p.sendMessage(`§a${target.name} を招待しました`);
  target.sendMessage(`§b${p.name} からパーティに招待されました！ §7ステータスの書のメニューから参加できます`);
  sfx(target, "info");
  inviteForm(target);
  return partyMenu(p);
}
async function inviteForm(t) {
  const pid = invites.get(t.id);
  const party = parties.get(pid);
  if (!party) { invites.delete(t.id); return; }
  const leader = playerById(party.leader)?.name ?? "?";
  return menu(t, "パーティ招待", `${leader} のパーティに参加しますか？`, [
    ["§a参加する", () => {
      invites.delete(t.id);
      if (memberOf.has(t.id)) return t.sendMessage("§cすでに別のパーティに入っています");
      if (!parties.has(pid)) return t.sendMessage("§cそのパーティはもうありません");
      if (party.members.size >= PARTY_MAX) return t.sendMessage("§cパーティは満員です");
      party.members.add(t.id);
      memberOf.set(t.id, pid);
      set(t, "f_party", 1);
      saveParties();
      partyMessage(party, `§a${t.name} がパーティに加わりました！`);
    }],
    ["断る", () => { invites.delete(t.id); playerById(party.leader)?.sendMessage(`§7${t.name} は招待を断りました`); }],
  ]);
}

// =====================================================================
//  ギルド受付
// =====================================================================
async function guildMenu(p) {
  claimPayout(p);
  set(p, "tut_guild", 1);
  const qi = get(p, "quest", -1);
  const items = [];
  const si = get(p, "story");
  if (si < STORY.length) items.push([`§5ストーリー：${STORY[si].title}${storyReady(p) ? " §a(報告)" : ""}`, () => storyMenu(p)]);
  if (qi < 0) items.push(["クエストを受ける", () => questBoard(p)]);
  else if (get(p, "qprog") >= QUESTS[qi].count) items.push(["§a報告する", () => report(p)]);
  else items.push(["クエストをあきらめる", () => abandon(p, () => guildMenu(p))]);
  items.push(["取引所", () => marketMenu(p)]);
  items.push([`倉庫・銀行 §7(預金 ${get(p, "bank")}G)`, () => bankMenu(p)]);
  items.push(["鍛冶屋（装備強化）", () => smithMenu(p)]);
  items.push(["ショップ", () => shop(p)]);
  items.push(["買い取り屋（売却）", () => sellMenu(p)]);
  items.push([`福引き所 §7(券 ${tickets(p)}枚)`, () => lottoMenu(p)]);
  items.push(["閉じる", null]);
  return menu(p, "§lギルド受付", `§6所持金: ${getGold(p)}G\n\n` + questText(p), items);
}
function rewardText(R) {
  let t = `${R.xp ? R.xp + "XP " : ""}${R.gold}G`;
  if (R.items) t += " " + R.items.map((i) => i[2]).join(" ");
  if (R.gear !== undefined) t += ` ${RARITY[R.gear].name}装備`;
  if (R.acc !== undefined) t += ` ${RARITY[R.acc].name}アクセサリー`;
  if (R.title) t += ` 称号「${R.title}」`;
  return t;
}
async function questBoard(p) {
  const lv = get(p, "level", 1);
  const items = QUESTS.map((Q, i) => [
    `${lv >= Q.lv ? "§1" : "§8"}${Q.name} §r(Lv${Q.lv}〜)\n§8${Q.label}×${Q.count} / 報酬 ${rewardText(Q)}`,
    () => {
      if (lv < Q.lv) { p.sendMessage(`§cLv${Q.lv}以上で受けられます`); return questBoard(p); }
      set(p, "quest", i); set(p, "qprog", 0);
      p.sendMessage(`§eクエスト「${Q.name}」を受けた！ §f${Q.label}を${Q.count}体倒そう`);
      sfx(p, "info");
    },
  ]);
  items.push(["戻る", () => guildMenu(p)]);
  return menu(p, "§lクエスト掲示板", "受けるクエストを選んでください（同時に1つまで）", items);
}
function grantReward(p, R) {
  if (R.gold) addGold(p, R.gold);
  for (const [id, n] of R.items ?? []) give(p, new ItemStack(id, n));
  if (R.gear !== undefined) give(p, makeGear(R.gear, get(p, "level", 1)));
  if (R.acc !== undefined) giveAcc(p, makeAcc(R.acc, get(p, "level", 1)));
  if (R.title) { p.setDynamicProperty("rpg:title", R.title); applyTitle(p); }
  if (R.xp) addXp(p, R.xp);
}
function report(p) {
  const qi = get(p, "quest", -1);
  if (qi < 0) return;
  const Q = QUESTS[qi];
  if (get(p, "qprog") < Q.count) return;
  set(p, "quest", -1); set(p, "qprog", 0);
  showTitle(p, "§a§lクエスト達成！", { subtitle: `§f報酬 ${rewardText(Q)}`, fadeInDuration: 5, stayDuration: 50, fadeOutDuration: 10 });
  sfx(p, "achieve");
  grantReward(p, Q);
}
function progressQuest(p, typeId) {
  const qi = get(p, "quest", -1);
  if (qi < 0) return;
  const Q = QUESTS[qi];
  if (!Q.targets.includes(typeId)) return;
  const prog = get(p, "qprog");
  if (prog >= Q.count) return;
  set(p, "qprog", prog + 1);
  if (prog + 1 >= Q.count) { p.sendMessage(`§a§lクエスト「${Q.name}」の目標を達成！ §r§aギルド受付に報告しよう`); sfx(p, "quest_done"); navToGuild(p); }
  else notify(p, `§e${Q.name}: ${prog + 1}/${Q.count}`);
}
async function shop(p) {
  const items = SHOP.map(([label, id, n, price]) => [
    `${label}\n§6${price}G`,
    () => {
      if (getGold(p) < price) { p.sendMessage("§cお金が足りません"); return shop(p); }
      addGold(p, -price);
      give(p, new ItemStack(id, n));
      sfx(p, "coin");
      p.sendMessage(`§a${label} を買った！ §6(残り ${getGold(p)}G)`);
      return shop(p);
    },
  ]);
  items.push(["戻る", () => guildMenu(p)]);
  return menu(p, "§lショップ", `§6所持金: ${getGold(p)}G`, items);
}

// ---- 買い取り屋（いらない装備や素材をお金にかえる）----
const SELL_RARITY = { "コモン": 20, "レア": 60, "エピック": 200, "レジェンド": 600 };
const SELL_QUALITY = { "並": 30, "良質": 50, "上質": 90, "極上": 160 };
// 1個あたりの買い取り価格（売れない物は0）
function sellPrice(item) {
  if (!item) return 0;
  const id = item.typeId;
  if (UNIQUE[id] || BAG_PROTECT.has(id) || SKILL_BY_ITEM[id]) return 0;
  const lore = item.getLore();
  const rl = lore.find((l) => l.includes("レア度: "));
  if (rl) {
    const name = rl.replace(/§./g, "").replace("レア度: ", "").trim();
    const q = name.match(/クラフト（(.+)）/);
    const base = q ? SELL_QUALITY[q[1]] ?? 0 : SELL_RARITY[name] ?? 0;
    return base ? base + enhOf(item) * 25 : 0;
  }
  if (item.nameTag) return 0; // 名前つきの普通のアイテムは念のため買い取らない
  const d = DELIVERY_POOL.find((x) => x.id === id);
  return d ? Math.max(1, Math.floor(d.val * 0.5)) : 0;
}
function sellDone(p, total, count) {
  addGold(p, total);
  inc(p, "sold_g", total);
  sfx(p, "coin");
  p.sendMessage(`§a${count}個を買い取ってもらった！ §6+${total}G §7（所持 ${getGold(p)}G）`);
  checkAch(p);
}
async function sellMenu(p) {
  const hand = mainhand(p), hp = sellPrice(hand);
  const handText = hand ? (hp ? `§f手に持っている物: ${itemLabel(hand)} §r×${hand.amount} → §6${hp * hand.amount}G` : `§7手に持っている物（${itemLabel(hand)}§r§7）は買い取れません`) : "§7手には何も持っていません";
  return menu(p, "§l買い取り屋",
    `§fいらない装備や素材を買い取るよ。\n§7・RPG装備：レア度と強化値で値段が決まる（ユニーク武器は買い取らない）\n§7・素材：魔物の素材や鉱石など（遺跡の納品依頼に出る物）\n§7・ホットバー（1〜9番目）の物は「まとめて売る」の対象外\n\n${handText}`, [
      [hp ? `§a手に持っている物を売る §6(${hp * hand.amount}G)` : "§8手に持っている物を売る", () => sellHand(p, hand)],
      ["§aコモン装備をまとめて売る", () => sellBulk(p, "gear", 0)],
      ["§aレア以下の装備をまとめて売る", () => sellBulk(p, "gear", 1)],
      ["§a素材をまとめて売る", () => sellBulk(p, "mat")],
      ["戻る", () => guildMenu(p)],
    ]);
}
function sellHand(p, before) {
  const eq = p.getComponent("minecraft:equippable");
  const item = eq?.getEquipment(EquipmentSlot.Mainhand);
  const price = sellPrice(item);
  if (!price) { p.sendMessage("§cこの物は買い取れません"); return sellMenu(p); }
  if (!before || item.typeId !== before.typeId || item.amount !== before.amount || item.nameTag !== before.nameTag) { p.sendMessage("§c手に持っている物が変わっています"); return sellMenu(p); }
  eq.setEquipment(EquipmentSlot.Mainhand, undefined);
  sellDone(p, price * item.amount, item.amount);
  return sellMenu(p);
}
// kind: "gear"（maxRarity まで）／"mat"
function sellBulk(p, kind, maxRarity = 0) {
  const c = inventory(p);
  if (!c) return;
  const names = Object.keys(SELL_RARITY).slice(0, maxRarity + 1);
  const picks = [];
  let total = 0, count = 0;
  for (let i = 9; i < c.size; i++) {
    const it = c.getItem(i);
    if (!it) continue;
    const price = sellPrice(it);
    if (!price) continue;
    const rl = it.getLore().find((l) => l.includes("レア度: "));
    if (kind === "gear") {
      if (!rl) continue;
      const name = rl.replace(/§./g, "").replace("レア度: ", "").trim();
      if (!names.includes(name) || enhOf(it) > 0) continue; // 強化した装備は売らない
    } else if (rl) continue;
    picks.push([i, it.typeId, it.amount]);
    total += price * it.amount; count += it.amount;
  }
  if (!picks.length) { p.sendMessage("§7売れる物がありませんでした（ホットバーの物と、強化した装備は対象外）"); return sellMenu(p); }
  const label = kind === "gear" ? `${names.join("・")}の装備` : "素材";
  return menu(p, "§l買い取り屋", `§f${label}を ${count}個、§6${total}G§f で買い取るよ。いいかい？\n§7（強化した装備・ホットバーの物は売りません）`, [
    ["§a売る", () => {
      // 確認している間にインベントリが変わっていたら、変わっていない物だけ売る
      let t = 0, n = 0;
      for (const [i, type, amount] of picks) {
        const it = c.getItem(i);
        if (!it || it.typeId !== type || it.amount !== amount) continue;
        const price = sellPrice(it);
        if (!price) continue;
        c.setItem(i, undefined);
        t += price * amount; n += amount;
      }
      if (n) sellDone(p, t, n); else p.sendMessage("§cインベントリの中身が変わっていました");
      return sellMenu(p);
    }],
    ["やめる", () => sellMenu(p)],
  ]);
}

// ---- ストーリー ----
function storyReady(p) {
  const si = get(p, "story");
  if (si >= STORY.length || !get(p, "sstarted")) return false;
  const g = STORY[si].goal, lv = get(p, "level", 1);
  if (g.type === "level") return lv >= g.n;
  if (g.type === "class") return clsIndex(p) >= 0 && lv >= g.n;
  if (g.type === "kill") return get(p, "sprog") >= g.n;
  if (g.type === "dungeon") return get(p, "sprog") >= 1;
  if (g.type === "tower") return get(p, "tower_best") >= g.n;
  if (g.type === "final") return get(p, "sprog") >= 1;
  return false;
}
function storyText(p) {
  const si = get(p, "story");
  if (si >= STORY.length) return "§6すべての章をクリア！";
  const ch = STORY[si];
  if (!get(p, "sstarted")) return `§e${ch.title}\n§7ギルド受付で話を聞こう`;
  const prog = ch.goal.type === "kill" ? ` (${get(p, "sprog")}/${ch.goal.n})` : ch.goal.type === "tower" ? ` (今 ${get(p, "tower_best")}階)` : "";
  return `§e${ch.title}\n§f目標: ${ch.goalText}${prog}${storyReady(p) ? "\n§a達成！ギルド受付に報告しよう" : ""}`;
}
async function storyMenu(p) {
  const si = get(p, "story");
  if (si >= STORY.length) return menu(p, "§lストーリー", "§6すべての章をクリアしました！", [["戻る", () => guildMenu(p)]]);
  const ch = STORY[si];
  if (!get(p, "sstarted")) {
    if (!(await pages(p, ch.title, ch.intro))) return;
    set(p, "sstarted", 1); set(p, "sprog", 0);
    p.sendMessage(`§5${ch.title} 開始！ §f目標: ${ch.goalText}`);
    sfx(p, "info");
    return;
  }
  if (storyReady(p)) {
    await pages(p, ch.title, ch.outro);
    set(p, "story", si + 1); set(p, "sstarted", 0); set(p, "sprog", 0);
    showTitle(p, "§5§l" + ch.title, { subtitle: "§fクリア！", fadeInDuration: 5, stayDuration: 50, fadeOutDuration: 10 });
    sfx(p, "achieve");
    grantReward(p, ch.reward);
    p.sendMessage(`§a報酬: ${rewardText(ch.reward)}`);
    if (si + 1 === MAIN_STORY_LEN) world.sendMessage(`§6§l${p.name} がストーリー第1部をクリアし、勇者となった！ §r§7（第2部「星喰いの王」が始まります）`);
    if (si + 1 >= STORY.length) world.sendMessage(`§b§l${p.name} が星喰いの王を倒し、「星を救いし者」となった！`);
    checkAch(p);
    return;
  }
  const items = [];
  if (ch.goal.type === "final") items.push(["§5§l決戦の間へ（近くのパーティ仲間も一緒）", () => startDungeon(p, "final")]);
  items.push(["戻る", () => guildMenu(p)]);
  return menu(p, ch.title, storyText(p), items);
}
// ---- 終章のボス：星喰いの王（決戦の間＝専用のダンジョンで戦う。FINAL_DG）----
function finalBossDefeated(killer) {
  for (const m of partyNear(killer, 64)) {
    const si = get(m, "story");
    if (STORY[si]?.goal.type !== "final" || !get(m, "sstarted")) continue;
    set(m, "sprog", 1);
    m.sendMessage("§5§l星喰いの王を倒した！ §r§dギルド受付に報告しよう");
    navToGuild(m);
  }
  world.sendMessage(`§5§l${killer.name} たちが星喰いの王を打ち倒した！ 夜空に星が戻っていく…`);
}
function storyKill(p, typeId) {
  const si = get(p, "story");
  if (si >= STORY.length || !get(p, "sstarted")) return;
  const g = STORY[si].goal;
  if (g.type !== "kill" || g.target !== typeId) return;
  const n = get(p, "sprog") + 1;
  if (n > g.n) return;
  set(p, "sprog", n);
  if (n >= g.n) { p.sendMessage("§5§lストーリーの目標を達成！ §r§dギルド受付に報告しよう"); navToGuild(p); }
  else notify(p, `§d${STORY[si].title}: ${n}/${g.n}`);
}
function storyDungeon(p) {
  const si = get(p, "story");
  if (si >= STORY.length || !get(p, "sstarted") || STORY[si].goal.type !== "dungeon") return;
  set(p, "sprog", 1);
  p.sendMessage("§5§lストーリーの目標を達成！ §r§dギルド受付に報告しよう");
}

// ---- 鍛冶屋 ----
function enhCost(n) {
  return { gold: 80 * (n + 1), mat: n < 5 ? ["minecraft:iron_ingot", n + 1, "鉄インゴット"] : ["minecraft:diamond", n - 4, "ダイヤモンド"] };
}
function setEnh(item, n) {
  const lore = item.getLore().filter((l) => !/強化 \+\d+/.test(l));
  if (n > 0) lore.splice(1, 0, `§b強化 +${n}`);
  item.setLore(lore);
  const base = (item.nameTag ?? "").replace(/ §b\+\d+$/, "");
  item.nameTag = n > 0 ? `${base} §b+${n}` : base;
}
async function smithMenu(p) {
  const item = mainhand(p);
  const back = ["戻る", () => guildMenu(p)];
  const salvage = ["§6装備を分解する（素材にする）", () => salvageMenu(p)];
  if (!isRpgGear(item)) return menu(p, "§l鍛冶屋", "§7強化したいRPG装備（レア度つき）を手に持ってから来てください。\n\n§f強化するたびに、その装備のステータスがすべて+1されます（最大+10）。\n§7いらない装備は「分解」すると素材になります。", [salvage, back]);
  const n = enhOf(item);
  if (n >= 10) return menu(p, "§l鍛冶屋", `${item.nameTag}\n\n§6この装備は最大まで強化されています！`, [["§c特殊効果を付け替える", () => fxSmithMenu(p)], salvage, back]);
  const c = enhCost(n);
  const body = `${item.nameTag}\n\n§f強化 +${n} → §b+${n + 1}\n§e成功率: ${ENH_RATE[n]}%\n§6費用: ${c.gold}G（所持 ${getGold(p)}G）\n§f素材: ${c.mat[2]}×${c.mat[1]}（所持 ${countItem(p, c.mat[0])}）\n` +
    (n >= 5 ? "§c失敗すると強化値が1下がります" : "§7失敗しても強化値は下がりません");
  return menu(p, "§l鍛冶屋", body, [["§a強化する", () => doEnhance(p, item.nameTag)], ["§c特殊効果を付け替える", () => fxSmithMenu(p)], salvage, back]);
}
function doEnhance(p, expectName) {
  const eq = p.getComponent("minecraft:equippable");
  const item = eq?.getEquipment(EquipmentSlot.Mainhand);
  if (!isRpgGear(item) || item.nameTag !== expectName) { p.sendMessage("§c手に持っている装備が変わっています"); return smithMenu(p); }
  const n = enhOf(item), c = enhCost(n);
  if (getGold(p) < c.gold) { p.sendMessage("§cお金が足りません"); return smithMenu(p); }
  if (countItem(p, c.mat[0]) < c.mat[1]) { p.sendMessage(`§c${c.mat[2]}が足りません`); return smithMenu(p); }
  addGold(p, -c.gold);
  removeItem(p, c.mat[0], c.mat[1]);
  dailyEvent(p, "enhance");
  const ok = Math.random() * 100 < ENH_RATE[n];
  const nn = ok ? n + 1 : n >= 5 ? n - 1 : n;
  setEnh(item, nn);
  eq.setEquipment(EquipmentSlot.Mainhand, item);
  if (ok) {
    sfx(p, "enhance_ok");
    showTitle(p, "§b§l強化成功！", { subtitle: `§f+${nn}`, fadeInDuration: 3, stayDuration: 30, fadeOutDuration: 8 });
    if (nn >= 7) world.sendMessage(`§b${p.name} が ${item.nameTag} §bの強化に成功した！`);
    if (nn >= 10) { set(p, "f_enh10", 1); checkAch(p); }
  } else {
    sfx(p, "enhance_fail");
    showTitle(p, "§c§l強化失敗…", { subtitle: nn < n ? `§f+${nn} に下がった` : "§f強化値はそのまま", fadeInDuration: 3, stayDuration: 30, fadeOutDuration: 8 });
  }
  equipSig.delete(p.id);
  refreshEquip(p);
  return smithMenu(p);
}

// ---- アクセサリー ----
function loadAcc(p) {
  try { const d = JSON.parse(p.getDynamicProperty("rpg:acc") ?? "null"); if (d && Array.isArray(d.eq)) return d; } catch (e) {}
  return { eq: [null, null, null], bag: [] };
}
function saveAcc(p, d) { p.setDynamicProperty("rpg:acc", JSON.stringify(d)); inc(p, "acc_v"); equipSig.delete(p.id); refreshEquip(p); applyStats(p); }
function makeAcc(tier, lv, kind) {
  tier = Math.max(0, Math.min(3, tier));
  kind = kind ?? (Math.random() < 0.6 ? "ring" : "neck");
  const R = RARITY[tier], [base, main] = pick(ACC_BASE[kind]);
  const s = {}, bonus = Math.floor(lv / 15);
  s[main] = (2 + tier * 2) + Math.floor(Math.random() * 3) + bonus;
  for (const k of shuffle(STAT_KEYS.filter((x) => x !== main)).slice(0, tier)) s[k] = 1 + tier + Math.floor(Math.random() * 2) + Math.floor(bonus / 2);
  const a = { k: kind, n: `${R.c}[${R.name}] ${base}`, r: tier, s };
  if (tier >= 3 || (tier === 2 && Math.random() < 0.5)) a.fx = pick(Object.keys(ACC_FX));
  return a;
}
function accText(a) { return a ? `${a.n} §r§7${Object.entries(a.s).map(([k, v]) => `${k.toUpperCase()}+${v}`).join(" ")}${a.fx ? ` §c[${a.fx}]` : ""}` : "§8（なし）"; }
function giveAcc(p, a, quiet = false) {
  const d = loadAcc(p);
  if (d.bag.length >= ACC_BAG_MAX) {
    give(p, new ItemStack("rpg:spirit_dust", 1 + a.r));
    p.sendMessage(`§7アクセサリーのポーチがいっぱいなので、${a.n}§r§7 は精霊の粉になりました`);
    return;
  }
  d.bag.push(a);
  saveAcc(p, d);
  inc(p, "acc_got");
  if (!quiet) p.sendMessage(`§d★ アクセサリー ${accText(a)} §dを手に入れた！ §7（メニューの「アクセサリー」で付けられます）`);
  if (a.r >= 3) world.sendMessage(`§d${p.name} がアクセサリー ${a.n} §dを手に入れた！`);
  checkAch(p);
}
function accSalvage(a) { return [[["rpg:spirit_dust", 1]], [["rpg:spirit_dust", 2]], [["rpg:dark_crystal", 1], ["rpg:spirit_dust", 1]], [["rpg:void_shard", 1], ["rpg:dark_crystal", 1]]][a.r] ?? []; }
async function accMenu(p) {
  const d = loadAcc(p);
  const items = ACC_SLOTS.map(([, label], i) => [`§f${label}: ${accText(d.eq[i])}${d.eq[i] ? "\n§8タップで外す" : ""}`, () => {
    const d2 = loadAcc(p);
    if (!d2.eq[i]) return accMenu(p);
    if (d2.bag.length >= ACC_BAG_MAX) { p.sendMessage("§cポーチがいっぱいなので外せません"); return accMenu(p); }
    d2.bag.push(d2.eq[i]); d2.eq[i] = null; saveAcc(p, d2);
    return accMenu(p);
  }]);
  d.bag.forEach((a, i) => items.push([accText(a), () => accItem(p, i)]));
  if (d.bag.some((a) => a.r <= 1)) items.push(["§6コモン・レアをまとめて分解", () => {
    const d2 = loadAcc(p), keep = [], total = new Map();
    let n = 0;
    for (const a of d2.bag) { if (a.r <= 1) { n++; for (const [id, k] of accSalvage(a)) total.set(id, (total.get(id) ?? 0) + k); } else keep.push(a); }
    d2.bag = keep; saveAcc(p, d2);
    for (const [id, k] of total) give(p, new ItemStack(id, k));
    p.sendMessage(`§6アクセサリーを${n}個分解した！`);
    return accMenu(p);
  }]);
  items.push(["戻る", () => mainMenu(p)]);
  return menu(p, "§lアクセサリー",
    `§f指輪2つと首飾り1つを付けられます（インベントリの枠は使いません）。\n§7ボス・エリアボス・試練の塔（10階ごと）・ワールドイベントなどで手に入ります。\n§7特殊効果: ${Object.entries(ACC_FX).map(([k, v]) => `${k}（${v}）`).join("、")}\n§fポーチ: ${d.bag.length}/${ACC_BAG_MAX}`, items);
}
async function accItem(p, idx) {
  const d = loadAcc(p), a = d.bag[idx];
  if (!a) return accMenu(p);
  const key = JSON.stringify(a);
  const same = () => { const d2 = loadAcc(p); return JSON.stringify(d2.bag[idx]) === key ? d2 : null; };
  const items = [];
  ACC_SLOTS.forEach(([kind, label], i) => {
    if (kind !== a.k) return;
    items.push([`§a${label}に付ける${d.eq[i] ? `\n§8（今の ${d.eq[i].n.replace(/§./g, "")} と入れかえ）` : ""}`, () => {
      const d2 = same(); if (!d2) return accMenu(p);
      const old = d2.eq[i];
      d2.eq[i] = d2.bag[idx];
      d2.bag.splice(idx, 1);
      if (old) d2.bag.push(old);
      saveAcc(p, d2);
      sfx(p, "equip");
      return accMenu(p);
    }]);
  });
  items.push([`§6分解する §8(${accSalvage(a).map(([id, n]) => `${MAT_NAME[id] ?? id}×${n}`).join(" ")})`, () => {
    const d2 = same(); if (!d2) return accMenu(p);
    d2.bag.splice(idx, 1); saveAcc(p, d2);
    for (const [id, n] of accSalvage(a)) give(p, new ItemStack(id, n));
    sfx(p, "salvage");
    return accMenu(p);
  }]);
  items.push(["戻る", () => accMenu(p)]);
  return menu(p, "§lアクセサリー", `${accText(a)}${a.fx ? `\n§c特殊効果「${a.fx}」§7: ${ACC_FX[a.fx]}` : ""}`, items);
}

// ---- 特殊効果の付け替え（分解で手に入る素材を使う）----
const FX_COST = {
  reroll: { gold: 300,  mats: [["rpg:dark_crystal", 2, "闇の結晶"], ["rpg:spirit_dust", 3, "精霊の粉"]] },
  add:    { gold: 500,  mats: [["rpg:void_shard", 1, "虚空の欠片"], ["rpg:dark_crystal", 3, "闇の結晶"]] },
  choose: { gold: 1000, mats: [["rpg:void_shard", 2, "虚空の欠片"], ["rpg:dark_crystal", 4, "闇の結晶"]] },
};
function fxTable(item) { return WEAPON_RE.test(item.typeId) ? WEAPON_FX : ARMOR_FX; }
function fxOfItem(item) { for (const l of item.getLore()) { const m = l.match(/特殊効果: (.+)$/); if (m) return m[1]; } return null; }
function setItemFx(item, fx) {
  const lore = [];
  const old = item.getLore();
  for (let i = 0; i < old.length; i++) {
    if (old[i].includes("特殊効果: ")) { if (old[i + 1]?.startsWith("§8  ")) i++; continue; }
    lore.push(old[i]);
  }
  let at = 0;
  lore.forEach((l, i) => { if (/(STR|VIT|AGI|INT) \+\d+|強化 \+\d+|レア度/.test(l)) at = i + 1; });
  lore.splice(at, 0, `§c特殊効果: ${fx}`, `§8  ${fxTable(item)[fx]}`);
  item.setLore(lore);
}
function gearSig(item) { return item ? `${item.typeId}~${item.nameTag ?? ""}~${item.getLore().join("/")}` : ""; }
function costText(c, p) { return `§6${c.gold}G §7(所持 ${getGold(p)}G)  ` + c.mats.map(([id, n, jp]) => `${countItem(p, id) >= n ? "§a" : "§c"}${jp}×${n}`).join(" "); }
function payCost(p, c) {
  if (getGold(p) < c.gold) { p.sendMessage("§cお金が足りません"); return false; }
  for (const [id, n, jp] of c.mats) if (countItem(p, id) < n) { p.sendMessage(`§c${jp}が足りません（${countItem(p, id)}/${n}）`); return false; }
  addGold(p, -c.gold);
  for (const [id, n] of c.mats) removeItem(p, id, n);
  return true;
}
async function fxSmithMenu(p) {
  const item = mainhand(p);
  if (!isRpgGear(item) || UNIQUE[item.typeId]) return menu(p, "§l特殊効果の付け替え", "§7RPG装備（ユニーク武器以外）を手に持ってから来てください。", [["戻る", () => smithMenu(p)]]);
  const cur = fxOfItem(item), table = fxTable(item), sig = gearSig(item);
  const items = [];
  if (cur) items.push([`§c引き直す（別の効果になる）\n${costText(FX_COST.reroll, p)}`, () => doFxSmith(p, sig, "reroll")]);
  else items.push([`§c特殊効果をつける（ランダム）\n${costText(FX_COST.add, p)}`, () => doFxSmith(p, sig, "add")]);
  items.push([`§5効果を選んでつける\n${costText(FX_COST.choose, p)}`, () => menu(p, "§l効果を選ぶ", `§7つけたい効果を選んでください。\n${costText(FX_COST.choose, p)}`, [
    ...Object.entries(table).filter(([k]) => k !== cur).map(([k, d]) => [`§c${k}\n§8${d}`, () => doFxSmith(p, sig, "choose", k)]),
    ["戻る", () => fxSmithMenu(p)],
  ])]);
  items.push(["戻る", () => smithMenu(p)]);
  return menu(p, "§l特殊効果の付け替え",
    `${item.nameTag}\n§f今の特殊効果: ${cur ? `§c${cur} §8(${table[cur]})` : "§7なし"}\n\n§7素材は「装備の分解」で手に入ります（闇の結晶＝エピック以上、虚空の欠片＝レジェンド）。\n§7この装備でつけられる効果: ${Object.keys(table).join("・")}`, items);
}
function doFxSmith(p, sig, mode, chosen) {
  const eq = p.getComponent("minecraft:equippable");
  const item = eq?.getEquipment(EquipmentSlot.Mainhand);
  if (!item || gearSig(item) !== sig) { p.sendMessage("§c手に持っている装備が変わっています"); return fxSmithMenu(p); }
  const cur = fxOfItem(item), table = fxTable(item);
  const fx = chosen ?? pick(Object.keys(table).filter((k) => k !== cur));
  if (!table[fx]) return fxSmithMenu(p);
  if (!payCost(p, FX_COST[mode])) return fxSmithMenu(p);
  setItemFx(item, fx);
  eq.setEquipment(EquipmentSlot.Mainhand, item);
  equipSig.delete(p.id); refreshEquip(p);
  inc(p, "fx_smith");
  sfx(p, "enhance_ok");
  showTitle(p, `§c§l特殊効果「${fx}」`, { subtitle: `§f${table[fx]}`, fadeInDuration: 3, stayDuration: 40, fadeOutDuration: 8 });
  checkAch(p);
  return fxSmithMenu(p);
}

// ---- 分解（いらない装備を素材にもどす）----
const SALVAGE_TIER = { "コモン": 0, "レア": 1, "エピック": 2, "レジェンド": 3 };
const SALVAGE_QTIER = { "並": 0, "良質": 0, "上質": 1, "極上": 2 };
const SALVAGE_INFO = ["§fコモン：鉄インゴット1〜2（たまに精霊の粉）", "§9レア：鉄インゴット2・精霊の粉1（たまに岩の核）", "§5エピック：ダイヤ1・闇の結晶1（たまに炎のコア）", "§6レジェンド：ネザライトの欠片1・闇の結晶2・虚空の欠片1"];
// 分解できる装備のランク（できない物は -1）
function salvageTier(item) {
  if (!item || UNIQUE[item.typeId]) return -1;
  const rl = item.getLore().find((l) => l.includes("レア度: "));
  if (!rl) return -1;
  const name = rl.replace(/§./g, "").replace("レア度: ", "").trim();
  const q = name.match(/クラフト（(.+)）/);
  const t = q ? SALVAGE_QTIER[q[1]] : SALVAGE_TIER[name];
  return t ?? -1;
}
function salvageRoll(item) {
  const tier = salvageTier(item);
  if (tier < 0) return null;
  const out = new Map(), add = (id, n) => { if (n > 0) out.set(id, (out.get(id) ?? 0) + n); }, r = Math.random;
  if (tier === 0) { add("minecraft:iron_ingot", 1 + (r() < 0.5 ? 1 : 0)); if (r() < 0.3) add("rpg:spirit_dust", 1); }
  else if (tier === 1) { add("minecraft:iron_ingot", 2); add("rpg:spirit_dust", 1); if (r() < 0.3) add("rpg:golem_core", 1); }
  else if (tier === 2) { add("minecraft:diamond", 1); add("rpg:dark_crystal", 1); if (r() < 0.3) add("rpg:flame_core", 1); }
  else { add("minecraft:netherite_scrap", 1); add("rpg:dark_crystal", 2); add("rpg:void_shard", 1); }
  // 強化した分も少しもどる
  const enh = enhOf(item);
  if (enh >= 5) add("minecraft:diamond", Math.floor((enh - 3) / 2)); else add("minecraft:iron_ingot", enh);
  if (item.getLore().some((l) => l.includes("特殊効果"))) add("rpg:spirit_dust", 2);
  return { tier, out };
}
const MAT_NAME = { "minecraft:iron_ingot": "鉄インゴット", "minecraft:diamond": "ダイヤ", "minecraft:netherite_scrap": "ネザライトの欠片", "rpg:spirit_dust": "精霊の粉", "rpg:golem_core": "岩の核", "rpg:dark_crystal": "闇の結晶", "rpg:flame_core": "炎のコア", "rpg:void_shard": "虚空の欠片" };
function salvageGive(p, total, count, tiers) {
  for (const [id, n] of total) {
    let left = n;
    while (left > 0) { const k = Math.min(64, left); give(p, new ItemStack(id, k)); left -= k; }
  }
  addLife(p, "mine", tiers * 3 + count * 2);
  inc(p, "salvaged", count);
  sfx(p, "salvage");
  p.sendMessage(`§6${count}個の装備を分解した！ §f${[...total].map(([id, n]) => `${MAT_NAME[id] ?? id}×${n}`).join("、")}`);
  checkAch(p);
}
async function salvageMenu(p) {
  const hand = mainhand(p), ht = salvageTier(hand);
  const handText = hand ? (ht >= 0 ? `§f手に持っている物: ${itemLabel(hand)}${enhOf(hand) ? " §7(強化した分の素材も少しもどる)" : ""}` : `§7手に持っている物（${itemLabel(hand)}§r§7）は分解できません`) : "§7手には何も持っていません";
  return menu(p, "§l装備の分解",
    `§fいらない装備を分解して、装備づくりの素材にもどします。\n${SALVAGE_INFO.join("\n")}\n§7・特殊効果つきなら精霊の粉+2、強化した装備は強化の素材も少しもどる\n§7・ユニーク武器は分解できません\n§7・「まとめて分解」はホットバーの物と強化した装備を対象外にします\n\n${handText}`, [
      [ht >= 0 ? "§a手に持っている装備を分解する" : "§8手に持っている装備を分解する", () => salvageHand(p, hand)],
      ["§aコモン装備をまとめて分解", () => salvageBulk(p, 0)],
      ["§aレア以下の装備をまとめて分解", () => salvageBulk(p, 1)],
      ["戻る", () => smithMenu(p)],
    ]);
}
function salvageHand(p, before) {
  const eq = p.getComponent("minecraft:equippable");
  const item = eq?.getEquipment(EquipmentSlot.Mainhand);
  if (salvageTier(item) < 0) { p.sendMessage("§cこの物は分解できません"); return salvageMenu(p); }
  if (!before || item.typeId !== before.typeId || item.nameTag !== before.nameTag) { p.sendMessage("§c手に持っている物が変わっています"); return salvageMenu(p); }
  const tier = salvageTier(item);
  if (tier >= 2 || enhOf(item) >= 5) {
    return menu(p, "§l確認", `${item.nameTag}\n§fを本当に分解しますか？ §c（元にはもどせません）`, [
      ["§c分解する", () => {
        const now = eq.getEquipment(EquipmentSlot.Mainhand);
        if (!now || now.typeId !== item.typeId || now.nameTag !== item.nameTag) { p.sendMessage("§c手に持っている物が変わっています"); return salvageMenu(p); }
        const r = salvageRoll(now);
        eq.setEquipment(EquipmentSlot.Mainhand, undefined);
        salvageGive(p, r.out, 1, r.tier);
        return salvageMenu(p);
      }],
      ["やめる", () => salvageMenu(p)],
    ]);
  }
  const r = salvageRoll(item);
  eq.setEquipment(EquipmentSlot.Mainhand, undefined);
  salvageGive(p, r.out, 1, r.tier);
  return salvageMenu(p);
}
function salvageBulk(p, maxTier) {
  const c = inventory(p);
  if (!c) return;
  const picks = [];
  for (let i = 9; i < c.size; i++) {
    const it = c.getItem(i);
    if (!it) continue;
    const rl = it.getLore().find((l) => l.includes("レア度: "));
    if (!rl || /クラフト|ユニーク/.test(rl) || enhOf(it) > 0) continue;
    const t = salvageTier(it);
    if (t < 0 || t > maxTier) continue;
    picks.push([i, it.typeId, it.nameTag]);
  }
  if (!picks.length) { p.sendMessage("§7分解できる装備がありませんでした（ホットバーの物・強化した装備・クラフト装備は対象外）"); return salvageMenu(p); }
  return menu(p, "§l装備の分解", `§f${maxTier === 0 ? "コモン" : "コモン・レア"}の装備 ${picks.length}個を分解しますか？\n§7（ホットバーの物・強化した装備・クラフト装備は分解しません）`, [
    ["§a分解する", () => {
      const total = new Map();
      let n = 0, tiers = 0;
      for (const [i, type, name] of picks) {
        const it = c.getItem(i);
        if (!it || it.typeId !== type || it.nameTag !== name) continue;
        const r = salvageRoll(it);
        if (!r) continue;
        c.setItem(i, undefined);
        for (const [id, k] of r.out) total.set(id, (total.get(id) ?? 0) + k);
        n++; tiers += r.tier;
      }
      if (n) salvageGive(p, total, n, tiers); else p.sendMessage("§cインベントリの中身が変わっていました");
      return salvageMenu(p);
    }],
    ["やめる", () => salvageMenu(p)],
  ]);
}

// ---- 取引所 ----
function loadMarket() { try { return JSON.parse(world.getDynamicProperty("rpg:market") ?? "[]"); } catch (e) { return []; } }
function saveMarket(list) { world.setDynamicProperty("rpg:market", JSON.stringify(list)); }
function loadPay() { try { return JSON.parse(world.getDynamicProperty("rpg:market_pay") ?? "{}"); } catch (e) { return {}; } }
function savePay(m) { world.setDynamicProperty("rpg:market_pay", JSON.stringify(m)); }
function serialize(item) { return { t: item.typeId, a: item.amount, n: item.nameTag ?? null, l: item.getLore() }; }
// 保存すると中身や種類が消えてしまうアイテム（ポーションの種類・シュルカーボックスの中身・旗の模様など）
const LOSSY_RE = /^minecraft:(potion|splash_potion|lingering_potion|.*shulker_box|bundle|.*_bundle|enchanted_book|written_book|writable_book|filled_map|banner|firework_rocket|firework_star|suspicious_stew|goat_horn|ominous_bottle|tropical_fish_bucket|axolotl_bucket)$/;
function lossyItem(item) {
  if (LOSSY_RE.test(item.typeId)) return true;
  try { if (item.getComponent("minecraft:inventory")) return true; } catch (e) {}
  return false;
}
function deserialize(d) {
  const it = new ItemStack(d.t, d.a);
  if (d.n) it.nameTag = d.n;
  if (d.l?.length) it.setLore(d.l);
  return it;
}
function claimPayout(p) {
  const pay = loadPay();
  const v = pay[p.id];
  if (!v) return;
  delete pay[p.id];
  savePay(pay);
  addGold(p, v);
  set(p, "f_sold", 1);
  p.sendMessage(`§6【取引所】あなたの出品が売れていました！ +${v}G`);
  sfx(p, "coin");
}
async function marketMenu(p) {
  claimPayout(p);
  const list = loadMarket();
  const mine = list.filter((l) => l.seller === p.id).length;
  return menu(p, "§l取引所", `§6所持金: ${getGold(p)}G\n§7出品数: ${list.length}/${MARKET_MAX}（あなた ${mine}/${MARKET_PER_PLAYER}）\n§7売れると手数料${MARKET_FEE * 100}%を引いた額が入ります（オフライン中に売れても大丈夫）`, [
    ["品物を見る・買う", () => marketBrowse(p, 0)],
    ["手に持っている物を出品する", () => marketSell(p)],
    ["自分の出品を取り下げる", () => marketMine(p)],
    ["戻る", () => guildMenu(p)],
  ]);
}
async function marketBrowse(p, page) {
  const list = loadMarket().slice().reverse();
  const per = 8, slice = list.slice(page * per, page * per + per);
  const items = slice.map((l) => [`${l.item.n ?? l.item.t.replace("minecraft:", "")} §r×${l.item.a}\n§6${l.price}G §8${l.sellerName}`, () => marketDetail(p, l.id, page)]);
  if (page > 0) items.push(["← 前のページ", () => marketBrowse(p, page - 1)]);
  if ((page + 1) * per < list.length) items.push(["次のページ →", () => marketBrowse(p, page + 1)]);
  items.push(["戻る", () => marketMenu(p)]);
  return menu(p, "§l取引所の品物", list.length ? `§7${list.length}件（新しい順）` : "§7出品はまだありません", items);
}
async function marketDetail(p, id, page) {
  const l = loadMarket().find((x) => x.id === id);
  if (!l) { p.sendMessage("§cこの品物はもうありません"); return marketBrowse(p, page); }
  const lore = l.item.l?.length ? "\n" + l.item.l.join("\n") : "";
  const own = l.seller === p.id;
  return menu(p, "§l品物の詳細", `${l.item.n ?? l.item.t} §r×${l.item.a}${lore}\n\n§6価格: ${l.price}G §7（所持 ${getGold(p)}G）\n§7出品者: ${l.sellerName}`, [
    [own ? "§c取り下げる" : "§a購入する", () => (own ? marketCancel(p, id) : marketBuy(p, id, page))],
    ["戻る", () => marketBrowse(p, page)],
  ]);
}
function marketBuy(p, id, page) {
  const list = loadMarket();
  const idx = list.findIndex((x) => x.id === id);
  if (idx < 0) { p.sendMessage("§cこの品物はもう売れてしまいました"); return marketBrowse(p, page); }
  const l = list[idx];
  if (getGold(p) < l.price) { p.sendMessage("§cお金が足りません"); return marketBrowse(p, page); }
  list.splice(idx, 1);
  saveMarket(list);
  addGold(p, -l.price);
  give(p, deserialize(l.item));
  const earn = Math.floor(l.price * (1 - MARKET_FEE));
  const seller = playerById(l.seller);
  if (seller) {
    addGold(seller, earn); set(seller, "f_sold", 1);
    seller.sendMessage(`§6【取引所】${p.name} があなたの出品を買いました！ +${earn}G`);
    sfx(seller, "coin");
    checkAch(seller);
  } else {
    const pay = loadPay(); pay[l.seller] = (pay[l.seller] ?? 0) + earn; savePay(pay);
  }
  sfx(p, "coin");
  p.sendMessage(`§a購入しました！ §6(-${l.price}G)`);
  return marketBrowse(p, page);
}
async function marketSell(p) {
  const list = loadMarket();
  if (list.length >= MARKET_MAX) { p.sendMessage("§c取引所がいっぱいです"); return marketMenu(p); }
  if (list.filter((l) => l.seller === p.id).length >= MARKET_PER_PLAYER) { p.sendMessage(`§c出品は1人${MARKET_PER_PLAYER}件までです`); return marketMenu(p); }
  const item = mainhand(p);
  if (!item) { p.sendMessage("§c出品したい物を手に持ってください"); return marketMenu(p); }
  if (item.typeId === T.BOOK || item.typeId === "rpg:admin_wand" || SKILL_BY_ITEM[item.typeId]) { p.sendMessage("§cこのアイテムは出品できません"); return marketMenu(p); }
  if (lossyItem(item)) { p.sendMessage("§cこのアイテムは中身や種類の情報が消えてしまうため出品できません"); return marketMenu(p); }
  try { if (item.getComponent("minecraft:enchantable")?.getEnchantments().length) { p.sendMessage("§cエンチャント付きの物は出品できません"); return marketMenu(p); } } catch (e) {}
  try { if ((item.getComponent("minecraft:durability")?.damage ?? 0) > 0) { p.sendMessage("§c傷んでいる装備は出品できません"); return marketMenu(p); } } catch (e) {}
  const f = new ModalFormData().title("出品").textField(`${itemLabel(item)} ×${item.amount}\n\n価格（G）を入力`, "例: 500");
  const r = await show(p, f);
  if (!r || r.canceled || !r.formValues) return marketMenu(p);
  const price = parseInt(String(r.formValues[0]).trim());
  if (!(price >= 1 && price <= 999999)) { p.sendMessage("§c価格は1〜999999の数字で入力してください"); return marketMenu(p); }
  const now = mainhand(p);
  if (!now || now.typeId !== item.typeId || now.amount !== item.amount || now.nameTag !== item.nameTag) { p.sendMessage("§c手に持っている物が変わっています"); return marketMenu(p); }
  const list2 = loadMarket();
  // 入力している間にほかの人が出品したかもしれないので、もう一度確認
  if (list2.length >= MARKET_MAX) { p.sendMessage("§c取引所がいっぱいです"); return marketMenu(p); }
  if (list2.filter((l) => l.seller === p.id).length >= MARKET_PER_PLAYER) { p.sendMessage(`§c出品は1人${MARKET_PER_PLAYER}件までです`); return marketMenu(p); }
  p.getComponent("minecraft:equippable").setEquipment(EquipmentSlot.Mainhand, undefined);
  list2.push({ id: `${Date.now()}_${Math.floor(Math.random() * 1e6)}`, seller: p.id, sellerName: p.name, price, item: serialize(now) });
  saveMarket(list2);
  world.sendMessage(`§6【取引所】${p.name} が ${itemLabel(now)} §6を ${price}G で出品しました`);
  return marketMenu(p);
}
async function marketMine(p) {
  const mine = loadMarket().filter((l) => l.seller === p.id);
  const items = mine.map((l) => [`${l.item.n ?? l.item.t.replace("minecraft:", "")} §r×${l.item.a}\n§6${l.price}G`, () => marketCancel(p, l.id)]);
  items.push(["戻る", () => marketMenu(p)]);
  return menu(p, "§l自分の出品", mine.length ? "取り下げる品物を選んでください（品物は手元に戻ります）" : "§7出品していません", items);
}
function marketCancel(p, id) {
  const list = loadMarket();
  const idx = list.findIndex((x) => x.id === id && x.seller === p.id);
  if (idx < 0) { p.sendMessage("§cこの品物はもう売れています"); return marketMenu(p); }
  const [l] = list.splice(idx, 1);
  saveMarket(list);
  give(p, deserialize(l.item));
  p.sendMessage("§7出品を取り下げました");
  return marketMine(p);
}

// =====================================================================
//  レア装備
// =====================================================================
function rollRarity(luckLevel = 1) {
  const roll = () => {
    let r = Math.random() * 100;
    for (let i = 0; i < RARITY.length; i++) { r -= RARITY[i].w; if (r < 0) return i; }
    return 0;
  };
  let ri = roll();
  for (let i = 0; i < Math.min(3, Math.floor(luckLevel / 15)); i++) ri = Math.max(ri, roll());
  return ri;
}
function makeGear(ri, lv, setKey) {
  const R = RARITY[ri];
  const [type, typeJP] = pick(GEAR_TYPES);
  const isWeapon = type === "sword" || type === "axe" || type === "bow";
  const item = new ItemStack(type === "bow" ? "minecraft:bow" : `minecraft:${R.mat}_${type}`, 1);
  const base = type === "bow" ? typeJP : `${MAT_JP[R.mat]}の${typeJP}`;
  item.nameTag = `${R.c}[${R.name}] ${pick(R.pre)}${base}`;
  const lvBonus = Math.floor(lv / 10);
  const lore = [`${R.c}§lレア度: ${R.name}`, "§8――――――――――"];
  for (const k of shuffle([...STAT_KEYS]).slice(0, R.n)) lore.push(`§a${k.toUpperCase()} +${R.min + Math.floor(Math.random() * (R.max - R.min + 1)) + lvBonus}`);
  if (ri >= 3 || (ri === 2 && Math.random() < 0.25)) {
    const fx = pick(Object.keys(isWeapon ? WEAPON_FX : ARMOR_FX));
    lore.push(`§c特殊効果: ${fx}`);
    lore.push(`§8  ${(isWeapon ? WEAPON_FX : ARMOR_FX)[fx]}`);
  }
  if (setKey && SETS[setKey]) lore.push(`§dセット: ${SETS[setKey].name}`);
  const wk = weaponSkillKey(item.typeId);
  if (wk) lore.push(`§b${WSKILL[wk].sneak ? "しゃがんで右クリック" : "右クリック"}: ${WSKILL[wk].name}`);
  lore.push("§8――――――――――");
  lore.push(isWeapon ? "§7手に持つと効果発揮" : "§7装備すると効果発揮");
  item.setLore(lore);
  return item;
}
function dropGear(dim, loc, ri, lv, finder, setKey) {
  const item = makeGear(ri, lv, setKey);
  try { dim.spawnItem(item, loc); } catch (e) { return; }
  if (ri >= 2) { world.sendMessage(`§e${finder ?? "誰か"} のそばに ${item.nameTag} §eがドロップ！`); sfxAt(dim, loc, ri >= 3 ? "legend" : "rare"); }
}

// =====================================================================
//  スキル
// =====================================================================
const cooldowns = new Map();
// ---------------------------------------------------------------
//  武器スキル（右クリック）＆ 通常攻撃（左クリック／タップ）
// ---------------------------------------------------------------
function weaponType(id) {
  if (!id) return null;
  if (id === "rpg:inferno_staff" || id === "rpg:slime_scepter" || id === "rpg:astral_staff" || id === "rpg:saint_rod") return "staff";
  if (id === "rpg:demon_blade" || id === "rpg:void_blade" || id === "rpg:holy_sword" || id === "rpg:shadow_dagger" || id.endsWith("_sword")) return "sword";
  if (id === "rpg:gale_bow") return "bow";
  if (id.endsWith("_axe") && !id.endsWith("pickaxe")) return "axe";
  if (id === "minecraft:bow" || id === "minecraft:crossbow") return "bow";
  if (id === "minecraft:trident") return "spear";
  if (id === "minecraft:mace") return "mace";
  return null;
}
const WSKILL = {
  slash:   { name: "スラッシュ",       type: "sword", mp: 5,  cd: 40,  desc: "前方を扇状になぎ払う" },
  quake:   { name: "アースクエイク",   type: "axe",   mp: 8,  cd: 100, desc: "地面を叩き割り、周りの敵を鈍らせる" },
  triple:  { name: "トリプルアロー",   type: "bow",   mp: 6,  cd: 60,  sneak: true, desc: "視線の先の敵3体に矢を放つ" },
  missile: { name: "マジックミサイル", type: "staff", mp: 4,  cd: 20,  desc: "魔力の弾を撃つ（INTで強化）" },
  thrust:  { name: "突進突き",         type: "spear", mp: 7,  cd: 80,  sneak: true, desc: "前へ踏み込み、一直線に突く" },
  smash:   { name: "グランドスマッシュ", type: "mace", mp: 9, cd: 100, desc: "目の前の敵を打ち上げる強打" },
  demon:   { name: "魔王の斬撃",       mp: 12, cd: 120, desc: "闇の大斬撃＋衰弱（魔王の大剣）" },
  voidcut: { name: "虚空斬",           mp: 10, cd: 100, desc: "敵の背後に回り込んで斬る（虚空の刃）" },
  inferno: { name: "炎弾",             mp: 3,  cd: 20,  desc: "炎の弾で燃やす（炎獄の杖）" },
  slime:   { name: "ネバネバ",         mp: 6,  cd: 60,  desc: "周りの敵を鈍らせてダメージ（スライムの王笏）" },
  holyslash:  { name: "聖光斬",   mp: 12, cd: 100, desc: "周りの敵を聖なる光で斬り、HP回復（聖剣グランセイバー）" },
  starfall:   { name: "星降り",   mp: 14, cd: 120, desc: "狙った場所に星を3つ落とす（星霜の杖）" },
  gale:       { name: "疾風の矢", mp: 8,  cd: 50,  desc: "扇状に矢を5本撃つ（疾風の弓）" },
  blessing:   { name: "祝福",     mp: 15, cd: 200, desc: "近くの仲間を回復し、再生の効果（聖女の錫杖）" },
  shadowbind: { name: "影縫い",   mp: 10, cd: 100, desc: "周りの敵の動きを止めて斬る（影縫いの短剣）" },
};
const TYPE_SKILL = { sword: "slash", axe: "quake", bow: "triple", staff: "missile", spear: "thrust", mace: "smash" };
const UNIQUE_SKILL = { "rpg:demon_blade": "demon", "rpg:void_blade": "voidcut", "rpg:inferno_staff": "inferno", "rpg:slime_scepter": "slime",
  "rpg:holy_sword": "holyslash", "rpg:astral_staff": "starfall", "rpg:gale_bow": "gale", "rpg:saint_rod": "blessing", "rpg:shadow_dagger": "shadowbind" };
const WTYPE_JP = { sword: "剣", axe: "斧", bow: "弓", staff: "杖", spear: "槍", mace: "メイス" };
function weaponSkillKey(id) { return UNIQUE_SKILL[id] ?? TYPE_SKILL[weaponType(id)]; }
// 武器の強化値とレア度でスキルの威力が上がる
function weaponPower(item) {
  if (!item) return 1;
  let rarity = 0;
  try { const l = item.getLore().find((x) => x.includes("レア度")) ?? ""; rarity = ["コモン", "レア", "エピック", "レジェンド", "ユニーク"].findIndex((r) => l.includes(r)); } catch (e) {}
  return 1 + (isRpgGear(item) ? enhOf(item) * 0.08 : 0) + Math.max(0, rarity) * 0.1;
}
function monstersInCone(p, range, angle) {
  const d = p.getViewDirection(), len = Math.hypot(d.x, d.z) || 1, ux = d.x / len, uz = d.z / len;
  const cos = Math.cos((angle / 2) * Math.PI / 180);
  return monstersAround(p.dimension, p.location, range).filter((m) => {
    const vx = m.location.x - p.location.x, vz = m.location.z - p.location.z, vl = Math.hypot(vx, vz) || 1;
    return (vx * ux + vz * uz) / vl >= cos;
  });
}
function hitAll(list, amount, p, cause = EntityDamageCause.entityAttack) {
  for (const m of list) { try { m.applyDamage(amount, { cause, damagingEntity: p }); } catch (e) {} }
  return list.length;
}
function arcParticles(p, range, id) {
  const d = p.getViewDirection(), base = Math.atan2(d.z, d.x);
  for (let a = -50; a <= 50; a += 12) {
    const r = base + (a * Math.PI) / 180;
    particle(p.dimension, id, { x: p.location.x + Math.cos(r) * range * 0.7, y: p.location.y + 1, z: p.location.z + Math.sin(r) * range * 0.7 });
  }
}
const WSKILL_FN = {
  slash(p, pw) {
    const n = hitAll(monstersInCone(p, 4.5, 100), (4 + stat(p, "str") * 0.6) * pw, p);
    arcParticles(p, 4.5, "minecraft:critical_hit_emitter");
    sound(p.dimension, "game.player.attack.strong", p.location);
    return `${n}体を斬った`;
  },
  quake(p, pw) {
    const list = monstersAround(p.dimension, p.location, 4);
    hitAll(list, (6 + stat(p, "str") * 0.5) * pw, p);
    for (const m of list) { try { m.addEffect("slowness", 40, { amplifier: 2 }); } catch (e) {} }
    for (let a = 0; a < 360; a += 30) { const r = (a * Math.PI) / 180; particle(p.dimension, "minecraft:huge_explosion_emitter", { x: p.location.x + Math.cos(r) * 3, y: p.location.y, z: p.location.z + Math.sin(r) * 3 }); }
    sound(p.dimension, "random.explode", p.location);
    return `${list.length}体を揺らした`;
  },
  triple(p, pw) {
    const list = monstersInCone(p, 24, 40).sort((a, b) => dist(a.location, p.location) - dist(b.location, p.location)).slice(0, 3);
    if (!list.length) return false;
    for (const m of list) {
      const h = p.getHeadLocation(), t = m.location, dl = dist(h, t) || 1;
      particleLine(p.dimension, h, { x: (t.x - h.x) / dl, y: (t.y + 1 - h.y) / dl, z: (t.z - h.z) / dl }, dl, "minecraft:critical_hit_emitter");
    }
    hitAll(list, (4 + stat(p, "agi") * 0.5) * pw, p, EntityDamageCause.projectile);
    sound(p.dimension, "random.bow", p.location);
    return `${list.length}本命中`;
  },
  missile(p, pw) {
    const hit = monsterInSight(p, 24);
    particleLine(p.dimension, p.getHeadLocation(), p.getViewDirection(), hit ? hit.distance : 16, "minecraft:electric_spark_particle");
    sound(p.dimension, "mob.shulker.shoot", p.location);
    if (hit) magicHit(hit.entity, (6 + stat(p, "int") * 0.8) * pw, p);
    return hit ? "命中" : "外れ";
  },
  thrust(p, pw) {
    SKILL_FN.step(p, 0);
    const n = hitAll(monstersInCone(p, 5, 30), (5 + stat(p, "str") * 0.5 + stat(p, "agi") * 0.3) * pw, p);
    sound(p.dimension, "item.trident.throw", p.location);
    return `${n}体を貫いた`;
  },
  smash(p, pw) {
    const hit = monsterInSight(p, 5);
    if (!hit) return false;
    try { hit.entity.applyDamage((10 + stat(p, "str") * 0.8) * pw, { cause: EntityDamageCause.entityAttack, damagingEntity: p }); hit.entity.addEffect("levitation", 12, { amplifier: 3 }); hit.entity.addEffect("slowness", 40, { amplifier: 3 }); } catch (e) {}
    particle(p.dimension, "minecraft:huge_explosion_emitter", hit.entity.location);
    sound(p.dimension, "mace.heavy_smash_ground", p.location);
    return "打ち上げた！";
  },
  demon(p, pw) {
    const list = monstersInCone(p, 5, 120);
    hitAll(list, (12 + stat(p, "str")) * pw, p);
    for (const m of list) { try { m.addEffect("wither", 60, { amplifier: 1 }); } catch (e) {} }
    arcParticles(p, 5, "minecraft:soul_particle");
    sound(p.dimension, "mob.wither.shoot", p.location);
    return `${list.length}体に闇の斬撃`;
  },
  voidcut(p, pw) {
    const hit = monsterInSight(p, 16);
    if (!hit) return false;
    const t = hit.entity, d = p.getViewDirection(), len = Math.hypot(d.x, d.z) || 1;
    try { p.teleport({ x: t.location.x + (d.x / len) * 1.5, y: t.location.y, z: t.location.z + (d.z / len) * 1.5 }, { facingLocation: t.location }); } catch (e) {}
    try { t.applyDamage((14 + stat(p, "str") + stat(p, "agi") * 0.5) * pw, { cause: EntityDamageCause.entityAttack, damagingEntity: p }); } catch (e) {}
    particle(p.dimension, "minecraft:portal_reverse_particle", t.location);
    sound(p.dimension, "mob.endermen.portal", p.location);
    return "背後から斬った！";
  },
  inferno(p, pw) {
    const hit = monsterInSight(p, 24);
    particleLine(p.dimension, p.getHeadLocation(), p.getViewDirection(), hit ? hit.distance : 14, "minecraft:basic_flame_particle");
    sound(p.dimension, "mob.blaze.shoot", p.location);
    if (hit) { magicHit(hit.entity, (10 + stat(p, "int")) * pw, p); try { hit.entity.setOnFire(4, true); } catch (e) {} }
    return hit ? "命中" : "外れ";
  },
  slime(p, pw) {
    const list = monstersAround(p.dimension, p.location, 5);
    for (const e of list) { magicHit(e, (5 + stat(p, "int") * 0.5) * pw, p); try { e.addEffect("slowness", 80, { amplifier: 2 }); } catch (err) {} }
    for (let i = 0; i < 12; i++) particle(p.dimension, "minecraft:villager_happy", { x: p.location.x + Math.random() * 8 - 4, y: p.location.y + 0.3, z: p.location.z + Math.random() * 8 - 4 });
    sound(p.dimension, "mob.slime.big", p.location);
    return `${list.length}体をネバネバにした`;
  },
};
function castWeapon(p, item) {
  const key = weaponSkillKey(item?.typeId);
  if (!key) return false;
  const s = WSKILL[key];
  if (UNIQUE[item.typeId]?.cls && !classWeaponOk(p, item.typeId)) { notify(p, `§c${CLASSES.find((c) => c.key === UNIQUE[item.typeId].cls).name}専用の武器です`); return true; }
  if (s.sneak && !p.isSneaking) return false; // 弓・槍は「しゃがんで右クリック」（ふつうの右クリックは通常の射撃）
  const now = system.currentTick, ck = p.id + ":w_" + key, ready = cooldowns.get(ck) ?? 0;
  if (now < ready) { notify(p, `§c${s.name} はあと${Math.ceil((ready - now) / 20)}秒`); return true; }
  const mp = getMp(p);
  if (mp < s.mp) { notify(p, `§bMPが足りません（${mp}/${s.mp}）`); return true; }
  const r = WSKILL_FN[key](p, weaponPower(item));
  if (r === false) { notify(p, "§7ターゲットが見つかりません"); return true; }
  const free = mageFree(p);
  if (!free) set(p, "mp", mp - s.mp);
  cooldowns.set(ck, now + s.cd);
  set(p, "tut_skill", 1);
  notify(p, `§b${s.name}！ §f${r}${free ? " §d(魔力循環)" : ""}`, 30);
  return true;
}
// ---- スマホ操作：しゃがむと武器スキル ----
// 操作モード： -1=自動 / 0=PC（右クリック） / 1=スマホ（しゃがむ）
const ctrlCache = new Map();
function ctrlMode(p) {
  if (!ctrlCache.has(p.id)) ctrlCache.set(p.id, get(p, "ctrl", -1));
  return ctrlCache.get(p.id);
}
function isMobile(p) {
  const m = ctrlMode(p);
  if (m >= 0) return m === 1;
  try { return String(p.clientSystemInfo?.platformType) === "Mobile"; } catch (e) { return false; }
}
const sneakPrev = new Map();
function sneakSkillTick() {
  for (const p of allPlayers()) {
    if (!isMobile(p)) continue; // PCの人はしゃがみを読まない
    let sneaking = false;
    try { sneaking = p.isSneaking; } catch (e) { continue; }
    const prev = sneakPrev.get(p.id) ?? false;
    sneakPrev.set(p.id, sneaking);
    if (!sneaking || prev) continue;
    const item = mainhand(p);
    if (item && weaponSkillKey(item.typeId)) castWeapon(p, item);
  }
}
const comboState = new Map();
const COMBO_HELP = [
  ["R-R-R", "ステップ"], ["R-R-L", "ファイアボール"], ["R-L-R", "ヒール"], ["R-L-L", "職業スキル（なければ旋風斬り）"],
  ["L-R-L", "サンダー"], ["L-L-R", "旋風斬り"], ["L-L-L", "上位職の奥義"],
];
function comboSkill(p, seq) {
  const c = CLASSES[clsIndex(p)];
  switch (seq) {
    case "RRR": return "step";
    case "RRL": return "fireball";
    case "RLR": return "heal";
    case "RLL": case "LRR": return c ? c.skill : "whirlwind";
    case "LRL": return "thunder";
    case "LLR": return "whirlwind";
    case "LLL": return c && isAdv(p) ? (advPath(p) === 2 ? c.ult2 : c.ult) : null;
  }
  return null;
}
function comboInput(p) {
  const now = system.currentTick;
  let st = comboState.get(p.id);
  if (!st || now > st.until) st = { seq: "" };
  st.seq += p.isSneaking ? "L" : "R";
  st.until = now + 30;
  comboState.set(p.id, st);
  const show = st.seq.split("").map((c) => (c === "R" ? "§bR" : "§dL")).concat(["§8_", "§8_", "§8_"]).slice(0, 3).join(" §7- ");
  if (st.seq.length < 3) { notify(p, `§f詠唱  ${show}`, 30); p.playSound("random.click"); return; }
  comboState.delete(p.id);
  const key = comboSkill(p, st.seq);
  if (!key) { notify(p, `§c${st.seq.split("").join("-")} §7は使えない組み合わせです（上位職の奥義など）`); return; }
  notify(p, `§f詠唱  ${show}  §e→ ${SKILLS[key].name}`, 30);
  const before = cooldowns.get(p.id + ":" + key);
  cast(p, key);
  if (cooldowns.get(p.id + ":" + key) !== before) inc(p, "combos");
}
function monsterInSight(p, range) {
  try { for (const h of p.getEntitiesFromViewDirection({ maxDistance: range })) if (isMonster(h.entity)) return h; } catch (e) {}
  return undefined;
}
function aimPoint(p, range) {
  const hit = monsterInSight(p, range);
  if (hit) return { ...hit.entity.location };
  const d = p.getViewDirection(), l = p.location, len = Math.hypot(d.x, d.z) || 1;
  return { x: l.x + (d.x / len) * 10, y: l.y, z: l.z + (d.z / len) * 10 };
}
function particleLine(dim, from, dir, len, id) {
  for (let d = 1; d <= len; d += 0.6) particle(dim, id, { x: from.x + dir.x * d, y: from.y + dir.y * d, z: from.z + dir.z * d });
}
function magicHit(target, amount, p) {
  try { target.applyDamage(amount * magicMult(p), { cause: EntityDamageCause.magic, damagingEntity: p }); } catch (e) {}
}
function monstersAround(dim, loc, r) {
  try { return dim.getEntities({ location: loc, maxDistance: r, families: ["monster"] }); } catch (e) { return []; }
}
function healTarget(m, amount) {
  const hp = m.getComponent("minecraft:health");
  if (hp) hp.setCurrentValue(Math.min(hp.effectiveMax, hp.currentValue + amount));
  const h = m.getHeadLocation();
  for (let i = 0; i < 4; i++) particle(m.dimension, "minecraft:heart_particle", { x: h.x + Math.random() - 0.5, y: h.y + 0.3, z: h.z + Math.random() - 0.5 });
}
const SKILL_FN = {
  step(p, pw) {
    const d = p.getViewDirection(), len = Math.hypot(d.x, d.z) || 1;
    const ux = d.x / len, uz = d.z / len;
    let best = null;
    for (let i = 1; i <= Math.round(5 + pw); i++) {
      const loc = { x: p.location.x + ux * i, y: p.location.y, z: p.location.z + uz * i };
      try {
        if (p.dimension.getBlock(loc)?.isAir && p.dimension.getBlock({ ...loc, y: loc.y + 1 })?.isAir) best = loc; else break;
      } catch (e) { break; }
    }
    if (!best) { notify(p, "§7前がふさがっています"); return false; }
    particle(p.dimension, "minecraft:cauldron_explosion_emitter", p.location);
    p.teleport(best, { keepVelocity: false });
    sound(p.dimension, "mob.endermen.portal", best);
    return true;
  },
  fireball(p, pw) {
    const dir = p.getViewDirection(), head = p.getHeadLocation();
    const hit = monsterInSight(p, 24);
    particleLine(p.dimension, head, dir, hit ? hit.distance : 16, "minecraft:basic_flame_particle");
    sound(p.dimension, "mob.blaze.shoot", p.location);
    if (hit) {
      magicHit(hit.entity, (6 + stat(p, "int")) * pw, p);
      try { hit.entity.setOnFire(4, true); } catch (e) {}
      particle(p.dimension, "minecraft:lava_particle", hit.entity.location);
    }
    return true;
  },
  heal(p, pw) {
    const amount = (6 + stat(p, "int") * 0.5) * healMult(p) * pw;
    const targets = partyNear(p, 10);
    for (const m of targets) healTarget(m, amount);
    sound(p.dimension, "random.orb", p.location);
    notify(p, `§aHPを${amount.toFixed(1)}回復${targets.length > 1 ? `（仲間${targets.length - 1}人にも）` : ""}`);
    return true;
  },
  whirlwind(p, pw) {
    const dmg = (5 + strBonus(p) + stat(p, "int") * 0.3) * pw;
    const enemies = monstersAround(p.dimension, p.location, 4);
    for (const e of enemies) magicHit(e, dmg, p);
    for (let a = 0; a < 360; a += 30) {
      const r = (a * Math.PI) / 180;
      particle(p.dimension, "minecraft:critical_hit_emitter", { x: p.location.x + Math.cos(r) * 2.5, y: p.location.y + 1, z: p.location.z + Math.sin(r) * 2.5 });
    }
    sound(p.dimension, "game.player.attack.strong", p.location);
    notify(p, `§f旋風斬り！ ${enemies.length}体にヒット`);
    return true;
  },
  thunder(p, pw) {
    const hit = monsterInSight(p, 32);
    if (!hit) { notify(p, "§7ターゲットが見つかりません（敵を見て使おう）"); return false; }
    const loc = hit.entity.location;
    if (hit.distance > 4) { try { spawnRpg(p.dimension, "minecraft:lightning_bolt", loc); } catch (e) {} }
    magicHit(hit.entity, (15 + stat(p, "int") * 1.5) * pw, p);
    for (let i = 0; i < 6; i++) particle(p.dimension, "minecraft:electric_spark_particle", { x: loc.x + Math.random() - 0.5, y: loc.y + Math.random() * 2, z: loc.z + Math.random() - 0.5 });
    return true;
  },
  brave(p, pw) {
    const dur = Math.round(200 * pw);
    p.addEffect("strength", dur, { amplifier: 1 });
    p.addEffect("resistance", dur, { amplifier: 1 });
    for (let i = 0; i < 10; i++) particle(p.dimension, "minecraft:villager_angry", { x: p.location.x + Math.random() - 0.5, y: p.location.y + Math.random() * 2, z: p.location.z + Math.random() - 0.5 });
    sound(p.dimension, "mob.ravager.roar", p.location);
    notify(p, `§c§lブレイブハート！ §f${Math.round(dur / 20)}秒間 攻撃・防御アップ`);
    return true;
  },
  meteor(p, pw) {
    const loc = aimPoint(p, 32), dim = p.dimension;
    notify(p, "§6メテオ詠唱中…");
    for (let y = 8; y > 0; y -= 1) particle(dim, "minecraft:basic_flame_particle", { x: loc.x, y: loc.y + y, z: loc.z });
    system.runTimeout(() => {
      if (!valid(p)) return;
      particle(dim, "minecraft:huge_explosion_emitter", loc);
      sound(dim, "random.explode", loc);
      const enemies = monstersAround(dim, loc, 4);
      for (const e of enemies) { magicHit(e, (12 + stat(p, "int") * 1.2) * pw, p); try { e.setOnFire(3, true); } catch (err) {} }
      notify(p, `§6メテオ！ ${enemies.length}体にヒット`);
    }, 20);
    return true;
  },
  arrowrain(p, pw) {
    const loc = aimPoint(p, 32), dim = p.dimension;
    const dmg = (3 + stat(p, "agi") * 0.4 + strBonus(p) * 0.6) * pw;
    for (let i = 0; i < 4; i++) {
      system.runTimeout(() => {
        if (!valid(p)) return;
        for (let j = 0; j < 8; j++) particle(dim, "minecraft:critical_hit_emitter", { x: loc.x + Math.random() * 8 - 4, y: loc.y + 2 + Math.random() * 2, z: loc.z + Math.random() * 8 - 4 });
        sound(dim, "random.bow", loc);
        for (const e of monstersAround(dim, loc, 5)) { try { e.applyDamage(dmg, { cause: EntityDamageCause.projectile, damagingEntity: p }); } catch (err) {} }
      }, i * 12);
    }
    notify(p, "§aアローレイン！");
    return true;
  },
  sanctuary(p, pw) {
    const targets = partyNear(p, 12);
    for (const m of targets) {
      healTarget(m, (4 + stat(p, "int") * 0.3) * healMult(p) * pw);
      m.addEffect("regeneration", 200, { amplifier: 1 });
      particle(m.dimension, "minecraft:totem_particle", m.location);
    }
    sound(p.dimension, "beacon.activate", p.location);
    notify(p, `§eサンクチュアリ！ ${targets.length}人を回復`);
    return true;
  },
  holyblade(p, pw) {
    const enemies = monstersAround(p.dimension, p.location, 5);
    for (const e of enemies) magicHit(e, (15 + stat(p, "str") * 1.0) * pw, p);
    healTarget(p, 6 * pw);
    for (let a = 0; a < 360; a += 20) {
      const r = (a * Math.PI) / 180;
      particle(p.dimension, "minecraft:totem_particle", { x: p.location.x + Math.cos(r) * 4, y: p.location.y + 0.5, z: p.location.z + Math.sin(r) * 4 });
    }
    sound(p.dimension, "random.totem", p.location);
    notify(p, `§e§lホーリーブレード！ §f${enemies.length}体にヒット`);
    return true;
  },
  blizzard(p, pw) {
    const loc = aimPoint(p, 32), dim = p.dimension;
    const dmg = (5 + stat(p, "int") * 0.5) * pw;
    for (let i = 0; i < 5; i++) {
      system.runTimeout(() => {
        if (!valid(p)) return;
        for (let j = 0; j < 12; j++) particle(dim, "minecraft:snowflake_particle", { x: loc.x + Math.random() * 12 - 6, y: loc.y + 1 + Math.random() * 3, z: loc.z + Math.random() * 12 - 6 });
        for (const e of monstersAround(dim, loc, 6)) {
          magicHit(e, dmg, p);
          try { e.addEffect("slowness", 60, { amplifier: 2 }); } catch (err) {}
        }
      }, i * 12);
    }
    sound(dim, "random.glass", loc);
    notify(p, "§b§lブリザード！");
    return true;
  },
  snipe(p, pw) {
    const hit = monsterInSight(p, 48);
    if (!hit) { notify(p, "§7ターゲットが見つかりません（敵を見て使おう）"); return false; }
    particleLine(p.dimension, p.getHeadLocation(), p.getViewDirection(), hit.distance, "minecraft:electric_spark_particle");
    try { hit.entity.applyDamage((30 + stat(p, "agi") * 2 + stat(p, "str")) * pw, { cause: EntityDamageCause.projectile, damagingEntity: p }); } catch (e) {}
    sound(p.dimension, "crossbow.shoot", p.location);
    notify(p, `§a§lスナイプ！ §f${Math.round(hit.distance)}m先の敵を撃ち抜いた`);
    return true;
  },
  resurrection(p, pw) {
    const targets = partyNear(p, 16);
    for (const m of targets) {
      const hp = m.getComponent("minecraft:health");
      if (hp) hp.setCurrentValue(hp.effectiveMax);
      m.addEffect("absorption", Math.round(600 * pw), { amplifier: 2 });
      m.addEffect("regeneration", 200, { amplifier: 1 });
      for (const bad of ["poison", "wither", "slowness", "weakness", "blindness"]) { try { m.removeEffect(bad); } catch (e) {} }
      for (let i = 0; i < 10; i++) particle(m.dimension, "minecraft:totem_particle", { x: m.location.x, y: m.location.y + 1, z: m.location.z });
    }
    sound(p.dimension, "random.totem", p.location);
    notify(p, `§e§lリザレクション！ §f${targets.length}人を全回復`);
    return true;
  },
  shadowstep(p, pw) {
    const hit = monsterInSight(p, 16);
    if (!hit) { notify(p, "§7ターゲットが見つかりません（敵を見て使おう）"); return false; }
    const e = hit.entity, dim = p.dimension;
    const dx = e.location.x - p.location.x, dz = e.location.z - p.location.z, len = Math.hypot(dx, dz) || 1;
    // 敵の背後（自分から見て向こう側）に回りこむ。ふさがっていれば手前に
    let spot = null;
    for (const k of [1.4, -1.4]) {
      const loc = { x: e.location.x + (dx / len) * k, y: e.location.y, z: e.location.z + (dz / len) * k };
      try { if (dim.getBlock(loc)?.isAir && dim.getBlock({ ...loc, y: loc.y + 1 })?.isAir) { spot = loc; break; } } catch (err) {}
    }
    particle(dim, "minecraft:large_smoke_particle", p.location);
    if (spot) { try { p.teleport(spot, { facingLocation: e.location }); } catch (err) { try { p.teleport(spot); } catch (err2) {} } }
    try { e.applyDamage((8 + stat(p, "agi") * 1.2 + strBonus(p)) * pw, { cause: EntityDamageCause.entityAttack, damagingEntity: p }); } catch (err) {}
    try { p.addEffect("invisibility", 60, { showParticles: false }); } catch (err) {}
    for (let i = 0; i < 6; i++) particle(dim, "minecraft:large_smoke_particle", { x: e.location.x + Math.random() - 0.5, y: e.location.y + Math.random() * 2, z: e.location.z + Math.random() - 0.5 });
    sound(dim, "mob.endermen.portal", p.location);
    notify(p, "§8§l影討ち！");
    return true;
  },
  assassinate(p, pw) {
    const hit = monsterInSight(p, 20);
    if (!hit) { notify(p, "§7ターゲットが見つかりません（敵を見て使おう）"); return false; }
    const e = hit.entity, dim = p.dimension;
    particleLine(dim, p.getHeadLocation(), p.getViewDirection(), hit.distance, "minecraft:large_smoke_particle");
    const hp = e.getComponent("minecraft:health");
    try { e.applyDamage((25 + stat(p, "agi") * 1.8 + stat(p, "str")) * pw, { cause: EntityDamageCause.entityAttack, damagingEntity: p }); } catch (err) {}
    // ボス以外は、HPが25%以下まで減っていればとどめを刺す
    if (!isBossLike(e) && hp && hp.currentValue > 0 && hp.currentValue <= hp.effectiveMax * 0.25) {
      try { e.applyDamage(hp.currentValue + 100, { cause: EntityDamageCause.entityAttack, damagingEntity: p }); } catch (err) {}
      notify(p, "§4§l暗殺成功！ §r§7とどめを刺した");
    } else notify(p, "§4§l暗殺！");
    try { p.addEffect("invisibility", 100, { showParticles: false }); p.addEffect("speed", 100, { amplifier: 1, showParticles: false }); } catch (err) {}
    sound(dim, "mob.warden.sonic_boom", e.location);
    return true;
  },
};
// ボス扱いの敵（とどめ技が効かない）
function isBossLike(e) {
  if (BOSS_TYPES.includes(e.typeId)) return true;
  if (Object.values(AREA_BOSS).some((b) => b.type === e.typeId)) return true;
  try { return e.getDynamicProperty("rpg:final") === true; } catch (err) { return false; }
}
function cast(p, key, itemStack) {
  const s = SKILLS[key];
  if (s.cls && s.cls !== clsKey(p)) return notify(p, `§c${CLASSES.find((c) => c.key === s.cls).name}専用のスキルです`);
  if (s.adv && !isAdv(p)) return notify(p, "§c上位職になると使えます");
  if (s.adv && (s.path ?? 1) !== advPath(p)) return notify(p, `§c「${advName(CLASSES[clsIndex(p)], s.path ?? 1)}」の奥義です`);
  if (get(p, "level", 1) < s.lv) return notify(p, `§cLv${s.lv}で使えるようになります`);
  const ck = p.id + ":" + key, now = system.currentTick, ready = cooldowns.get(ck) ?? 0;
  if (now < ready) return notify(p, `§c${s.name} はあと${Math.ceil((ready - now) / 20)}秒`);
  const mp = getMp(p), cost = skillMp(p, key);
  if (mp < cost) return notify(p, `§bMPが足りません（${mp}/${cost}）`);
  if (SKILL_FN[key](p, power(p, key)) === false) return;
  if (mageFree(p)) notify(p, "§d魔力循環！ §7MPを使わなかった", 30); else set(p, "mp", mp - cost);
  set(p, "tut_skill", 1);
  cooldowns.set(ck, now + skillCd(p, key));
  dailyEvent(p, "skill");
  try { itemStack?.getComponent("minecraft:cooldown")?.startCooldown(p); } catch (e) {}
}

// =====================================================================
//  ボス：影の魔王
// =====================================================================
// 管理者用：目の前にボスを出す（テスト用）
function summonBoss(p, type) {
  const dim = p.dimension, dir = p.getViewDirection(), len = Math.hypot(dir.x, dir.z) || 1;
  const loc = { x: p.location.x + (dir.x / len) * 6, y: p.location.y + 0.5, z: p.location.z + (dir.z / len) * 6 };
  try { spawnRpg(dim, type, loc); particle(dim, "minecraft:huge_explosion_emitter", loc); }
  catch (e) { p.sendMessage("§cここでは召喚できませんでした"); }
}
function summonMinions(b, n, type = T.KNIGHT, msg = "§5魔王が闇の騎士を呼び出した！", cap = 5) {
  const dim = b.dimension;
  if (dim.getEntities({ type, location: b.location, maxDistance: 24 }).length >= cap) return;
  const lv = levelOf(b);
  for (let i = 0; i < n; i++) {
    const loc = { x: b.location.x + Math.random() * 6 - 3, y: b.location.y + 0.5, z: b.location.z + Math.random() * 6 - 3 };
    try {
      const k = spawnRpg(dim, type, loc);
      k.setDynamicProperty("rpg:lv", Math.max(1, lv - 3));
      const Dm = [...dungeons.values()].find((D) => D.dim.id === dim.id && dist(loc, D.center) < 40);
      if (Dm) trackDungeonMob(Dm, k, type, Math.max(1, lv - 3), false);
    } catch (e) {}
    for (let j = 0; j < 8; j++) particle(dim, "minecraft:soul_particle", { x: loc.x, y: loc.y + Math.random() * 2, z: loc.z });
  }
  for (const pl of dim.getPlayers({ location: b.location, maxDistance: 32 })) notify(pl, msg);
}
function shockwave(b, phase, radius = 6, warn = "§c§l魔王が力を溜めている… 離れろ！", extraFx) {
  const dim = b.dimension;
  for (const pl of dim.getPlayers({ location: b.location, maxDistance: radius + 6 })) notify(pl, warn, 30);
  sound(dim, "mob.warden.sonic_charge", b.location);
  system.runTimeout(() => {
    if (!valid(b)) return;
    particle(dim, "minecraft:huge_explosion_emitter", b.location);
    sound(dim, "random.explode", b.location);
    for (const pl of dim.getPlayers({ location: b.location, maxDistance: radius })) {
      try { pl.applyDamage(phase === 2 ? 10 : 7, { cause: EntityDamageCause.magic, damagingEntity: b }); } catch (e) {}
      if (extraFx) { try { extraFx(pl); } catch (e) {} }
    }
  }, 30);
}
// 狙った場所に時間差で攻撃（予告つき）
function areaStrike(b, target, radius, dmg, particleId, warnText, fx) {
  const dim = b.dimension, loc = { ...target.location };
  notify(target, warnText, 30);
  for (let a = 0; a < 360; a += 30) {
    const r = (a * Math.PI) / 180;
    particle(dim, particleId, { x: loc.x + Math.cos(r) * radius, y: loc.y + 0.2, z: loc.z + Math.sin(r) * radius });
  }
  system.runTimeout(() => {
    if (!valid(b)) return;
    for (let i = 0; i < 10; i++) particle(dim, particleId, { x: loc.x + Math.random() * 2 - 1, y: loc.y + Math.random() * 3, z: loc.z + Math.random() * 2 - 1 });
    sound(dim, "random.explode", loc);
    for (const pl of dim.getPlayers({ location: loc, maxDistance: radius })) {
      try { pl.applyDamage(dmg, { cause: EntityDamageCause.magic, damagingEntity: b }); } catch (e) {}
      if (fx) { try { fx(pl); } catch (e) {} }
    }
  }, 30);
}
function blink(b, players, name = "魔王") {
  const target = pick(players), dim = b.dimension;
  for (const [dx, dz] of shuffle([[2, 0], [-2, 0], [0, 2], [0, -2], [2, 2], [-2, -2]])) {
    const loc = { x: target.location.x + dx, y: target.location.y, z: target.location.z + dz };
    try {
      if (dim.getBlock(loc)?.isAir && dim.getBlock({ ...loc, y: loc.y + 1 })?.isAir && dim.getBlock({ ...loc, y: loc.y + 2 })?.isAir) {
        particle(dim, "minecraft:soul_particle", b.location);
        b.teleport(loc);
        sound(dim, "mob.endermen.portal", loc);
        notify(target, `§5${name}が背後に現れた！`);
        return;
      }
    } catch (e) {}
  }
}
// ボスごとの技
const BOSS_AI = {
  "rpg:shadow_lord": {
    name: "影の魔王", interval: [8, 5],
    phase2(b) { summonMinions(b, 3); },
    moves: [
      (b, ph) => summonMinions(b, ph === 2 ? 2 : 1),
      (b, ph) => shockwave(b, ph),
      (b, ph, players) => blink(b, players),
    ],
  },
  "rpg:king_slime": {
    name: "キングスライム", interval: [6, 4],
    phase2(b) { summonMinions(b, 4, T.SLIME, "§bキングスライムが分裂した！", 8); },
    moves: [
      (b, ph) => summonMinions(b, ph === 2 ? 3 : 2, T.SLIME, "§bキングスライムが小さなスライムを生み出した！", 8),
      (b, ph) => shockwave(b, ph, 5, "§b§lキングスライムが飛び上がった… 着地に注意！", (pl) => pl.addEffect("slowness", 60, { amplifier: 1 })),
      (b, ph, players) => {
        const t = pick(players);
        notify(t, "§bキングスライムがこっちに跳んできた！");
        try { b.teleport({ x: t.location.x + 2, y: t.location.y + 3, z: t.location.z + 2 }); } catch (e) {}
      },
    ],
  },
  "rpg:inferno_lord": {
    name: "炎獄の王", interval: [7, 4],
    phase2(b) { summonMinions(b, 3, "minecraft:blaze", "§6炎獄の王がブレイズの群れを呼んだ！", 6); },
    moves: [
      (b, ph) => shockwave(b, ph, 7, "§6§l炎獄の王の周りに炎が渦巻く… 離れろ！", (pl) => pl.setOnFire(5, true)),
      (b, ph, players) => areaStrike(b, pick(players), 3, ph === 2 ? 12 : 9, "minecraft:basic_flame_particle", "§6§l足元が燃え上がる… 動け！", (pl) => pl.setOnFire(4, true)),
      (b, ph) => summonMinions(b, ph === 2 ? 2 : 1, "minecraft:blaze", "§6炎獄の王がブレイズを呼んだ！", 4),
    ],
  },
  "rpg:void_warden": {
    name: "虚空の番人", interval: [7, 4],
    phase2(b) { summonMinions(b, 3, T.MAGE, "§3虚空の番人が魔導士を呼び出した！", 6); },
    moves: [
      (b, ph, players) => blink(b, players, "虚空の番人"),
      (b, ph) => shockwave(b, ph, 10, "§3§l虚空の力が集まっていく…", (pl) => pl.addEffect("levitation", 40, { amplifier: 1 })),
      (b, ph, players) => {
        for (const pl of players) { try { pl.addEffect("blindness", 60, { amplifier: 0 }); } catch (e) {} notify(pl, "§3視界が闇に覆われた…"); }
      },
      (b, ph) => summonMinions(b, ph === 2 ? 2 : 1, T.MAGE, "§3虚空の番人が魔導士を呼び出した！", 4),
    ],
  },
};
function bossAI(b) {
  const def = BOSS_AI[b.typeId];
  if (!def) return;
  const hp = b.getComponent("minecraft:health");
  if (!hp) return;
  const players = b.dimension.getPlayers({ location: b.location, maxDistance: 32 });
  if (players.length === 0) return;
  let phase = b.getDynamicProperty("rpg:phase") ?? 1;
  if (phase === 1 && hp.currentValue / hp.effectiveMax <= 0.5) {
    phase = 2;
    b.setDynamicProperty("rpg:phase", 2);
    b.addEffect("strength", LONG, { amplifier: 1, showParticles: false });
    b.addEffect("speed", LONG, { amplifier: 0, showParticles: false });
    for (const pl of players) showTitle(pl, "§4§l第二形態", { subtitle: `§c${def.name}が怒り狂った！`, fadeInDuration: 5, stayDuration: 40, fadeOutDuration: 10 });
    def.phase2(b);
  }
  let t = (b.getDynamicProperty("rpg:t") ?? 0) + 1;
  if (t >= def.interval[phase === 2 ? 1 : 0]) {
    t = 0;
    pick(def.moves)(b, phase, players);
  }
  b.setDynamicProperty("rpg:t", t);
}

// =====================================================================
//  ダンジョン
//   ・敵は名前つき（消えない）で、1秒に数体ずつ順番に出現
//   ・倒さずに消えた敵は自動で補充、出現に失敗した敵は再挑戦
// =====================================================================
async function dungeonMenu(p) {
  const D0 = dungeonOfPlayer(p.id);
  if (D0) return dungeonInsideMenu(p, D0);
  const lv = get(p, "level", 1);
  const items = DIFFS.map((d, i) => [
    `${lv >= d.req ? "§1" : "§8"}${clearedTier(p, i) ? "§6★§r" : ""}${lv >= d.req ? "§1" : "§8"}${i + 1}. ${d.name} §r(Lv${d.req}〜)\n§8${d.sub} / 敵Lv${d.scale ? `${d.lv}〜99` : `${d.lv}〜`} / ${d.waves}W / ${d.gold}G＋${RARITY[d.gear].name}`,
    () => startDungeon(p, i),
  ]);
  items.push([`${lv >= MAZE.req ? "§2" : "§8"}§l迷宮探索 §r(Lv${MAZE.req}〜・毎回ちがう地図)\n§8部屋をつないだ迷宮：罠・宝・鍵・ボスの部屋`, () => mazeInfo(p)]);
  items.push([`${lv >= RAID.req ? "§4" : "§8"}§lレイド「${RAID.name}」 §r(Lv${RAID.req}〜・4人推奨)\n§8予告攻撃・集合・散開・激昂つきの強敵`, () => raidInfo(p)]);
  items.push([`${lv >= TOWER.req ? "§5" : "§8"}§l試練の塔 §r(Lv${TOWER.req}〜・エンドレス)\n§81階ずつのぼる・自己ベスト ${get(p, "tower_best")}階`, () => towerInfo(p)]);
  items.push(["§7試練の塔のランキング", () => towerRanking(p)]);
  items.push(["やめる", null]);
  return menu(p, "§l遺跡のポータル",
    `§fポータルに入ると、あなたと近く（16ブロック以内）のパーティ仲間が、専用のダンジョン（インスタンス）に転送されます。入場は無料です。\n§e踏破 ${DIFFS.filter((_, i) => clearedTier(p, i)).length}/${DIFFS.length}（§6★§eは踏破ずみ）\n\n§7・挑戦ごとに部屋の形と「特性」（俊敏・堅牢・大群・精鋭・黄金）が変わる。特性がつくほど報酬アップ\n・敵を全滅させると次のウェーブへ。最後のウェーブにはボスが登場\n・倒れても、すぐにダンジョンの入口に戻れます\n・全員いなくなるか、時間切れで失敗。終わると元の場所に戻ります\n・同時に${INST.max}組まで挑戦できます（今 ${dungeons.size}組）\n§c※難易度「ピースフル」では敵が出ません`, items);
}
// ---- 試練の塔（エンドレス）----
const TOWER = { name: "試練の塔", sub: "エンドレス", tower: true, req: 10, waves: 100000, gear: 2, gold: 0, xp: 0, time: 90 };
const TOWER_POOLS = [
  [1,  ["rpg:slime", "rpg:horn_rabbit", "rpg:goblin", "rpg:gray_wolf"]],
  [6,  ["rpg:treant", "rpg:wisp", "rpg:goblin_archer", "rpg:rock_golem", "rpg:scorpion"]],
  [11, ["rpg:bandit", "rpg:orc", "rpg:demon_eye", "rpg:skeleton_mage", "rpg:dark_knight"]],
  [16, ["rpg:lich", "rpg:flame_imp", "rpg:magma_beast", "rpg:dark_knight"]],
  [21, ["rpg:hell_knight", "rpg:void_walker", "rpg:void_eye", "rpg:void_slime", "rpg:lich"]],
];
const TOWER_BOSSES = [T.KING, T.BOSS, T.INFERNO, T.VOID];
function towerFloorTime(floor) { return (floor % 5 === 0 ? 150 : 90) * 20; }
async function towerInfo(p) {
  return menu(p, "§l試練の塔",
    `§f終わりのない塔を、1階ずつのぼっていきます。\n§7・各階の敵を全滅させると次の階へ（1階ごとに90秒、ボス階は150秒）\n§7・5の倍数の階には精鋭、10の倍数の階にはボスが待っています\n§7・階をクリアするたびにお金と経験値。終わったときに、のぼった階に応じて装備がもらえる\n§7・時間切れ、または全員が中心から離れると終了（倒れても、のぼった分の報酬はもらえる）\n§7・近くのパーティ仲間も一緒に挑戦します\n\n§e自己ベスト: ${get(p, "tower_best")}階`, [
      ["§5§l挑戦する", () => startDungeon(p, "tower")],
      ["戻る", () => dungeonMenu(p)],
    ]);
}
function loadTowerRank() { try { return JSON.parse(world.getDynamicProperty("rpg:tower") ?? "{}"); } catch (e) { return {}; } }
async function towerRanking(p) {
  const rows = Object.values(loadTowerRank()).sort((a, b) => b[1] - a[1]).slice(0, 10);
  return menu(p, "§l試練の塔ランキング", rows.length ? rows.map(([n, f], i) => `§e${i + 1}位 §f${n} §7${f}階`).join("\n") : "§7まだ記録がありません", [["戻る", () => dungeonMenu(p)]]);
}
function towerWave(D) {
  D.wave++;
  const f = D.wave, boss = f % 10 === 0, elite = !boss && f % 5 === 0;
  const lv = Math.min(99, 4 + f * 2);
  const pool = TOWER_POOLS.filter(([from]) => f >= from).pop()[1];
  const count = Math.min(16, 3 + Math.floor(f / 2) + (D.players.size - 1) * 2);
  if (boss) D.queue.push({ type: TOWER_BOSSES[(f / 10 - 1) % TOWER_BOSSES.length], lv: lv + 3, elite: false });
  if (elite) D.queue.push({ type: T.KNIGHT, lv: lv + 5, elite: true });
  for (let i = 0; i < (boss || elite ? Math.ceil(count * 0.5) : count); i++) D.queue.push({ type: pick(pool), lv, elite: false });
  D.endTick = system.currentTick + towerFloorTime(f);
  spawnFromQueue(D, 4);
  for (const id of D.players) showTitle(playerById(id), boss ? `§4§l${f}階 BOSS` : elite ? `§c§l${f}階 精鋭` : `§5§l${f}階`, { subtitle: `§7敵Lv.${lv} ×${D.queue.length + D.mobs.size}  §f制限 ${towerFloorTime(f) / 20}秒`, fadeInDuration: 5, stayDuration: 30, fadeOutDuration: 5 });
}
function towerFloorClear(D) {
  const f = D.wave;
  D.cleared = f;
  const gold = Math.round(f * 15 * (cfg().gold / 100)), xp = Math.round(f * 25 * (cfg().xp / 100));
  for (const id of D.players) {
    const m = playerById(id);
    if (!m) continue;
    addGold(m, gold); addXp(m, xp);
    try { guildQuestEvent(m, "tower"); } catch (e) {}
    notify(m, `§5${f}階クリア！ §6+${gold}G §b+${xp}XP`, 40);
    if (f % 10 === 0) { giveAcc(m, makeAcc(Math.min(3, 1 + Math.floor(f / 20)), get(m, "level", 1))); addTickets(m, 1, `試練の塔${f}階`); }
    sfx(m, "quest_step");
  }
}
function towerEnd(D, reason, ps) {
  const f = D.cleared ?? 0;
  const rank = loadTowerRank();
  for (const m of ps) {
    const best = get(m, "tower_best");
    if (f > best) { set(m, "tower_best", f); rank[m.id] = [m.name, f]; }
    if (f >= 10) give(m, makeGear(f >= 30 ? 3 : f >= 20 ? 2 : 1, get(m, "level", 1)));
    if (f >= 5) give(m, new ItemStack("rpg:xp_elixir", Math.min(5, Math.floor(f / 5))));
    showTitle(m, `§5§l試練の塔 ${f}階`, { subtitle: `§7${reason}${f > best ? "  §e自己ベスト更新！" : ""}`, fadeInDuration: 5, stayDuration: 60, fadeOutDuration: 10 });
    m.playSound(f > best ? "random.toast" : "random.orb");
    checkAch(m);
  }
  world.setDynamicProperty("rpg:tower", JSON.stringify(rank));
  if (ps.length) world.sendMessage(`§5${ps.map((m) => m.name).join("、")} が試練の塔を${f}階までのぼった！`);
}
// ---- インスタンス（ダンジョン専用の部屋）----
//  ・遺跡のポータルに入ると、遠く離れた空の上に専用の部屋を自動で作り、パーティごと転送する
//  ・同時に INST.max 組まで（組ごとに別の部屋）。終わったら元の場所に戻す
const dungeons = new Map(); // 部屋の番号 -> ダンジョンの状態
const INST = { max: 3, x0: 300000, z0: 300000, gap: 512, y: 250, r: 15, h: 9 };
const INST_THEMES = [
  // 1 草原の洞窟
  { floor: ["minecraft:moss_block", "minecraft:mossy_cobblestone"], alt: ["minecraft:mossy_cobblestone"], wall: ["minecraft:mossy_stone_bricks", "minecraft:mossy_cobblestone"],
    pillar: ["minecraft:mossy_cobblestone"], light: ["minecraft:glowstone"], deco: ["minecraft:slime"] },
  // 2 ゴブリンの巣
  { floor: ["minecraft:coarse_dirt", "minecraft:dirt"], alt: ["minecraft:dirt_path", "minecraft:grass_path", "minecraft:dirt"], wall: ["minecraft:cobblestone"],
    pillar: ["minecraft:spruce_log", "minecraft:log"], light: ["minecraft:glowstone"], deco: ["minecraft:hay_block"] },
  // 3 迷いの森の祠
  { floor: ["minecraft:moss_block", "minecraft:grass_block"], alt: ["minecraft:podzol", "minecraft:dirt"], wall: ["minecraft:oak_log", "minecraft:log"],
    pillar: ["minecraft:dark_oak_log", "minecraft:log2", "minecraft:log"], light: ["minecraft:shroomlight", "minecraft:glowstone"], deco: ["minecraft:mossy_cobblestone"] },
  // 4 亡者の墓所
  { floor: ["minecraft:deepslate_tiles", "minecraft:stone"], alt: ["minecraft:cobbled_deepslate", "minecraft:cobblestone"], wall: ["minecraft:deepslate_bricks", "minecraft:stone_bricks", "minecraft:stonebrick"],
    pillar: ["minecraft:polished_deepslate", "minecraft:cobblestone"], light: ["minecraft:sea_lantern", "minecraft:glowstone"], deco: ["minecraft:soul_sand"] },
  // 5 古代の採石場
  { floor: ["minecraft:sandstone"], alt: ["minecraft:smooth_sandstone", "minecraft:sandstone"], wall: ["minecraft:cut_sandstone", "minecraft:sandstone"],
    pillar: ["minecraft:chiseled_sandstone", "minecraft:sandstone"], light: ["minecraft:glowstone"], deco: ["minecraft:gravel"] },
  // 6 魔王の城
  { floor: ["minecraft:stone_bricks", "minecraft:stonebrick"], alt: ["minecraft:red_wool", "minecraft:wool"], wall: ["minecraft:polished_blackstone_bricks", "minecraft:stone_bricks", "minecraft:stonebrick"],
    pillar: ["minecraft:chiseled_stone_bricks", "minecraft:stonebrick"], light: ["minecraft:glowstone"], deco: ["minecraft:cracked_stone_bricks", "minecraft:stonebrick"] },
  // 7 死者の聖堂
  { floor: ["minecraft:polished_deepslate", "minecraft:stone"], alt: ["minecraft:quartz_block"], wall: ["minecraft:deepslate_tiles", "minecraft:stone_bricks", "minecraft:stonebrick"],
    pillar: ["minecraft:quartz_pillar", "minecraft:quartz_block"], light: ["minecraft:sea_lantern", "minecraft:glowstone"], deco: ["minecraft:soul_soil", "minecraft:soul_sand"] },
  // 8 炎獄の火山
  { floor: ["minecraft:blackstone", "minecraft:netherrack"], alt: ["minecraft:netherrack"], wall: ["minecraft:nether_bricks", "minecraft:nether_brick"],
    pillar: ["minecraft:polished_basalt", "minecraft:basalt", "minecraft:nether_brick"], light: ["minecraft:shroomlight", "minecraft:glowstone"], deco: ["minecraft:magma"] },
  // 9 虚空の神殿
  { floor: ["minecraft:end_bricks", "minecraft:end_stone"], alt: ["minecraft:purpur_block"], wall: ["minecraft:end_bricks", "minecraft:end_stone"],
    pillar: ["minecraft:purpur_pillar", "minecraft:purpur_block"], light: ["minecraft:sea_lantern", "minecraft:glowstone"], deco: ["minecraft:obsidian"] },
  // 10 深淵の回廊
  { floor: ["minecraft:blackstone", "minecraft:obsidian"], alt: ["minecraft:end_stone"], wall: ["minecraft:obsidian"],
    pillar: ["minecraft:crying_obsidian", "minecraft:obsidian"], light: ["minecraft:sea_lantern", "minecraft:glowstone"], deco: ["minecraft:crying_obsidian", "minecraft:obsidian"] },
];
const TOWER_THEME = { floor: ["minecraft:purpur_block"], alt: ["minecraft:quartz_block"], wall: ["minecraft:quartz_bricks", "minecraft:quartz_block"],
  pillar: ["minecraft:purpur_pillar", "minecraft:purpur_block"], light: ["minecraft:sea_lantern", "minecraft:glowstone"], deco: ["minecraft:amethyst_block", "minecraft:purpur_block"] };
let dgOwner = -1; // 右のスコアボードを使っている部屋の番号（1組ぶんだけ表示）
function instCenter(slot) { return { x: INST.x0 + slot * INST.gap + 0.5, y: INST.y, z: INST.z0 + 0.5 }; }
function inInstanceArea(dimId, loc) { return dimId === "minecraft:overworld" && loc.x > INST.x0 - 200 && Math.abs(loc.z - INST.z0) < 400; }
function dungeonOfPlayer(id) { for (const D of dungeons.values()) if (D.players.has(id)) return D; return null; }
function dungeonOfMob(id) { for (const D of dungeons.values()) if (D.mobs.has(id)) return D; return null; }
function freeSlot() { for (let i = 0; i < INST.max; i++) if (!dungeons.has(i)) return i; return -1; }
function entryPoint(D) { return D.d.maze ? { x: D.center.x, y: D.center.y, z: D.center.z } : { x: D.center.x, y: D.center.y, z: D.center.z - INST.r + 2 }; }
function instRadius(D) { return D.d.maze ? MAZE_EXTENT : INST.r; } // 部屋全体の広さ（迷宮は複数の部屋）
function dgTitle(D) { return D.d.title ?? D.d.name; }
function fillBox(dim, x1, y1, z1, x2, y2, z2, ids, mode = "") {
  try { dim.runCommand(`fill ${x1} ${y1} ${z1} ${x2} ${y2} ${z2} ${resolveId(ids)}${mode ? " " + mode : ""}`); return true; } catch (e) { return false; }
}
// 部屋を作る（読み込みを待つので、少し時間がかかる）
function* buildInstance(D) {
  const dim = D.dim, r = INST.r, h = INST.h, T0 = D.theme;
  const x = Math.floor(D.center.x), y = D.center.y, z = Math.floor(D.center.z);
  const name = `rpg_inst${D.slot}`;
  try { dim.runCommand(`tickingarea remove ${name}`); } catch (e) {}
  try { dim.runCommand(`tickingarea add ${x - r - 2} ${y} ${z - r - 2} ${x + r + 2} ${y + h} ${z + r + 2} ${name}`); } catch (e) {}
  const corners = [[-r - 1, -r - 1], [r + 1, -r - 1], [-r - 1, r + 1], [r + 1, r + 1], [0, 0]];
  const loaded = () => corners.every(([dx, dz]) => { try { return !!dim.getBlock({ x: x + dx, y, z: z + dz }); } catch (e) { return false; } });
  const until = system.currentTick + 400;
  while (!loaded() && system.currentTick < until) yield;
  if (!loaded()) return false;
  // 外側を壁で囲んで中を空っぽに → 床 → 床の模様（十字の道）
  if (!fillBox(dim, x - r - 1, y - 1, z - r - 1, x + r + 1, y + h, z + r + 1, T0.wall, "hollow")) return false;
  fillBox(dim, x - r, y - 1, z - r, x + r, y - 1, z + r, T0.floor);
  fillBox(dim, x - 1, y - 1, z - r, x + 1, y - 1, z + r, T0.alt);
  fillBox(dim, x - r, y - 1, z - 1, x + r, y - 1, z + 1, T0.alt);
  yield;
  // 柱：四隅＋ランダム（中央と入口はあける）
  const spots = [[-9, -9], [8, -9], [-9, 8], [8, 8]];
  for (let i = 0; i < 6 && spots.length < 8; i++) {
    const dx = Math.floor(Math.random() * (2 * r - 5)) - r + 2, dz = Math.floor(Math.random() * (2 * r - 5)) - r + 2;
    if (Math.abs(dx) < 5 && Math.abs(dz) < 5) continue;
    if (Math.abs(dx) < 4 && dz < -r + 6) continue;
    if (spots.some(([a, b]) => Math.abs(a - dx) < 4 && Math.abs(b - dz) < 4)) continue;
    spots.push([dx, dz]);
  }
  if ((D.layout ?? 0) !== 0) spots.length = 4; // 柱がたくさんあるのは「柱の間」だけ
  for (const [dx, dz] of spots) fillBox(dim, x + dx, y, z + dz, x + dx + 1, y + h - 1, z + dz + 1, T0.pillar);
  // 部屋の形のバリエーション（1: 仕切り壁の間 / 2: 段差の輪）
  if (D.layout === 1) {
    for (const sg of [-1, 1]) {
      fillBox(dim, x - 10, y, z + sg * 6, x - 4, y + 2, z + sg * 6, T0.wall);
      fillBox(dim, x + 4, y, z + sg * 6, x + 10, y + 2, z + sg * 6, T0.wall);
    }
  } else if (D.layout === 2) {
    for (let dx = -10; dx <= 10; dx++) for (let dz = -10; dz <= 10; dz++) {
      const d = Math.hypot(dx, dz);
      if (d < 8.5 || d > 10.5 || Math.abs(dx) <= 2 || Math.abs(dz) <= 2) continue;
      place(dim, x + dx, y, z + dz, T0.alt);
    }
  }
  // 天井と壁のあかり、床の飾り
  for (let dx = -r + 2; dx <= r - 2; dx += 5) for (let dz = -r + 2; dz <= r - 2; dz += 5) place(dim, x + dx, y + h, z + dz, T0.light);
  for (let k = -r + 3; k <= r - 3; k += 6) {
    place(dim, x + k, y + 3, z - r - 1, T0.light); place(dim, x + k, y + 3, z + r + 1, T0.light);
    place(dim, x - r - 1, y + 3, z + k, T0.light); place(dim, x + r + 1, y + 3, z + k, T0.light);
  }
  for (let i = 0; i < 16; i++) {
    const dx = Math.floor(Math.random() * (2 * r + 1)) - r, dz = Math.floor(Math.random() * (2 * r + 1)) - r;
    if (Math.abs(dx) <= 2 || Math.abs(dz) <= 2) continue;
    place(dim, x + dx, y - 1, z + dz, T0.deco);
  }
  yield;
  return true;
}
function startDungeon(p, di) {
  const d = di === "tower" ? TOWER : di === "raid" ? RAID : di === "maze" ? MAZE : di === "final" ? FINAL_DG : DIFFS[di];
  if (!d) return;
  if (dungeonOfPlayer(p.id)) return p.sendMessage("§cすでにダンジョンに挑戦中です");
  if (get(p, "level", 1) < d.req) return p.sendMessage(`§cLv${d.req}以上で挑戦できます`);
  const slot = freeSlot();
  if (slot < 0) return p.sendMessage(`§c今は${INST.max}組がダンジョンに挑戦中です。少し待ってから入ってください`);
  const players = partyNear(p, 16).filter((m) => m.id === p.id || !dungeonOfPlayer(m.id));
  const D = {
    slot, v: Date.now(), leader: p.id, d, dim: world.getDimension("overworld"), center: instCenter(slot),
    players: new Set(players.map((m) => m.id)), back: new Map(),
    theme: d.tower ? TOWER_THEME : d.raid ? RAID_THEME : d.maze ? pick(INST_THEMES) : d.final ? INST_THEMES[8] : INST_THEMES[di] ?? INST_THEMES[0],
    tier: typeof di === "number" ? di : -1, affix: typeof di === "number" ? rollAffixes(di) : [], layout: typeof di === "number" ? Math.floor(Math.random() * 3) : 0,
    wave: 0, mobs: new Map(), queue: [], dead: new Set(), lost: 0, kills: 0,
    startTick: Infinity, endTick: Infinity, state: "loading", away: 0, cleared: 0,
  };
  // テストキット：塔を途中の階から始める
  if (d.tower && get(p, "t_towerfrom") > 1) { D.wave = D.cleared = get(p, "t_towerfrom") - 1; set(p, "t_towerfrom", 0); }
  dungeons.set(slot, D);
  for (const m of players) showTitle(m, `§6§l${dgTitle(D)}`, { subtitle: "§fポータルが開いていく…", fadeInDuration: 5, stayDuration: 60, fadeOutDuration: 5 });
  for (let a = 0; a < 360; a += 20) {
    const r = (a * Math.PI) / 180;
    particle(p.dimension, "minecraft:portal_reverse_particle", { x: p.location.x + Math.cos(r) * 3, y: p.location.y + 0.5, z: p.location.z + Math.sin(r) * 3 });
  }
  sound(p.dimension, "mob.wither.spawn", p.location);
  // 深淵の回廊は、パーティの平均レベルに合わせて敵が強くなる（Lv99まで）
  D.baseLv = d.scale ? Math.max(d.lv, Math.min(95, Math.round(players.reduce((a, m) => a + get(m, "level", 1), 0) / Math.max(1, players.length)))) : d.lv;
  world.sendMessage(`§6${p.name} たちが${dgTitle(D)}に挑戦を開始！ ${D.affix.length ? affixText(D.affix) : ""}`);
  runBuildJob((function* () {
    let ok = false;
    try { ok = D.d.maze ? yield* buildMaze(D) : yield* buildInstance(D); } catch (e) {}
    if (dungeons.get(slot) !== D) return;
    if (!ok) {
      dungeons.delete(slot);
      unloadArea(D.dim, `rpg_inst${slot}`);
      for (const m of [...D.players].map(playerById).filter(Boolean)) m.sendMessage("§cダンジョンの準備に失敗しました。もう一度ポータルに入ってください");
      return;
    }
    enterInstance(D);
  })());
}
function saveBack(m, D) {
  const l = portalSafeBack(m.location, m.dimension.id);
  const b = { dim: m.dimension.id, x: l.x, y: l.y, z: l.z, v: D.v };
  D.back.set(m.id, b);
  try { m.setDynamicProperty("rpg:dg_back", JSON.stringify(b)); } catch (e) {}
}
function tpIn(m, D) {
  try { m.teleport(entryPoint(D), { dimension: D.dim, facingLocation: D.d.maze ? { x: D.center.x, y: D.center.y, z: D.center.z + 5 } : D.center }); }
  catch (e) { try { m.teleport(entryPoint(D), { dimension: D.dim }); } catch (e2) {} }
}
function enterInstance(D) {
  for (const id of [...D.players]) {
    const m = playerById(id);
    if (!m) { D.players.delete(id); continue; }
    saveBack(m, D);
    tpIn(m, D);
    showTitle(m, `§6§l${dgTitle(D)}`, { subtitle: "§f3秒後に開始…", fadeInDuration: 5, stayDuration: 50, fadeOutDuration: 5 });
  }
  const now = system.currentTick;
  D.state = "countdown"; D.startTick = now + 60; D.endTick = now + 60 + D.d.time * 20;
  if (!D.players.size) { D.state = "ending"; D.returnAt = now; return; }
  sound(D.dim, "mob.wither.spawn", D.center);
  if (dgOwner < 0) {
    try {
      try { world.scoreboard.removeObjective("rpg_dg"); } catch (e) {}
      sb.dg = world.scoreboard.addObjective("rpg_dg", `§6§l${dgTitle(D)}`);
      dgOwner = D.slot;
      if (!cfg().personal) { world.scoreboard.setObjectiveAtDisplaySlot(DisplaySlotId.Sidebar, { objective: sb.dg, sortOrder: ObjectiveSortOrder.Descending }); sidebarShown = "dungeon"; }
    } catch (e) {}
  }
}
// 元の場所に戻す（すでにダンジョンの外にいれば記録を消すだけ）
function returnPlayer(m) {
  let b = null;
  try { b = JSON.parse(m.getDynamicProperty("rpg:dg_back") ?? "null"); } catch (e) {}
  try { m.setDynamicProperty("rpg:dg_back", undefined); } catch (e) {}
  if (!inInstanceArea(m.dimension.id, m.location)) return;
  let dim = world.getDimension("overworld"), loc;
  if (b) { try { dim = world.getDimension(b.dim); } catch (e) {} loc = { x: b.x, y: b.y, z: b.z }; }
  else {
    const sp = (() => { try { return m.getSpawnPoint?.(); } catch (e) { return undefined; } })();
    if (sp) { dim = sp.dimension ?? dim; loc = { x: sp.x + 0.5, y: sp.y, z: sp.z + 0.5 }; }
    else {
      const s = world.getDefaultSpawnLocation();
      loc = { x: s.x + 0.5, y: s.y > 320 || s.y < -64 ? 200 : s.y, z: s.z + 0.5 };
      if (loc.y === 200) { try { m.addEffect("slow_falling", 600, { showParticles: false }); } catch (e) {} }
    }
  }
  try { m.teleport(loc, { dimension: dim }); } catch (e) {}
}
function dungeonPos(D) {
  const C = D.spawnC ?? D.center, R0 = D.spawnC ? 1.5 : 4, R1 = D.spawnC ? MAZE_ROOM_R - 2 : 12;
  for (let i = 0; i < 10; i++) {
    const a = Math.random() * Math.PI * 2, r = R0 + Math.random() * (R1 - R0);
    const x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r;
    for (const dy of [0, 1, -1, 2]) {
      const loc = { x, y: Math.floor(C.y) + dy, z };
      try {
        if (D.dim.getBlock(loc)?.isAir && D.dim.getBlock({ x, y: loc.y + 1, z })?.isAir && !D.dim.getBlock({ x, y: loc.y - 1, z })?.isAir) return loc;
      } catch (e) {}
    }
  }
  return { x: C.x, y: C.y + 0.5, z: C.z };
}
function trackDungeonMob(D, e, type, lv, elite) {
  e.setDynamicProperty("rpg:lv", lv);
  e.addEffect("fire_resistance", LONG, { showParticles: false });
  if (elite) {
    e.addEffect("resistance", LONG, { amplifier: 1, showParticles: false });
    e.addEffect("strength", LONG, { amplifier: 1, showParticles: false });
    try { e.setDynamicProperty("rpg:elite", true); } catch (err) {}
  }
  const af = D.affix ?? [];
  if (af.includes("swift")) e.addEffect("speed", LONG, { amplifier: 1, showParticles: false });
  if (af.includes("tough") && !elite) e.addEffect("resistance", LONG, { amplifier: 0, showParticles: false });
  // 名前をつけると自然に消えなくなる（＋レベル表示）。ボスは名前をつけてからボスバーを出す
  e.nameTag = `${elite ? "§c§l精鋭 §r" : ""}${lvColor(lv)}Lv${lv} §f${MOB_JP[type] ?? type.split(":")[1]}`;
  if (BOSS_TYPES.includes(type)) refreshBossBar(e);
  // ワールドの再読み込みなどでダンジョンが途中で消えても、残った敵が片付けられるように
  try { e.setDynamicProperty("rpg:autoname", true); } catch (err) {}
  D.mobs.set(e.id, { type, lv, elite });
}
function spawnFromQueue(D, max) {
  let n = 0;
  while (D.queue.length && n < max) {
    const spec = D.queue.shift();
    try {
      const e = spawnRpg(D.dim, spec.type, dungeonPos(D));
      trackDungeonMob(D, e, spec.type, spec.lv, spec.elite);
      if (spec.final) {
        e.setDynamicProperty("rpg:final", true);
        e.nameTag = `§5§l星喰いの王 §r${lvColor(FINAL_LV)}Lv${FINAL_LV}`;
        e.addEffect("resistance", LONG, { amplifier: 1, showParticles: false });
        e.addEffect("strength", LONG, { amplifier: 1, showParticles: false });
        refreshBossBar(e);
      }
      particle(D.dim, "minecraft:soul_particle", e.location);
    } catch (err) {
      spec.tries = (spec.tries ?? 0) + 1;
      if (spec.tries < 5) D.queue.push(spec);
      D.lost++;
    }
    n++;
  }
}
function nextWave(D) {
  if (D.d.tower) return towerWave(D);
  if (D.d.raid) return raidWave(D);
  D.wave++;
  const boss = D.wave >= D.d.waves;
  const lv = Math.min(99, (D.baseLv ?? D.d.lv) + (D.wave - 1) * 2);
  const pool = [...D.d.pool];
  if (D.wave >= 2) pool.push(...D.d.late);
  const af = D.affix ?? [];
  let count = D.d.per + (D.wave - 1) + (D.players.size - 1) * 2;
  if (af.includes("horde")) count = Math.round(count * 1.5);
  const eliteP = af.includes("elite") ? 0.15 : 0;
  const mob = () => ({ type: pick(pool), lv, elite: Math.random() < eliteP });
  if (boss) {
    const b = D.d.boss;
    if (b === "lord") D.queue.push({ type: T.BOSS, lv: lv + 5, elite: false });
    else if (b === "king") D.queue.push({ type: T.KING, lv: lv + 3, elite: false });
    else if (b === "abyss") { D.queue.push({ type: T.INFERNO, lv: lv + 5, elite: false }); D.queue.push({ type: T.VOID, lv: lv + 5, elite: false }); }
    else if (b === "final") D.queue.push({ type: T.VOID, lv: FINAL_LV, elite: false, final: true });
    else if (b === "elite") D.queue.push({ type: T.KNIGHT, lv: lv + 8, elite: true });
    else D.queue.push({ type: b, lv: lv + 4, elite: false });
    for (let i = 0; i < Math.ceil(count * 0.6); i++) D.queue.push(mob());
  } else {
    for (let i = 0; i < count; i++) D.queue.push(mob());
  }
  spawnFromQueue(D, 4);
  for (const id of D.players) {
    showTitle(playerById(id), boss ? "§4§lBOSS WAVE" : `§e§lウェーブ ${D.wave}/${D.d.waves}`, { subtitle: `§7敵Lv.${lv} ×${D.queue.length + D.mobs.size}`, fadeInDuration: 5, stayDuration: 30, fadeOutDuration: 5 });
  }
}
function endDungeon(D, success, reason = "") {
  if (D.state === "ending" || D.state === "closed") return;
  D.state = "ending";
  for (const id of D.mobs.keys()) { try { world.getEntity(id)?.remove(); } catch (e) {} }
  D.mobs.clear(); D.queue = [];
  if (dgOwner === D.slot) {
    try { world.scoreboard.removeObjective("rpg_dg"); } catch (e) {}
    sb.dg = undefined; dgOwner = -1;
    applyDisplay();
  }
  const ps = [...D.players].map(playerById).filter(Boolean);
  const wait = success && !D.d.tower ? 30 : 8;
  D.returnAt = system.currentTick + wait * 20;
  for (const m of ps) m.sendMessage(`§7${wait}秒後に元の場所へ戻ります${success && !D.d.tower ? "（宝箱を開けるのを忘れずに！）" : ""}`);
  if (D.d.tower) return towerEnd(D, reason, ps);
  if (D.d.raid) return raidEnd(D, success, reason, ps);
  if (D.d.maze) return mazeEnd(D, success, reason, ps);
  if (success) {
    world.sendMessage(`§6§l${ps.map((m) => m.name).join("、")} が${dgTitle(D)}を踏破した！`);
    const am = affixMult(D.affix), gold = Math.round(D.d.gold * am * ((D.affix ?? []).includes("golden") ? 1.5 : 1)), xpR = Math.round(D.d.xp * am * (D.baseLv && D.baseLv > D.d.lv ? D.baseLv / D.d.lv : 1));
    D.chest = spawnChest(D.dim, { x: D.center.x, y: D.center.y + 0.5, z: D.center.z }, 0, Math.min(3, D.d.gear + 1), 3 * 60 * 20)?.id;
    for (const m of ps) m.sendMessage("§6中心にごほうびの宝箱が現れた！");
    for (const m of ps) {
      showTitle(m, "§6§lダンジョン踏破！", { subtitle: `§f${gold}G＋装備＋${xpR}XP`, fadeInDuration: 5, stayDuration: 60, fadeOutDuration: 10 });
      sfx(m, "achieve");
      addGold(m, gold);
      if (D.tier >= 0) { markCleared(m, D.tier); if ((D.affix ?? []).length) m.sendMessage(`§e特性ボーナス ${affixText(D.affix)} §f報酬 ×${am.toFixed(2)}`); }
      give(m, makeGear(Math.min(3, D.d.gear + (Math.random() < 0.2 ? 1 : 0)), get(m, "level", 1)));
      inc(m, "clears");
      if (D.d.boss === "abyss") inc(m, "k_abyss");
      setScore(sb.clears, m, get(m, "clears"));
      storyDungeon(m);
      dailyEvent(m, "dungeon");
      addXp(m, xpR);
      checkAch(m);
    }
  } else {
    for (const m of ps) {
      showTitle(m, "§c§lダンジョン失敗…", { subtitle: `§7${reason}`, fadeInDuration: 5, stayDuration: 50, fadeOutDuration: 10 });
      sfx(m, "fail");
      if (reason.includes("ピースフル")) m.sendMessage("§e設定の「難易度」をイージー以上にしてから、もう一度挑戦してください。");
    }
    }
}
// 部屋を片付けて、全員を元の場所に戻す
function closeInstance(D) {
  if (D.state === "closed") return;
  D.state = "closed";
  const inside = allPlayers().filter((m) => inInstanceArea(m.dimension.id, m.location) && dist(m.location, D.center) < instRadius(D) + 33);
  const leader = playerById(D.leader) ?? inside[0];
  // 開けていない宝箱は代表者が開ける
  if (D.chest && leader) { try { const c = world.getEntity(D.chest); if (c && valid(c)) openChest(leader, c); } catch (e) {} }
  // 落ちているアイテムは、近くのプレイヤーのところへ
  const leftovers = [];
  try {
    for (const e of D.dim.getEntities({ location: D.center, maxDistance: instRadius(D) + 25 })) {
      if (e.typeId === "minecraft:player") continue;
      if (e.typeId === "minecraft:item") {
        const near = inside.slice().sort((a, b) => dist(a.location, e.location) - dist(b.location, e.location))[0];
        if (near) { try { e.teleport(near.location); continue; } catch (err) {} }
      }
      try { e.remove(); } catch (err) {}
    }
  } catch (e) {}
  system.runTimeout(() => {
    // 拾いきれなかったアイテムは、代表者の戻り先に落とす
    try {
      for (const e of D.dim.getEntities({ location: D.center, maxDistance: instRadius(D) + 25, type: "minecraft:item" })) {
        try { const it = e.getComponent("minecraft:item")?.itemStack; if (it) leftovers.push(it); e.remove(); } catch (err) {}
      }
    } catch (e) {}
    const lb = leader ? (D.back.get(leader.id) ?? null) : null;
    for (const m of inside) { try { returnPlayer(m); } catch (e) {} }
    for (const id of D.players) { const m = playerById(id); if (m) { try { m.setDynamicProperty("rpg:dg_back", undefined); } catch (e) {} } }
    if (leftovers.length) {
      try {
        const dim = lb ? world.getDimension(lb.dim) : leader?.dimension;
        const loc = lb ? { x: lb.x, y: lb.y + 0.5, z: lb.z } : leader?.location;
        system.runTimeout(() => { for (const it of leftovers) { dropNoLoot(dim, it, loc); } }, 10);
      } catch (e) {}
    }
    unloadArea(D.dim, `rpg_inst${D.slot}`);
    if (dungeons.get(D.slot) === D) dungeons.delete(D.slot);
  }, 10);
}
function dungeonTick() {
  for (const D of [...dungeons.values()]) { try { dungeonTickOne(D); } catch (e) {} }
}
function dungeonTickOne(D) {
  const now = system.currentTick;
  if (D.state === "loading" || D.state === "closed") return;
  if (D.state === "ending") { if (now >= D.returnAt) closeInstance(D); return; }
  // 迷宮は四角く部屋が並ぶので、角の部屋まで入るように縦横の距離で判定する
  const near = (l) => D.d.maze ? Math.max(Math.abs(l.x - D.center.x), Math.abs(l.z - D.center.z)) <= instRadius(D) + 6 : dist(l, D.center) <= instRadius(D) + 6;
  const inRange = [...D.players].map(playerById).filter((m) => m && m.dimension.id === D.dim.id && near(m.location));
  if (D.d.maze) return mazeTick(D, inRange, now);
  if (D.state === "countdown") {
    if (now >= D.startTick) { D.state = "fight"; nextWave(D); }
  } else {
    if (D.d.raid) { try { raidBossTick(D, inRange, now); } catch (e) {} }
    // 消えた敵のチェック（倒された敵以外は補充）
    for (const [id, spec] of [...D.mobs]) {
      const e = world.getEntity(id);
      if (e && valid(e)) {
        try { const C = D.spawnC ?? D.center; if (dist(e.location, C) > (D.spawnC ? MAZE_ROOM_R : INST.r) + 3) e.teleport({ x: C.x, y: C.y + 1, z: C.z }); } catch (err) {}
        continue;
      }
      D.mobs.delete(id);
      if (D.dead.has(id)) continue;
      D.lost++;
      D.queue.push({ type: spec.type, lv: spec.lv, elite: spec.elite });
    }
    if (D.lost >= 25 && D.kills === 0) return endDungeon(D, false, "敵が出現できません（難易度がピースフル？）");
    spawnFromQueue(D, 3);
    if (inRange.length === 0) { if (++D.away >= 15) return endDungeon(D, false, "挑戦者が全員いなくなった"); }
    else D.away = 0;
    if (now >= D.endTick) return endDungeon(D, false, "時間切れ");
    if (D.mobs.size === 0 && D.queue.length === 0) {
      if (D.d.tower) { towerFloorClear(D); nextWave(D); }
      else if (D.wave >= D.d.waves) return endDungeon(D, true);
      else nextWave(D);
    }
  }
  if (sb.dg && dgOwner === D.slot) {
    if (D.d.raid) { const b = raidBoss(D), h = b?.getComponent("minecraft:health"); setScore(sb.dg, "§4覇王HP%", h ? Math.ceil(h.currentValue / h.effectiveMax * 100) : 100); }
    else {
      setScore(sb.dg, D.d.tower ? "§5階" : "§eウェーブ", D.wave);
      if (!D.d.tower) setScore(sb.dg, "§7全ウェーブ", D.d.waves);
    }
    setScore(sb.dg, "§c残りの敵", D.mobs.size + D.queue.length);
    setScore(sb.dg, "§b残り秒数", Math.max(0, Math.ceil((D.endTick - now) / 20)));
    setScore(sb.dg, "§a挑戦者", inRange.length);
  }
  // スコアボードを使っていない組には、画面下に状況を出す
  if (dgOwner !== D.slot && D.state === "fight") {
    const text = D.hudText ? D.hudText : D.d.tower ? `§5${D.wave}階 §c敵${D.mobs.size + D.queue.length} §b${mmss(D.endTick - now)}` : `§eW${D.wave}/${D.d.waves} §c敵${D.mobs.size + D.queue.length} §b${mmss(D.endTick - now)}`;
    for (const m of inRange) notify(m, text, 25);
  }
}
// ダンジョン中にメニューから開いたとき
async function dungeonInsideMenu(p, D) {
  const inside = inInstanceArea(p.dimension.id, p.location);
  const items = [];
  if (!inside && (D.state === "fight" || D.state === "countdown")) items.push(["§aダンジョンに戻る", () => { tpIn(p, D); }]);
  items.push(["§cダンジョンから抜ける（脱落）", () => leaveDungeon(p, D)]);
  items.push(["やめる", null]);
  return menu(p, `§l${dgTitle(D)}`, `§f${D.d.tower ? `${D.wave}階` : D.d.maze ? `部屋 ${(D.rooms ?? []).filter((r) => r.done).length}/${(D.rooms ?? []).length}` : D.d.raid ? "レイド" : `ウェーブ ${D.wave}/${D.d.waves}`} ／ 仲間 ${D.players.size}人\n§7抜けると、この挑戦の報酬はもらえません。`, items);
}
function leaveDungeon(p, D) {
  D.players.delete(p.id);
  returnPlayer(p);
  p.sendMessage(`§7${dgTitle(D)}から抜けました`);
}
// ダンジョン中に倒れたら、少し待って入口に戻す
function dungeonRespawn(p) {
  const D = dungeonOfPlayer(p.id);
  if (!D || (D.state !== "fight" && D.state !== "countdown")) return;
  notify(p, "§6まもなくダンジョンの入口に戻ります…", 40);
  system.runTimeout(() => {
    try { if (valid(p) && dungeons.get(D.slot) === D && (D.state === "fight" || D.state === "countdown") && D.players.has(p.id)) tpIn(p, D); } catch (e) {}
  }, 30);
}
// ダンジョンが終わっているのに部屋に残っている人を戻す（ログアウト・再読み込み対策）
function instanceGuard(p) {
  const D = dungeonOfPlayer(p.id);
  if (D) return;
  if (inInstanceArea(p.dimension.id, p.location)) { returnPlayer(p); p.sendMessage("§7ダンジョンは終わっていたので、元の場所に戻りました"); }
  else if (p.getDynamicProperty("rpg:dg_back") !== undefined) p.setDynamicProperty("rpg:dg_back", undefined);
}

// =====================================================================
//  ワールドイベント
// =====================================================================
const EVENT_TYPES = ["xp2", "gold2", "drop2", "fishing"];
function eventName(type) {
  return { xp2: "経験値2倍タイム", gold2: "ゴールドラッシュ（お金2倍）", drop2: "ドロップ2倍タイム", fishing: "釣り大会" }[type] ?? type;
}
function endSpecialEvent(ev) {
  const rows = Object.entries(ev.fish ?? {}).map(([id, n]) => [playerById(id), n]).filter(([m]) => m).sort((a, b) => b[1] - a[1]);
  const prizes = [1000, 600, 300];
  rows.forEach(([m, n], i) => {
    const gold = (prizes[i] ?? 0) + Math.min(300, n * 20);
    addGold(m, gold);
    if (i === 0) { set(m, "f_fishking", 1); give(m, new ItemStack("rpg:xp_elixir", 2)); }
    showTitle(m, i < 3 ? `§b§l釣り大会 ${i + 1}位！` : "§b§l釣り大会 終了", { subtitle: `§f${n}匹  §6+${gold}G`, fadeInDuration: 5, stayDuration: 60, fadeOutDuration: 10 });
    m.playSound(i < 3 ? "random.toast" : "random.orb");
    checkAch(m);
  });
  world.sendMessage(rows.length ? `§b§l【釣り大会 結果】§r§b ${rows.slice(0, 3).map(([m, n], i) => `${i + 1}位 ${m.name}（${n}匹）`).join("、")}` : "§7【釣り大会】だれも釣れませんでした…");
}
function startWorldEvent(type) {
  const now = system.currentTick;
  if (worldEvent) endWorldEvent(false);
  if (type === "fishing") {
    worldEvent = { type, endTick: now + 6 * 60 * 20, fish: {} };
    titleAll("§b§l釣り大会", "§f6分間で一番たくさん魚を釣った人が優勝！");
    world.sendMessage("§b§l【イベント】釣り大会が始まった！ §r§b6分間で釣った魚の数を競おう。上位3人に賞金、1匹以上釣った人みんなに参加賞！ §7（遺跡の釣り池なら経験値1.5倍）");
    for (const p of allPlayers()) sfx(p, "event_start");
    return;
  }
  worldEvent = { type, endTick: now + 5 * 60 * 20 };
  titleAll(`§d§l${eventName(type)}`, "§f5分間 開催！");
  const what = { xp2: "敵から得る経験値", gold2: "敵から得るお金", drop2: "装備のドロップ率" }[type] ?? "";
  world.sendMessage(`§d§l【イベント】${eventName(type)}が始まった！ §r§d5分間、${what}が2倍！ §7ダンジョンに潜るチャンス！`);
  for (const p of allPlayers()) sfx(p, "event_start");
}
function endWorldEvent(announce = true) {
  const ev = worldEvent;
  worldEvent = null;
  nextEventTick = system.currentTick + cfg().eventMin * 1200;
  if (!ev) return;
  if (ev.type === "fishing") { endSpecialEvent(ev); return; }
  if (announce) world.sendMessage(`§7【イベント】${eventName(ev.type)}が終了しました`);
}

// =====================================================================
//  イベント
// =====================================================================
// =====================================================================
//  ペット
// =====================================================================
const petOf = new Map();     // ownerId -> entityId
const petCd = new Map();     // ownerId -> 再召喚できるtick
function petNeedXp(lv) { return 40 + lv * 30; }
function petEntity(p) { const id = petOf.get(p.id); return id ? world.getEntity(id) : undefined; }
function petTag(p) { const d = PETS[get(p, "pet_type", -1)]; return d ? `${["§a", "§b", "§6"][petEvo(get(p, "pet_lv", 1))]}${p.name}の${petName(p)} §fLv.${get(p, "pet_lv", 1)}` : ""; }
function hatchEgg(p) {
  const cur = get(p, "pet_type", -1);
  const items = PETS.map((d, i) => [`${d.name}\n§8${d.role}`, () => {
    if (!removeItem(p, T.EGG, 1)) return p.sendMessage("§cペットの卵を持っていません");
    despawnPet(p.id);
    set(p, "pet_type", i); set(p, "pet_lv", 1); set(p, "pet_xp", 0); set(p, "pet_out", 1);
    showTitle(p, "§a§l卵がかえった！", { subtitle: `§f${d.name}が仲間になった`, fadeInDuration: 5, stayDuration: 50, fadeOutDuration: 10 });
    sfx(p, "reward");
    summonPet(p);
  }]);
  items.push(["やめる", null]);
  return menu(p, "§lペットの卵", `どのペットを育てますか？${cur >= 0 ? "\n§c今のペット（" + PETS[cur].name + " Lv." + get(p, "pet_lv", 1) + "）とはお別れになります" : ""}`, items);
}
function summonPet(p) {
  const d = PETS[get(p, "pet_type", -1)];
  if (!d) return false;
  if ((petCd.get(p.id) ?? 0) > system.currentTick) { p.sendMessage(`§cペットは休んでいます（あと${Math.ceil((petCd.get(p.id) - system.currentTick) / 20)}秒）`); return false; }
  despawnPet(p.id);
  // ワールドに残っている古いペットを片付ける
  for (const pd of PETS) {
    try { for (const e of p.dimension.getEntities({ type: pd.type })) if (e.getDynamicProperty("rpg:owner") === p.id) e.remove(); } catch (e) {}
  }
  try {
    const e = spawnRpg(p.dimension, d.type, { x: p.location.x + 1, y: p.location.y + 0.2, z: p.location.z + 1 });
    e.setDynamicProperty("rpg:owner", p.id);
    e.nameTag = petTag(p);
    try { e.getComponent("minecraft:tameable")?.tame(p); } catch (err) {}
    const boost = Math.floor(get(p, "pet_lv", 1) / 3) + (d.type === "rpg:pet_golem" ? 2 : 0);
    if (boost > 0) { e.addEffect("health_boost", LONG, { amplifier: boost - 1, showParticles: false }); }
    system.runTimeout(() => { try { const hp = e.getComponent("minecraft:health"); hp?.setCurrentValue(hp.effectiveMax); } catch (err) {} }, 2);
    petOf.set(p.id, e.id);
    set(p, "pet_out", 1);
    particle(p.dimension, "minecraft:villager_happy", e.location);
    return true;
  } catch (err) { p.sendMessage("§cペットを呼び出せませんでした"); return false; }
}
function despawnPet(ownerId) {
  const id = petOf.get(ownerId);
  petOf.delete(ownerId);
  if (!id) return;
  try { world.getEntity(id)?.remove(); } catch (e) {}
}
function petDied(ownerId, entityId) {
  if (petOf.get(ownerId) !== entityId) return;
  petOf.delete(ownerId);
  petCd.set(ownerId, system.currentTick + 60 * 20);
  const o = playerById(ownerId);
  if (o) { o.sendMessage("§cペットが倒れてしまった… §760秒後にまた呼び出せます"); o.playSound("mob.wolf.death"); }
}
function petGainXp(p, xp) {
  if (get(p, "pet_type", -1) < 0 || !petOf.has(p.id)) return;
  let lv = get(p, "pet_lv", 1);
  if (lv >= PET_MAX_LV) return;
  let v = get(p, "pet_xp") + xp;
  let up = false;
  const evoBefore = petEvo(lv);
  while (lv < PET_MAX_LV && v >= petNeedXp(lv)) { v -= petNeedXp(lv); lv++; up = true; }
  if (petEvo(lv) > evoBefore) {
    const t = get(p, "pet_type", -1), names = PET_EVO[t]?.names ?? [];
    system.run(() => {
      try {
        showTitle(p, "§b§lペットが進化した！", { subtitle: `§f${names[evoBefore]} → §b${names[petEvo(lv)]}`, fadeInDuration: 5, stayDuration: 60, fadeOutDuration: 10 });
        sfx(p, "rare");
        if (evoBefore === 0) p.sendMessage(`§bスキル「${PET_EVO[t].skill}」を覚えた！ §7${PET_EVO[t].desc}（${PET_SKILL_CD}秒ごとに自動で使う）`);
        world.sendMessage(`§b${p.name} の${names[evoBefore]}が${names[petEvo(lv)]}に進化した！`);
        const e = petEntity(p); if (e && valid(e)) for (let i = 0; i < 15; i++) particle(e.dimension, "minecraft:totem_particle", e.location);
        checkAch(p);
      } catch (e) {}
    });
  }
  set(p, "pet_xp", v); set(p, "pet_lv", lv);
  if (up) {
    p.sendMessage(`§aペットのレベルが ${lv} に上がった！`);
    sfx(p, "pet");
    const e = petEntity(p);
    if (e && valid(e)) {
      e.nameTag = petTag(p);
      const boost = Math.floor(lv / 3) + (e.typeId === "rpg:pet_golem" ? 2 : 0);
      try { e.removeEffect("health_boost"); if (boost > 0) e.addEffect("health_boost", LONG, { amplifier: boost - 1, showParticles: false }); } catch (err) {}
    }
    setScore(sb.petlv, p, lv);
  }
}
function petTick(tc) {
  for (const p of allPlayers()) {
    const ti = get(p, "pet_type", -1);
    if (ti < 0 || !get(p, "pet_out")) continue;
    let e = petEntity(p);
    if (!e || !valid(e)) {
      if (!petOf.has(p.id) && (petCd.get(p.id) ?? 0) <= system.currentTick) summonPet(p);
      else if (petOf.has(p.id)) { petOf.delete(p.id); summonPet(p); }
      continue;
    }
    try {
      if (e.dimension.id !== p.dimension.id || dist(e.location, p.location) > 14) {
        e.teleport({ x: p.location.x + 1, y: p.location.y + 0.2, z: p.location.z + 1 }, { dimension: p.dimension });
      }
    } catch (err) {}
    const lv = get(p, "pet_lv", 1);
    if (tc % PET_SKILL_CD === (p.id.length % PET_SKILL_CD)) { try { petSkill(p, e); } catch (err) {} }
    if (tc % 5 === 0) {
      if (e.typeId === "rpg:pet_fairy") {
        const hp = p.getComponent("minecraft:health");
        if (hp && hp.currentValue < hp.effectiveMax) {
          hp.setCurrentValue(Math.min(hp.effectiveMax, hp.currentValue + 2 + lv * 0.3));
          particle(p.dimension, "minecraft:heart_particle", p.getHeadLocation());
        }
        if (lv >= 10) set(p, "mp", Math.min(maxMp(p), getMp(p) + 2));
      } else if (e.typeId === "rpg:pet_golem") {
        try { p.addEffect("resistance", 120, { amplifier: lv >= 20 ? 1 : 0, showParticles: false }); } catch (err) {}
      }
    }
  }
}
async function petMenu(p) {
  const ti = get(p, "pet_type", -1);
  if (ti < 0) return menu(p, "§lペット", "§7まだペットがいません。\nショップで「ペットの卵」（500G）を買って使うと、ペットを選べます。\n\n" + PETS.map((d) => `§a${d.name}§7：${d.role}`).join("\n"), [["戻る", () => mainMenu(p)]]);
  const d = PETS[ti], lv = get(p, "pet_lv", 1), out = petOf.has(p.id);
  const e = petEntity(p);
  const hp = e && valid(e) ? e.getComponent("minecraft:health") : undefined;
  const ev = PET_EVO[ti], evo = petEvo(lv);
  const evoText = `§b進化: ${ev.names.map((n, i) => (i === evo ? `§b§l${n}§r` : i < evo ? `§7${n}` : `§8${n}`)).join(" §7→ ")}\n${evo >= 1 ? `§aスキル「${ev.skill}」§7: ${ev.desc}（${PET_SKILL_CD}秒ごと・進化するほど強い）` : `§7Lv${PET_EVO_LV[0]}で進化すると、スキル「${ev.skill}」を覚えます`}${evo < 2 ? `\n§7次の進化: Lv${PET_EVO_LV[evo]}` : ""}`;
  const body = `§a${petName(p)} §fLv.${lv}${lv >= PET_MAX_LV ? " §6(MAX)" : ""}\n§7${d.role}\n${evoText}\n\n§f経験値: ${get(p, "pet_xp")} / ${petNeedXp(lv)} ${bar(get(p, "pet_xp"), petNeedXp(lv), 10)}\n${hp ? `§cHP ${Math.ceil(hp.currentValue)}/${Math.ceil(hp.effectiveMax)}` : "§7（しまっています）"}\n\n§7あなたが敵を倒すと、ペットも経験値をもらえます（呼び出し中のみ）`;
  return menu(p, "§lペット", body, [
    [out ? "しまう" : "§a呼び出す", () => {
      if (out) { despawnPet(p.id); set(p, "pet_out", 0); p.sendMessage("§7ペットをしまいました"); }
      else summonPet(p);
      return petMenu(p);
    }],
    ["戻る", () => mainMenu(p)],
  ]);
}

// =====================================================================
//  生産（工房）
// =====================================================================
function craftNeed(lv) { return 30 + lv * 20; }
async function craftMenu(p) {
  const lv = get(p, "craft_lv", 1);
  const lifeOk = (r) => !r.life || lifeLv(p, r.life[0]) >= r.life[1];
  const items = RECIPES.map((r, i) => {
    const ok = r.mats.every(([id, n]) => countItem(p, id) >= n);
    return [`${lv >= r.lv && lifeOk(r) ? (ok ? "§2" : "§1") : "§8"}${r.name} §r(生産Lv${r.lv}${r.life ? `・${LIFE[r.life[0]].name}Lv${r.life[1]}` : ""})\n§8${r.mats.map(([id, n, jp]) => `${jp}×${n}`).join(" ")}`, () => craftDetail(p, i)];
  });
  items.unshift([`§6§l装備をつくる §r§7(採掘Lv${lifeLv(p, "mine")}で品質アップ)`, () => gearCraftMenu(p)]);
  items.push(["戻る", () => mainMenu(p)]);
  return menu(p, "§l工房",
    `§e生産レベル: ${lv}§7（経験 ${get(p, "craft_xp")}/${craftNeed(lv)}）\n§7生産レベルが上がると、新しいレシピが使えて、たまに2個できるようになります（今: ${Math.min(50, lv * 3)}%）\n§2緑＝材料がそろっている`, items);
}
async function craftDetail(p, i) {
  const r = RECIPES[i], lv = get(p, "craft_lv", 1);
  const body = `§e${r.name}\n§7${r.desc}\n\n§f材料:\n` + r.mats.map(([id, n, jp]) => `${countItem(p, id) >= n ? "§a" : "§c"}${jp} ×${n}（所持 ${countItem(p, id)}）`).join("\n") + `\n\n§7必要な生産レベル: ${r.lv}`;
  return menu(p, "§l生産", body, [
    ["§a作る", () => doCraft(p, i, 1)],
    ["§aまとめて5個作る", () => doCraft(p, i, 5)],
    ["戻る", () => craftMenu(p)],
  ]);
}
function doCraft(p, i, times) {
  const r = RECIPES[i];
  if (get(p, "craft_lv", 1) < r.lv) { p.sendMessage(`§c生産レベル${r.lv}が必要です`); return craftMenu(p); }
  if (r.life && lifeLv(p, r.life[0]) < r.life[1]) { p.sendMessage(`§c${LIFE[r.life[0]].name}Lv${r.life[1]}が必要です`); return craftMenu(p); }
  let made = 0, bonus = 0;
  for (let t = 0; t < times; t++) {
    if (!r.mats.every(([id, n]) => countItem(p, id) >= n)) break;
    for (const [id, n] of r.mats) removeItem(p, id, n);
    const lv = get(p, "craft_lv", 1);
    const extra = Math.random() * 100 < Math.min(50, lv * 3 + (r.life ? lifeLv(p, r.life[0]) : 0)) ? 1 : 0;
    if (r.life) addLife(p, r.life[0], 4 + r.lv);
    give(p, new ItemStack(r.out, 1 + extra));
    made++; bonus += extra;
    inc(p, "crafts");
    dailyEvent(p, "craft");
    let xp = get(p, "craft_xp") + 10 + r.lv * 2, clv = lv;
    while (xp >= craftNeed(clv)) { xp -= craftNeed(clv); clv++; p.sendMessage(`§e生産レベルが ${clv} に上がった！`); }
    set(p, "craft_xp", xp); set(p, "craft_lv", clv);
  }
  if (made === 0) { p.sendMessage("§c材料が足りません"); return craftDetail(p, i); }
  sfx(p, "craft");
  notify(p, `§a${r.name}を${made + bonus}個作った！${bonus ? `（ボーナス+${bonus}）` : ""}`);
  checkAch(p);
  return craftDetail(p, i);
}
const useCd = new Map();
// 料理・薬の効果時間：ライフスキルが高いほど長い（最大2倍）
function cookMult(p, k) { return 1 + Math.min(1, lifeLv(p, k) * 0.02); }
function useConsumable(p, id) {
  if ((useCd.get(p.id) ?? 0) > system.currentTick) return;
  useCd.set(p.id, system.currentTick + 20);
  if (!removeItem(p, id, 1)) return;
  const dim = p.dimension;
  switch (id) {
    case "rpg:mp_potion": set(p, "mp", Math.min(maxMp(p), getMp(p) + 30)); notify(p, "§bMPが30回復した"); break;
    case "rpg:hp_potion": healTarget(p, 10); notify(p, "§cHPが10回復した"); break;
    case "rpg:power_food": p.addEffect("strength", 3600, { amplifier: 0 }); notify(p, "§c3分間 攻撃力アップ！"); break;
    case "rpg:guard_food": p.addEffect("resistance", 3600, { amplifier: 0 }); notify(p, "§93分間 防御力アップ！"); break;
    case "rpg:swift_elixir": p.addEffect("speed", 3600, { amplifier: 1 }); notify(p, "§b3分間 移動速度アップ！"); break;
    case "rpg:xp_elixir": { const v = Math.round(200 * (1 + get(p, "level", 1) / 10)); addXp(p, v); notify(p, `§a+${v} XP！`); break; }
    case "rpg:hearty_stew": { const dm = cookMult(p, "farm"); healTarget(p, 12); p.addEffect("regeneration", Math.round(300 * dm), { amplifier: 0 }); p.addEffect("saturation", 2, { amplifier: 4 }); notify(p, `§aシチューで元気回復！ §7(効果×${dm.toFixed(1)})`); break; }
    case "rpg:fish_meal": { const dm = cookMult(p, "fish"); p.addEffect("regeneration", Math.round(400 * dm), { amplifier: 0 }); p.addEffect("water_breathing", Math.round(3600 * dm), { amplifier: 0 }); p.addEffect("saturation", 2, { amplifier: 4 }); notify(p, `§b焼き魚定食で再生＋水中呼吸！ §7(効果×${dm.toFixed(1)})`); break; }
    case "rpg:hunter_bento": { const dm = cookMult(p, "farm"); p.addEffect("strength", Math.round(3600 * dm), { amplifier: 0 }); p.addEffect("speed", Math.round(3600 * dm), { amplifier: 0 }); notify(p, `§c攻撃力＋移動速度アップ！ §7(効果×${dm.toFixed(1)})`); break; }
    case "rpg:miner_tonic": { const dm = cookMult(p, "mine"); p.addEffect("haste", Math.round(6000 * dm), { amplifier: 1 }); p.addEffect("night_vision", Math.round(6000 * dm), { amplifier: 0 }); notify(p, `§e採掘速度アップ＋暗視！ §7(効果×${dm.toFixed(1)})`); break; }
    case "rpg:hp_potion_hi": healTarget(p, 30); notify(p, "§cHPが30回復した"); break;
    case "rpg:mp_potion_hi": set(p, "mp", Math.min(maxMp(p), getMp(p) + 80)); notify(p, "§bMPが80回復した"); break;
    case "rpg:flame_ward": p.addEffect("fire_resistance", 9600, { amplifier: 0 }); notify(p, "§68分間 炎と溶岩が平気になった！"); break;
    case "rpg:void_tonic": p.addEffect("resistance", 6000, { amplifier: 0 }); p.addEffect("slow_falling", 6000, { amplifier: 0 }); notify(p, "§55分間 防御アップ＋ゆっくり落下！"); break;
  }
  sound(dim, "random.drink", p.location);
}

// =====================================================================
//  ギルド（ワールドに保存されます）
// =====================================================================
const guildInvites = new Map(); // playerId -> guildId
const guildExpPending = new Map();
let guildCache = null;
function loadGuilds() {
  if (guildCache) return guildCache;
  try { guildCache = JSON.parse(world.getDynamicProperty("rpg:guilds") ?? "{}"); } catch (e) { guildCache = {}; }
  return guildCache;
}
function saveGuilds(g) {
  guildCache = g;
  world.setDynamicProperty("rpg:guilds", JSON.stringify(g));
  try { for (const k of Object.keys(g)) sb.guild?.setScore(g[k].name, g[k].exp); } catch (e) {}
}
function guildIdOf(p) { const v = p.getDynamicProperty("rpg:guild"); return typeof v === "string" ? v : undefined; }
function guildOf(p) {
  const id = guildIdOf(p);
  if (!id) return undefined;
  const g = loadGuilds()[id];
  if (!g || !g.members[p.id]) return undefined;
  return { id, ...g };
}
function guildLevel(g) { return Math.min(10, 1 + Math.floor(Math.sqrt((g.exp ?? 0) / 500))); }
function guildBonus(p) { const g = guildOf(p); return g ? guildLevel(g) * 0.01 : 0; }
function addGuildExp(p, n) { const g = guildOf(p); if (g) guildExpPending.set(g.id, (guildExpPending.get(g.id) ?? 0) + n); }
function flushGuildExp() {
  if (guildExpPending.size === 0 && gqPending.size === 0) return;
  const gs = loadGuilds();
  for (const [id, n] of guildExpPending) if (gs[id]) gs[id].exp = (gs[id].exp ?? 0) + n;
  guildExpPending.clear();
  // ギルドクエストの進み具合
  for (const [id, counts] of gqPending) {
    const g = gs[id];
    if (!g) continue;
    const q = guildQuestOf(g, id);
    if (q.done) continue;
    const add = counts[GQ_POOL[q.idx].type] ?? 0;
    if (!add) continue;
    q.prog = Math.min(q.n, q.prog + add);
    if (q.prog >= q.n) {
      q.done = true;
      q.at = Object.keys(g.members); // 達成したときのメンバーだけが報酬を受け取れる
      g.exp = (g.exp ?? 0) + GQ_EXP;
      for (const pl of allPlayers()) if (g.members[pl.id]) {
        showTitle(pl, "§b§lギルドクエスト達成！", { subtitle: "§fギルドメニューで報酬を受け取ろう", fadeInDuration: 5, stayDuration: 60, fadeOutDuration: 10 });
        sfx(pl, "achieve");
      }
      guildMessage(g, `§b§l【ギルド】今週のギルドクエスト「${GQ_POOL[q.idx].text}」を達成！ §r§bギルド経験値+${GQ_EXP}。ギルドメニューで報酬を受け取ろう`);
    }
  }
  gqPending.clear();
  saveGuilds(gs);
}

// ---- ギルドクエスト（ギルド全員で取り組む、毎週の共同目標）----
const GQ_POOL = [
  { text: "魔物を倒す",               type: "anykill",  base: 800 },
  { text: "ダンジョンをクリアする",     type: "dungeon",  base: 6 },
  { text: "遺跡の納品依頼をこなす",       type: "deliver",  base: 12 },
  { text: "エリアボスを倒す",           type: "areaboss", base: 3 },
  { text: "アイテムを生産する",         type: "craft",    base: 30 },
  { text: "試練の塔で階をのぼる",       type: "tower",    base: 30 },
];
const GQ_EXP = 2000;
const gqPending = new Map(); // guildId -> { type: 数 }
function hashStr(t) { let h = 7; for (const ch of t) h = (h * 31 + ch.charCodeAt(0)) | 0; return h; }
// 今週のギルドクエスト（週が変わっていたら新しくする）。g は保存データそのもの
function guildQuestOf(g, id) {
  const w = weekNum();
  if (!g.gq || g.gq.week !== w) {
    const idx = Math.floor(seeded(w * 7907 + hashStr(id))() * GQ_POOL.length);
    const members = Object.keys(g.members).length;
    g.gq = { week: w, idx, prog: 0, n: Math.ceil(GQ_POOL[idx].base * (0.5 + 0.25 * Math.max(1, members))), done: false, at: [], claimed: [] };
  }
  return g.gq;
}
function guildQuestEvent(p, type, monster, typeId) {
  const t = type === "kill" ? (monster ? "anykill" : null) : type;
  if (!t) return;
  try { guildWarEvent(p, t, typeId); } catch (e) {}
  const g = guildOf(p);
  if (!g) return;
  const c = gqPending.get(g.id) ?? {};
  c[t] = (c[t] ?? 0) + 1;
  gqPending.set(g.id, c);
}
async function guildQuestMenu(p) {
  flushGuildExp();
  const gs = loadGuilds(), id = guildOf(p)?.id, g = id ? gs[id] : null;
  if (!g) return guildMenuG(p);
  const q = guildQuestOf(g, id), Q = GQ_POOL[q.idx];
  const lv = get(p, "level", 1);
  const gold = Math.round(500 + lv * 15), xp = Math.round(800 + lv * 20);
  const canClaim = q.done && q.at.includes(p.id) && !q.claimed.includes(p.id);
  const now = Date.now() + 9 * 3600 * 1000;
  const left = (weekNum() + 1) * 7 * 86400000 - 3 * 86400000 - now;
  const items = [];
  if (canClaim) items.push([`§a§l報酬を受け取る §r§6(${gold}G・${xp}XP・経験の秘薬)`, () => {
    const gs2 = loadGuilds(), g2 = gs2[id];
    if (!g2) return;
    const q2 = guildQuestOf(g2, id);
    if (!q2.done || !q2.at.includes(p.id) || q2.claimed.includes(p.id)) return guildQuestMenu(p);
    q2.claimed.push(p.id);
    saveGuilds(gs2);
    addGold(p, gold); addXp(p, xp); give(p, new ItemStack("rpg:xp_elixir", 1)); addTickets(p, 2, "ギルドクエスト");
    inc(p, "gq_done");
    sfx(p, "quest_done");
    notify(p, `§bギルドクエスト報酬 §6+${gold}G §b+${xp}XP §f＋経験の秘薬`);
    checkAch(p);
    return guildQuestMenu(p);
  }]);
  items.push(["戻る", () => guildMenuG(p)]);
  saveGuilds(gs);
  return menu(p, "§lギルドクエスト",
    `§b今週の目標：ギルド全員で「${Q.text}」\n§f進み具合: ${q.prog} / ${q.n} ${bar(q.prog, q.n, 12)}\n${q.done ? (q.at.includes(p.id) ? (q.claimed.includes(p.id) ? "§a達成！ 報酬は受け取り済みです" : "§a達成！ 報酬を受け取れます") : "§7達成したあとに加入したので、今週の報酬はありません") : "§7メンバーみんなの行動が数えられます（パーティで倒した敵も、それぞれ数えます）"}\n\n§7達成すると：ギルド経験値+${GQ_EXP}／メンバー全員に ${gold}G・${xp}XP・経験の秘薬（あなたのレベルの場合）\n§7目標の数はメンバーの人数で変わります。残り ${Math.floor(left / 86400000)}日${Math.floor((left % 86400000) / 3600000)}時間（毎週月曜0時に入れ替わり）`, items);
}
function guildMessage(g, msg) {
  for (const p of allPlayers()) if (g.members[p.id]) p.sendMessage(msg);
}
async function guildMenuG(p) {
  const g = guildOf(p);
  if (!g) {
    const items = [];
    const inv = guildInvites.get(p.id);
    const gs = loadGuilds();
    if (inv && gs[inv]) items.push([`§bギルド「${gs[inv].name}」に参加する`, () => joinGuild(p, inv)]);
    items.push([`ギルドを作る（${GUILD_COST}G）`, () => createGuild(p)]);
    items.push(["ギルドランキング", () => guildRanking(p)]);
    items.push(["戻る", () => mainMenu(p)]);
    return menu(p, "§lギルド", "§7ギルドは、パーティより大きくずっと残るチームです。\n・メンバー同士でメッセージ\n・ギルド銀行（お金を出し合う）\n・ギルドレベルに応じて経験値ボーナス（最大+10%）\n・名前の横にギルド名が表示される\n\n§fギルドに入るには、メンバーに招待してもらってください。", items);
  }
  const lv = guildLevel(g), isLeader = g.leader === p.id;
  const online = allPlayers().filter((m) => g.members[m.id]).length;
  const body = `§b§l${g.name}§r  §eギルドLv.${lv}§7（経験値 ${g.exp ?? 0}）\n§f経験値ボーナス: +${lv}%\n§6ギルド銀行: ${g.bank ?? 0}G\n§fメンバー: ${Object.keys(g.members).length}/${GUILD_MAX}（オンライン ${online}）\n§7リーダー: ${g.members[g.leader] ?? "?"}\n§7※ギルド経験値は、メンバーが敵を倒したり銀行に預けると増えます`;
  let gqText = "ギルドクエスト";
  try { const gs0 = loadGuilds(), q0 = guildQuestOf(gs0[g.id], g.id); gqText = q0.done ? (q0.at.includes(p.id) && !q0.claimed.includes(p.id) ? "§a§lギルドクエスト（報酬あり）" : "ギルドクエスト §a(達成)") : `ギルドクエスト §7(${q0.prog}/${q0.n})`; } catch (e) {}
  const items = [
    [gqText, () => guildQuestMenu(p)],
    [gwRewardOf(p) ? "§a§lギルド対抗戦（報酬あり）" : loadGwar().on ? "§cギルド対抗戦 §a(開催中)" : "ギルド対抗戦", () => guildWarMenu(p)],
    ["メンバーにメッセージを送る", () => guildChat(p)],
    ["銀行に預ける", () => guildDeposit(p)],
  ];
  if (isLeader) items.push(["銀行から引き出す（リーダー）", () => guildWithdraw(p)]);
  items.push(["メンバー一覧", () => guildMembers(p)]);
  items.push(["招待する", () => guildInvite(p)]);
  items.push(["ギルドランキング", () => guildRanking(p)]);
  items.push([isLeader ? "§cギルドを解散する" : "§cギルドを抜ける", () => leaveGuild(p)]);
  items.push(["戻る", () => mainMenu(p)]);
  return menu(p, "§lギルド", body, items);
}
async function createGuild(p) {
  if (getGold(p) < GUILD_COST) { p.sendMessage(`§c${GUILD_COST}G必要です`); return guildMenuG(p); }
  const r = await show(p, new ModalFormData().title("ギルドを作る").textField("ギルド名（12文字まで）", "例: 星詠み騎士団"));
  if (!r || r.canceled || !r.formValues) return guildMenuG(p);
  const name = String(r.formValues[0]).replace(/§./g, "").trim();
  if (!name || name.length > 12) { p.sendMessage("§cギルド名は1〜12文字で入力してください"); return guildMenuG(p); }
  const gs = loadGuilds();
  if (Object.values(gs).some((g) => g.name === name)) { p.sendMessage("§cその名前のギルドはすでにあります"); return guildMenuG(p); }
  if (getGold(p) < GUILD_COST) return;
  addGold(p, -GUILD_COST);
  const id = `g${Date.now()}`;
  gs[id] = { name, leader: p.id, members: { [p.id]: p.name }, bank: 0, exp: 0 };
  saveGuilds(gs);
  p.setDynamicProperty("rpg:guild", id);
  applyTitle(p);
  world.sendMessage(`§b${p.name} がギルド「${name}」を結成した！`);
  checkAch(p);
  return guildMenuG(p);
}
function joinGuild(p, gid) {
  guildInvites.delete(p.id);
  const gs = loadGuilds(), g = gs[gid];
  if (!g) return p.sendMessage("§cそのギルドはもうありません");
  if (guildOf(p)) return p.sendMessage("§cすでにギルドに入っています");
  if (Object.keys(g.members).length >= GUILD_MAX) return p.sendMessage("§cギルドは満員です");
  g.members[p.id] = p.name;
  saveGuilds(gs);
  p.setDynamicProperty("rpg:guild", gid);
  applyTitle(p);
  guildMessage(g, `§b【ギルド】${p.name} が加入しました！`);
  checkAch(p);
}
async function guildInvite(p) {
  const g = guildOf(p);
  if (!g) return;
  const cands = allPlayers().filter((m) => m.id !== p.id && !guildOf(m));
  if (!cands.length) { p.sendMessage("§7招待できるプレイヤーがいません（ギルド未加入の人だけ）"); return guildMenuG(p); }
  const r = await show(p, new ModalFormData().title("ギルドに招待").dropdown("招待するプレイヤー", cands.map((m) => m.name)));
  if (!r || r.canceled || !r.formValues) return guildMenuG(p);
  const t = cands[r.formValues[0]];
  if (!t) return guildMenuG(p);
  guildInvites.set(t.id, g.id);
  t.sendMessage(`§b${p.name} からギルド「${g.name}」に招待されました！ §7メニューの「ギルド」から参加できます`);
  sfx(t, "info");
  p.sendMessage(`§a${t.name} を招待しました`);
  return guildMenuG(p);
}
async function guildChat(p) {
  const g = guildOf(p);
  if (!g) return;
  const r = await show(p, new ModalFormData().title("ギルドメッセージ").textField("メッセージ", "例: 今からダンジョン行く人！"));
  if (!r || r.canceled || !r.formValues) return guildMenuG(p);
  const text = String(r.formValues[0]).trim().slice(0, 100);
  if (text) guildMessage(g, `§b[${g.name}] ${p.name}: §f${text}`);
}
async function guildDeposit(p) {
  const r = await show(p, new ModalFormData().title("ギルド銀行に預ける").textField(`いくら預けますか？（所持 ${getGold(p)}G）`, "例: 100"));
  if (!r || r.canceled || !r.formValues) return guildMenuG(p);
  const n = parseInt(String(r.formValues[0]));
  if (!(n > 0) || n > getGold(p)) { p.sendMessage("§c金額が正しくありません"); return guildMenuG(p); }
  const gs = loadGuilds(), id = guildOf(p)?.id;
  if (!id || !gs[id]) { p.sendMessage("§cギルドに入っていません"); return; }
  if (n > getGold(p)) { p.sendMessage("§cお金が足りません"); return guildMenuG(p); }
  addGold(p, -n);
  const g = gs[id];
  g.bank = (g.bank ?? 0) + n;
  // ギルド経験値は「これまでで一番多く預けられていた額」を超えた分だけ増える
  //  （引き出してから預け直しても、経験値は増えない）
  const prevNet = g.net ?? g.bank - n, prevMax = g.netMax ?? prevNet;
  const net = prevNet + n;
  const gain = Math.max(0, net - prevMax);
  g.net = net; g.netMax = Math.max(prevMax, net);
  g.exp = (g.exp ?? 0) + gain;
  saveGuilds(gs);
  guildMessage(gs[id], `§b【ギルド】${p.name} が銀行に ${n}G 預けました`);
  return guildMenuG(p);
}
async function guildWithdraw(p) {
  const gs = loadGuilds(), id = guildIdOf(p);
  if (!gs[id] || gs[id].leader !== p.id) return;
  const r = await show(p, new ModalFormData().title("ギルド銀行から引き出す").textField(`いくら引き出しますか？（銀行 ${gs[id].bank ?? 0}G）`, "例: 100"));
  if (!r || r.canceled || !r.formValues) return guildMenuG(p);
  const n = parseInt(String(r.formValues[0]));
  const gs2 = loadGuilds();
  if (!(n > 0) || n > (gs2[id].bank ?? 0)) { p.sendMessage("§c金額が正しくありません"); return guildMenuG(p); }
  gs2[id].bank -= n;
  gs2[id].net = (gs2[id].net ?? gs2[id].bank + n) - n;
  saveGuilds(gs2);
  addGold(p, n);
  guildMessage(gs2[id], `§b【ギルド】リーダーの${p.name} が銀行から ${n}G 引き出しました`);
  return guildMenuG(p);
}
async function guildMembers(p) {
  const g = guildOf(p);
  if (!g) return;
  const onlineIds = new Set(allPlayers().map((m) => m.id));
  const ids = Object.keys(g.members);
  const isLeader = g.leader === p.id;
  const items = ids.map((id) => [`${onlineIds.has(id) ? "§2●" : "§8○"} ${g.members[id]}${id === g.leader ? " §6[リーダー]" : ""}`, () => {
    if (!isLeader || id === p.id) return guildMembers(p);
    return menu(p, "メンバー", `${g.members[id]} をギルドから外しますか？`, [
      ["§c外す", () => {
        const gs = loadGuilds();
        if (!gs[g.id]) return;
        delete gs[g.id].members[id];
        saveGuilds(gs);
        const m = playerById(id);
        if (m) { m.setDynamicProperty("rpg:guild", undefined); applyTitle(m); m.sendMessage("§cギルドから外されました"); }
        return guildMembers(p);
      }],
      ["戻る", () => guildMembers(p)],
    ]);
  }]);
  items.push(["戻る", () => guildMenuG(p)]);
  return menu(p, "§lメンバー一覧", isLeader ? "§7リーダーはメンバーを選ぶとギルドから外せます" : "", items);
}
async function leaveGuild(p) {
  const g = guildOf(p);
  if (!g) return;
  const isLeader = g.leader === p.id;
  return menu(p, "確認", isLeader ? "§cギルドを解散しますか？ 銀行のお金はあなたに戻ります。" : "ギルドを抜けますか？", [
    [isLeader ? "§c解散する" : "§c抜ける", () => {
      const gs = loadGuilds();
      if (!gs[g.id]) return;
      if (isLeader) {
        addGold(p, gs[g.id].bank ?? 0);
        guildMessage(gs[g.id], `§c【ギルド】ギルド「${g.name}」は解散しました`);
        for (const m of allPlayers()) if (gs[g.id].members[m.id]) { m.setDynamicProperty("rpg:guild", undefined); applyTitle(m); }
        try { sb.guild?.removeParticipant(g.name); } catch (e) {}
        delete gs[g.id];
      } else {
        delete gs[g.id].members[p.id];
        p.setDynamicProperty("rpg:guild", undefined);
        guildMessage(gs[g.id], `§7【ギルド】${p.name} が抜けました`);
      }
      saveGuilds(gs);
      applyTitle(p);
    }],
    ["やめる", () => guildMenuG(p)],
  ]);
}
async function guildRanking(p) {
  const list = Object.values(loadGuilds()).sort((a, b) => (b.exp ?? 0) - (a.exp ?? 0)).slice(0, 10);
  const lines = list.map((g, i) => `§e${i + 1}位 §b${g.name} §fLv.${guildLevel(g)} §7（${Object.keys(g.members).length}人・経験値${g.exp ?? 0}）`);
  return menu(p, "§lギルドランキング", lines.length ? lines.join("\n") : "§7まだギルドがありません", [["戻る", () => guildMenuG(p)]]);
}

// =====================================================================
//  PvPアリーナ（1対1・レート戦）
//   倒されるとアイテムが落ちないよう、HPは「アリーナHP」で管理します
// =====================================================================
const arena = { queue: [], match: null };
function arenaSpot() { try { return JSON.parse(world.getDynamicProperty("rpg:arena") ?? "null"); } catch (e) { return null; } }
function arenaMaxHp(p) { return 40 + stat(p, "vit") * 2; }
async function arenaMenu(p) {
  const inQ = arena.queue.includes(p.id);
  const rating = get(p, "pvp", 1000);
  const body = `§eレート: ${rating}  §a${get(p, "pvp_w")}勝 §c${get(p, "pvp_l")}敗\n\n§7・1対1で戦うレート戦です（制限時間3分）\n・アリーナHPが0になると負け（本当には倒れず、アイテムも落ちません）\n・勝つとレートが上がり、負けると下がります\n${arenaSpot() ? "§a・アリーナ会場に移動して戦います" : "§7・会場が未設定のため、先に待っていた人の場所で戦います"}\n§c・ワールド設定で「PvP」をONにしてください\n\n${arena.match ? "§6今は試合中です。終わり次第、次の試合が始まります" : `§f待機中: ${arena.queue.length}人`}`;
  return menu(p, "§lPvPアリーナ", body, [
    [inQ ? "§c待機をやめる" : "§a対戦相手を探す", () => {
      if (inQ) { arena.queue = arena.queue.filter((x) => x !== p.id); p.sendMessage("§7待機をやめました"); }
      else if (arena.match && (arena.match.a === p.id || arena.match.b === p.id)) p.sendMessage("§c試合中です");
      else { arena.queue.push(p.id); p.sendMessage("§a対戦相手を探しています…（メニューからキャンセルできます）"); world.sendMessage(`§e【アリーナ】${p.name} が対戦相手を探しています！`); }
      return arenaMenu(p);
    }],
    ["レートランキング", () => arenaRanking(p)],
    ["戻る", () => mainMenu(p)],
  ]);
}
async function arenaRanking(p) {
  let lines = [];
  try {
    lines = sb.pvp.getScores().sort((a, b) => b.score - a.score).slice(0, 10)
      .map((s, i) => `§e${i + 1}位 §f${s.participant.displayName} §7レート ${s.score}`);
  } catch (e) {}
  return menu(p, "§lレートランキング", lines.length ? lines.join("\n") : "§7まだ試合がありません", [["戻る", () => arenaMenu(p)]]);
}
function startMatch(aId, bId) {
  const a = playerById(aId), b = playerById(bId);
  if (!a || !b) return;
  const spot = arenaSpot();
  const ret = { [aId]: { loc: { ...a.location }, dim: a.dimension }, [bId]: { loc: { ...b.location }, dim: b.dimension } };
  try {
    if (spot) {
      const dim = world.getDimension(spot.dim);
      a.teleport({ x: spot.x - 5, y: spot.y, z: spot.z }, { dimension: dim, facingLocation: { x: spot.x, y: spot.y + 1, z: spot.z } });
      b.teleport({ x: spot.x + 5, y: spot.y, z: spot.z }, { dimension: dim, facingLocation: { x: spot.x, y: spot.y + 1, z: spot.z } });
    } else {
      b.teleport({ x: a.location.x + 6, y: a.location.y, z: a.location.z }, { dimension: a.dimension, facingLocation: a.location });
    }
  } catch (e) {}
  arena.match = { a: aId, b: bId, hp: { [aId]: arenaMaxHp(a), [bId]: arenaMaxHp(b) }, max: { [aId]: arenaMaxHp(a), [bId]: arenaMaxHp(b) }, ret, start: system.currentTick + 60, end: system.currentTick + 60 + ARENA_TIME };
  for (const m of [a, b]) {
    showTitle(m, "§c§lPvP", { subtitle: `§f${a.name} vs ${b.name}  §73秒後に開始`, fadeInDuration: 5, stayDuration: 50, fadeOutDuration: 5 });
    const hp = m.getComponent("minecraft:health"); hp?.setCurrentValue(hp.effectiveMax);
    arenaShield(m);
    sfx(m, "boss");
  }
  world.sendMessage(`§c【アリーナ】${a.name}（レート${get(a, "pvp", 1000)}） vs ${b.name}（レート${get(b, "pvp", 1000)}） 試合開始！`);
}
// 試合中は衝撃吸収の盾を張り直して、強い一撃（メイスの落下攻撃など）でも本当に倒れてアイテムを落とさないようにする
function arenaShield(m) {
  try { m.removeEffect("absorption"); m.addEffect("absorption", ARENA_TIME + 400, { amplifier: 9, showParticles: false }); } catch (e) {}
}
// アリーナ中のプレイヤー同士の攻撃なら処理して true を返す
function arenaHit(attacker, target, damage, cause, hp) {
  const M = arena.match;
  if (!M) return false;
  const ids = [M.a, M.b];
  if (!ids.includes(attacker.id) || !ids.includes(target.id)) return false;
  hp.setCurrentValue(hp.effectiveMax); // 本当のHPは減らさない
  arenaShield(target);
  if (system.currentTick < M.start) return true;
  let dmg = damage;
  if (cause === EntityDamageCause.entityAttack) dmg += strBonus(attacker) * 0.5;
  M.hp[target.id] = Math.max(0, M.hp[target.id] - dmg);
  notify(target, `§cアリーナHP ${Math.ceil(M.hp[target.id])}/${M.max[target.id]}  §7(-${dmg.toFixed(1)})`, 30);
  notify(attacker, `§a相手のアリーナHP ${Math.ceil(M.hp[target.id])}/${M.max[target.id]}`, 30);
  if (M.hp[target.id] <= 0) endMatch(attacker.id, "アリーナHPが0になった");
  return true;
}
function endMatch(winnerId, reason) {
  const M = arena.match;
  if (!M) return;
  arena.match = null;
  const draw = winnerId === null;
  const wid = draw ? M.a : winnerId;
  const loserId = wid === M.a ? M.b : M.a;
  const w = playerById(wid), l = playerById(loserId);
  if (w && l) {
    const rw = get(w, "pvp", 1000), rl = get(l, "pvp", 1000);
    const ew = 1 / (1 + Math.pow(10, (rl - rw) / 400));
    const s = draw ? 0.5 : 1;
    const delta = Math.round(32 * (s - ew));
    set(w, "pvp", rw + delta); set(l, "pvp", rl - delta);
    setScore(sb.pvp, w, rw + delta); setScore(sb.pvp, l, rl - delta);
    if (!draw) { inc(w, "pvp_w"); inc(l, "pvp_l"); addGold(w, 100); ensureSeason(w); inc(w, "s_pvpw"); }
    for (const m of [w, l]) { dailyEvent(m, "pvp"); checkAch(m); }
    if (draw) {
      for (const m of [w, l]) showTitle(m, "§e§l引き分け", { subtitle: `§7${reason}`, fadeInDuration: 5, stayDuration: 50, fadeOutDuration: 10 });
      world.sendMessage(`§e【アリーナ】${w.name} vs ${l.name} は引き分け！`);
    } else {
      showTitle(w, "§6§l勝利！", { subtitle: `§fレート +${delta}  §6+100G`, fadeInDuration: 5, stayDuration: 50, fadeOutDuration: 10 });
      showTitle(l, "§c§l敗北…", { subtitle: `§fレート -${delta}  §7${reason}`, fadeInDuration: 5, stayDuration: 50, fadeOutDuration: 10 });
      sfx(w, "achieve");
      world.sendMessage(`§6【アリーナ】${w.name} が ${l.name} に勝利！（${reason}）`);
    }
  } else if (w) {
    w.sendMessage("§7相手がいなくなったため、試合は無効になりました");
  }
  // 元の場所に戻す
  system.runTimeout(() => {
    for (const id of [M.a, M.b]) {
      const m = playerById(id), r = M.ret[id];
      if (!m || !r) continue;
      try { m.removeEffect("absorption"); } catch (e) {}
      try { m.teleport(r.loc, { dimension: r.dim }); const hp = m.getComponent("minecraft:health"); hp?.setCurrentValue(hp.effectiveMax); } catch (e) {}
    }
  }, 60);
}
function arenaLeave(id) {
  arena.queue = arena.queue.filter((x) => x !== id);
  if (arena.match && (arena.match.a === id || arena.match.b === id)) endMatch(arena.match.a === id ? arena.match.b : arena.match.a, "相手が退出した");
}
function arenaTick() {
  arena.queue = arena.queue.filter((id) => playerById(id));
  const M = arena.match;
  if (M) {
    const now = system.currentTick;
    if (now >= M.end) {
      const ra = M.hp[M.a] / M.max[M.a], rb = M.hp[M.b] / M.max[M.b];
      if (Math.abs(ra - rb) < 0.01) endMatch(null, "時間切れ");
      else endMatch(ra > rb ? M.a : M.b, "時間切れ（判定）");
      return;
    }
    if (now >= M.start && now < M.start + 20) for (const id of [M.a, M.b]) showTitle(playerById(id), "§c§lFIGHT!", { fadeInDuration: 0, stayDuration: 20, fadeOutDuration: 5 });
    for (const id of [M.a, M.b]) {
      const m = playerById(id);
      if (m && now >= M.start + 20 && (hudHold.get(m.id) ?? 0) <= now) {
        const o = id === M.a ? M.b : M.a;
        notify(m, `§cあなた ${Math.ceil(M.hp[id])}/${M.max[id]}  §7| §e相手 ${Math.ceil(M.hp[o])}/${M.max[o]}  §7残り ${mmss(M.end - now)}`, 25);
      }
    }
    return;
  }
  if (arena.queue.length >= 2) {
    const [a, b] = arena.queue.splice(0, 2);
    startMatch(a, b);
  }
}

// =====================================================================
//  敵のHPバー（ボスバーを使って、殴った敵のHPを表示）
//   見えないエンティティのHPを敵のHPの割合に合わせて、ボスバーとして表示します
// =====================================================================
const hpBars = new Map(); // playerId -> { barId, targetId, until, L }
// ダメージの数字（Wynncraft風：同じ敵への連続ダメージは1つの数字に積み上がる）
const holos = new Map(); // targetId -> { id, total, until, crit }
const swordCombo = new Map();
function showDamage(target, dmg, crit) {
  if (cfgCache?.lite || dmg <= 0) return;
  const now = system.currentTick;
  let h = holos.get(target.id);
  let e = h ? world.getEntity(h.id) : undefined;
  try {
    if (!e || !valid(e) || now > h.until) {
      if (!h && holos.size >= 12) return; // 同時に出す数字は12個まで
      const l = target.location;
      e = spawnRpg(target.dimension, "rpg:damage_text", { x: l.x + (Math.random() - 0.5) * 0.6, y: l.y + 2.1, z: l.z + (Math.random() - 0.5) * 0.6 });
      h = { id: e.id, total: 0, crit: false };
      holos.set(target.id, h);
    }
    h.total += dmg; h.crit = h.crit || crit; h.until = now + 25;
    // 会心は黄色の太字＋「!」、敵の最大HPの3割以上の大ダメージは赤の太字、ふつうは白
    let mx = 0; try { mx = target.getComponent("minecraft:health")?.effectiveMax ?? 0; } catch (err) {}
    const n = Math.round(h.total);
    e.nameTag = h.crit ? `§e§l${n}!` : mx > 0 && h.total >= mx * 0.3 ? `§c§l${n}` : `§f${n}`;
    system.runTimeout(() => {
      const hh = holos.get(target.id);
      if (hh && hh.id === h.id && system.currentTick >= hh.until) { holos.delete(target.id); try { world.getEntity(hh.id)?.remove(); } catch (err) {} }
    }, 27);
  } catch (err) {}
}
// 敵のHPバー（v2.13.3で作り直し）
//  以前は、殴る敵が変わるたびにボスバーを消して付け直していた（複数の敵と戦うと、消す・付けるが短い間に何重にも重なる）。
//  今は「名前を付けてからボスバーを1回だけ付ける」。敵が変わったら、古いバーはボスバーを外してから少し後に消し、新しいバーを作る。
//  敵の切り替えは1秒に1回まで（それより早いときは、HPの割合だけ新しい敵に合わせる）。
function makeHpBarEntity(p, target, L) {
  const bar = spawnRpg(p.dimension, T.HPBAR, p.location);
  try { bar.nameTag = `${lvColor(L)}Lv${L} §f${mobName(target)}`; } catch (e) {}
  system.runTimeout(() => { try { if (valid(bar)) bar.triggerEvent("rpg:bossbar_on"); } catch (e) {} }, 2);
  return bar;
}
function retireHpBar(barId) {
  const bar = barId ? world.getEntity(barId) : undefined;
  if (!bar) return;
  try { if (valid(bar)) bar.triggerEvent("rpg:bossbar_off"); } catch (e) {}
  system.runTimeout(() => { try { const b = world.getEntity(barId); if (b && valid(b)) b.remove(); } catch (e) {} }, 5);
}
function showHpBar(p, target, L, hp) {
  const now = system.currentTick;
  let st = hpBars.get(p.id);
  let bar = st ? world.getEntity(st.barId) : undefined;
  const switching = st && st.targetId !== target.id;
  if (!bar || !valid(bar) || (switching && now - (st.born ?? 0) >= 20)) {
    if (st) retireHpBar(st.barId);
    try { bar = makeHpBarEntity(p, target, L); } catch (e) { return; }
    st = { barId: bar.id, born: now };
    hpBars.set(p.id, st);
  }
  st.targetId = target.id; st.until = now + 160; st.L = L;
  updateHpBar(bar, target, L, hp);
  notify(p, `${lvColor(L)}Lv${L} §f${mobName(target)}  §cHP ${Math.ceil(hp.currentValue)}/${Math.ceil(hp.effectiveMax)}`, 30);
}
function updateHpBar(bar, target, L, hp) {
  try {
    hp = hp ?? target.getComponent("minecraft:health");
    if (!hp) return;
    const ratio = Math.max(0, hp.currentValue / Math.max(1, hp.effectiveMax));
    bar.getComponent("minecraft:health")?.setCurrentValue(Math.max(1, Math.round(ratio * 100)));
  } catch (e) {}
}
function removeHpBar(pid) {
  const st = hpBars.get(pid);
  hpBars.delete(pid);
  if (st) retireHpBar(st.barId);
}
function hpBarTargetDied(targetId) {
  for (const st of hpBars.values()) {
    if (st.targetId !== targetId) continue;
    const bar = world.getEntity(st.barId);
    try { if (bar) bar.getComponent("minecraft:health")?.setCurrentValue(1); } catch (e) {}
    st.targetId = undefined;
    st.until = system.currentTick + 20;
  }
}
let hpBarSweep = 0;
function hpBarTick() {
  const now = system.currentTick;
  for (const [pid, st] of [...hpBars]) {
    const p = playerById(pid);
    const bar = world.getEntity(st.barId);
    if (!p || !bar || !valid(bar) || now > st.until || !cfg().hpbar) { removeHpBar(pid); continue; }
    // 離れたときだけ動かす（毎回動かさない）
    try { if (bar.dimension.id !== p.dimension.id || dist(bar.location, p.location) > 3) bar.teleport(p.location, { dimension: p.dimension }); } catch (e) {}
    if (st.targetId) {
      const t = world.getEntity(st.targetId);
      if (t && valid(t)) updateHpBar(bar, t, st.L);
    }
  }
  // 持ち主のいない古いHPバーを片付ける
  if (++hpBarSweep % 30 === 0) {
    const keep = new Set([...hpBars.values()].map((s) => s.barId));
    for (const d of ["overworld", "nether", "the_end"]) {
      try { for (const e of world.getDimension(d).getEntities({ type: T.HPBAR })) if (!keep.has(e.id)) retireHpBar(e.id); } catch (e) {}
      try { const hk = new Set([...holos.values()].map((h) => h.id)); for (const e of world.getDimension(d).getEntities({ type: "rpg:damage_text" })) if (!hk.has(e.id)) e.remove(); } catch (e) {}
    }
  }
}

// =====================================================================
//  ドロップの自動回収 ＆ 釣りの判定（アイテムが出現したときに処理）
// =====================================================================
const lootWatch = [];
const hooks = new Map(); // hookId -> { owner, loc, dim, gone }
// 出現時にチェック不要なもの（矢・乗り物など）
const SKIP_SPAWN = new Set(["minecraft:arrow", "minecraft:snowball", "minecraft:egg", "minecraft:ender_pearl", "minecraft:thrown_trident", "minecraft:splash_potion",
  "minecraft:lingering_potion", "minecraft:xp_bottle", "minecraft:fireworks_rocket", "minecraft:small_fireball", "minecraft:fireball", "minecraft:dragon_fireball",
  "minecraft:wither_skull", "minecraft:wither_skull_dangerous", "minecraft:shulker_bullet", "minecraft:llama_spit", "minecraft:wind_charge_projectile",
  "minecraft:lightning_bolt", "minecraft:falling_block", "minecraft:tnt", "minecraft:area_effect_cloud", "minecraft:painting", "minecraft:armor_stand",
  "minecraft:boat", "minecraft:chest_boat", "minecraft:minecart", "minecraft:chest_minecart", "minecraft:hopper_minecart", "minecraft:tnt_minecart",
  "minecraft:command_block_minecart", "minecraft:leash_knot", "minecraft:evocation_fang", "minecraft:eye_of_ender_signal", "minecraft:player",
  "rpg:hp_bar", "rpg:treasure_chest", "rpg:quest_master", "rpg:innkeeper", "rpg:fortune_teller", "rpg:villager_quest", "rpg:warp_stone", "rpg:merchant",
  "rpg:pet_slime", "rpg:pet_fairy", "rpg:pet_golem", "rpg:label", "rpg:damage_text"]);
world.afterEvents.entitySpawn.subscribe(({ entity, cause }) => {
  let typeId;
  try { typeId = entity.typeId; } catch (e) { return; }
  if (typeId === "minecraft:fishing_hook") {
    try {
      const owner = entity.dimension.getPlayers({ location: entity.location, maxDistance: 6 })
        .find((pl) => mainhand(pl)?.typeId === "minecraft:fishing_rod");
      if (owner) hooks.set(entity.id, { owner: owner.id, loc: { ...entity.location }, dim: entity.dimension.id, gone: 0 });
    } catch (e) {}
    return;
  }
  // レベルを経験値バーに表示している間は、バニラの経験値オーブはいらないので消す
  // （拾うとバニラの経験値が増えて表示と取り合いになり、ゲームが落ちることがあった）
  if (typeId === "minecraft:xp_orb" && xpSyncOn()) {
    system.run(() => { try { if (valid(entity)) entity.remove(); } catch (e) {} });
    return;
  }
  if (typeId !== "minecraft:item" && typeId !== "minecraft:xp_orb") {
    if (SKIP_SPAWN.has(typeId)) return;
    if (typeId.startsWith("minecraft:") && cfg().noVanilla !== false && blockVanilla(entity, typeId, cause)) return;
    const isBoss = BOSS_TYPES.includes(typeId);
    if (!isBoss && !isMonster(entity)) return;
    // ダンジョン（インスタンス）の中に勝手に湧いた魔物は消す（ダンジョンの敵は出現と同時にレベルがつく）
    if (!isBoss && inInstanceArea(entity.dimension.id, entity.location)) {
      system.runTimeout(() => { try { if (valid(entity) && entity.getDynamicProperty("rpg:lv") === undefined && !dungeonOfMob(entity.id)) entity.remove(); } catch (e) {} }, 2);
      return;
    }
    system.runTimeout(() => {
      try {
        if (!valid(entity) || entity.nameTag) return;
        if (!isBoss && (typeId.startsWith("minecraft:") || WILD_RPG.has(typeId)) && entity.getDynamicProperty("rpg:lv") === undefined && inSafeZone(entity)) { entity.remove(); return; }
        if (!entity.nameTag) nameMob(entity);
      } catch (e) {}
    }, 2);
    return;
  }
  let loc, dimId;
  try { loc = entity.location; dimId = entity.dimension.id; } catch (e) { return; }
  const now = system.currentTick;
  // 釣り
  if (typeId === "minecraft:item" && hooks.size) {
    for (const [hid, h] of hooks) {
      if (h.dim !== dimId || dist(h.loc, loc) > 3) continue;
      // 釣り上げたときは浮きが消える。浮きが残っているなら、近くに落としたアイテムなので数えない
      //  （浮きのそばにダイヤを落として「大漁ボーナス」で増やす、といったことができないように）
      try { const he = world.getEntity(hid); if (he && valid(he)) continue; } catch (e) {}
      if (h.gone > 0) continue; // 浮きが消えてからしばらくたって落ちた物も数えない
      const p = playerById(h.owner);
      hooks.delete(hid);
      if (p) {
        try {
          const it = entity.getComponent("minecraft:item")?.itemStack;
          if (it) fishCaught(p, it);
        } catch (e) {}
      }
      return;
    }
  }
  // 敵のドロップ
  if (noLoot.has(entity.id)) { noLoot.delete(entity.id); return; }
  for (let i = lootWatch.length - 1; i >= 0; i--) if (lootWatch[i].until < now) lootWatch.splice(i, 1);
  const w = lootWatch.find((x) => x.dim === dimId && dist(x.loc, loc) <= 3.5);
  if (!w) return;
  const p = playerById(w.player);
  if (!p) return;
  try {
    if (typeId === "minecraft:xp_orb") { system.run(() => { try { if (valid(entity) && valid(p)) entity.teleport(p.location, { dimension: p.dimension }); } catch (e) {} }); return; }
    // 出現した直後には消さず、1tick後に拾う（出たばかりの物をすぐ消さない）
    system.run(() => {
      try {
        if (!valid(entity) || !valid(p)) return;
        let it = entity.getComponent("minecraft:item")?.itemStack;
        const inv = inventory(p);
        if (!it || !inv) return;
        const f = lootFilter(p, it);
        if (f === null) { entity.remove(); return; } // 売った・バッグに入れた
        it = f;
        const left = inv.addItem(it);
        if (left && left.amount >= it.amount) { lootFullNotice(p); return; } // 1つも入らない：地面に置いたまま
        entity.remove();
        if (left) { dropNoLoot(p.dimension, left, p.location); lootFullNotice(p); }
      } catch (e) {}
    });
  } catch (e) {}
});
const lootFullAt = new Map();
function lootFullNotice(p) {
  const now = system.currentTick;
  if (now - (lootFullAt.get(p.id) ?? -9999) < 200) return;
  lootFullAt.set(p.id, now);
  notify(p, "§cインベントリがいっぱいです §7（ドロップは地面に残ります）", 40);
}
// バニラのモブ（ゾンビ・クリーパー・牛など）を湧かせない
//  ・アドオンが出したもの（目印つき）、繁殖で生まれた子ども、スポーンエッグで出したものは残す
//  ・前からワールドにいるバニラのモブ（動物・村人も）は片付ける
//    ただし名札で名前をつけたもの・村に配置した村人や動物・愛馬は残す
const VILLAGE_FAUNA = new Set(["minecraft:villager_v2", "minecraft:villager", "minecraft:cow", "minecraft:sheep", "minecraft:chicken", "minecraft:cat", "minecraft:iron_golem"]);
function keepOldVanilla(e) {
  try {
    if (e.hasTag(RPG_OK) || e.nameTag || e.getDynamicProperty("rpg:lv") !== undefined) return true;
    if (BOSS_TYPES.includes(e.typeId)) return true;
    if (dungeonOfMob(e.id)) return true;
    for (const id of mounts.values()) if (id === e.id) return true;
    // 前のバージョンで村に置いた村人・動物（目印がまだ無い）は残して目印をつける
    if (VILLAGE_FAUNA.has(e.typeId)) {
      const v = loadVillageCached();
      if (v && e.dimension.id === v.dim && Math.hypot(e.location.x - v.x, e.location.z - v.z) <= VILLAGE_IN + 4) { e.addTag(RPG_OK); return true; }
    }
  } catch (err) { return true; }
  return false;
}
// 近くにいる古いバニラのモブを定期的に片付ける（読み込み済みの場所の分）
function sweepVanilla() {
  if (cfg().noVanilla === false) return;
  const seen = new Set();
  for (const p of allPlayers()) {
    let list = [];
    try { list = p.dimension.getEntities({ location: p.location, maxDistance: 96 }); } catch (e) { continue; }
    for (const e of list) {
      try {
        if (seen.has(e.id)) continue;
        seen.add(e.id);
        const t = e.typeId;
        if (!t.startsWith("minecraft:") || t === "minecraft:player" || t === "minecraft:item" || t === "minecraft:xp_orb" || SKIP_SPAWN.has(t) || VANILLA_KEEP.has(t)) continue;
        if (keepOldVanilla(e)) continue;
        e.remove();
      } catch (err) {}
    }
  }
}
const VANILLA_KEEP = new Set(["minecraft:npc", "minecraft:fishing_hook", "minecraft:agent", "minecraft:wind_charge_projectile", "minecraft:breeze_wind_charge_projectile"]);
function blockVanilla(entity, typeId, cause) {
  if (VANILLA_KEEP.has(typeId) || cause === "Born") return false;
  if (cause === "Loaded") {
    system.run(() => { try { if (valid(entity) && !keepOldVanilla(entity)) entity.remove(); } catch (e) {} });
    return false;
  }
  // 出現した直後（同じtickのうち）に目印がつくので、1tick待ってから確かめる
  system.run(() => {
    try {
      if (!valid(entity) || entity.hasTag(RPG_OK)) return;
      const egg = entity.dimension.getPlayers({ location: entity.location, maxDistance: 8 }).some((pl) => (mainhand(pl)?.typeId ?? "").endsWith("_spawn_egg"));
      if (egg) { entity.addTag(RPG_OK); return; }
      entity.remove();
    } catch (e) {}
  });
  return true;
}
function hookTick() {
  for (const [id, h] of [...hooks]) {
    const e = world.getEntity(id);
    if (e && valid(e)) { try { h.loc = { ...e.location }; } catch (err) {} continue; }
    if (++h.gone > 2) hooks.delete(id);
  }
}

// =====================================================================
//  ライフスキル（採掘・農業・釣り）
// =====================================================================
const LIFE_MAX = 50;
function lifeLv(p, k) { return get(p, `life_${k}_lv`, 1); }
function lifeNeed(lv) { return 20 + lv * 15; }
function addLife(p, k, xp) {
  let lv = lifeLv(p, k);
  if (lv >= LIFE_MAX) return;
  let v = get(p, `life_${k}_xp`) + xp;
  while (lv < LIFE_MAX && v >= lifeNeed(lv)) {
    v -= lifeNeed(lv); lv++;
    p.sendMessage(`§a${LIFE[k].name}のレベルが ${lv} に上がった！`);
    sfx(p, "info");
  }
  set(p, `life_${k}_xp`, v); set(p, `life_${k}_lv`, lv);
}
function lifeDouble(p, k) { return Math.random() * 100 < Math.min(50, lifeLv(p, k) * 2); }
function lifeRare(p, k, mult = 0.2) { return Math.random() * 100 < Math.min(10, lifeLv(p, k) * mult); }
function oreDrop(id) {
  for (const key of ["nether_gold", "deepslate_coal", "coal", "copper", "iron", "gold", "redstone", "lapis", "diamond", "emerald", "quartz"]) {
    const k = key.replace("deepslate_", "");
    if (id.includes(key + "_ore") || (key === "redstone" && id.includes("redstone_ore"))) return ORE_DROP[k];
  }
  return undefined;
}
// プレイヤーが置いた鉱石（シルクタッチで取った物など）は、壊してもライフスキルの報酬なし
//  （置く→壊すをくり返して、宝石や経験値を無限に手に入れられないように）
const placedOres = new Set();
function blockKey(dimId, l) { return `${dimId}|${Math.floor(l.x)}|${Math.floor(l.y)}|${Math.floor(l.z)}`; }
world.afterEvents.playerPlaceBlock.subscribe(({ block }) => {
  try {
    if (!ORES[block.typeId]) return;
    placedOres.add(blockKey(block.dimension.id, block.location));
    if (placedOres.size > 5000) placedOres.delete(placedOres.values().next().value);
  } catch (e) {}
});
function hasSilkTouch(item) {
  try { return !!item?.getComponent("minecraft:enchantable")?.getEnchantment("silk_touch"); } catch (e) { return false; }
}
world.afterEvents.playerBreakBlock.subscribe(({ player: p, block, brokenBlockPermutation, itemStackBeforeBreak }) => {
  let id;
  try { id = brokenBlockPermutation.type.id; } catch (e) { return; }
  let zone = null;
  try { zone = lifeAreaAt(block.dimension.id, block.location); } catch (e) {}
  if (ORES[id]) {
    const key = blockKey(block.dimension.id, block.location);
    if (placedOres.delete(key)) return;
    if (hasSilkTouch(itemStackBeforeBreak)) { if (zone === "mine") repopLater(block.dimension, block.location, "ore"); return; }
    if (zone === "mine") repopLater(block.dimension, block.location, "ore");
    addLife(p, "mine", zone === "mine" ? Math.round(ORES[id] * LIFE_AREA_MULT) : ORES[id]);
    const drop = oreDrop(id);
    if (drop && lifeDouble(p, "mine")) { give(p, new ItemStack(drop, 1)); notify(p, "§b採掘ボーナス！ +1"); }
    if (lifeRare(p, "mine")) {
      const gem = pick(["minecraft:diamond", "minecraft:emerald", "minecraft:amethyst_shard"]);
      give(p, new ItemStack(gem, 1));
      p.sendMessage("§b§l採掘中に宝石を見つけた！");
      sfx(p, "info");
    }
    return;
  }
  const crop = CROPS[id];
  if (crop && zone === "farm") repopLater(block.dimension, block.location, "crop");
  if (crop) {
    const [state, max, drop] = crop;
    if (state) {
      let v = 0;
      try { v = brokenBlockPermutation.getState(state) ?? 0; } catch (e) {}
      if (v < max) return; // まだ実っていない
    }
    addLife(p, "farm", zone === "farm" ? Math.round(3 * LIFE_AREA_MULT) : 3);
    if (lifeDouble(p, "farm")) { give(p, new ItemStack(drop, 1 + Math.floor(Math.random() * 2))); notify(p, "§a豊作ボーナス！"); }
    if (lifeRare(p, "farm")) {
      give(p, new ItemStack(pick(["minecraft:golden_carrot", "minecraft:golden_apple", "minecraft:glistering_melon_slice"]), 1));
      p.sendMessage("§e§l金色に輝く作物を見つけた！");
      sfx(p, "info");
    }
  }
});
function fishCaught(p, it) {
  const isFish = FISH.includes(it.typeId);
  if (isFish && worldEvent?.type === "fishing") {
    const n = (worldEvent.fish[p.id] ?? 0) + 1;
    worldEvent.fish[p.id] = n;
    const rank = Object.values(worldEvent.fish).filter((v) => v > n).length + 1;
    notify(p, `§b釣り大会：${n}匹目！ §7（いま ${rank}位）`, 40);
  }
  let pond = false;
  try { pond = lifeAreaAt(p.dimension.id, p.location, 3) === "fish"; } catch (e) {}
  const base = isFish ? 5 : 8;
  addLife(p, "fish", pond ? Math.round(base * LIFE_AREA_MULT) : base);
  if (isFish && lifeDouble(p, "fish")) { give(p, new ItemStack(it.typeId, 1)); notify(p, "§b大漁ボーナス！"); }
  if (lifeRare(p, "fish", pond ? 0.6 : 0.3)) {
    const treasure = pick(["rpg:hp_potion", "rpg:xp_elixir", "minecraft:diamond", "minecraft:name_tag", "rpg:mp_potion", T.EGG]);
    give(p, new ItemStack(treasure, 1));
    p.sendMessage("§6§lお宝を釣り上げた！");
    sfx(p, "reward");
  }
}
async function lifeMenu(p) {
  const lines = Object.entries(LIFE).map(([k, L]) => {
    const lv = lifeLv(p, k);
    return `§e${L.name} Lv.${lv}${lv >= LIFE_MAX ? " §6(MAX)" : ""}  §7[${LIFE_AREAS[k].name}]  §7${get(p, `life_${k}_xp`)}/${lifeNeed(lv)}\n§8${L.desc}\n§7ボーナス確率 ${Math.min(50, lv * 2)}%／レア ${Math.min(10, lv * (k === "fish" ? 0.3 : 0.2)).toFixed(1)}%`;
  });
  const items = [];
  if (loadVillageCached()) for (const [k, a] of Object.entries(LIFE_AREAS)) items.push([`${a.name}へナビ`, () => navLifeArea(p, k)]);
  items.push(["戻る", () => mainMenu(p)]);
  return menu(p, "§lライフスキル", lines.join("\n\n") + `\n\n§a始まりの遺跡の${Object.values(LIFE_AREAS).map((a) => a.name).join("・")}では、スキルの経験値が${LIFE_AREA_MULT}倍！`, items);
}

// =====================================================================
//  マウント（愛馬）
// =====================================================================
const mounts = new Map(); // playerId -> entityId
function removeMount(pid) {
  const id = mounts.get(pid);
  mounts.delete(pid);
  if (id) { try { world.getEntity(id)?.remove(); } catch (e) {} }
}
function applyMountStats(h, lv) {
  try {
    h.addEffect("speed", LONG, { amplifier: lv - 1, showParticles: false });
    h.addEffect("jump_boost", LONG, { amplifier: Math.floor(lv / 2), showParticles: false });
    h.addEffect("resistance", LONG, { amplifier: 4, showParticles: false });
    h.addEffect("fire_resistance", LONG, { showParticles: false });
  } catch (e) {}
}
function toggleMount(p) {
  set(p, "mount_own", 1);
  const cur = mounts.get(p.id) ? world.getEntity(mounts.get(p.id)) : undefined;
  if (cur && valid(cur)) { removeMount(p.id); notify(p, "§7愛馬を帰しました"); return; }
  try {
    const h = spawnRpg(p.dimension, "minecraft:horse", { x: p.location.x + 1, y: p.location.y, z: p.location.z });
    h.setDynamicProperty("rpg:mount", p.id);
    try { h.getComponent("minecraft:tameable")?.tame(p); } catch (e) {}
    try { h.triggerEvent("minecraft:on_tame"); } catch (e) {}
    try { h.triggerEvent("minecraft:on_saddled"); } catch (e) {}
    h.nameTag = `§e${p.name}の愛馬 §fLv.${get(p, "mount_lv", 1)}`;
    applyMountStats(h, get(p, "mount_lv", 1));
    mounts.set(p.id, h.id);
    system.runTimeout(() => { try { h.getComponent("minecraft:rideable")?.addRider(p); } catch (e) {} }, 5);
    particle(p.dimension, "minecraft:villager_happy", h.location);
    sound(p.dimension, "mob.horse.idle", h.location);
    notify(p, "§e愛馬を呼んだ！ §7（もう一度笛を使うと帰ります）");
  } catch (e) { p.sendMessage("§cここでは呼べませんでした"); }
}
function mountTick() {
  for (const [pid, id] of [...mounts]) {
    const p = playerById(pid), h = world.getEntity(id);
    if (!p || !h || !valid(h)) { mounts.delete(pid); continue; }
    try { if (h.dimension.id !== p.dimension.id || dist(h.location, p.location) > 40) removeMount(pid); } catch (e) {}
  }
}
async function mountMenu(p) {
  if (!get(p, "mount_own") && !hasItem(p, T.WHISTLE)) {
    return menu(p, "§lマウント", "§7ショップで「愛馬の呼び笛」（300G）を買って使うと、いつでも愛馬を呼べます。\n\n・乗るとすばやく移動できる\n・お金で最大Lv5まで強化（速さとジャンプ力アップ）\n・愛馬はダメージを受けません", [["戻る", () => mainMenu(p)]]);
  }
  const lv = get(p, "mount_lv", 1), cost = 300 * lv;
  const items = [];
  if (lv < MOUNT_MAX) items.push([`強化する（${cost}G） §7Lv.${lv}→${lv + 1}`, () => {
    if (getGold(p) < cost) { p.sendMessage("§cお金が足りません"); return mountMenu(p); }
    addGold(p, -cost); set(p, "mount_lv", lv + 1);
    const h = mounts.get(p.id) ? world.getEntity(mounts.get(p.id)) : undefined;
    if (h && valid(h)) { applyMountStats(h, lv + 1); h.nameTag = `§e${p.name}の愛馬 §fLv.${lv + 1}`; }
    sfx(p, "upgrade");
    p.sendMessage(`§e愛馬がLv.${lv + 1}になった！`);
    checkAch(p);
    return mountMenu(p);
  }]);
  if (!hasItem(p, T.WHISTLE)) items.push(["呼び笛を受け取る", () => { give(p, new ItemStack(T.WHISTLE, 1)); return mountMenu(p); }]);
  items.push(["戻る", () => mainMenu(p)]);
  return menu(p, "§lマウント", `§e愛馬 Lv.${lv}${lv >= MOUNT_MAX ? " §6(MAX)" : ""}\n§f速さ: 移動速度上昇 ${lv}段階\n§fジャンプ力: ${Math.floor(lv / 2)}段階\n\n§7呼び笛を使うと呼べます（もう一度使うと帰ります）`, items);
}

// =====================================================================
//  転生
// =====================================================================
async function rebirthMenu(p) {
  const reb = get(p, "reb");
  if (get(p, "level", 1) < MAX_LEVEL) return mainMenu(p);
  return menu(p, "§l§6転生",
    `§fレベル1に戻り、より強くなって生まれ変わります。\n\n§c【リセットされるもの】\n§7・レベル、経験値\n・ステータスの振り分け\n・スキルランク（レベルアップでまた振れます）\n\n§a【引き継がれるもの】\n§7・職業／上位職、装備、お金、実績、ペット、ギルドなど\n\n§6【転生ボーナス（永続）】\n§f・全ステータス +${REBIRTH_STAT}（今: +${reb * REBIRTH_STAT} → +${(reb + 1) * REBIRTH_STAT}）\n・獲得経験値 +${REBIRTH_XP * 100}%（今: +${Math.round(reb * REBIRTH_XP * 100)}% → +${Math.round((reb + 1) * REBIRTH_XP * 100)}%）`,
    [
      ["§6§l転生する", () => {
        if (get(p, "level", 1) < MAX_LEVEL) return;
        set(p, "reb", reb + 1);
        set(p, "level", 1); set(p, "xp", 0); set(p, "points", POINTS_PER_LEVEL);
        for (const k of STAT_KEYS) set(p, k, 0);
        for (const k of Object.keys(SKILLS)) set(p, "sk_" + k, 0);
        set(p, "mp", maxMp(p));
        setScore(sb.reb, p, reb + 1);
        for (let i = 0; i < 30; i++) particle(p.dimension, "minecraft:totem_particle", { x: p.location.x, y: p.location.y + 1, z: p.location.z });
        showTitle(p, "§6§l転生", { subtitle: `§f${reb + 1}回目の転生！ 全ステータス+${(reb + 1) * REBIRTH_STAT}`, fadeInDuration: 10, stayDuration: 70, fadeOutDuration: 20 });
        sfx(p, "class_up");
        world.sendMessage(`§6§l${p.name} が${reb + 1}回目の転生を果たした！`);
        applyStats(p);
        checkAch(p);
      }],
      ["やめる", () => mainMenu(p)],
    ]);
}

// =====================================================================
//  管理者設定（タグ rpg_admin を持つ人、またはオペレーター）
// =====================================================================
async function adminMenu(p) {
  if (!isAdmin(p)) return;
  const c = cfg();
  const body = `§e現在の設定\n§f経験値 ${c.xp}% ／ お金 ${c.gold}% ／ ドロップ ${c.drop}%\n敵の強さ ${c.enemy}%\nイベント ${c.events ? `ON（${c.eventMin}分ごと）` : "OFF"}\nHPバー ${c.hpbar ? "ON" : "OFF"} ／ 自動回収 ${c.autoloot ? "ON" : "OFF"}\n情報ボード: ${c.personal ? "個人ボード" : c.sidebar ? "全体スコアボード" : "OFF"} ／ バニラのモブ: ${c.noVanilla !== false ? "湧かない" : "湧く"}`;
  return menu(p, "§l§c管理者設定", body, [
    ["ゲーム設定を変える", () => adminSettings(p)],
    ["ワールドイベントを今すぐ開始", () => menu(p, "イベント開始", "どのイベントを始めますか？", [
      ["経験値2倍タイム", () => startWorldEvent("xp2")], ["ゴールドラッシュ", () => startWorldEvent("gold2")], ["ドロップ2倍", () => startWorldEvent("drop2")], ["釣り大会", () => startWorldEvent("fishing")], ["戻る", () => adminMenu(p)],
    ])],
    ["§6始まりの遺跡を建てる（今いる場所）", () => menu(p, "§l始まりの遺跡を建てる", `§f今いる場所を中心に、${HUB_BOX * 2 + 3}×${HUB_BOX * 2 + 3}ブロックの四角い箱（床・壁・天井まで遺跡の石）に囲まれた拠点「始まりの遺跡」を建てます。\n中央にダンジョンへのポータル、まわりにギルド・宿屋・鍛冶場・占い・採掘場・農場・釣り池・PvPアリーナができます。\n\n§c・範囲内の地形やブロックは置き換わります（先にワールドのコピーで試すのがおすすめ）\n・終わるまで近くにいてください（数十秒かかります）\n§7・完成すると、ここがスポーン地点になります\n・平らな場所の地面に立って実行すると、きれいに仕上がります`, [
      ["§6建てる", () => startBuildVillage(p)], ["やめる", () => adminMenu(p)],
    ])],
    ...(loadVillageCached() ? [["§6今の遺跡を建て直す（最新版に更新）", () => menu(p, "§l始まりの遺跡を建て直す", "§f今ある拠点を、同じ場所に最新の設計で建て直します。\n（以前の「始まりの村」も、遺跡に建て替わります）\n\n§c・拠点の中に自分で置いた物は消えます\n§7・拠点の近くで実行してください", [
      ["§6建て直す", () => startBuildVillage(p, true)], ["やめる", () => adminMenu(p)],
    ])], ["NPC・ラベル・看板の文字だけ置き直す", () => respawnVillagePeople(p)],
      ["§a採掘場・農場・釣り池を作る（建て直す）", () => menu(p, "§l生産エリアを作る", "§f遺跡の中の空き地に、ライフスキルを上げられる場所を作ります。\n\n§e採掘場§f（北東）… 掘った鉱石は1秒後に復活\n§e農場§f（南西）… 収穫した作物は1秒後に復活\n§e釣り池§f（南東）… 桟橋つきの池\n\n§7・遺跡の他の建物はそのままです\n§c・その場所に自分で置いた物は消えます", [
        ["§a作る", () => startLifeAreaJob(p)], ["やめる", () => adminMenu(p)],
      ])]] : []),
    ["目の前に宝箱を出す", () => { spawnChest(p.dimension, { x: p.location.x + 2, y: p.location.y, z: p.location.z }, 0, 2, 5 * 60 * 20); }],
    ["全員にお知らせを送る", async () => {
      const r = await show(p, new ModalFormData().title("お知らせ").textField("内容", "例: 20時からボス討伐会！"));
      if (!r || r.canceled || !r.formValues) return adminMenu(p);
      const t = String(r.formValues[0]).trim().slice(0, 80);
      if (t) { titleAll("§e§lお知らせ", `§f${t}`); world.sendMessage(`§e§l【お知らせ】§r§f${t}`); }
    }],
    ["§c設定を初期値に戻す", () => { saveCfg({}); applyDisplay(); p.sendMessage("§e設定を初期値に戻しました"); return adminMenu(p); }],
    ["閉じる", null],
  ]);
}
function settingsForm(c, legacy) {
  const f = new ModalFormData().title("ゲーム設定");
  const sl = (label, min, max, step, def) => legacy ? f.slider(label, min, max, step, def) : f.slider(label, min, max, { valueStep: step, defaultValue: def });
  const tg = (label, def) => legacy ? f.toggle(label, def) : f.toggle(label, { defaultValue: def });
  sl("経験値の倍率（%）", 50, 500, 10, c.xp);
  sl("お金の倍率（%）", 50, 500, 10, c.gold);
  sl("装備ドロップ率（%）", 0, 500, 10, c.drop);
  sl("敵の強さ（%）", 0, 300, 10, c.enemy);
  sl("ワールドイベントの間隔（分）", 5, 60, 5, c.eventMin);
  tg("ワールドイベント", c.events);
  tg("右のランキング表示", c.sidebar);
  tg("敵のHPバー表示", c.hpbar);
  tg("ドロップを自動でインベントリへ", c.autoloot);
  tg("個人ボード（右側に一人ひとり別の情報）", c.personal);
  tg("軽量モード（エフェクト削減・表示の更新をゆっくりに）", c.lite);
  tg("バニラのモブを湧かせない・片付ける（NPCとアドオンのモンスターだけ）", c.noVanilla !== false);
  tg("バニラの体力・空腹・防御ゲージを消す（HPは画面下に表示・おなかは減らない）", c.hideHud !== false);
  tg("レベルをバニラの経験値バーに表示（エンチャント台・金床は使えなくなる）", c.xpSync !== false);
  return f;
}
async function adminSettings(p) {
  const c = cfg();
  let f;
  try { f = settingsForm(c, false); } catch (e) { f = settingsForm(c, true); }
  let r = await show(p, f);
  if (r === undefined) { try { r = await show(p, settingsForm(c, true)); } catch (e) {} }
  if (!r || r.canceled || !r.formValues) return adminMenu(p);
  const v = r.formValues;
  saveCfg({ ...c, xp: v[0], gold: v[1], drop: v[2], enemy: v[3], eventMin: v[4], events: !!v[5], sidebar: !!v[6], hpbar: !!v[7], autoloot: !!v[8], personal: !!v[9], lite: !!v[10], noVanilla: !!v[11], hideHud: !!v[12], xpSync: !!v[13] });
  applyDisplay();
  for (const pl of allPlayers()) { try { applyVanillaHud(pl, true); } catch (e) {} }
  nextEventTick = system.currentTick + cfg().eventMin * 1200;
  world.sendMessage("§7【管理者】ゲーム設定が変更されました");
  return adminMenu(p);
}

// =====================================================================
//  宝箱とミミック
// =====================================================================
const chests = new Map(); // id -> expireTick
function spawnChest(dim, loc, mimicChance, tier, life) {
  try {
    const e = spawnRpg(dim, T.CHEST, loc);
    e.setDynamicProperty("rpg:mimic", Math.random() < mimicChance);
    e.setDynamicProperty("rpg:tier", tier);
    e.nameTag = ["§f宝箱", "§9宝箱", "§5豪華な宝箱", "§6伝説の宝箱"][Math.max(0, Math.min(3, tier))];
    chests.set(e.id, system.currentTick + (life ?? 5 * 60 * 20));
    particle(dim, "minecraft:villager_happy", loc);
    return e;
  } catch (err) { return undefined; }
}
const chestCd = new Map();
function openChest(p, chest) {
  const now = system.currentTick;
  if ((chestCd.get(chest.id) ?? 0) > now) return;
  chestCd.set(chest.id, now + 40);
  const loc = { ...chest.location }, dim = chest.dimension;
  const mimic = chest.getDynamicProperty("rpg:mimic") === true;
  const tier = chest.getDynamicProperty("rpg:tier") ?? 0;
  chests.delete(chest.id);
  try { chest.remove(); } catch (e) {}
  if (mimic) {
    try {
      const m = spawnRpg(dim, T.MIMIC, loc);
      m.setDynamicProperty("rpg:lv", Math.min(99, get(p, "level", 1) + 2));
    } catch (e) {}
    showTitle(p, "§c§lミミックだ！", { subtitle: "§7宝箱は罠だった…", fadeInDuration: 3, stayDuration: 40, fadeOutDuration: 10 });
    sound(dim, "mob.zombie.woodbreak", loc);
    return;
  }
  const lv = get(p, "level", 1);
  const gold = Math.round((50 + Math.random() * 100) * (tier + 1) * (1 + lv / 20) * (cfg().gold / 100));
  addGold(p, gold);
  const got = [`${gold}G`];
  if (Math.random() < 0.5 + tier * 0.15) {
    const g = makeGear(Math.min(3, Math.max(tier, rollRarity(lv))), lv);
    give(p, g); got.push(g.nameTag);
  }
  const extraItems = [["rpg:mp_potion", "MP回復薬"], ["rpg:hp_potion", "HP回復薬"], ["minecraft:diamond", "ダイヤ"], ["minecraft:emerald", "エメラルド"], ["rpg:xp_elixir", "経験の秘薬"]];
  for (let i = 0; i < 1 + tier; i++) {
    const [id, name] = pick(extraItems);
    give(p, new ItemStack(id, 1)); got.push(name);
  }
  inc(p, "chests");
  for (let i = 0; i < 12; i++) particle(dim, "minecraft:villager_happy", { x: loc.x + Math.random() - 0.5, y: loc.y + Math.random(), z: loc.z + Math.random() - 0.5 });
  sound(dim, "random.chestopen", loc);
  sfx(p, "reward");
  p.sendMessage(`§6宝箱を開けた！ §f${got.join("、")}`);
  checkAch(p);
}
function chestTick() {
  const now = system.currentTick;
  for (const [id, exp] of [...chests]) {
    if (now < exp) continue;
    chests.delete(id);
    try { world.getEntity(id)?.remove(); } catch (e) {}
  }
}

// =====================================================================
//  チュートリアル
// =====================================================================
async function tutorialMenu(p) {
  const t = get(p, "tut");
  if (t >= TUTORIAL.length) return mainMenu(p);
  const lines = TUTORIAL.map((s, i) => `${i < t ? "§a■" : i === t ? "§e▶" : "§8□"} ${s.text}`);
  return menu(p, "§lチュートリアル",
    `§7この世界での遊び方を順番に覚えよう！ 1つ進むごとに30G、全部終わると特別なごほうびがもらえます。\n\n${lines.join("\n")}\n\n§7※ギルド受付がいない場合は、クリエイティブの「ギルド受付のスポーンエッグ」で置けます`,
    [["戻る", () => mainMenu(p)], ["§8チュートリアルを飛ばす", () => { set(p, "tut", TUTORIAL.length); p.sendMessage("§7チュートリアルを飛ばしました"); }]]);
}
function tutTick(p) {
  let t = get(p, "tut");
  if (t >= TUTORIAL.length) return;
  let advanced = false;
  while (t < TUTORIAL.length && TUTORIAL[t].done(p)) { t++; advanced = true; addGold(p, 30); }
  if (!advanced) return;
  set(p, "tut", t);
  sfx(p, "info");
  if (t >= TUTORIAL.length) {
    addGold(p, 300);
    give(p, new ItemStack("rpg:hp_potion", 3));
    give(p, new ItemStack("rpg:mp_potion", 3));
    showTitle(p, "§e§lチュートリアル完了！", { subtitle: "§f300G＋回復薬", fadeInDuration: 5, stayDuration: 60, fadeOutDuration: 10 });
    p.sendMessage("§e§lチュートリアル完了！ §r§fあとは自由に冒険しよう。デイリーやダンジョンもおすすめ！");
    checkAch(p);
  } else {
    p.sendMessage(`§e【チュートリアル ${t}/${TUTORIAL.length} クリア】 §f次：${TUTORIAL[t].text}`);
  }
}

// =====================================================================
//  個人倉庫・銀行
// =====================================================================
function loadStash(p) { try { return JSON.parse(p.getDynamicProperty("rpg:stash") ?? "[]"); } catch (e) { return []; } }
function saveStash(p, list) { p.setDynamicProperty("rpg:stash", JSON.stringify(list)); }
async function bankMenu(p) {
  const stash = loadStash(p);
  return menu(p, "§l倉庫・銀行",
    `§6所持金: ${getGold(p)}G   §e預金: ${get(p, "bank")}G\n§7銀行は毎日1%（最大500G/日）の利息がつきます。\n§f倉庫: ${stash.length}/${STASH_MAX}\n§7倉庫に預けた物は、どこのギルド受付からでも取り出せます。`,
    [
      ["お金を預ける", () => bankMove(p, true)],
      ["お金を引き出す", () => bankMove(p, false)],
      ["手に持っている物を倉庫に預ける", () => stashPut(p)],
      ["倉庫から取り出す", () => stashTake(p)],
      ["戻る", () => guildMenu(p)],
    ]);
}
async function bankMove(p, deposit) {
  const max = deposit ? getGold(p) : get(p, "bank");
  const r = await show(p, new ModalFormData().title(deposit ? "預ける" : "引き出す").textField(`金額（最大 ${max}G）`, "例: 500"));
  if (!r || r.canceled || !r.formValues) return bankMenu(p);
  const n = parseInt(String(r.formValues[0]));
  if (!(n > 0)) { p.sendMessage("§c金額が正しくありません"); return bankMenu(p); }
  if (deposit) {
    if (n > getGold(p)) { p.sendMessage("§cお金が足りません"); return bankMenu(p); }
    addGold(p, -n); set(p, "bank", get(p, "bank") + n);
  } else {
    if (n > get(p, "bank")) { p.sendMessage("§c預金が足りません"); return bankMenu(p); }
    set(p, "bank", get(p, "bank") - n); addGold(p, n);
  }
  sfx(p, "coin");
  return bankMenu(p);
}
function stashPut(p) {
  const stash = loadStash(p);
  if (stash.length >= STASH_MAX) { p.sendMessage("§c倉庫がいっぱいです"); return bankMenu(p); }
  const item = mainhand(p);
  if (!item) { p.sendMessage("§c預けたい物を手に持ってください"); return bankMenu(p); }
  if (lossyItem(item)) { p.sendMessage("§cこのアイテムは中身や種類の情報が消えてしまうため預けられません（チェストを使ってください）"); return bankMenu(p); }
  try { if (item.getComponent("minecraft:enchantable")?.getEnchantments().length) { p.sendMessage("§cエンチャント付きの物は預けられません（チェストを使ってください）"); return bankMenu(p); } } catch (e) {}
  try { if ((item.getComponent("minecraft:durability")?.damage ?? 0) > 0) { p.sendMessage("§c傷んでいる装備は預けられません"); return bankMenu(p); } } catch (e) {}
  p.getComponent("minecraft:equippable").setEquipment(EquipmentSlot.Mainhand, undefined);
  stash.push(serialize(item));
  saveStash(p, stash);
  p.sendMessage(`§a${itemLabel(item)} ×${item.amount} を倉庫に預けました`);
  return bankMenu(p);
}
async function stashTake(p) {
  const stash = loadStash(p);
  const items = stash.map((d, i) => [`${d.n ?? d.t.replace("minecraft:", "")} §r×${d.a}`, () => {
    const s2 = loadStash(p);
    const [it] = s2.splice(i, 1);
    if (!it) return stashTake(p);
    saveStash(p, s2);
    give(p, deserialize(it));
    sfx(p, "bag");
    return stashTake(p);
  }]);
  items.push(["戻る", () => bankMenu(p)]);
  return menu(p, "§l倉庫", stash.length ? "取り出す物を選んでください" : "§7倉庫は空です", items);
}

// =====================================================================
//  ユニーク武器
// =====================================================================
function makeUnique(id, lv) {
  const u = UNIQUE[id];
  const it = new ItemStack(id, 1);
  it.nameTag = u.name;
  const bonus = Math.floor(lv / 10);
  const lore = ["§6レア度: ユニーク"];
  for (const [k, v] of Object.entries(u.stats)) lore.push(`§a${k.toUpperCase()} +${v + bonus}`);
  if (u.cls) lore.push(`§e${CLASSES.find((c) => c.key === u.cls).name}専用`);
  lore.push(`§d${u.effect}`);
  lore.push(`§b右クリック: ${WSKILL[UNIQUE_SKILL[id]].name}`);
  lore.push("§7手に持つと効果発揮");
  it.setLore(lore);
  return it;
}
const uniqueCd = new Map();

// =====================================================================
//  ワープポイント（ワープの石碑）
// =====================================================================
let warpCache = null;
function loadWarps() {
  if (warpCache) return warpCache;
  try { warpCache = JSON.parse(world.getDynamicProperty("rpg:warps") ?? "{}"); } catch (e) { warpCache = {}; }
  return warpCache;
}
function saveWarps(w) { warpCache = w; world.setDynamicProperty("rpg:warps", JSON.stringify(w)); }
function warpsFound(p) { try { return JSON.parse(p.getDynamicProperty("rpg:warps_found") ?? "[]"); } catch (e) { return []; } }
const warpCd = new Map();
async function touchWarpStone(p, stone) {
  const ws = loadWarps();
  const w = ws[stone.id];
  if (!w) {
    if (!isAdmin(p)) { p.sendMessage("§7この石碑はまだ眠っている…（管理者が名前をつけると使えるようになります）"); return; }
    const r = await show(p, new ModalFormData().title("ワープ地点の名前").textField("この石碑の名前（12文字まで）", "例: はじまりの遺跡"));
    if (!r || r.canceled || !r.formValues) return;
    const name = String(r.formValues[0]).replace(/§./g, "").trim().slice(0, 12);
    if (!name) return;
    ws[stone.id] = { name, dim: stone.dimension.id, x: stone.location.x, y: stone.location.y, z: stone.location.z };
    saveWarps(ws);
    stone.nameTag = `§b${name}`;
    world.sendMessage(`§b新しいワープ地点「${name}」が目覚めた！ §7石碑を調べると登録できます`);
    return touchWarpStone(p, stone);
  }
  const found = warpsFound(p);
  if (!found.includes(stone.id)) {
    found.push(stone.id);
    p.setDynamicProperty("rpg:warps_found", JSON.stringify(found));
    showTitle(p, "§b§lワープ地点を登録", { subtitle: `§f「${w.name}」`, fadeInDuration: 5, stayDuration: 40, fadeOutDuration: 10 });
    sfx(p, "discover");
    checkAch(p);
  }
  return warpMenu(p, true);
}
async function warpMenu(p, atStone = false) {
  const ws = loadWarps();
  const found = warpsFound(p).filter((id) => ws[id]);
  const items = found.map((id) => [`§b${ws[id].name}\n§8${ws[id].dim.replace("minecraft:", "")} X${Math.floor(ws[id].x)} Z${Math.floor(ws[id].z)}`, () => doWarp(p, ws[id], atStone)]);
  items.push(["§eスポーン地点", () => homeConfirm(p)]);
  items.push(["閉じる", null]);
  return menu(p, "§lワープ",
    `${atStone ? "§a石碑からのワープは無料です。" : `§7メニューからのワープは${WARP_COST}Gかかります（石碑からなら無料）。`}\n§7登録したワープ地点: ${found.length}\n§7※各地の「ワープの石碑」を調べると登録できます`, items);
}
function doWarp(p, w, free) {
  const now = system.currentTick;
  if ((warpCd.get(p.id) ?? 0) > now) { p.sendMessage(`§cあと${Math.ceil((warpCd.get(p.id) - now) / 20)}秒でワープできます`); return; }
  if (!free) { if (getGold(p) < WARP_COST) { p.sendMessage("§cお金が足りません"); return; } addGold(p, -WARP_COST); }
  warpCd.set(p.id, now + 30 * 20);
  try {
    particle(p.dimension, "minecraft:portal_reverse_particle", p.location);
    p.teleport({ x: w.x + 1.5, y: w.y + 0.1, z: w.z + 0.5 }, { dimension: world.getDimension(w.dim) });
    sfx(p, "warp");
    notify(p, `§b「${w.name}」にワープした！`);
  } catch (e) { p.sendMessage("§cワープできませんでした"); }
}

// =====================================================================
//  シーズンランキング（毎月）
// =====================================================================
function monthKey() { const d = jstNow(); return d.getUTCFullYear() * 100 + d.getUTCMonth() + 1; }
function ensureSeason(p) {
  const mk = monthKey();
  if (get(p, "s_month") !== mk) { set(p, "s_month", mk); set(p, "s_kills", 0); set(p, "s_xp", 0); set(p, "s_pvpw", 0); }
}
function loadSeason() { try { return JSON.parse(world.getDynamicProperty("rpg:season") ?? "null") ?? { month: monthKey(), rows: {} }; } catch (e) { return { month: monthKey(), rows: {} }; } }
function seasonTick() {
  let S = loadSeason();
  const mk = monthKey();
  if (S.month !== mk) {
    // 月が変わった：上位3人に報酬を予約
    const pay = (() => { try { return JSON.parse(world.getDynamicProperty("rpg:season_pay") ?? "{}"); } catch (e) { return {}; } })();
    const cats = [["k", "月間討伐王", "討伐数"], ["x", "月間経験王", "獲得経験値"], ["w", "月間PvP王", "PvP勝利数"]];
    const msgs = [];
    for (const [key, title, label] of cats) {
      const top = Object.entries(S.rows).filter(([, r]) => (r[key] ?? 0) > 0).sort((a, b) => b[1][key] - a[1][key]).slice(0, 3);
      top.forEach(([id, r], i) => {
        (pay[id] ??= []).push([[3000, 1500, 800][i], i === 0 ? title : null]);
        msgs.push(`${label}${i + 1}位 ${r.n}`);
      });
    }
    world.setDynamicProperty("rpg:season_pay", JSON.stringify(pay));
    if (msgs.length) world.sendMessage(`§6§l【シーズン終了】§r§6 ${S.month % 100}月の結果：${msgs.join("、")}`);
    S = { month: mk, rows: {} };
  }
  for (const p of allPlayers()) {
    ensureSeason(p);
    S.rows[p.id] = { n: p.name, k: get(p, "s_kills"), x: get(p, "s_xp"), w: get(p, "s_pvpw") };
    claimSeason(p);
  }
  world.setDynamicProperty("rpg:season", JSON.stringify(S));
}
function claimSeason(p) {
  let pay;
  try { pay = JSON.parse(world.getDynamicProperty("rpg:season_pay") ?? "{}"); } catch (e) { return; }
  const list = pay[p.id];
  if (!list?.length) return;
  delete pay[p.id];
  world.setDynamicProperty("rpg:season_pay", JSON.stringify(pay));
  for (const [gold, title] of list) {
    addGold(p, gold);
    if (title) {
      const xt = extraTitles(p);
      if (!xt.includes(title)) { xt.push(title); p.setDynamicProperty("rpg:xtitles", JSON.stringify(xt)); }
    }
    p.sendMessage(`§6【シーズン報酬】先月のランキング上位入賞！ +${gold}G${title ? ` 称号[${title}]` : ""}`);
  }
  set(p, "f_season", 1);
  sfx(p, "achieve");
  checkAch(p);
}
function extraTitles(p) { try { return JSON.parse(p.getDynamicProperty("rpg:xtitles") ?? "[]"); } catch (e) { return []; } }
async function seasonMenu(p) {
  const S = loadSeason();
  const d = jstNow();
  const daysLeft = Math.ceil((Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) - d.getTime()) / 86400000);
  const rows = Object.values(S.rows);
  const top = (key) => rows.filter((r) => (r[key] ?? 0) > 0).sort((a, b) => b[key] - a[key]).slice(0, 5).map((r, i) => `  §e${i + 1}位 §f${r.n} §7${r[key]}`).join("\n") || "  §7まだ記録がありません";
  ensureSeason(p);
  return menu(p, `§l${S.month % 100}月のシーズンランキング`,
    `§7残り${daysLeft}日。月末の上位3人に報酬（1位は限定称号）！\n§fあなた：討伐${get(p, "s_kills")} ／ 経験値${get(p, "s_xp")} ／ PvP勝利${get(p, "s_pvpw")}\n\n§c【討伐数】\n${top("k")}\n§b【獲得経験値】\n${top("x")}\n§6【PvP勝利数】\n${top("w")}`,
    [["戻る", () => mainMenu(p)]]);
}

// =====================================================================
//  村人NPC（宿屋・占い師・困っている村人）
// =====================================================================
function rested(p) { return (get(p, "rested_until") ?? 0) > Date.now(); }
function fortune(p) { return get(p, "fortune_day", -1) === dayNum() ? FORTUNES[get(p, "fortune_idx")]?.[2] ?? {} : {}; }
function personalXpMult(p) { return (rested(p) ? 1.1 : 1) * (fortune(p).xp ?? 1) * (1 + 0.1 * fxOf(p, "知恵")); }
function personalGoldMult(p) { return (fortune(p).gold ?? 1) * (1 + 0.1 * fxOf(p, "金運")) * thiefGoldMult(p); }
function thiefGoldMult(p) { return clsKey(p) === "thief" ? (isAdv(p) ? (advPath(p) === 2 ? 1.4 : 1.25) : 1.15) : 1; }
function personalDropMult(p) { return (fortune(p).drop ?? 1) * (1 + 0.15 * fxOf(p, "幸運")); }
async function innMenu(p) {
  return menu(p, "§l宿屋", `§fいらっしゃい！ ひと晩泊まっていくかい？\n§6料金: ${INN_COST}G（所持 ${getGold(p)}G）\n\n§7・HPとMPが全回復\n・悪い効果が消える\n・15分間「よく休んだ」状態（経験値+10%）${rested(p) ? "\n\n§a今は「よく休んだ」状態です" : ""}`, [
    ["§a泊まる", () => {
      if (getGold(p) < INN_COST) return p.sendMessage("§cお金が足りません");
      addGold(p, -INN_COST);
      const hp = p.getComponent("minecraft:health"); hp?.setCurrentValue(hp.effectiveMax);
      set(p, "mp", maxMp(p));
      for (const bad of ["poison", "wither", "slowness", "weakness", "blindness", "hunger", "nausea"]) { try { p.removeEffect(bad); } catch (e) {} }
      set(p, "rested_until", Date.now() + 15 * 60 * 1000);
      showTitle(p, "§e§lおはよう！", { subtitle: "§fぐっすり休んだ（15分間 経験値+10%）", fadeInDuration: 10, stayDuration: 40, fadeOutDuration: 10 });
      sfx(p, "rest");
    }],
    ["やめておく", null],
  ]);
}
async function fortuneMenu(p) {
  if (get(p, "fortune_day", -1) === dayNum()) {
    const f = FORTUNES[get(p, "fortune_idx")];
    return menu(p, "§l占い師", `§fあなたの今日の運勢は… §d§l${f[0]}§r\n§7${f[1]}\n\n§7また明日いらっしゃい。`, [["閉じる", null]]);
  }
  return menu(p, "§l占い師", `§fふふ…あなたの今日の運勢を占ってあげましょう。\n§6料金: ${FORTUNE_COST}G\n§7結果によって、今日一日いいことがあるかも（1日1回）`, [
    ["§d占ってもらう", () => {
      if (getGold(p) < FORTUNE_COST) return p.sendMessage("§cお金が足りません");
      addGold(p, -FORTUNE_COST);
      const w = [15, 20, 20, 25, 12, 8];
      let r = Math.random() * 100, idx = 0;
      for (let i = 0; i < w.length; i++) { r -= w[i]; if (r < 0) { idx = i; break; } }
      set(p, "fortune_day", dayNum()); set(p, "fortune_idx", idx);
      const f = FORTUNES[idx];
      if (f[2].bonus) addGold(p, f[2].bonus);
      showTitle(p, `§d§l${f[0]}`, { subtitle: `§f${f[1]}`, fadeInDuration: 10, stayDuration: 60, fadeOutDuration: 10 });
      p.playSound(idx <= 1 ? "random.levelup" : "random.orb");
    }],
    ["やめておく", null],
  ]);
}
async function villagerQuestMenu(p) {
  let qi = get(p, "sq_idx", -1);
  if (qi < 0 || !SUBQUESTS[qi]) { qi = Math.floor(Math.random() * SUBQUESTS.length); set(p, "sq_idx", qi); }
  const q = SUBQUESTS[qi], have = countItem(p, q.id);
  return menu(p, "§l困っている旅人", `§fあの…お願いがあるんです。\n§e${q.name}を${q.n}個§f、持ってきてもらえませんか？\n\n§f持っている数: ${have >= q.n ? "§a" : "§c"}${have}/${q.n}\n§6お礼: ${q.gold}G＋${q.xp}XP\n§7これまでに聞いたお願い: ${get(p, "sq_done")}回`, [
    [have >= q.n ? "§a渡す" : "§8渡す（数が足りません）", () => {
      if (!removeItem(p, q.id, q.n)) return p.sendMessage(`§c${q.name}が足りません`);
      addGold(p, q.gold);
      inc(p, "sq_done");
      set(p, "sq_idx", -1);
      p.sendMessage(`§aありがとう！助かりました！ §6+${q.gold}G §b+${q.xp}XP`);
      sfx(p, "info");
      addXp(p, q.xp);
      checkAch(p);
    }],
    ["別のお願いを聞く", () => { set(p, "sq_idx", -1); return villagerQuestMenu(p); }],
    ["閉じる", null],
  ]);
}

// =====================================================================
//  マップ作成：拠点「始まりの遺跡」
//   管理者のいる場所を中心に、数秒〜数十秒かけて少しずつ建てます
// =====================================================================
const VILLAGE_R = 52;     // まわりの草地まで含めた半径
const VILLAGE_IN = 38;    // 遺跡（外壁の内側）の半径
const HUB_BOX = 54;       // 遺跡全体を囲む四角い箱（中心から壁の内側まで）
const HUB_H = 22;         // 箱の天井の高さ
// 遺跡の箱の中か（四角い範囲）
function inHub(dimId, loc, pad = 0) {
  const v = loadVillageCached();
  if (!v || dimId !== v.dim) return false;
  return Math.abs(loc.x - (v.x + 0.5)) <= HUB_BOX + 1 + pad && Math.abs(loc.z - (v.z + 0.5)) <= HUB_BOX + 1 + pad && loc.y >= v.y - 6 && loc.y <= v.y + HUB_H + 2;
}
// バージョンでIDが違うブロックは、存在するIDを1回だけ調べて覚えておく
const idCache = new Map();
function resolveId(ids) {
  const list = Array.isArray(ids) ? ids : [ids];
  const key = list.join("|");
  if (idCache.has(key)) return idCache.get(key);
  let found = list[0];
  try { found = list.find((id) => MC.BlockTypes?.get(id)) ?? list[0]; } catch (e) {}
  idCache.set(key, found);
  return found;
}
let placeMiss = 0; // 読み込まれていなくて置けなかったブロックの数
function place(dim, x, y, z, ids) {
  let b;
  try { b = dim.getBlock({ x, y, z }); } catch (e) { placeMiss++; return false; }
  if (!b) { placeMiss++; return false; }
  try { b.setType(resolveId(ids)); return true; } catch (e) { return false; }
}
const BK = {
  grass: "minecraft:grass_block", dirt: "minecraft:dirt", air: "minecraft:air", water: "minecraft:water",
  path: ["minecraft:dirt_path", "minecraft:grass_path"],
  plaza: ["minecraft:polished_andesite", "minecraft:stone"],
  brick: ["minecraft:stone_bricks", "minecraft:stonebrick"],
  cobble: "minecraft:cobblestone",
  oakPlank: ["minecraft:oak_planks", "minecraft:planks"],
  sprucePlank: ["minecraft:spruce_planks", "minecraft:planks"],
  darkPlank: ["minecraft:dark_oak_planks", "minecraft:planks"],
  log: ["minecraft:oak_log", "minecraft:log"],
  leaves: ["minecraft:oak_leaves", "minecraft:leaves"],
  fence: ["minecraft:oak_fence", "minecraft:fence"],
  glass: "minecraft:glass_pane",
  lantern: ["minecraft:lantern", "minecraft:glowstone"],
  glow: "minecraft:glowstone", seaLantern: "minecraft:sea_lantern",
  purple: ["minecraft:purple_wool", "minecraft:wool"],
  redCarpet: ["minecraft:red_carpet", "minecraft:carpet"],
  shortGrass: ["minecraft:short_grass", "minecraft:tallgrass"],
  flowers: [["minecraft:dandelion", "minecraft:yellow_flower"], ["minecraft:poppy", "minecraft:red_flower"], ["minecraft:cornflower"], ["minecraft:oxeye_daisy"], ["minecraft:azure_bluet"], ["minecraft:allium"]],
};
let building = false;
function loadVillage() { try { return JSON.parse(world.getDynamicProperty("rpg:village") ?? "null"); } catch (e) { return null; } }
// 向きなどの状態つきブロックを置く（バージョンで状態の名前が違うので、候補を順に試す）
function placePerm(dim, x, y, z, ids, statesList) {
  let b;
  try { b = dim.getBlock({ x, y, z }); } catch (e) { return false; }
  if (!b) return false;
  for (const id of ids) {
    for (const st of statesList) {
      try { b.setPermutation(BlockPermutation.resolve(id, st)); return true; } catch (e) {}
    }
  }
  return false;
}
const DIR_NAME = { N: "north", S: "south", E: "east", W: "west" };
const SIGN_DIR = { S: 0, W: 4, N: 8, E: 12 };
// ベッド（足側の位置と、頭が向く方角）
function placeBed(dim, x, y, z, side) {
  const off = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] }[side];
  const mk = (head) => [
    { "minecraft:cardinal_direction": DIR_NAME[side], head_piece_bit: head, occupied_bit: false },
    { direction: { S: 0, W: 1, N: 2, E: 3 }[side], head_piece_bit: head, occupied_bit: false },
  ];
  if (placePerm(dim, x, y, z, ["minecraft:bed"], mk(false))) placePerm(dim, x + off[0], y, z + off[1], ["minecraft:bed"], mk(true));
}
const signQueue = [];
function placeSign(dim, x, y, z, face, text) {
  if (placePerm(dim, x, y, z, ["minecraft:standing_sign", "minecraft:oak_standing_sign"], [{ ground_sign_direction: SIGN_DIR[face] }, {}])) signQueue.push([dim, x, y, z, text]);
}
// 葉っぱ（自然に消えないように persistent をつける）
function placeLeaves(dim, x, y, z) {
  if (!placePerm(dim, x, y, z, ["minecraft:oak_leaves", "minecraft:leaves"], [{ persistent_bit: true }, { persistent_bit: true, old_leaf_type: "oak" }])) place(dim, x, y, z, BK.leaves);
}
// 八角形の村の境界（柵の位置）
function inOct(dx, dz, a) { return Math.abs(dx) <= a && Math.abs(dz) <= a && Math.abs(dx) + Math.abs(dz) <= Math.round(a * 1.4); }
function onOctEdge(dx, dz, a) {
  if (!inOct(dx, dz, a)) return false;
  return !inOct(dx + 1, dz, a) || !inOct(dx - 1, dz, a) || !inOct(dx, dz + 1, a) || !inOct(dx, dz - 1, a);
}

function startBuildVillage(p, rebuild = false) {
  if (building) return p.sendMessage("§c今は建設中です。終わるまで待ってください");
  const old = loadVillageCached();
  let c;
  if (rebuild && old) {
    c = { x: old.x, y: old.y, z: old.z };
    if (p.dimension.id !== old.dim) return p.sendMessage("§c遺跡のあるディメンションで実行してください");
    if (Math.hypot(p.location.x - old.x, p.location.z - old.z) > 60) return p.sendMessage("§c遺跡の近く（60ブロック以内）で実行してください");
  } else {
    if (p.dimension.id !== "minecraft:overworld") return p.sendMessage("§c始まりの遺跡はオーバーワールドにだけ建てられます");
    c = { x: Math.floor(p.location.x), y: Math.floor(p.location.y), z: Math.floor(p.location.z) };
  }
  building = true;
  world.sendMessage(`§6§l【建設開始】§r§6 ${p.name} が「始まりの遺跡」の${rebuild ? "建て直し" : "建設"}を始めました！ §7（1分ほどかかります。終わるまで中心付近にいてください）`);
  runBuildJob(buildVillage(p.dimension, c));
}
// 建設する範囲を一時的に読み込ませる（tickingarea）。読み込まれるまで最大15秒待つ
function* loadArea(dim, c, x0, z0, x1, z1, name) {
  try { dim.runCommand(`tickingarea remove ${name}`); } catch (e) {}
  try { dim.runCommand(`tickingarea add ${c.x + x0} ${c.y} ${c.z + z0} ${c.x + x1} ${c.y} ${c.z + z1} ${name}`); } catch (e) {}
  const pts = [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [0, 0], [x0, 0], [x1, 0], [0, z0], [0, z1]];
  const ok = () => pts.every(([dx, dz]) => { try { return !!dim.getBlock({ x: c.x + dx, y: c.y, z: c.z + dz }); } catch (e) { return false; } });
  const until = system.currentTick + 300;
  while (!ok() && system.currentTick < until) yield;
  return ok();
}
function unloadArea(dim, name) { try { dim.runCommand(`tickingarea remove ${name}`); } catch (e) {} }
function runBuildJob(gen) {
  if (typeof system.runJob === "function") system.runJob(gen);
  else {
    const id = system.runInterval(() => { for (let i = 0; i < 40; i++) if (gen.next().done) { system.clearRun(id); return; } }, 1);
  }
}
// NPC・看板・ラベルだけを置き直す（建物はそのまま）
function respawnVillagePeople(p) {
  const v = loadVillageCached();
  if (!v) return p.sendMessage("§c始まりの遺跡がまだありません");
  const dim = world.getDimension(v.dim);
  spawnVillagePeople(dim, v, villageLayout(v));
  p.sendMessage("§aNPC・ラベル・看板の文字を置き直しました");
}

// 建物の配置（中心からの相対座標）
function villageLayout(c) {
  return {
    buildings: [
      { key: "guild", ox: 6, oz: -19, w: 13, d: 9, floors: 2, door: "S", pal: 0, label: "§e§l冒険者ギルド", sign: "§l冒険者ギルド\n§rクエスト・取引所\n強化・ショップ", npc: [T.NPC, 6, 3, "§eギルド受付"] },
      { key: "inn", ox: -18, oz: -19, w: 11, d: 9, floors: 2, door: "S", pal: 1, label: "§6§l宿屋「遺跡の灯」", sign: "§l宿屋\n§rひと晩 30G\nHP・MP全回復", npc: [T.INN, 5, 3, "§e宿屋の主人"] },
      { key: "fortune", ox: -14, oz: 8, w: 7, d: 7, floors: 1, door: "N", pal: 2, label: "§d§l占いの館", sign: "§l占いの館\n§r今日の運勢\n1回 20G", npc: [T.FORTUNE, 3, 2, "§d占い師"] },
      { key: "smith", ox: -28, oz: 4, w: 9, d: 7, floors: 1, door: "N", pal: 3, label: "§7§l鍛冶場", sign: "§l鍛冶場\n§r装備の強化は\nギルド受付で" },
      { key: "house1", ox: 6, oz: 9, w: 7, d: 7, floors: 1, door: "N", pal: 4 },
      { key: "house2", ox: 16, oz: 10, w: 9, d: 7, floors: 2, door: "N", pal: 1 },
      { key: "house3", ox: 27, oz: 7, w: 7, d: 9, floors: 1, door: "N", pal: 0 },
      { key: "house4", ox: 23, oz: -15, w: 7, d: 7, floors: 1, door: "S", pal: 2 },
    ],
    stalls: [[12, 3], [17, 3], [22, 3], [12, -5], [17, -5], [22, -5]],
  };
}
// 遺跡のNPCがいなくなっていたら、30秒ごとに自動で元の場所に戻す
function villageGuardTick() {
  const v = loadVillageCached();
  if (!v || building) return;
  let dim;
  try { dim = world.getDimension(v.dim); } catch (e) { return; }
  if (!dim.getPlayers({ location: { x: v.x, y: v.y, z: v.z }, maxDistance: 80 }).length) return; // 近くに誰もいなければ何もしない
  const L = villageLayout(v);
  const need = L.buildings.filter((b) => b.npc).map((b) => [b.npc[0], v.x + b.ox + b.npc[1] + 0.5, v.z + b.oz + b.npc[2] + 0.5, b.npc[3]]);
  need.push([T.VQUEST, v.x - 5.5, v.z + 6.5, "§a困っている旅人"]);
  for (const [type, x, z, name] of need) {
    try {
      if (dim.getEntities({ type, location: { x: v.x, y: v.y, z: v.z }, maxDistance: VILLAGE_R }).length) continue;
      const e = spawnRpg(dim, type, { x, y: v.y, z });
      e.nameTag = name;
      particle(dim, "minecraft:villager_happy", e.location);
    } catch (e) {}
  }
}
function spawnVillagePeople(dim, c, L) {
  const Y = c.y;
  // 古いNPC・ラベルを片付ける
  for (const t of [T.NPC, T.INN, T.FORTUNE, T.VQUEST, T.WARP, "rpg:label"]) {
    try { for (const e of dim.getEntities({ type: t, location: { x: c.x, y: Y, z: c.z }, maxDistance: VILLAGE_R + 4 })) e.remove(); } catch (e) {}
  }
  const ws0 = loadWarps();
  for (const [id, w] of Object.entries(ws0)) if (w.dim === dim.id && Math.hypot(w.x - c.x, w.z - c.z) <= VILLAGE_R + 4) delete ws0[id];
  saveWarps(ws0);
  const spawn = (type, x, y, z, name) => {
    try { const e = spawnRpg(dim, type, { x, y, z }); if (name) e.nameTag = name; return e; } catch (err) { return undefined; }
  };
  for (const b of L.buildings) {
    const x0 = c.x + b.ox, z0 = c.z + b.oz;
    if (b.npc) spawn(b.npc[0], x0 + b.npc[1] + 0.5, Y, z0 + b.npc[2] + 0.5, b.npc[3]);
    if (b.label) {
      const mx = Math.floor(b.w / 2), dz = b.door === "S" ? b.d + 1 : -1;
      spawn("rpg:label", x0 + mx + 0.5, Y + 3.2, z0 + dz + 0.5, b.label);
    }
  }
  spawn(T.VQUEST, c.x - 5.5, Y, c.z + 6.5, "§a困っている旅人");
  spawn("rpg:label", c.x + 0.5, Y + 4.5, c.z + 0.5, "§6§l― 始まりの遺跡 ―");
  spawn("rpg:label", c.x + 0.5, Y + 3.6, c.z + 0.5, "§d§lダンジョンへのポータル §r§7（中央に立つ）");
  spawn("rpg:label", c.x + ARENA_OFF.x + 0.5, Y + 3.5, c.z + ARENA_OFF.z + 0.5, "§c§lPvPアリーナ");
  for (const a of Object.values(LIFE_AREAS)) spawn("rpg:label", c.x + a.lx + 0.5, Y + a.ly, c.z + a.lz + 0.5, a.label);
  const st = spawn(T.WARP, c.x + 6.5, Y, c.z + 6.5, "§b始まりの遺跡");
  if (st) {
    const ws = loadWarps();
    ws[st.id] = { name: "始まりの遺跡", dim: dim.id, x: st.location.x, y: st.location.y, z: st.location.z };
    saveWarps(ws);
  }
  // 看板の文字（少し時間をおいて何度か書き込む）
  for (const t of [5, 40, 100]) system.runTimeout(() => writeSigns(true), t);
}
const signMemo = [];
function writeSigns(keep) {
  const list = keep ? signMemo : signQueue;
  for (const [dim, x, y, z, text] of list) {
    try {
      const s = dim.getBlock({ x, y, z })?.getComponent("minecraft:sign");
      if (!s) continue;
      let ok = false;
      for (const fn of [() => s.setText(text), () => s.setText(text, "Front"), () => s.setText({ rawtext: [{ text }] })]) { try { fn(); ok = true; break; } catch (e) {} }
      if (ok) { try { s.setText(text, "Back"); } catch (e) {} try { s.setWaxed(true); } catch (e) {} }
    } catch (e) {}
  }
}

// 遺跡の材料（崩れた石レンガ・苔・ひび割れ）
const RUIN = {
  wall: [BK.brick, BK.brick, ["minecraft:mossy_stone_bricks", "minecraft:stonebrick"], ["minecraft:cracked_stone_bricks", "minecraft:stonebrick"], BK.cobble, "minecraft:mossy_cobblestone"],
  floor: [BK.brick, ["minecraft:mossy_stone_bricks", "minecraft:stonebrick"], ["minecraft:cracked_stone_bricks", "minecraft:stonebrick"], "minecraft:andesite", BK.plaza, "minecraft:mossy_cobblestone"],
  pave: ["minecraft:gravel", BK.cobble, "minecraft:mossy_cobblestone", ["minecraft:coarse_dirt", "minecraft:dirt"], BK.path, BK.path],
  pillar: ["minecraft:chiseled_stone_bricks", "minecraft:stonebrick"],
  slab: ["minecraft:stone_brick_slab", "minecraft:smooth_stone_slab", "minecraft:stone_block_slab"],
  moss: ["minecraft:moss_carpet", "minecraft:carpet"],
  web: ["minecraft:web", "minecraft:cobweb"],
  dark: ["minecraft:polished_blackstone_bricks", "minecraft:stone_bricks", "minecraft:stonebrick"],
  cry: ["minecraft:crying_obsidian", "minecraft:obsidian"],
  soul: ["minecraft:soul_lantern", "minecraft:lantern", "minecraft:glowstone"],
};
// v2.16 おしゃれな遺跡のパレット（凝灰岩・深層岩・ブラックストーン＋桜・ツツジ・アメジスト）
const RUIN2 = {
  teal: ["minecraft:dark_prismarine", "minecraft:prismarine_bricks", "minecraft:stone_bricks"],
  teal2: ["minecraft:prismarine_bricks", "minecraft:prismarine", "minecraft:stone_bricks"],
  caveVine: ["minecraft:cave_vines", "minecraft:hanging_roots"],
  caveBerry: ["minecraft:cave_vines_body_with_berries", "minecraft:cave_vines", "minecraft:hanging_roots"],
  caveTip: ["minecraft:cave_vines_head_with_berries", "minecraft:cave_vines", "minecraft:hanging_roots"],
  spire: ["minecraft:lightning_rod", "minecraft:end_rod", "minecraft:cobblestone_wall"],
  under: ["minecraft:tuff", "minecraft:stone"],
  ceilLight: ["minecraft:pearlescent_froglight", "minecraft:shroomlight", "minecraft:glowstone"],
  chain: ["minecraft:iron_chain", "minecraft:chain"],
  base: ["minecraft:tuff_bricks", "minecraft:stone_bricks", "minecraft:stonebrick"],
  polTuff: ["minecraft:polished_tuff", "minecraft:polished_andesite", "minecraft:stone"],
  chTuff: ["minecraft:chiseled_tuff_bricks", "minecraft:chiseled_stone_bricks", "minecraft:stonebrick"],
  deep: ["minecraft:polished_deepslate", "minecraft:polished_andesite"],
  deepTile: ["minecraft:deepslate_tiles", "minecraft:stone_bricks", "minecraft:stonebrick"],
  bsPol: ["minecraft:polished_blackstone", "minecraft:blackstone", "minecraft:obsidian"],
  bsChis: ["minecraft:chiseled_polished_blackstone", "minecraft:polished_blackstone", "minecraft:obsidian"],
  bsSlab: ["minecraft:polished_blackstone_brick_slab", "minecraft:stone_brick_slab", "minecraft:stone_block_slab"],
  tileSlab: ["minecraft:deepslate_tile_slab", "minecraft:stone_brick_slab", "minecraft:stone_block_slab"],
  amethyst: ["minecraft:amethyst_block", "minecraft:purpur_block"],
  petals: ["minecraft:pink_petals", "minecraft:short_grass", "minecraft:tallgrass"],
  roots: ["minecraft:hanging_roots", "minecraft:air"],
  blossom: ["minecraft:spore_blossom", "minecraft:hanging_roots", "minecraft:air"],
  bush: ["minecraft:flowering_azalea", "minecraft:azalea", "minecraft:oak_leaves"],
};
// 壁のブロック：下ほど重く（凝灰岩・深層岩）、上ほど苔とひびが増えるグラデーション
function ruinWallBlock(r, y) {
  const t = r();
  if (y <= 0) return t < 0.6 ? RUIN2.base : t < 0.85 ? RUIN2.deepTile : BK.brick;
  if (y <= 2) return t < 0.5 ? BK.brick : t < 0.7 ? RUIN2.base : t < 0.88 ? ["minecraft:mossy_stone_bricks", "minecraft:stonebrick"] : ["minecraft:cracked_stone_bricks", "minecraft:stonebrick"];
  return t < 0.35 ? BK.brick : t < 0.7 ? ["minecraft:mossy_stone_bricks", "minecraft:stonebrick"] : ["minecraft:cracked_stone_bricks", "minecraft:stonebrick"];
}
// PvPアリーナ（遺跡の西側。中心からの相対座標）
// 遺跡の床
function ruinFloorBlock(dx, dz, rnd) {
  // 天井の梁と同じ9マスの格子：線は深層岩タイル、マスの縁は磨いた凝灰岩、中は凝灰岩レンガ、真ん中に模様入りの石
  const u = (((dx + HUB_BOX + 1) % 9) + 9) % 9, v = (((dz + HUB_BOX + 1) % 9) + 9) % 9;
  const line = u === 0 || v === 0;
  const h = ((Math.floor(dx / 6) * 73856093) ^ (Math.floor(dz / 6) * 19349663)) >>> 0;
  if (!line && h % 100 < 12 && rnd() < 0.7) return "minecraft:moss_block"; // ところどころ苔むす
  if (line) return rnd() < 0.1 ? ["minecraft:cracked_deepslate_tiles", "minecraft:deepslate_tiles", "minecraft:stone_bricks"] : ["minecraft:deepslate_tiles", "minecraft:stone_bricks", "minecraft:stonebrick"];
  if (rnd() < 0.1) return rnd() < 0.5 ? ["minecraft:mossy_stone_bricks", "minecraft:stonebrick"] : ["minecraft:cracked_stone_bricks", "minecraft:stonebrick"];
  if ((u === 4 || u === 5) && (v === 4 || v === 5)) return ["minecraft:chiseled_tuff_bricks", "minecraft:chiseled_stone_bricks", "minecraft:stonebrick"];
  if (u === 1 || u === 8 || v === 1 || v === 8) return ["minecraft:polished_tuff", "minecraft:polished_andesite", "minecraft:stone"];
  return ["minecraft:tuff_bricks", "minecraft:stone_bricks", "minecraft:stonebrick"];
}
const ARENA_OFF = { x: -26, z: -11, rx: 7, rz: 5 };
function* buildVillage(dim, c) {
  const Y = c.y, R = VILLAGE_R, A = VILLAGE_IN;
  const rnd = seeded(c.x * 73856093 ^ c.z * 19349663);
  const rp = (arr) => arr[Math.floor(rnd() * arr.length)];
  const say = (t) => { for (const pl of dim.getPlayers({ location: c, maxDistance: 160 })) notify(pl, `§6建設中… ${t}`, 60); };
  const onRoad = (x, z) => Math.abs(x) <= 1 || Math.abs(z) <= 1;
  const L = villageLayout(c);
  signMemo.length = 0;
  let n = 0;
  const tick = () => (++n % 50 === 0);
  const P = (dx, dy, dz, id) => place(dim, c.x + dx, Y + dy, c.z + dz, id);
  const sign = (x, y, z, face, text) => { placeSign(dim, x, y, z, face, text); signMemo.push([dim, x, y, z, text]); };
  const stage = function* (name, fn) {
    say(name);
    try { yield* fn(); } catch (e) { for (const pl of dim.getPlayers({ location: c, maxDistance: 160 })) if (isAdmin(pl)) pl.sendMessage(`§c[建設] ${name} でエラー: ${e}`); }
  };
  // 状態つきブロック（失敗したら普通のブロックで代用）
  const PP = (dx, dy, dz, ids, states, fb) => placePerm(dim, c.x + dx, Y + dy, c.z + dz, ids, states) || (fb ? P(dx, dy, dz, fb) : false);
  const hang = (dx, dy, dz, soul = false) => PP(dx, dy, dz, [soul ? "minecraft:soul_lantern" : "minecraft:lantern"], [{ hanging: true }, { hanging_bit: true }], soul ? RUIN.soul : BK.lantern);
  const leaf = (dx, dy, dz, kind = "azalea") => {
    const ids = kind === "cherry" ? ["minecraft:cherry_leaves"] : rnd() < 0.5 ? ["minecraft:azalea_leaves_flowered"] : ["minecraft:azalea_leaves"];
    if (!PP(dx, dy, dz, ids, [{ persistent_bit: true }])) placeLeaves(dim, c.x + dx, Y + dy, c.z + dz);
  };
  const beam = (dx, dy, dz, axis) => PP(dx, dy, dz, ["minecraft:stripped_dark_oak_log", "minecraft:dark_oak_log"], [{ pillar_axis: axis }], ["minecraft:dark_oak_log", "minecraft:log2", "minecraft:log"]);
  const stair = (dx, dy, dz, ids, dir, up = false) => PP(dx, dy, dz, ids, [{ weirdo_direction: dir, upside_down_bit: up }], RUIN.slab);
  const lampPost = (dx, dz, h = 3) => { P(dx, 0, dz, RUIN2.chTuff); for (let y = 1; y < h; y++) P(dx, y, dz, RUIN2.polTuff); P(dx, h, dz, BK.lantern); };
  // 崩れた柱（高さはばらばら）
  const brokenPillar = (dx, dz, gy, hmax) => {
    const h = 1 + Math.floor(rnd() * hmax);
    for (let y = 0; y < h; y++) place(dim, c.x + dx, gy + y, c.z + dz, y === h - 1 && rnd() < 0.5 ? RUIN.pillar : rp(RUIN.wall));
  };

  placeMiss = 0;
  try {
    say("建設する範囲を読み込んでいます…");
    const loaded = yield* loadArea(dim, c, -(R + 8), -(R + 8), R + 8, R + 8, "rpg_village");
    if (!loaded) for (const pl of dim.getPlayers({ location: c, maxDistance: 160 })) if (isAdmin(pl)) pl.sendMessage("§e[建設] 範囲の一部がまだ読み込まれていません。このまま続けます（足りない部分があれば、もう一度建て直してください）");
    // 1. 地面
    yield* stage("地面をならしています（1/8）", function* () {
      const B = HUB_BOX;
      for (let dx = -B - 1; dx <= B + 1; dx++) {
        const x = c.x + dx;
        // 1列ずつまとめて：中を空っぽに → 下地の石 → 遺跡の石畳（ところどころ苔むす）
        fillBox(dim, x, Y, c.z - B - 1, x, Y + HUB_H - 1, c.z + B + 1, BK.air);
        fillBox(dim, x, Y - 5, c.z - B - 1, x, Y - 2, c.z + B + 1, RUIN2.under);
        for (let dz = -B; dz <= B; dz++) {
          place(dim, x, Y - 1, c.z + dz, ruinFloorBlock(dx, dz, rnd));
          if (tick()) yield;
        }
        yield;
        if (dx % 13 === 0) say(`地面をならしています（1/8） ${Math.round(((dx + B) / (2 * B)) * 100)}%`);
      }
    });

    // 2. 中央の広場とダンジョンへのポータル（1段高い祭壇・4つの門・アメジスト）
    yield* stage("ポータルの祭壇を作っています（2/8）", function* () {
      for (let dx = -10; dx <= 10; dx++) for (let dz = -10; dz <= 10; dz++) {
        const d = Math.hypot(dx, dz);
        if (d > 9.5) continue;
        // 放射状の市松模様＋縁取り
        const seg = Math.floor(((Math.atan2(dz, dx) + Math.PI) / (Math.PI * 2)) * 16);
        const pat = d > 8.5 ? RUIN2.chTuff : d > 5.5 ? ((seg + Math.floor(d)) % 2 ? RUIN2.polTuff : (rnd() < 0.15 ? ["minecraft:mossy_stone_bricks", "minecraft:stonebrick"] : BK.brick)) : RUIN2.bsPol;
        P(dx, -1, dz, pat);
        // 祭壇（1段高い）：中心は泣く黒曜石、まわりに黒曜石の輪、縁はハーフブロックの段
        if (d <= 1.5) P(dx, 0, dz, RUIN.cry);
        else if (d <= 2.6) P(dx, 0, dz, "minecraft:obsidian");
        else if (d <= 4.5) P(dx, 0, dz, RUIN.dark);
        else if (d <= 5.5) P(dx, 0, dz, RUIN2.bsSlab);
        if (tick()) yield;
      }
      P(0, -1, 0, BK.seaLantern);
      // 祭壇の四隅：アメジストの結晶
      for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        P(sx * 3, 0, sz * 3, RUIN2.amethyst);
        PP(sx * 3, 1, sz * 3, ["minecraft:amethyst_cluster"], [{ "minecraft:block_face": "up" }, { facing_direction: 1 }]);
      }
      // 4つの門（黒い石の柱＋まぐさ石＋吊りランタン）
      for (const [ax, az] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        const cx = ax * 6, cz = az * 6;
        for (const s2 of [-2, 2]) {
          const px = cx + (az ? s2 : 0), pz = cz + (ax ? s2 : 0);
          P(px, 0, pz, RUIN2.bsChis);
          for (let y = 1; y < 4; y++) P(px, y, pz, RUIN2.bsPol);
          P(px, 4, pz, RUIN2.bsChis);
          P(px, 6, pz, RUIN.soul);
        }
        for (let s2 = -2; s2 <= 2; s2++) P(cx + (az ? s2 : 0), 5, cz + (ax ? s2 : 0), s2 === 0 ? RUIN2.bsChis : RUIN.dark);
        hang(cx, 4, cz, true);
        yield;
      }
      // 中央のドーム：8本の柱（門の柱＋ななめの4本）で支える青緑の丸屋根。中は鎖で吊ったソウルランタン
      for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        P(sx * 5, 0, sz * 5, RUIN2.bsChis);
        for (let y = 1; y < 5; y++) P(sx * 5, y, sz * 5, RUIN2.bsPol);
        P(sx * 5, 5, sz * 5, RUIN2.bsChis);
      }
      const DR = 7.2;
      for (let dy = 0; dy <= 7; dy++) {
        for (let dx = -8; dx <= 8; dx++) for (let dz = -8; dz <= 8; dz++) {
          const rh = Math.hypot(dx, dz), r3 = Math.hypot(rh, dy);
          if (r3 > DR || r3 <= DR - 1.3) continue;
          let id;
          if (dy === 0) id = RUIN2.bsChis;
          else if (dx === 0 && dz === 0) id = RUIN2.ceilLight;
          else { const a = Math.atan2(dz, dx), off = Math.abs(a - Math.round(a / (Math.PI / 4)) * (Math.PI / 4)) * rh; id = off < 0.55 ? RUIN2.teal2 : RUIN2.teal; }
          P(dx, 6 + dy, dz, id);
        }
        yield;
      }
      for (let y = 10; y <= 12; y++) PP(0, y, 0, RUIN2.chain, [{ pillar_axis: "y" }, {}], RUIN2.chain);
      hang(0, 9, 0, true);
      // ベンチ（石レンガの階段）
      for (const [bx, bz, dir] of [[-4, -7, 2], [4, -7, 2], [-7, -4, 0], [7, -4, 1]]) stair(bx, 0, bz, ["minecraft:stone_brick_stairs"], dir);
      // 大通り：縁は深層岩タイル、中は石畳。遺跡の外側は砂利の小道へ
      for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        for (let r = 10; r <= HUB_BOX; r++) {
          for (let w = -1; w <= 1; w++) {
            const x = c.x + ax * r + (az ? w : 0), z = c.z + az * r + (ax ? w : 0);
            const id = r <= A ? (w === 0 ? (r % 2 ? RUIN2.polTuff : BK.brick) : RUIN2.deepTile) : (w === 0 ? rp(RUIN.pave) : rnd() < 0.5 ? RUIN2.deepTile : rp(RUIN.pave));
            place(dim, x, Y - 1, z, rnd() < 0.08 ? "minecraft:mossy_cobblestone" : id);
          }
          // 並木：ツツジの生け垣と花、4マスごとに街灯（東は屋台があるので街灯だけ）
          if (r <= 17) {
            for (const side of [3, -3]) {
              const sx = ax * r + (az ? side : 0), sz = az * r + (ax ? side : 0);
              if (ax === 1) { if (r % 6 === 0) lampPost(ax * r + (az ? side - Math.sign(side) : 0), az * r + (ax ? side - Math.sign(side) : 0)); continue; }
              if (r % 4 === 0) { lampPost(sx, sz); continue; }
              P(sx, -1, sz, BK.grass);
              leaf(sx, 0, sz);
              const fx = ax * r + (az ? side - Math.sign(side) : 0), fz = az * r + (ax ? side - Math.sign(side) : 0);
              P(fx, -1, fz, BK.grass);
              if (rnd() < 0.6) P(fx, 0, fz, rp(BK.flowers));
            }
          } else if (r <= A && r % 7 === 0) {
            lampPost(ax * r + (az ? 3 : 0), az * r + (ax ? 3 : 0));
          }
          if (tick()) yield;
        }
      }
    });

    // 3. 建物（屋根の崩れた石造りの建物）
    yield* stage("崩れた建物を建てています（3/8）", function* () {
      for (const b of L.buildings) {
        const x0 = c.x + b.ox, z0 = c.z + b.oz, w = b.w, d = b.d;
        const main = !!b.npc || b.key === "smith";
        const h = main ? (b.floors === 2 ? 6 : 5) : 0;
        const bx = b.ox, bz = b.oz; // 中心からの相対座標
        for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) {
          const x = x0 + i, z = z0 + j;
          const ex = i === 0 || i === w - 1, ez = j === 0 || j === d - 1;
          const edge = ex || ez, corner = ex && ez;
          const k = ez ? i : j;
          const pil = edge && !corner && k % 4 === 0;
          // 床：中は深層岩タイルと磨いた凝灰岩の市松、壁の下は重い石
          place(dim, x, Y - 1, z, edge ? RUIN2.deepTile : main ? ((i + j) % 2 ? RUIN2.polTuff : RUIN2.deepTile) : BK.grass);
          if (!main) {
            // 崩れた家：低い壁の中は小さな庭
            const top = edge ? (corner ? 3 : Math.floor(rnd() * 3)) : 0;
            for (let y = 0; y < 4; y++) place(dim, x, Y + y, z, y < top ? (corner ? RUIN2.chTuff : ruinWallBlock(rnd, y)) : BK.air);
            if (edge && top > 0 && rnd() < 0.35) leaf(bx + i, top, bz + j);
            else if (!edge) { const t = rnd(); if (t < 0.12) P(bx + i, 0, bz + j, RUIN2.bush); else if (t < 0.4) P(bx + i, 0, bz + j, rp(BK.flowers)); else if (t < 0.55) P(bx + i, 0, bz + j, RUIN.moss); }
            if (tick()) yield;
            continue;
          }
          // 角は深層岩の柱、4マスごとに凝灰岩の付け柱、窓の上は彫られた石
          const broken = corner || pil ? 0 : rnd() < 0.3 ? 1 + Math.floor(rnd() * 2) : 0;
          const top = corner ? h + 1 : h - broken;
          for (let y = 0; y < h + 2; y++) {
            if (!edge || y >= top) { place(dim, x, Y + y, z, BK.air); continue; }
            const win = !corner && !pil && k % 4 === 2 && (y === 1 || y === 2);
            let id;
            if (win) id = BK.air;
            else if (corner) id = y === h ? RUIN2.chTuff : RUIN2.deep;
            else if (pil) id = y === 0 ? RUIN2.base : RUIN2.polTuff;
            else if (y === 3 && k % 4 === 2) id = RUIN2.chTuff;
            else id = ruinWallBlock(rnd, y);
            place(dim, x, Y + y, z, id);
          }
          // 壁の上の草花
          if (edge && !corner) { const t = rnd(); if (t < 0.3) leaf(bx + i, top, bz + j); else if (t < 0.45) P(bx + i, top, bz + j, RUIN.moss); }
          if (tick()) yield;
        }
        if (!main) { yield; continue; }
        // 屋根：短い辺の向きに木の梁（3マスごと）、残りは穴のあいた石の屋根。梁から吊りランタン
        const alongX = w >= d;
        for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) {
          const k = alongX ? i : j;
          const edge = i === 0 || i === w - 1 || j === 0 || j === d - 1;
          if (k % 3 === 0) { beam(bx + i, h, bz + j, alongX ? "z" : "x"); continue; }
          if (rnd() < 0.55) {
            P(bx + i, h, bz + j, rnd() < 0.5 ? RUIN2.tileSlab : RUIN.slab);
            // 屋根の下から垂れる根・胞子の花（上にブロックがあるところだけ）
            if (!edge && rnd() < 0.15) P(bx + i, h - 1, bz + j, rnd() < 0.35 ? RUIN2.blossom : RUIN2.roots);
          } else if (!edge) P(bx + i, h, bz + j, BK.air);
        }
        for (let k = 3; k < (alongX ? w : d) - 1; k += 3) {
          const mid = Math.floor((alongX ? d : w) / 2);
          if (alongX) hang(bx + k, h - 1, bz + mid); else hang(bx + mid, h - 1, bz + k);
        }
        // 屋根のふちのギザギザ（胸壁）と、四隅の尖塔
        for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) {
          const ex = i === 0 || i === w - 1, ez = j === 0 || j === d - 1;
          if (!(ex || ez)) continue;
          if (ex && ez) { P(bx + i, h + 1, bz + j, RUIN2.deep); P(bx + i, h + 2, bz + j, RUIN2.chTuff); P(bx + i, h + 3, bz + j, RUIN2.spire); continue; }
          if ((ez ? i : j) % 2) continue;
          let under; try { under = dim.getBlock({ x: x0 + i, y: Y + h, z: z0 + j }); } catch (e) {}
          if (under && !under.isAir) P(bx + i, h + 1, bz + j, rnd() < 0.15 ? "minecraft:mossy_cobblestone" : RUIN2.polTuff);
        }
        yield;
        // 入口（扉のない石のアーチ）・看板・入口への道
        const mx = Math.floor(w / 2);
        const dz = b.door === "S" ? z0 + d - 1 : z0;
        const out = b.door === "S" ? 1 : -1;
        place(dim, x0 + mx, Y, dz, BK.air); place(dim, x0 + mx, Y + 1, dz, BK.air); place(dim, x0 + mx, Y + 2, dz, RUIN2.chTuff);
        // 入口の枠は青緑のプリズマリン（差し色）
        for (const s of [-1, 1]) for (let y = 0; y < 3; y++) place(dim, x0 + mx + s, Y + y, dz, y === 2 ? RUIN2.teal : RUIN2.teal2);
        for (const s of [-2, 2]) lampPost(b.ox + mx + s, dz + out - c.z, 2);
        // 入口の両わきに植木鉢のツツジ
        for (const s of [-1, 1]) { place(dim, x0 + mx + s * 3, Y - 1, dz + out, BK.grass); place(dim, x0 + mx + s * 3, Y, dz + out, RUIN2.bush); }
        if (b.sign) sign(x0 + mx + 3, Y, dz + out * 2, b.door, b.sign);
        for (let z = dz + out; Math.abs(z - c.z) > 1 && Math.abs(z - dz) < 25; z += out) {
          if (Math.hypot(x0 + mx - c.x, z - c.z) <= 9.5) break;
          place(dim, x0 + mx, Y - 1, z, rp(RUIN.pave));
          place(dim, x0 + mx, Y, z, BK.air);
        }
        // 中の家具
        const IN = (i, j, id) => place(dim, x0 + i, Y, z0 + j, id);
        const back = b.door === "S" ? 1 : d - 2;
        if (b.key === "guild") {
          for (let i = 1; i < w - 1; i++) IN(i, back, "minecraft:bookshelf");
          for (let i = 3; i < w - 3; i++) IN(i, back + (b.door === "S" ? 2 : -2), BK.sprucePlank);
          IN(1, d - 2, "minecraft:crafting_table"); IN(w - 2, d - 2, "minecraft:barrel"); IN(w - 2, back + 1, "minecraft:lectern");
        } else if (b.key === "inn") {
          placeBed(dim, x0 + 1, Y, z0 + 2, "N"); placeBed(dim, x0 + w - 2, Y, z0 + 2, "N");
          for (let i = 3; i < w - 3; i++) for (let j = 3; j < d - 2; j++) IN(i, j, BK.redCarpet);
          IN(1, d - 2, "minecraft:barrel"); IN(w - 2, d - 2, ["minecraft:campfire", "minecraft:barrel"]);
        } else if (b.key === "fortune") {
          IN(3, 4, BK.purple);
          place(dim, x0 + 3, Y + 1, z0 + 4, ["minecraft:enchanting_table", "minecraft:glass"]);
          IN(1, 5, "minecraft:bookshelf"); IN(5, 5, "minecraft:bookshelf");
        } else if (b.key === "smith") {
          IN(2, 3, "minecraft:anvil"); IN(4, 4, ["minecraft:blast_furnace", "minecraft:furnace"]); IN(6, 4, "minecraft:furnace");
          IN(1, 5, ["minecraft:smithing_table", "minecraft:crafting_table"]); IN(7, 5, "minecraft:grindstone");
          IN(6, 2, ["minecraft:lava_cauldron", "minecraft:cauldron"]);
        }
        yield;
      }
    });

    // 4. 冒険者の野営地（屋台）・PvPアリーナ
    yield* stage("野営地とアリーナを作っています（4/8）", function* () {
      const WOOLS = [["minecraft:red_wool", "minecraft:wool"], ["minecraft:yellow_wool", "minecraft:wool"], ["minecraft:blue_wool", "minecraft:wool"], ["minecraft:lime_wool", "minecraft:wool"], ["minecraft:orange_wool", "minecraft:wool"]];
      const GOODS = ["minecraft:barrel", "minecraft:hay_block", ["minecraft:chest", "minecraft:barrel"], ["minecraft:composter", "minecraft:barrel"], "minecraft:bookshelf"];
      for (const [sx, sz] of L.stalls) {
        const x0 = c.x + sx, z0 = c.z + sz;
        const w1 = rp(WOOLS), w2 = ["minecraft:white_wool", "minecraft:wool"];
        for (const [i, j] of [[0, 0], [2, 0], [0, 2], [2, 2]]) for (let y = 0; y < 3; y++) place(dim, x0 + i, Y + y, z0 + j, BK.fence);
        for (let i = -1; i <= 3; i++) for (let j = 0; j <= 2; j++) place(dim, x0 + i, Y + 3, z0 + j, (i + 1) % 2 ? w2 : w1);
        for (let i = 0; i <= 2; i++) place(dim, x0 + i, Y, z0 + (sz > 0 ? 0 : 2), rp(GOODS));
        place(dim, x0 + 1, Y - 1, z0 + 1, rp(RUIN.floor));
        yield;
      }
      // PvPアリーナ：黒い石の低い壁で囲った闘技場（東側が入口）
      const { x: ax, z: az, rx, rz } = ARENA_OFF;
      for (let dx = -rx; dx <= rx; dx++) for (let dz = -rz; dz <= rz; dz++) {
        const edge = Math.abs(dx) === rx || Math.abs(dz) === rz, corner = Math.abs(dx) === rx && Math.abs(dz) === rz;
        P(ax + dx, -1, az + dz, edge ? RUIN.dark : (dx + dz) % 2 ? ["minecraft:smooth_stone", "minecraft:stone"] : BK.plaza);
        for (let y = 0; y < 6; y++) P(ax + dx, y, az + dz, BK.air);
        if (edge && !(dx === rx && Math.abs(dz) <= 1)) {
          P(ax + dx, 0, az + dz, RUIN.dark);
          P(ax + dx, 1, az + dz, corner ? RUIN.dark : RUIN.slab);
          if (corner) { P(ax + dx, 2, az + dz, RUIN.dark); P(ax + dx, 3, az + dz, BK.lantern); }
        }
        if (tick()) yield;
      }
      P(ax, -1, az, "minecraft:red_concrete");
      P(ax - 5, -1, az, ["minecraft:red_wool", "minecraft:wool"]); P(ax + 5, -1, az, ["minecraft:blue_wool", "minecraft:wool"]);
      sign(c.x + ax + rx + 1, Y, c.z + az + 2, "E", "§lPvPアリーナ\n§rギルド受付の\n「PvPアリーナ」\nから対戦");
      world.setDynamicProperty("rpg:arena", JSON.stringify({ dim: dim.id, x: c.x + ax + 0.5, y: Y, z: c.z + az + 0.5 }));
    });

    // 4.5 生産エリア（採掘場・農場・釣り池）
    yield* stage("採掘場・農場・釣り池を作っています（5/8）", function* () { yield* lifeAreaParts(dim, c); });

    // 5. 崩れた外壁（下は重い石、上は苔とツツジ。6マスごとに柱とランタン）・入口の門
    yield* stage("外壁と門を作っています（6/8）", function* () {
      for (let dx = -A - 1; dx <= A + 1; dx++) for (let dz = -A - 1; dz <= A + 1; dz++) {
        if (Math.abs(dx) <= 2 || Math.abs(dz) <= 2) continue;
        if (onOctEdge(dx, dz, A)) {
          const post = (Math.abs(dx) + Math.abs(dz)) % 6 === 0;
          if (post) {
            P(dx, 0, dz, RUIN2.chTuff); P(dx, 1, dz, RUIN2.polTuff); P(dx, 2, dz, RUIN2.polTuff); P(dx, 3, dz, RUIN2.chTuff); P(dx, 4, dz, BK.lantern);
          } else {
            const h = rnd() < 0.1 ? 0 : 1 + Math.floor(rnd() * 3);
            for (let y = 0; y < 4; y++) P(dx, y, dz, y < h ? ruinWallBlock(rnd, y) : BK.air);
            const t = rnd();
            if (h > 0 && t < 0.3) leaf(dx, h, dz); else if (h > 0 && t < 0.45) P(dx, h, dz, RUIN.moss);
          }
        }
        if (tick()) yield;
      }
      for (const [ax, az, face] of [[1, 0, "E"], [-1, 0, "W"], [0, 1, "S"], [0, -1, "N"]]) {
        for (const s2 of [-3, 3]) {
          const x = ax * A + (az ? s2 : 0), z = az * A + (ax ? s2 : 0);
          P(x, 0, z, RUIN2.chTuff);
          for (let y = 1; y < 5; y++) P(x, y, z, RUIN2.deep);
          P(x, 5, z, RUIN2.chTuff);
          P(x, 7, z, BK.lantern);
        }
        for (let s2 = -3; s2 <= 3; s2++) P(ax * A + (az ? s2 : 0), 6, az * A + (ax ? s2 : 0), s2 === 0 ? RUIN2.chTuff : Math.abs(s2) === 3 ? RUIN2.deep : RUIN2.deepTile);
        hang(ax * A, 5, az * A);
        for (const s2 of [-2, 2]) leaf(ax * A + (az ? s2 : 0), 7, az * A + (ax ? s2 : 0));
        sign(c.x + ax * (A + 2) + (az ? 4 : 0), Y, c.z + az * (A + 2) + (ax ? 4 : 0), face, "§l始まりの遺跡\n§r冒険者の拠点\n中央のポータルから\nダンジョンへ");
        yield;
      }
    });

    // 6. 遺跡のまわり（草・木・倒れた柱）
    yield* stage("遺跡の庭を仕上げています（7/8）", function* () {
      const groundY = () => Y;
      // 桜と柱は左右対称に並べる（4方向に同じ配置）
      const spots = [];
      for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        for (const [a, b, kind] of [[46, 12, "t"], [46, 24, "t"], [12, 46, "t"], [24, 46, "t"], [36, 36, "t"], [46, 18, "p"], [18, 46, "p"]]) spots.push([sx * a, sz * b, kind]);
      }
      for (let dx = -HUB_BOX; dx <= HUB_BOX; dx++) for (let dz = -HUB_BOX; dz <= HUB_BOX; dz++) {
        if (onRoad(dx, dz) || inOct(dx, dz, A + 1)) continue;
        const r = rnd();
        if (r < 0.2) {
          const x = c.x + dx, z = c.z + dz, gy = Y;
          let below; try { below = dim.getBlock({ x, y: gy - 1, z }); } catch (e) {}
          if (below?.typeId === BK.grass || below?.typeId === "minecraft:moss_block") place(dim, x, gy, z, r < 0.05 ? rp(BK.flowers) : r < 0.09 ? RUIN2.petals : BK.shortGrass);
        }
        if (tick()) yield;
      }
      spots.forEach(([tx, tz, kind]) => {
        const x = c.x + tx, z = c.z + tz, gy = groundY();
        if (kind === "p") {
          // 苔の台座にのった折れた柱
          for (let lx = -1; lx <= 1; lx++) for (let lz = -1; lz <= 1; lz++) P(tx + lx, -1, tz + lz, "minecraft:moss_block");
          P(tx, 0, tz, RUIN2.chTuff); brokenPillar(tx, tz, gy + 1, 4); return;
        }
        // 桜の木（幹が少し傾く・横に広がる樹冠）と、足元の花びら
        const hgt = 4 + Math.floor(rnd() * 2), lean = rnd() < 0.5 ? 1 : -1;
        // 桜の根元は苔の花壇（石の床の上には花びらが置けないので）
        for (let lx = -3; lx <= 3; lx++) for (let lz = -3; lz <= 3; lz++) {
          if (Math.hypot(lx, lz) > 3.3 || onRoad(tx + lx, tz + lz)) continue;
          let b; try { b = dim.getBlock({ x: x + lx, y: gy, z: z + lz }); } catch (e) {}
          if (b?.isAir) P(tx + lx, -1, tz + lz, "minecraft:moss_block");
        }
        for (let y = 0; y < hgt; y++) place(dim, x + (y >= hgt - 1 ? lean : 0), gy + y, z, ["minecraft:cherry_log", "minecraft:log"]);
        const cx = tx + lean;
        for (let lx = -3; lx <= 3; lx++) for (let lz = -3; lz <= 3; lz++) for (let ly = hgt - 1; ly <= hgt + 1; ly++) {
          const rr = Math.hypot(lx, lz) + Math.max(0, ly - hgt) * 1.5;
          if (rr > 3.2 || (rr > 2.6 && rnd() < 0.5)) continue;
          let b; try { b = dim.getBlock({ x: c.x + cx + lx, y: gy + ly, z: z + lz }); } catch (e) {}
          if (b?.isAir) leaf(cx + lx, ly, tz + lz, "cherry");
        }
        for (let lx = -3; lx <= 3; lx++) for (let lz = -3; lz <= 3; lz++) {
          if (!(lx || lz) || rnd() >= 0.35) continue;
          let b, u; try { b = dim.getBlock({ x: x + lx, y: gy, z: z + lz }); u = dim.getBlock({ x: x + lx, y: gy - 1, z: z + lz }); } catch (e) {}
          if (b?.isAir && u?.typeId === "minecraft:moss_block") P(tx + lx, 0, tz + lz, RUIN2.petals);
        }
      });
      yield;
      // 4すみの噴水の庭：円い噴水と、8つに分かれた生け垣の花壇（上から見ると模様になる）
      for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const cx = sx * 45, cz = sz * 45;
        for (let lx = -9; lx <= 9; lx++) for (let lz = -9; lz <= 9; lz++) {
          const d = Math.hypot(lx, lz);
          if (d > 8.5) continue;
          const dx = cx + lx, dz = cz + lz;
          for (let y = 1; y < 6; y++) P(dx, y, dz, BK.air);
          const path = lx === 0 || lz === 0 || Math.abs(lx) === Math.abs(lz);
          if (d > 7.5) { P(dx, -1, dz, path ? RUIN2.chTuff : RUIN2.polTuff); P(dx, 0, dz, BK.air); }
          else if (d > 3.5) {
            if (path) { P(dx, -1, dz, d > 5.5 ? RUIN2.deepTile : BK.brick); P(dx, 0, dz, BK.air); }
            else {
              P(dx, -1, dz, "minecraft:moss_block");
              if (d > 6.6 || d < 4.4) leaf(dx, 0, dz);
              else P(dx, 0, dz, rnd() < 0.6 ? rp(BK.flowers) : RUIN2.petals);
            }
          } else if (d > 2.4 || d < 0.8) { P(dx, -1, dz, RUIN2.teal); P(dx, 0, dz, RUIN2.teal2); }
          else { P(dx, -2, dz, RUIN2.teal); P(dx, -1, dz, BK.water); P(dx, 0, dz, BK.air); }
          if (tick()) yield;
        }
        P(cx, 1, cz, RUIN2.teal2); P(cx, 2, cz, RUIN2.chTuff); P(cx, 3, cz, BK.lantern);
        for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) lampPost(cx + a * 6, cz + b * 6);
        yield;
      }
    });

    // 7. 遺跡全体を囲む四角い箱（壁も天井も遺跡の石。外には出られない）
    yield* stage("遺跡を囲む箱を作っています（8/8）", function* () {
      const B = HUB_BOX + 1, top = Y + HUB_H;
      fillBox(dim, c.x - B, Y - 5, c.z - B, c.x + B, Y - 5, c.z + B, RUIN2.deep); // 床の下もふさぐ
      // 壁：下は暗い深層岩 → 模様の帯 → 凝灰岩レンガ → 上は明るい磨かれた凝灰岩
      const bands = [[-5, -1, RUIN2.deep], [0, 3, RUIN2.deepTile], [4, 4, RUIN2.chTuff], [5, 14, RUIN2.base], [15, 15, RUIN2.chTuff], [16, HUB_H, RUIN2.polTuff]];
      for (const [x1, z1, x2, z2] of [[-B, -B, B, -B], [-B, B, B, B], [-B, -B, -B, B], [B, -B, B, B]]) {
        for (const [y1, y2, id] of bands) fillBox(dim, c.x + x1, Y + y1, c.z + z1, c.x + x2, Y + y2, c.z + z2, id);
        yield;
      }
      // 壁の模様：足元の苔、9マスごとに内側へ張り出した柱（奥行き）とランタン
      for (let k = -B + 1; k <= B - 1; k++) {
        for (const [x, z] of [[k, -B], [k, B], [-B, k], [B, k]]) {
          for (let y = 0; y < 3; y++) if (rnd() < 0.14 - y * 0.04) P(x, y, z, ["minecraft:moss_block", "minecraft:mossy_cobblestone"]);
          const ix = x === -B ? x + 1 : x === B ? x - 1 : x, iz = z === -B ? z + 1 : z === B ? z - 1 : z;
          if (k % 9 !== 0 && Math.abs(k) > 3) {
            // 壁の緑：葉のかたまりと、天井から垂れるツタ（ところどころ光る実）
            const t = rnd();
            if (t < 0.05) { const y0 = 3 + Math.floor(rnd() * 15); for (let y = y0; y < y0 + 1 + Math.floor(rnd() * 3); y++) leaf(ix, y, iz); }
            else if (t < 0.13) {
              const len = 3 + Math.floor(rnd() * 8);
              let y = HUB_H - 1, cell; try { cell = dim.getBlock({ x: c.x + ix, y: Y + y, z: c.z + iz }); } catch (e) {}
              if (cell && !cell.isAir) y--;
              for (let n2 = 0; n2 < len; n2++, y--) P(ix, y, iz, n2 === len - 1 ? RUIN2.caveTip : rnd() < 0.3 ? RUIN2.caveBerry : RUIN2.caveVine);
            }
          }
          if (k % 9 !== 0) continue;
          const jx = x === -B ? x + 2 : x === B ? x - 2 : x, jz = z === -B ? z + 2 : z === B ? z - 2 : z;
          for (let y = 0; y < HUB_H; y++) P(ix, y, iz, y === 0 || y === 4 || y === 15 ? RUIN2.chTuff : RUIN2.deep);
          for (const ly of [5, 13]) { P(jx, ly, jz, RUIN2.tileSlab); hang(jx, ly - 1, jz); }
        }
        if (tick()) yield;
      }
      // 天井：深層岩タイル＋格子に組んだ凝灰岩の梁（格天井）。マスの中央に明かり、ところどころシャンデリア
      fillBox(dim, c.x - B, top, c.z - B, c.x + B, top, c.z + B, RUIN2.deepTile);
      yield;
      for (let k = -B; k <= B; k += 9) {
        fillBox(dim, c.x + k, top - 1, c.z - B, c.x + k, top - 1, c.z + B, RUIN2.polTuff);
        fillBox(dim, c.x - B, top - 1, c.z + k, c.x + B, top - 1, c.z + k, RUIN2.polTuff);
      }
      for (let i = -B; i <= B; i += 9) for (let j = -B; j <= B; j += 9) P(i, HUB_H - 1, j, RUIN2.chTuff);
      yield;
      for (let i = -B + 4; i < B; i += 9) for (let j = -B + 4; j < B; j += 9) {
        P(i, HUB_H, j, RUIN2.ceilLight);
        if (((i + B - 4) / 9 + (j + B - 4) / 9) % 2 === 0 && Math.max(Math.abs(i), Math.abs(j)) > 8) {
          let ok = true;
          for (let y = HUB_H - 5; y < HUB_H; y++) { let b; try { b = dim.getBlock({ x: c.x + i, y: Y + y, z: c.z + j }); } catch (e) {} if (!b?.isAir) ok = false; }
          if (ok) { for (let y = HUB_H - 4; y < HUB_H; y++) PP(i, y, j, RUIN2.chain, [{ pillar_axis: "y" }, {}], RUIN2.chain); hang(i, HUB_H - 5, j); }
        }
        if (tick()) yield;
      }
      // 見えない明かり（天井で日が入らないので、床が暗くならないように＝敵がわかないように）
      const light = (dx, dy, dz) => placePerm(dim, c.x + dx, Y + dy, c.z + dz, ["minecraft:light_block_15"], [{}]) || placePerm(dim, c.x + dx, Y + dy, c.z + dz, ["minecraft:light_block"], [{ block_light_level: 15 }]);
      for (let i = -B + 5; i < B; i += 9) for (let j = -B + 5; j < B; j += 9) {
        for (const dy of [3, 7, 11]) {
          let b; try { b = dim.getBlock({ x: c.x + i, y: Y + dy, z: c.z + j }); } catch (e) {}
          if (b?.isAir) { light(i, dy, j); break; }
        }
        if (tick()) yield;
      }
      yield;
    });
  } finally {
    // 8. NPC・設定（途中でエラーがあっても必ず行う）
    say("NPCを呼んでいます…");
    // 前の「始まりの村」の村人・動物は片付ける
    try {
      for (const e of dim.getEntities({ location: c, maxDistance: R + 4 })) {
        if (["minecraft:villager_v2", "minecraft:cow", "minecraft:sheep", "minecraft:chicken", "minecraft:cat", "minecraft:iron_golem"].includes(e.typeId) && !e.nameTag) { try { e.remove(); } catch (err) {} }
      }
    } catch (e) {}
    try { spawnVillagePeople(dim, c, L); } catch (e) {}
    try { world.setDefaultSpawnLocation({ x: c.x, y: Y, z: c.z + 6 }); } catch (e) {}
    world.setDynamicProperty("rpg:village", JSON.stringify({ x: c.x, y: Y, z: c.z, dim: dim.id, ruins: 1 }));
    villageCache = { x: c.x, y: Y, z: c.z, dim: dim.id, ruins: 1 };
    building = false;
    for (const pl of dim.getPlayers({ location: c, maxDistance: 160 })) {
      showTitle(pl, "§6§l始まりの遺跡", { subtitle: "§fが完成した！", fadeInDuration: 10, stayDuration: 60, fadeOutDuration: 20 });
      sfx(pl, "discover");
    }
    world.sendMessage("§6§l【完成】§r§6拠点「始まりの遺跡」が完成しました！ §7中央のポータルに立つと、ダンジョンを選んで出発できます（無料）。遺跡の中は安全です。");
    system.runTimeout(() => unloadArea(dim, "rpg_village"), 140); // 看板の文字書き込み（〜100tick）が終わってから外す
    if (placeMiss > 0) for (const pl of dim.getPlayers({ location: c, maxDistance: 160 })) if (isAdmin(pl)) pl.sendMessage(`§e[建設] 読み込めずに置けなかったブロックが ${placeMiss} 個ありました。遺跡の中心に立って、もう一度「建て直す」を実行してください`);
  }
}

// ---- 遺跡のポータル（中央に立つとダンジョンを選べる） ----
const PORTAL_R = 1.6;
const portalIn = new Set();
function nearPortal(p, r = PORTAL_R) {
  const v = loadVillageCached();
  if (!v || p.dimension.id !== v.dim) return false;
  return Math.hypot(p.location.x - (v.x + 0.5), p.location.z - (v.z + 0.5)) <= r && Math.abs(p.location.y - v.y) < 2.5;
}
function portalTick(players) {
  const v = loadVillageCached();
  if (!v || building) return;
  let dim;
  try { dim = world.getDimension(v.dim); } catch (e) { return; }
  const near = players.filter((p) => p.dimension.id === v.dim && Math.hypot(p.location.x - v.x, p.location.z - v.z) < 40);
  if (!near.length) return;
  // ポータルの光（渦を巻く粒）
  const t = system.currentTick / 10;
  for (let k = 0; k < 6; k++) {
    const a = t + (k * Math.PI) / 3;
    particle(dim, "minecraft:portal_reverse_particle", { x: v.x + 0.5 + Math.cos(a) * 1.4, y: v.y + 1.3 + (k % 3) * 0.6, z: v.z + 0.5 + Math.sin(a) * 1.4 });
  }
  particle(dim, "minecraft:soul_particle", { x: v.x + 0.5, y: v.y + 1.5, z: v.z + 0.5 });
  for (const p of near) {
    if (!nearPortal(p)) { if (!nearPortal(p, PORTAL_R + 1.5)) portalIn.delete(p.id); continue; }
    if (portalIn.has(p.id)) continue; // 一度出てからもう一度乗ると開く
    portalIn.add(p.id);
    sfx(p, "warp");
    try { p.addEffect("slowness", 30, { amplifier: 2, showParticles: false }); } catch (e) {}
    dungeonMenu(p);
  }
}
// ポータルからダンジョンに入った人の戻り先は、ポータルの少し手前にする（戻った瞬間にまたメニューが開かないように）
function portalSafeBack(loc, dimId) {
  const v = loadVillageCached();
  if (!v || dimId !== v.dim || Math.hypot(loc.x - (v.x + 0.5), loc.z - (v.z + 0.5)) > PORTAL_R + 2) return loc;
  return { x: v.x + 0.5, y: v.y, z: v.z + 6.5 };
}

// ---- ナビ（目的地への矢印。クエストの報告先も自動で案内） ----
function getNav(p) { try { return JSON.parse(p.getDynamicProperty("rpg:nav") ?? "null"); } catch (e) { return null; } }
function setNav(p, nav) { p.setDynamicProperty("rpg:nav", nav ? JSON.stringify(nav) : undefined); if (nav) notify(p, `§bナビ開始：${nav.name}`); }
function navToGuild(p) {
  const v = loadVillageCached();
  if (v) setNav(p, { name: "ギルド受付", dim: v.dim, x: v.x + 12, y: v.y, z: v.z - 16 });
}
const ARROWS = ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"];
function navText(p) {
  const n = getNav(p);
  if (!n) return "";
  if (n.dim !== p.dimension.id) return `§bナビ §7(別のディメンション) ${n.name}`;
  const dx = n.x - p.location.x, dz = n.z - p.location.z, dist2 = Math.hypot(dx, dz);
  if (dist2 < 5) { setNav(p, null); notify(p, `§a目的地「${n.name}」に到着！`); sfx(p, "arrive"); return ""; }
  const target = (Math.atan2(-dx, dz) * 180) / Math.PI;
  let rel = target - p.getRotation().y;
  rel = ((rel % 360) + 540) % 360 - 180;
  const idx = ((Math.round(rel / 45) % 8) + 8) % 8;
  return `§b${ARROWS[idx]} ${Math.round(dist2)}m §f${n.name}`;
}
async function navMenu(p) {
  const items = [];
  const v = loadVillageCached();
  if (v) items.push(["始まりの遺跡（ギルド受付）", () => navToGuild(p)]);
  if (v) items.push(["§dダンジョンへのポータル（遺跡の中央）", () => setNav(p, { name: "遺跡のポータル", dim: v.dim, x: v.x + 0.5, y: v.y, z: v.z + 0.5 })]);
  const ws = loadWarps();
  for (const id of warpsFound(p)) if (ws[id]) items.push([`ワープ地点：${ws[id].name}`, () => setNav(p, { name: ws[id].name, dim: ws[id].dim, x: ws[id].x, y: ws[id].y, z: ws[id].z })]);
  if (getNav(p)) items.push(["§7ナビを解除", () => setNav(p, null)]);
  items.push(["戻る", () => mainMenu(p)]);
  return menu(p, "§lナビ", "§7目的地を選ぶと、画面下と情報ボードに方向（矢印）と距離が出ます。\nクエストを達成すると、報告先のギルドへ自動で案内します。", items);
}

// ---- 発見（新しいエリアに初めて入るとボーナス） ----
function discover(p, name) {
  let list = [];
  try { list = JSON.parse(p.getDynamicProperty("rpg:disc") ?? "[]"); } catch (e) {}
  if (list.includes(name)) return false;
  list.push(name);
  p.setDynamicProperty("rpg:disc", JSON.stringify(list));
  const xp = 30 + get(p, "level", 1) * 10;
  showTitle(p, "§a§l新エリア発見！", { subtitle: `§f${name}  §b+${xp}XP`, fadeInDuration: 5, stayDuration: 40, fadeOutDuration: 10 });
  sfx(p, "discover");
  addXp(p, xp);
  set(p, "disc_n", list.length);
  return true;
}

// ---- エリア名 ----
function areaName(p) {
  const dim = p.dimension.id;
  if (inInstanceArea(dim, p.location)) { const D = dungeonOfPlayer(p.id); return D ? dgTitle(D) : "ダンジョン"; }
  if (dim === "minecraft:nether") return "灼熱のネザー";
  if (dim === "minecraft:the_end") return "虚空の果て";
  const v = loadVillageCached();
  if (v && inHub(dim, p.location)) return "始まりの遺跡";
  return "遺跡の外";
}
let villageCache;
function loadVillageCached() { if (villageCache === undefined) villageCache = loadVillage(); return villageCache; }
const WILD_RPG = new Set(["rpg:slime", "rpg:skeleton_mage", "rpg:dark_knight"]);
// 村に入ってきた敵を追い払う（拠点防衛・ダンジョン中は除く）
function safeZoneTick() {
  const v = loadVillageCached();
  if (!v) return;
  let dim;
  try { dim = world.getDimension(v.dim); } catch (e) { return; }
  let mobs = [];
  try { mobs = dim.getEntities({ location: { x: v.x, y: v.y, z: v.z }, maxDistance: HUB_BOX * 1.5, families: ["monster"] }); } catch (e) { return; }
  for (const m of mobs) {
    try {
      if (BOSS_TYPES.includes(m.typeId) || m.typeId === T.MIMIC) continue;
      if (dungeonOfMob(m.id)) continue;
      if (!inHub(v.dim, m.location)) continue;
      particle(dim, "minecraft:soul_particle", m.location);
      m.remove();
    } catch (e) {}
  }
}
function inSafeZone(e) {
  const v = loadVillageCached();
  if (!v || e.dimension.id !== v.dim) return false;
  return inHub(v.dim, e.location, 1);
}

// =====================================================================
//  生産エリア（始まりの村の採掘場・農場・釣り池）
//   ここでライフスキルを上げると経験値1.5倍。鉱石は復活、作物は自動で植え直し
// =====================================================================
const LIFE_AREA_MULT = 1.5;
const LIFE_AREAS = {
  mine: { name: "採掘場", x0: 4, x1: 27, z0: -37, z1: -21, lx: 15, ly: 6.5, lz: -27, label: "§7§l採掘場 §r§f（採掘スキル）",
    tool: ["minecraft:stone_pickaxe", "石のツルハシ"], hint: "鉱石を掘ると採掘スキルが上がります（経験値1.5倍）。掘った鉱石は1秒後に復活します" },
  farm: { name: "農場", x0: -33, x1: -5, z0: 13, z1: 30, lx: -12, ly: 2.5, lz: 22, label: "§a§l農場 §r§f（農業スキル）",
    tool: ["minecraft:stone_hoe", "石のクワ"], hint: "実った作物を収穫すると農業スキルが上がります（経験値1.5倍）。収穫した作物は1秒後に実った状態で復活します" },
  fish: { name: "釣り池", x0: 3, x1: 31, z0: 17, z1: 35, lx: 16, ly: 3, lz: 26, label: "§b§l釣り池 §r§f（釣りスキル）",
    tool: ["minecraft:fishing_rod", "釣り竿"], hint: "池で釣りをすると釣りスキルが上がります（経験値1.5倍・お宝の確率2倍）" },
};
function lifeAreaAt(dimId, loc, pad = 0) {
  const v = loadVillageCached();
  if (!v || dimId !== v.dim) return null;
  const dx = Math.floor(loc.x) - v.x, dz = Math.floor(loc.z) - v.z;
  if (!inOct(dx, dz, VILLAGE_IN + pad)) return null;
  for (const [k, a] of Object.entries(LIFE_AREAS)) if (dx >= a.x0 - pad && dx <= a.x1 + pad && dz >= a.z0 - pad && dz <= a.z1 + pad) return k;
  return null;
}
const lifeZoneLast = new Map();
function lifeAreaEnter(p) {
  const z = lifeAreaAt(p.dimension.id, p.location);
  if (lifeZoneLast.get(p.id) === z) return;
  lifeZoneLast.set(p.id, z);
  if (!z) return;
  const a = LIFE_AREAS[z];
  notify(p, `§a${a.name}  §e${LIFE[z].name} Lv.${lifeLv(p, z)}  §b経験値${LIFE_AREA_MULT}倍`, 60);
  if (!get(p, `life_tool_${z}`)) {
    set(p, `life_tool_${z}`, 1);
    give(p, new ItemStack(a.tool[0], 1));
    p.sendMessage(`§a${a.name}へようこそ！ §f${a.hint}\n§e初めて来た記念に「${a.tool[1]}」をもらった！`);
    sfx(p, "area");
  }
}
function navLifeArea(p, k) {
  const v = loadVillageCached(), a = LIFE_AREAS[k];
  if (v) setNav(p, { name: a.name, dim: v.dim, x: v.x + a.lx, y: v.y, z: v.z + a.lz });
}
function isCreative(p) { try { return String(p.getGameMode()).toLowerCase() === "creative"; } catch (e) { return false; } }
// 生産エリアを壊されないように（鉱石・作物だけ壊せる。クリエイティブは自由）
world.beforeEvents.playerBreakBlock.subscribe((ev) => {
  try {
    const zone = lifeAreaAt(ev.block.dimension.id, ev.block.location);
    if (!zone) {
      // 遺跡（箱の中と箱そのもの）は壊せない（クリエイティブの人は壊せる）
      if (!inHub(ev.block.dimension.id, ev.block.location, 1) || isCreative(ev.player) || building) return;
      ev.cancel = true;
      const p = ev.player;
      system.run(() => { try { notify(p, "§c遺跡のブロックは壊せません（採掘場の鉱石と農場の作物は採れます）"); } catch (e) {} });
      return;
    }
    const id = ev.block.typeId;
    if (zone === "mine" && ORES[id]) return;
    if (zone === "farm" && CROPS[id]) return;
    if (isCreative(ev.player)) return;
    ev.cancel = true;
    const p = ev.player;
    system.run(() => { try { notify(p, `§c${LIFE_AREAS[zone].name}では${zone === "mine" ? "鉱石" : zone === "farm" ? "作物" : "ブロック"}${zone === "fish" ? "は壊せません" : "以外は壊せません"}`); } catch (e) {} });
  } catch (e) {}
});

// ---- 採掘場の岩山（毎回同じ形になるように固定の乱数で作る） ----
const MINE_ORES = [["minecraft:coal_ore", 34], ["minecraft:copper_ore", 24], ["minecraft:iron_ore", 20], ["minecraft:gold_ore", 7],
  ["minecraft:redstone_ore", 6], ["minecraft:lapis_ore", 6], ["minecraft:emerald_ore", 1.5], ["minecraft:diamond_ore", 1.5]];
function pickOre(r = Math.random) { let t = r() * 100; for (const [id, w] of MINE_ORES) if ((t -= w) < 0) return id; return MINE_ORES[0][0]; }
let mineCache;
function mineLayout() {
  if (mineCache) return mineCache;
  const rnd = seeded(91827), H = new Map(), rock = [], nodes = [];
  for (let dx = 5; dx <= 26; dx++) for (let dz = -36; dz <= -28; dz++) {
    if (!inOct(dx, dz, VILLAGE_IN - 3)) continue;
    const b = -28 - dz;
    if (b === 0 && rnd() < 0.5) continue; // 手前はでこぼこに
    let h = Math.min(5, 1 + Math.floor(b * 0.7));
    if (dx <= 6 || dx >= 25) h = Math.min(h, 2);
    h = Math.max(1, h + (rnd() < 0.3 ? -1 : 0) + (rnd() < 0.15 ? 1 : 0));
    H.set(dx + "," + dz, h);
  }
  const hAt = (x, z) => H.get(x + "," + z) ?? 0;
  for (const [k, h] of H) {
    const [dx, dz] = k.split(",").map(Number);
    for (let y = 0; y < h; y++) {
      const open = y === h - 1 || hAt(dx + 1, dz) <= y || hAt(dx - 1, dz) <= y || hAt(dx, dz + 1) <= y || hAt(dx, dz - 1) <= y;
      (open && rnd() < 0.42 ? nodes : rock).push([dx, y, dz]);
    }
  }
  return (mineCache = { rock, nodes });
}
// ---- 農場（前からある畑 ＋ 新しい畑） ----
const FARM_FIELDS = [{ x0: -32, x1: -20, z0: 14, z1: 24, water: 19 }, { x0: -18, x1: -6, z0: 17, z1: 27, water: 22 }];
const FARM_CROPS = ["minecraft:wheat", "minecraft:carrots", "minecraft:potatoes", "minecraft:beetroot"];
let farmCache;
function farmCells() {
  if (farmCache) return farmCache;
  farmCache = [];
  for (const f of FARM_FIELDS) for (let dx = f.x0 + 1; dx < f.x1; dx++) for (let dz = f.z0 + 1; dz < f.z1; dz++) {
    if (dz === f.water || !inOct(dx, dz, VILLAGE_IN - 3)) continue;
    farmCache.push([dx, dz, FARM_CROPS[Math.floor((dx - f.x0 - 1) / 3) % FARM_CROPS.length]]);
  }
  return farmCache;
}
// ---- 釣り池 ----
let pondCache;
function pondLayout() {
  if (pondCache) return pondCache;
  const water = new Map(), shore = [];
  for (let dx = 4; dx <= 30; dx++) for (let dz = 18; dz <= 34; dz++) {
    const e = ((dx - 16) / 9.5) ** 2 + ((dz - 26) / 6.5) ** 2;
    if (e <= 1 && inOct(dx, dz, VILLAGE_IN - 4)) water.set(dx + "," + dz, e < 0.45 ? 3 : 2);
  }
  for (let dx = 3; dx <= 31; dx++) for (let dz = 17; dz <= 35; dz++) {
    if (water.has(dx + "," + dz) || !inOct(dx, dz, VILLAGE_IN - 3)) continue;
    let near = false;
    for (let i = -1; i <= 1 && !near; i++) for (let j = -1; j <= 1; j++) if (water.has(dx + i + "," + (dz + j))) { near = true; break; }
    if (near) shore.push([dx, dz]);
  }
  return (pondCache = { water, shore });
}
const isDock = (dx, dz) => dx >= 7 && dx <= 12 && dz >= 25 && dz <= 27;

// 生産エリアを建てる（村の建設の途中でも、あとから単独でも使う）
function* lifeAreaParts(dim, c) {
  const Y = c.y, A = VILLAGE_IN, rnd = seeded((c.x * 92821) ^ (c.z * 68917) ^ 7);
  const rp = (arr) => arr[Math.floor(rnd() * arr.length)];
  let n = 0;
  const tick = () => (++n % 60 === 0);
  const sign = (x, y, z, face, text) => { placeSign(dim, x, y, z, face, text); signMemo.push([dim, x, y, z, text]); };
  const P = (dx, dy, dz, id) => place(dim, c.x + dx, Y + dy, c.z + dz, id);
  const post = (dx, dz, h = 3) => { for (let y = 0; y < h; y++) P(dx, y, dz, BK.fence); P(dx, h, dz, BK.lantern); };
  const clearCol = (dx, dz, top) => {
    for (let y = 0; y < top; y++) {
      let b; try { b = dim.getBlock({ x: c.x + dx, y: Y + y, z: c.z + dz }); } catch (e) {}
      if (b && !b.isAir) { try { b.setType(BK.air); } catch (e) {} }
    }
  };
  const STONE = ["minecraft:stone", "minecraft:stone", ["minecraft:andesite", "minecraft:stone"], BK.cobble, "minecraft:mossy_cobblestone"];

  // 採掘場（北東）
  const ma = LIFE_AREAS.mine, M = mineLayout();
  for (let dx = ma.x0; dx <= ma.x1; dx++) for (let dz = ma.z0; dz <= ma.z1; dz++) {
    if (!inOct(dx, dz, A - 3)) continue;
    clearCol(dx, dz, 12);
    P(dx, -1, dz, rp(["minecraft:gravel", ["minecraft:andesite", "minecraft:stone"], BK.cobble, ["minecraft:coarse_dirt", "minecraft:dirt"], "minecraft:stone"]));
    if (tick()) yield;
  }
  for (const [dx, dy, dz] of M.rock) { P(dx, dy, dz, rp(STONE)); if (tick()) yield; }
  for (const [dx, dy, dz] of M.nodes) { P(dx, dy, dz, pickOre(rnd)); if (tick()) yield; }
  post(5, -22); post(24, -22); post(14, -23);
  P(7, 0, -23, "minecraft:barrel"); P(8, 0, -23, "minecraft:barrel"); P(20, 0, -24, ["minecraft:crafting_table", "minecraft:barrel"]);
  sign(c.x + 3, Y, c.z - 25, "W", "§l採掘場\n§r鉱石を掘って\n採掘スキルUP！");
  yield;

  // 農場（南西）：新しい畑
  const f = FARM_FIELDS[1];
  for (let dx = f.x0; dx <= f.x1; dx++) for (let dz = f.z0; dz <= f.z1; dz++) {
    if (!inOct(dx, dz, A - 3)) continue;
    clearCol(dx, dz, 6);
    if (dx === f.x0 || dx === f.x1 || dz === f.z0 || dz === f.z1) { P(dx, -1, dz, BK.log); continue; }
    if (dz === f.water) { P(dx, -1, dz, BK.water); continue; }
    P(dx, -1, dz, "minecraft:farmland");
    P(dx, 0, dz, FARM_CROPS[Math.floor((dx - f.x0 - 1) / 3) % FARM_CROPS.length]);
    if (tick()) yield;
  }
  // 前からある畑も、作物が無くなっていたら植え直す
  for (const [dx, dz, crop] of farmCells()) {
    let b; try { b = dim.getBlock({ x: c.x + dx, y: Y, z: c.z + dz }); } catch (e) {}
    if (b?.isAir) { P(dx, -1, dz, "minecraft:farmland"); P(dx, 0, dz, crop); }
    if (tick()) yield;
  }
  P(-5, 0, 16, "minecraft:hay_block"); P(-5, 1, 16, "minecraft:hay_block"); P(-5, 0, 28, ["minecraft:composter", "minecraft:barrel"]);
  sign(c.x - 4, Y, c.z + 18, "E", "§l農場\n§r収穫して\n農業スキルUP！");
  yield;

  // 釣り池（南東）
  const PD = pondLayout();
  for (const [dx, dz] of PD.shore) { clearCol(dx, dz, 8); P(dx, -1, dz, rp(["minecraft:sand", "minecraft:sand", "minecraft:gravel", BK.grass])); if (tick()) yield; }
  for (const [k, depth] of PD.water) {
    const [dx, dz] = k.split(",").map(Number);
    clearCol(dx, dz, 8);
    for (let y = 1; y <= depth; y++) P(dx, -y, dz, BK.water);
    P(dx, -depth - 1, dz, rp(["minecraft:sand", "minecraft:gravel", "minecraft:clay"]));
    if (isDock(dx, dz)) P(dx, -1, dz, BK.sprucePlank);
    else if (rnd() < 0.06) P(dx, 0, dz, ["minecraft:waterlily", "minecraft:lily_pad"]);
    if (tick()) yield;
  }
  for (let dx = 8; dx <= 11; dx++) { P(dx, 0, 25, BK.fence); P(dx, 0, 27, BK.fence); }
  post(12, 25, 1); post(12, 27, 1);
  P(5, 0, 23, "minecraft:barrel"); P(5, 0, 29, "minecraft:barrel");
  sign(c.x + 3, Y, c.z + 23, "W", "§l釣り池\n§r桟橋の先で\n釣りスキルUP！");
}
// 採掘場の鉱石・農場の作物を1秒後に復活させる（その場所に人が立っていたら少し待つ）
const REPOP_DELAY = 20;
function repopLater(dim, loc, kind, tries = 0) {
  const x = Math.floor(loc.x), y = Math.floor(loc.y), z = Math.floor(loc.z);
  system.runTimeout(() => {
    try {
      const v = loadVillageCached();
      if (!v) return;
      const b = dim.getBlock({ x, y, z });
      if (!b || !b.isAir) return;
      const inside = dim.getPlayers({ location: { x: x + 0.5, y, z: z + 0.5 }, maxDistance: 1.6 })
        .some((pl) => Math.abs(pl.location.x - (x + 0.5)) < 0.9 && Math.abs(pl.location.z - (z + 0.5)) < 0.9 && pl.location.y > y - 1.9 && pl.location.y < y + 1);
      if (inside && kind === "ore") { if (tries < 30) repopLater(dim, loc, kind, tries + 1); return; }
      const fx = { x: x + 0.5, y: y + 0.5, z: z + 0.5 };
      if (kind === "ore") {
        b.setType(pickOre());
      } else {
        const cell = farmCells().find(([dx, dz]) => dx === x - v.x && dz === z - v.z);
        const cropId = cell ? cell[2] : FARM_CROPS[0];
        const soil = dim.getBlock({ x, y: y - 1, z });
        if (soil && soil.typeId !== "minecraft:farmland") { if (soil.typeId === "minecraft:dirt" || soil.typeId === BK.grass) soil.setType("minecraft:farmland"); else return; }
        const st = CROPS[cropId];
        let ok = false;
        try { b.setPermutation(BlockPermutation.resolve(cropId, { [st[0]]: st[1] })); ok = true; } catch (e) {}
        if (!ok) b.setType(cropId);
      }
      particle(dim, "minecraft:villager_happy", fx);
    } catch (e) {}
  }, tries === 0 ? REPOP_DELAY : 10);
}
function respawnLifeLabels(dim, c) {
  for (const a of Object.values(LIFE_AREAS)) {
    const loc = { x: c.x + a.lx + 0.5, y: c.y + a.ly, z: c.z + a.lz + 0.5 };
    try { for (const e of dim.getEntities({ type: "rpg:label", location: loc, maxDistance: 4 })) e.remove(); } catch (e) {}
    try { const e = spawnRpg(dim, "rpg:label", loc); e.nameTag = a.label; } catch (e) {}
  }
}
function startLifeAreaJob(p) {
  if (building) return p.sendMessage("§c今は建設中です。終わるまで待ってください");
  const v = loadVillageCached();
  if (!v) return p.sendMessage("§c始まりの遺跡がまだありません");
  if (p.dimension.id !== v.dim || Math.hypot(p.location.x - v.x, p.location.z - v.z) > 80) return p.sendMessage("§c遺跡の近く（80ブロック以内）で実行してください");
  building = true;
  const dim = world.getDimension(v.dim);
  world.sendMessage(`§a§l【建設開始】§r§a ${p.name} が採掘場・農場・釣り池を作り始めました §7（数十秒かかります）`);
  runBuildJob((function* () {
    try { yield* loadArea(dim, v, -40, -40, 40, 40, "rpg_village"); yield* lifeAreaParts(dim, v); }
    catch (e) { p.sendMessage(`§c[建設] エラー: ${e}`); }
    finally {
      building = false;
      try { respawnLifeLabels(dim, v); } catch (e) {}
      system.runTimeout(() => unloadArea(dim, "rpg_village"), 140);
      for (const t of [5, 40, 100]) system.runTimeout(() => writeSigns(true), t);
      world.sendMessage("§a§l【完成】§r§a始まりの遺跡に「採掘場」「農場」「釣り池」ができました！ §7メニューの「ライフスキル」から場所へナビできます");
    }
  })());
}
// 鉱石の復活・作物の植え直しと成長（5秒ごと。近くに人がいるときだけ）
function lifeRegenTick() {
  const v = loadVillageCached();
  if (!v || building) return;
  let dim;
  try { dim = world.getDimension(v.dim); } catch (e) { return; }
  const near = dim.getPlayers({ location: { x: v.x, y: v.y, z: v.z }, maxDistance: 80 });
  if (!near.length) return;
  const occupied = (x, y, z) => near.some((pl) => Math.abs(pl.location.x - (x + 0.5)) < 1 && Math.abs(pl.location.z - (z + 0.5)) < 1 && pl.location.y > y - 2 && pl.location.y < y + 1);
  for (const [dx, dy, dz] of mineLayout().nodes) {
    if (Math.random() > 0.6) continue;
    const x = v.x + dx, y = v.y + dy, z = v.z + dz;
    let b; try { b = dim.getBlock({ x, y, z }); } catch (e) { continue; }
    if (!b || !b.isAir || occupied(x, y, z)) continue;
    try { b.setType(pickOre()); particle(dim, "minecraft:villager_happy", { x: x + 0.5, y: y + 0.5, z: z + 0.5 }); } catch (e) {}
  }
  for (const [dx, dz, crop] of farmCells()) {
    const x = v.x + dx, z = v.z + dz;
    let soil, b;
    try { soil = dim.getBlock({ x, y: v.y - 1, z }); b = dim.getBlock({ x, y: v.y, z }); } catch (e) { continue; }
    if (!soil || !b) continue;
    try {
      if (soil.typeId !== "minecraft:farmland") {
        if (soil.typeId === "minecraft:dirt" || soil.typeId === BK.grass) soil.setType("minecraft:farmland"); else continue;
      }
      if (b.isAir) { b.setType(crop); continue; }
      const cr = CROPS[b.typeId];
      if (cr && cr[0] && Math.random() < 0.3) {
        const g = b.permutation.getState(cr[0]) ?? 0;
        if (g < cr[1]) b.setPermutation(b.permutation.withState(cr[0], Math.min(cr[1], g + 1 + Math.floor(Math.random() * 2))));
      }
    } catch (e) {}
  }
}

// =====================================================================
//  冒険バッグ（どこでも開ける自分専用のインベントリ。ゴールドで容量アップ）
// =====================================================================
const BAG_START = 9, BAG_STEP = 9, BAG_MAX = 108, BAG_PER_PAGE = 8;
const BAG_PROTECT = new Set(["rpg:status_book", "rpg:spell_focus", "rpg:mount_whistle", "rpg:admin_wand"]);
function bagCap(p) { return get(p, "bag_cap", BAG_START); }
function bagUpgradeCost(p) { const k = (bagCap(p) - BAG_START) / BAG_STEP + 1; return Math.round(300 * Math.pow(k, 1.6) / 10) * 10; }
// 1つのデータには入りきらないので、27個ずつに分けて保存
function loadBag(p) {
  let all = [];
  for (let i = 0; i < 4; i++) { try { all = all.concat(JSON.parse(p.getDynamicProperty("rpg:bag" + i) ?? "[]")); } catch (e) {} }
  return all;
}
function saveBag(p, list) {
  for (let i = 0; i < 4; i++) {
    const part = list.slice(i * 27, i * 27 + 27);
    p.setDynamicProperty("rpg:bag" + i, part.length ? JSON.stringify(part) : undefined);
  }
}
// エンチャントや耐久値もまとめて保存する
function serializeFull(item) {
  const d = { t: item.typeId, a: item.amount, n: item.nameTag ?? null, l: item.getLore(), m: item.maxAmount ?? 64 };
  try { const en = item.getComponent("minecraft:enchantable"); const list = en?.getEnchantments() ?? []; if (list.length) d.e = list.map((x) => [x.type.id, x.level]); } catch (e) {}
  try { const du = item.getComponent("minecraft:durability"); if (du && du.damage > 0) d.d = du.damage; } catch (e) {}
  return d;
}
function deserializeFull(d, amount) {
  const it = new ItemStack(d.t, amount ?? d.a);
  if (d.n) it.nameTag = d.n;
  if (d.l?.length) it.setLore(d.l);
  if (d.e?.length) { try { const en = it.getComponent("minecraft:enchantable"); for (const [id, lv] of d.e) en.addEnchantment({ type: MC.EnchantmentTypes.get(id), level: lv }); } catch (e) {} }
  if (d.d) { try { it.getComponent("minecraft:durability").damage = d.d; } catch (e) {} }
  return it;
}
// 保存して元に戻せるか確かめる（エンチャントなどが消えてしまう物は預からない）
function canStore(item) {
  if (BAG_PROTECT.has(item.typeId) || SKILL_BY_ITEM[item.typeId] || lossyItem(item)) return false;
  try {
    const d = serializeFull(item), back = serializeFull(deserializeFull(d));
    return JSON.stringify(d.e ?? []) === JSON.stringify(back.e ?? []) && (d.d ?? 0) === (back.d ?? 0);
  } catch (e) { return false; }
}
function bagKey(d) { return [d.t, d.n ?? "", (d.l ?? []).join("|"), JSON.stringify(d.e ?? []), d.d ?? 0].join("#"); }
// バッグに入れる（同じ物は重ねる）。入りきらなかった数を返す
function bagPut(p, list, item) {
  const d = serializeFull(item), key = bagKey(d), max = d.m || 64;
  let left = d.a;
  for (const e of list) {
    if (left <= 0) break;
    if (bagKey(e) !== key || e.a >= max) continue;
    const add = Math.min(left, max - e.a);
    e.a += add; left -= add;
  }
  while (left > 0 && list.length < bagCap(p)) {
    const add = Math.min(left, max);
    list.push({ ...d, a: add }); left -= add;
  }
  return left;
}
function bagCategory(d) {
  const wt = weaponType(d.t);
  if (wt) return "weapon";
  if (/(helmet|chestplate|leggings|boots|_cap|_tunic|_pants)$/.test(d.t)) return "armor";
  if (CONSUMABLES.has(d.t) || /(bread|apple|beef|porkchop|chicken|mutton|potato|carrot|cookie|pie|stew|melon_slice|golden|potion)/.test(d.t)) return "use";
  return "mat";
}
const BAG_CAT = { all: "すべて", weapon: "武器", armor: "防具", use: "消耗品・食べ物", mat: "素材・その他" };
function itemName(d) { return d.n ?? d.t.replace("minecraft:", "").replace("rpg:", ""); }
async function bagMenu(p, page = 0, cat = "all") {
  const list = loadBag(p);
  const shown = list.map((d, i) => [d, i]).filter(([d]) => cat === "all" || bagCategory(d) === cat);
  const pages = Math.max(1, Math.ceil(shown.length / BAG_PER_PAGE));
  page = Math.min(page, pages - 1);
  const cap = bagCap(p);
  const items = [];
  items.push(["§a手に持っている物をしまう", () => bagStoreHand(p, page, cat)]);
  items.push(["§aインベントリの素材・消耗品をまとめてしまう", () => bagStoreAll(p, page, cat)]);
  for (const [d, i] of shown.slice(page * BAG_PER_PAGE, page * BAG_PER_PAGE + BAG_PER_PAGE)) {
    items.push([`${itemName(d)} §r§8×${d.a}${d.e ? " §d✦" : ""}`, () => bagItem(p, i, page, cat)]);
  }
  if (page > 0) items.push(["← 前のページ", () => bagMenu(p, page - 1, cat)]);
  if (page < pages - 1) items.push(["次のページ →", () => bagMenu(p, page + 1, cat)]);
  const cats = Object.keys(BAG_CAT), next = cats[(cats.indexOf(cat) + 1) % cats.length];
  items.push([`表示：${BAG_CAT[cat]} §7（タップで「${BAG_CAT[next]}」へ）`, () => bagMenu(p, 0, next)]);
  items.push(["並べ替え（種類・名前順）", () => {
    const order = { weapon: 0, armor: 1, use: 2, mat: 3 };
    const l = loadBag(p).sort((a, b) => order[bagCategory(a)] - order[bagCategory(b)] || itemName(a).localeCompare(itemName(b)));
    saveBag(p, l); return bagMenu(p, 0, cat);
  }]);
  items.push([cap >= BAG_MAX ? "§8容量は最大です" : `§6容量を増やす §f${cap}→${cap + BAG_STEP} §6(${bagUpgradeCost(p)}G)`, () => bagUpgrade(p, page, cat)]);
  items.push(["戻る", () => mainMenu(p)]);
  return menu(p, "§l冒険バッグ", `§f容量: ${list.length >= cap ? "§c" : "§a"}${list.length}§f / ${cap}  §7（ページ ${page + 1}/${pages}）\n§6所持金: ${getGold(p)}G\n§7どこでも出し入れできる、あなた専用のバッグです。エンチャントや耐久値もそのまま保存されます。`, items);
}
function bagStoreHand(p, page, cat) {
  const item = mainhand(p);
  if (!item) { p.sendMessage("§cしまいたい物を手に持ってください"); return bagMenu(p, page, cat); }
  if (!canStore(item)) { p.sendMessage("§cこのアイテムはバッグに入れられません"); return bagMenu(p, page, cat); }
  const list = loadBag(p), left = bagPut(p, list, item);
  if (left === item.amount) { p.sendMessage("§cバッグがいっぱいです。容量を増やしましょう"); return bagMenu(p, page, cat); }
  saveBag(p, list);
  const eq = p.getComponent("minecraft:equippable");
  if (left > 0) { item.amount = left; eq.setEquipment(EquipmentSlot.Mainhand, item); p.sendMessage(`§e一部だけしまいました（残り ${left}個）`); }
  else eq.setEquipment(EquipmentSlot.Mainhand, undefined);
  sfx(p, "bag");
  return bagMenu(p, page, cat);
}
function bagStoreAll(p, page, cat) {
  const c = inventory(p);
  if (!c) return;
  const list = loadBag(p);
  let moved = 0, full = false;
  for (let i = 9; i < c.size; i++) { // ホットバー（1〜9番目）はそのまま
    const it = c.getItem(i);
    if (!it || it.getLore().length || it.getComponent("minecraft:durability") || !canStore(it)) continue;
    const cg = bagCategory({ t: it.typeId });
    if (cg !== "mat" && cg !== "use") continue;
    const left = bagPut(p, list, it);
    moved += it.amount - left;
    if (left > 0) { it.amount = left; c.setItem(i, it); full = true; break; }
    c.setItem(i, undefined);
  }
  saveBag(p, list);
  p.sendMessage(moved ? `§a${moved}個をバッグにしまいました${full ? "（バッグがいっぱいになりました）" : ""}` : "§7しまえる素材・消耗品がありませんでした（ホットバーと装備品は対象外）");
  if (moved) sfx(p, "bag");
  return bagMenu(p, page, cat);
}
async function bagItem(p, idx, page, cat) {
  const d = loadBag(p)[idx];
  if (!d) return bagMenu(p, page, cat);
  const take = (n) => {
    const list = loadBag(p), e = list[idx];
    if (!e || bagKey(e) !== bagKey(d)) { p.sendMessage("§cバッグの中身が変わっています"); return bagMenu(p, page, cat); }
    n = Math.min(n, e.a);
    give(p, deserializeFull(e, n));
    e.a -= n;
    if (e.a <= 0) list.splice(idx, 1);
    saveBag(p, list);
    sfx(p, "bag");
    return bagMenu(p, page, cat);
  };
  const items = [["全部取り出す", () => take(d.a)]];
  if (d.a > 1) { items.push(["1個取り出す", () => take(1)]); items.push([`半分取り出す（${Math.ceil(d.a / 2)}個）`, () => take(Math.ceil(d.a / 2))]); }
  items.push(["戻る", () => bagMenu(p, page, cat)]);
  const lore = d.l?.length ? "\n" + d.l.join("\n") : "";
  const ench = d.e?.length ? `\n§dエンチャント: ${d.e.map(([id, lv]) => `${id.replace("minecraft:", "")} ${lv}`).join(", ")}` : "";
  return menu(p, "§lバッグの中身", `${itemName(d)} §r×${d.a}${lore}${ench}${d.d ? `\n§7耐久値の減り: ${d.d}` : ""}`, items);
}
function bagUpgrade(p, page, cat) {
  const cap = bagCap(p);
  if (cap >= BAG_MAX) return bagMenu(p, page, cat);
  const cost = bagUpgradeCost(p);
  if (getGold(p) < cost) { p.sendMessage(`§cお金が足りません（${cost}G 必要）`); return bagMenu(p, page, cat); }
  addGold(p, -cost);
  set(p, "bag_cap", cap + BAG_STEP);
  showTitle(p, "§6§lバッグ拡張！", { subtitle: `§f容量 ${cap} → ${cap + BAG_STEP}`, fadeInDuration: 5, stayDuration: 30, fadeOutDuration: 10 });
  sfx(p, "upgrade");
  checkAch(p);
  return bagMenu(p, page, cat);
}

function initPlayer(p) {
  set(p, "level", 1); set(p, "xp", 0); set(p, "points", POINTS_PER_LEVEL);
  for (const k of STAT_KEYS) set(p, k, 0);
  for (const k of Object.keys(SKILLS)) set(p, "sk_" + k, 0);
  setGold(p, 0); set(p, "quest", -1); set(p, "qprog", 0);
  set(p, "cls", -1); set(p, "adv", 0); set(p, "story", 0); set(p, "sstarted", 0); set(p, "sprog", 0);
  set(p, "kills", 0); set(p, "clears", 0); set(p, "k_knight", 0); set(p, "k_boss", 0);
  set(p, "ach", 0);
  for (const f of ["f_enh10", "f_sold", "f_party", "f_wb", "f_dailyall"]) set(p, f, 0);
  for (const k of ["k_king", "k_inferno", "k_void", "crafts", "craft_xp", "pet_xp", "pet_out", "pvp_w", "pvp_l"]) set(p, k, 0);
  set(p, "pet_type", -1); set(p, "pet_lv", 1); set(p, "craft_lv", 1); set(p, "pvp", 1000);
  set(p, "reb", 0); set(p, "chests", 0); set(p, "mount_lv", 1);
  for (const k of ["tut", "tut_open", "tut_skill", "tut_guild", "k_abyss", "f_unique", "k_elite", "bank", "f_set4", "f_raid", "f_season", "sq_done", "rested_until"]) set(p, k, 0);
  set(p, "sq_idx", -1); set(p, "fortune_day", -1);
  p.setDynamicProperty("rpg:warps_found", undefined); p.setDynamicProperty("rpg:xtitles", undefined);
  for (const k of Object.keys(LIFE)) { set(p, `life_${k}_lv`, 1); set(p, `life_${k}_xp`, 0); }
  despawnPet(p.id);
  set(p, "mp", maxMp(p));
  p.setDynamicProperty("rpg:title", undefined);
  applyTitle(p);
  p.setDynamicProperty("rpg:init", true);
}

world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
  try { hudApplied.delete(player.id); applyVanillaHud(player, true); syncXpBar(player, true); } catch (e) {}
  if (!initialSpawn) { try { dungeonRespawn(player); } catch (e) {} }
  if (!player.getDynamicProperty("rpg:init")) {
    initPlayer(player);
    give(player, new ItemStack(T.BOOK, 1));
    give(player, new ItemStack(SKILLS.fireball.item, 1));
    give(player, new ItemStack("rpg:spell_focus", 1));
    system.runTimeout(() => { try { if (isMobile(player)) player.sendMessage("§bスマホで遊んでいるので、武器を持って「しゃがむ」と武器スキルが出ます。§7（メニューの「操作モード」で変更できます）"); } catch (e) {} }, 80);
    player.sendMessage("§6RPGの世界へようこそ！ §fステータスの書を使うとメニューが開きます。");
  } else if (initialSpawn) {
    player.sendMessage(`§7おかえり！ 現在 Lv.${get(player, "level", 1)} ${clsName(player)}`);
  }
  if (initialSpawn) {
    system.runTimeout(() => { if (valid(player)) { loginCheck(player); claimPayout(player); if (isAdmin(player) && !hasItem(player, "rpg:admin_wand")) give(player, new ItemStack("rpg:admin_wand", 1)); } }, 60);
    // ギルドのメンバー名を最新に
    try {
      const gid = guildIdOf(player), gs = loadGuilds();
      if (gid && gs[gid]?.members[player.id] && gs[gid].members[player.id] !== player.name) { gs[gid].members[player.id] = player.name; saveGuilds(gs); }
    } catch (e) {}
    if (clsIndex(player) < 0 && get(player, "level", 1) >= 3) player.sendMessage("§2メニューの「職業を選ぶ」から職業を決めよう！");
    if (worldEvent) player.sendMessage(`§d開催中のワールドイベント: ${eventName(worldEvent.type)}`);
  }
  // 前からいるプレイヤーはチュートリアルを自動で完了扱いに
  if (player.getDynamicProperty("rpg:tut") === undefined) set(player, "tut", get(player, "level", 1) >= 5 ? TUTORIAL.length : 0);
  refreshEquip(player);
  applyStats(player);
  applyTitle(player);
});

world.afterEvents.playerLeave.subscribe(({ playerId }) => {
  despawnPet(playerId);
  removeMount(playerId);
  ctrlCache.delete(playerId); sneakPrev.delete(playerId); lifeZoneLast.delete(playerId);
  removeHpBar(playerId);
  arenaLeave(playerId);
  guildInvites.delete(playerId);
  // パーティはワールドに保存されるので、退出しても抜けません
  invites.delete(playerId);
  equipCache.delete(playerId);
  hudHold.delete(playerId);
});

world.afterEvents.itemUse.subscribe(({ source: p, itemStack }) => {
  if (!p || p.typeId !== "minecraft:player" || !itemStack) return;
  const id = itemStack.typeId;
  if (id === T.BOOK) { mainMenu(p); return; }
  if (id === "rpg:admin_wand") {
    if (isAdmin(p)) { adminMenu(p); return; }
    p.sendMessage("§c管理者の杖は管理者だけが使えます");
    removeItem(p, "rpg:admin_wand", 1);
    return;
  }
  if (SUMMON_ITEMS[id]) { p.sendMessage("§7古い召喚の品だ…。今は遺跡のポータルからボスのいるダンジョンへ行ける。商人に売ることができる"); return; }
  if (id === T.WHISTLE) { toggleMount(p); return; }
  if (id === "rpg:spell_focus") { comboInput(p); return; }
  if (weaponSkillKey(id)) { castWeapon(p, itemStack); return; }
  if (id === T.DKEY) { const D = dungeonOfPlayer(p.id); if (D) dungeonInsideMenu(p, D); else if (!loadVillageCached()) dungeonMenu(p); else p.sendMessage("§7ダンジョンには、始まりの遺跡の中央にあるポータルから入れます（無料）"); return; }
  if (id === T.EGG) { hatchEgg(p); return; }
  if (CONSUMABLES.has(id)) { useConsumable(p, id); return; }
  const sk = SKILL_BY_ITEM[id];
  if (sk) cast(p, sk, itemStack);
});

const talkCd = new Map();
world.afterEvents.playerInteractWithEntity.subscribe(({ player, target }) => {
  if (target?.typeId === T.CHEST) { openChest(player, target); return; }
  const other = { [T.INN]: innMenu, [T.FORTUNE]: fortuneMenu, [T.VQUEST]: villagerQuestMenu, [T.MERCHANT]: merchantMenu }[target?.typeId];
  if (other || target?.typeId === T.WARP) {
    const t0 = system.currentTick;
    if ((talkCd.get(player.id) ?? 0) > t0) return;
    talkCd.set(player.id, t0 + 10);
    if (target.typeId === T.WARP) touchWarpStone(player, target); else other(player, target);
    return;
  }
  if (target?.typeId !== T.NPC) return;
  const now = system.currentTick;
  if ((talkCd.get(player.id) ?? 0) > now) return;
  talkCd.set(player.id, now + 10);
  guildMenu(player);
});

world.afterEvents.entityDie.subscribe(({ deadEntity, damageSource }) => {
  let deadId;
  try { deadId = deadEntity.id; } catch (e) {}
  // ダンジョンの敵が倒されたことを記録
  const Dd = deadId ? dungeonOfMob(deadId) : null;
  if (Dd) { Dd.dead.add(deadId); Dd.kills++; }
  // ペットが倒れた
  try {
    const owner = deadEntity.getDynamicProperty("rpg:owner");
    if (typeof owner === "string") { petDied(owner, deadId); return; }
  } catch (e) {}
  // アリーナ中のプレイヤーが倒れた
  if (deadEntity.typeId === "minecraft:player" && arena.match && (arena.match.a === deadId || arena.match.b === deadId)) {
    endMatch(arena.match.a === deadId ? arena.match.b : arena.match.a, "相手が倒れた");
  }

  let killer = damageSource?.damagingEntity;
  // ペットが倒した敵は飼い主の手柄
  try {
    const owner = killer?.getDynamicProperty("rpg:owner");
    if (typeof owner === "string") killer = playerById(owner);
  } catch (e) {}
  if (deadId) hpBarTargetDied(deadId);
  if (deadEntity.typeId === T.WARP) { const ws = loadWarps(); if (ws[deadId]) { delete ws[deadId]; saveWarps(ws); } return; }
  if (!killer || killer.typeId !== "minecraft:player") return;
  try { if (deadEntity.getDynamicProperty("rpg:final") === true) finalBossDefeated(killer); } catch (e) {}
  const typeId = deadEntity.typeId;
  if (typeId === "minecraft:player") return;
  let loc = killer.location, dim = killer.dimension;
  try { loc = { ...deadEntity.location }; dim = deadEntity.dimension; } catch (e) {}
  // このあと出てくるドロップを、倒したプレイヤーのインベントリへ
  if (cfg().autoloot) lootWatch.push({ player: killer.id, dim: dim.id, loc, until: system.currentTick + 6 });

  const monster = typeId in XP_BY_TYPE || isMonster(deadEntity);
  const L = monster ? levelOf(deadEntity) : 1;
  const mult = 1 + 0.15 * (L - 1);
  let isElite = false;
  try { isElite = deadEntity.getDynamicProperty("rpg:elite") === true; } catch (e) {}
  if (isElite) inc(killer, "k_elite");
  // 経験値ボーナス（イベント・時間・ギルド・転生・宿屋など）は合計3倍までに抑える
  const xpBoost = Math.min(3, xpMult() * (1 + guildBonus(killer)) * (1 + REBIRTH_XP * Math.min(10, get(killer, "reb"))) * personalXpMult(killer));
  const xp = Math.round((XP_BY_TYPE[typeId] ?? (monster ? 6 : 1)) * (isElite ? 3 : 1) * mult * xpBoost * (cfg().xp / 100));
  const baseGold = typeId === T.BOSS ? 200 : typeId === T.KNIGHT ? 10 : monster ? 1 + Math.floor(Math.random() * 3) : 0;
  const gold = Math.round(baseGold * mult * goldMult() * (cfg().gold / 100) * personalGoldMult(killer));

  for (const m of partyNear(killer, 32)) {
    const share = m.id === killer.id ? 1 : 0.5;
    const got = Math.max(1, Math.round(xp * share));
    addXp(m, got);
    progressQuest(m, typeId);
    storyKill(m, typeId);
    dailyEvent(m, "kill", typeId, monster);
    if (m.id !== killer.id) notify(m, `§b仲間の討伐 +${got} XP`);
  }
  if (monster) { ensureSeason(killer); inc(killer, "s_kills"); inc(killer, "kills"); addGuildExp(killer, 1); petGainXp(killer, Math.ceil(xp * 0.5)); }
  if (monster && season()?.[0] === "ハロウィン" && Math.random() < 0.1) { give(killer, new ItemStack("minecraft:pumpkin_pie", 1)); notify(killer, "§6トリック・オア・トリート！ パンプキンパイを手に入れた"); }
  if (typeId === T.KNIGHT) inc(killer, "k_knight");
  const bossCounter = { [T.BOSS]: "k_boss", [T.KING]: "k_king", [T.INFERNO]: "k_inferno", [T.VOID]: "k_void" }[typeId];
  if (bossCounter) for (const m of partyNear(killer, 48)) { inc(m, bossCounter); checkAch(m); }
  if (gold) addGold(killer, gold);
  notify(killer, `§b+${xp} XP${gold ? `  §6+${gold}G` : ""}${xpBoost > 1.05 ? ` §d(XP×${xpBoost.toFixed(1)})` : ""}`);
  if (monster) { try { onKillV25(killer, deadEntity, typeId, dim, loc); } catch (e) {} }

  const baseChance = typeId === T.MIMIC ? 1 : typeId === T.KNIGHT || typeId === T.MAGE ? 0.2 : BOSS_TYPES.includes(typeId) ? 0 : monster ? 0.06 : 0;
  const setKey = Object.keys(SETS).find((k) => SETS[k].from.includes(typeId));
  if (Math.random() < (isElite ? 1 : baseChance * (1 + 0.03 * (L - 1)) * (cfg().drop / 100) * timeDropMult() * personalDropMult(killer))) dropGear(dim, loc, rollRarity(L), get(killer, "level", 1), killer.name, setKey && Math.random() < 0.6 ? setKey : undefined);
  if (BOSS_TYPES.includes(typeId)) {
    const [minR, upChance] = BOSS_GEAR[typeId];
    world.sendMessage(`§6§l${killer.name} たちが${MOB_JP[typeId]}を討伐した！`);
    for (let i = 0; i < 2; i++) dropGear(dim, loc, Math.min(3, minR + (Math.random() < upChance ? 1 : 0)), get(killer, "level", 1), killer.name, setKey);
    if (Math.random() < 0.35) giveAcc(killer, makeAcc(Math.min(3, minR + (Math.random() < upChance ? 1 : 0)), get(killer, "level", 1)));
    if (typeId === T.BOSS && Math.random() < 0.3) { try { dim.spawnItem(new ItemStack("rpg:inferno_sigil", 1), loc); } catch (e) {} }
    if (typeId === T.INFERNO && Math.random() < 0.3) { try { dim.spawnItem(new ItemStack("rpg:void_sigil", 1), loc); } catch (e) {} }
    for (const [uid, u] of Object.entries(UNIQUE)) {
      if (u.from !== typeId || Math.random() >= u.chance * (cfg().drop / 100)) continue;
      give(killer, makeUnique(uid, get(killer, "level", 1)));
      set(killer, "f_unique", 1);
      world.sendMessage(`§6§l★ ${killer.name} がユニーク武器「${u.name}§6§l」を手に入れた！`);
      for (const pl of allPlayers()) pl.playSound("random.totem");
    }
  }
});

world.afterEvents.entityHurt.subscribe(({ hurtEntity, damageSource, damage }) => {
  const attacker = damageSource?.damagingEntity;
  if (!attacker) return;
  try {
    const hp = hurtEntity.getComponent("minecraft:health");
    if (!hp || hp.currentValue <= 0) return;
    if (hurtEntity.typeId === "minecraft:player") {
      if (attacker.typeId === "minecraft:player") {
        if (arenaHit(attacker, hurtEntity, damage, damageSource.cause, hp)) return;
        if (sameParty(attacker, hurtEntity)) hp.setCurrentValue(Math.min(hp.effectiveMax, hp.currentValue + damage));
        return;
      }
      if (isMonster(attacker)) {
        const ex = damage * enemyK() * (levelOf(attacker) - 1);
        if (ex > 0) hp.setCurrentValue(Math.max(1, hp.currentValue - ex));
        try { mobHitFx(attacker, hurtEntity); } catch (e) {}
        // 剣士は受けるダメージが少し減る（上位職はさらに）
        if (clsKey(hurtEntity) === "warrior") {
          const red = isAdv(hurtEntity) ? (advPath(hurtEntity) === 2 ? 0.05 : 0.2) : 0.1;
          const back = (damage + Math.max(0, ex)) * red;
          if (hp.currentValue > 0) hp.setCurrentValue(Math.min(hp.effectiveMax, hp.currentValue + back));
        }
        // 防具の特殊効果
        const guard = fxOf(hurtEntity, "守護");
        if (guard && Math.random() < 0.1 * guard && hp.currentValue > 0) {
          hp.setCurrentValue(Math.min(hp.effectiveMax, hp.currentValue + damage + Math.max(0, ex)));
          notify(hurtEntity, "§b§l守護！ §r§7攻撃を無効にした", 20);
        }
        const counter = fxOf(hurtEntity, "反撃");
        if (counter) { try { attacker.applyDamage(Math.max(1, damage * 0.3 * counter), { cause: EntityDamageCause.thorns, damagingEntity: hurtEntity }); } catch (e) {} }
        // 僧侶のパッシブ「神の加護」
        if (clsKey(hurtEntity) === "priest" && hp.currentValue > 0 && hp.currentValue <= hp.effectiveMax * 0.2 && (priestCd.get(hurtEntity.id) ?? 0) <= system.currentTick) {
          priestCd.set(hurtEntity.id, system.currentTick + (isAdv(hurtEntity) ? 3 : 5) * 60 * 20);
          hp.setCurrentValue(hp.effectiveMax * 0.5);
          for (let i = 0; i < 10; i++) particle(hurtEntity.dimension, "minecraft:totem_particle", hurtEntity.getHeadLocation());
          showTitle(hurtEntity, "§e§l神の加護", { subtitle: "§fHPが回復した", fadeInDuration: 2, stayDuration: 25, fadeOutDuration: 5 });
          hurtEntity.playSound("random.totem");
        }
        // スケルトン魔導士の矢には呪いがかかっている
        if (attacker.typeId === T.MAGE) {
          hurtEntity.addEffect("slowness", 60, { amplifier: 1 });
          hurtEntity.addEffect("weakness", 60, { amplifier: 0 });
          particle(hurtEntity.dimension, "minecraft:soul_particle", hurtEntity.getHeadLocation());
        }
      }
      return;
    }
    // ペットの攻撃：レベルに応じて追加ダメージ
    let petOwner;
    try { petOwner = attacker.getDynamicProperty("rpg:owner"); } catch (e) {}
    if (typeof petOwner === "string") {
      if (!isMonster(hurtEntity)) return;
      const o = playerById(petOwner);
      const bonus = o ? get(o, "pet_lv", 1) * 0.6 : 0;
      const L = levelOf(hurtEntity);
      const net = bonus - damage * (1 - 1 / (1 + enemyK() * (L - 1)));
      if (Math.abs(net) > 0.01) hp.setCurrentValue(Math.min(hp.effectiveMax, Math.max(1, hp.currentValue - net)));
      return;
    }
    if (attacker.typeId !== "minecraft:player" || !isMonster(hurtEntity)) return;
    const L = levelOf(hurtEntity);
    const cause = damageSource.cause;
    let bonus = 0;
    if (cause === EntityDamageCause.entityAttack) {
      bonus = strBonus(attacker) + damage * meleeMult(attacker);
      // ユニーク武器の特殊効果
      const mh = mainhand(attacker)?.typeId;
      if (mh === "rpg:demon_blade" && Math.random() < 0.15) {
        bonus += 8 + stat(attacker, "str") * 0.3;
        particle(hurtEntity.dimension, "minecraft:huge_explosion_emitter", hurtEntity.location);
        notify(attacker, "§5§l闇の爆発！");
      } else if (mh === "rpg:void_blade") {
        hurtEntity.addEffect("wither", 60, { amplifier: 1 });
      } else if (mh === "rpg:inferno_staff") {
        hurtEntity.setOnFire(3, true);
      } else if (UNIQUE[mh]?.cls) {
        bonus += classWeaponHit(attacker, hurtEntity, mh, damage);
      }
      if (rampageOn(attacker)) { try { const ah = attacker.getComponent("minecraft:health"); ah?.setCurrentValue(Math.min(ah.effectiveMax, ah.currentValue + damage * 0.15)); } catch (e) {} }
      // 剣士のパッシブ「不屈」
      if (clsKey(attacker) === "warrior") {
        const ah = attacker.getComponent("minecraft:health");
        if (ah && ah.currentValue <= ah.effectiveMax * 0.3) bonus += damage * (isAdv(attacker) ? 0.8 : 0.5);
      }
      // 盗賊のパッシブ「早業」（1体から盗めるのは1回だけ）
      if (clsKey(attacker) === "thief" && Math.random() < (isAdv(attacker) ? (advPath(attacker) === 2 ? 0.2 : 0.12) : 0.08)) {
        let stolen = false;
        try { stolen = hurtEntity.getDynamicProperty("rpg:stolen") === true; } catch (e) {}
        if (!stolen) {
          try { hurtEntity.setDynamicProperty("rpg:stolen", true); } catch (e) {}
          const g = Math.max(1, Math.round((3 + L * 1.5) * (cfg().gold / 100)));
          addGold(attacker, g); inc(attacker, "stolen_g", g);
          notify(attacker, `§e§l早業！ §r§6${g}G を盗んだ`, 20);
          particle(hurtEntity.dimension, "minecraft:villager_happy", hurtEntity.getHeadLocation());
        }
      }
      // 武器の特殊効果「連撃」
      const multi = fxOf(attacker, "連撃");
      if (multi && Math.random() < 0.15 * multi) { bonus += damage * 0.6; notify(attacker, "§c§l連撃！", 20); particle(hurtEntity.dimension, "minecraft:critical_hit_emitter", hurtEntity.location); }
      // 武器の種類ごとの通常攻撃
      const wt = weaponType(mh);
      if (wt === "sword") {
        const st = swordCombo.get(attacker.id);
        const now = system.currentTick;
        const cnt = st && now - st.t < 40 ? st.n + 1 : 1;
        swordCombo.set(attacker.id, { n: cnt, t: now });
        if (cnt % 3 === 0) { bonus += (damage + bonus) * 0.5; notify(attacker, "§e§l三連撃！", 20); particle(hurtEntity.dimension, "minecraft:critical_hit_emitter", hurtEntity.location); }
      } else if (wt === "axe") {
        if (Math.random() < 0.2) { hurtEntity.addEffect("weakness", 60, { amplifier: 1 }); notify(attacker, "§6防御くずし！（敵の攻撃力ダウン）", 20); }
      } else if (wt === "staff") {
        bonus += soft(stat(attacker, "int")) * 0.5; // 杖は魔力で殴る
      } else if (wt === "mace") {
        if (Math.random() < 0.25) { hurtEntity.addEffect("slowness", 20, { amplifier: 5 }); notify(attacker, "§eスタン！", 20); }
      }
    }
    else if (cause === EntityDamageCause.projectile) {
      bonus = damage * bowMult(attacker) + (bowMult(attacker) ? strBonus(attacker) * 0.5 : 0);
      // 弓使いのパッシブ「狩人の目」
      if (clsKey(attacker) === "archer" && dist(attacker.location, hurtEntity.location) >= 10) bonus += damage * (isAdv(attacker) ? 0.4 : 0.25);
      if (mainhand(attacker)?.typeId === "rpg:gale_bow" && clsKey(attacker) === "archer") bonus += damage * 0.2;
    }
    // 武器の特殊効果「処刑」
    const exe = fxOf(attacker, "処刑");
    if (exe && hp.currentValue <= hp.effectiveMax * 0.3) bonus += (damage + bonus) * 0.4 * exe;
    // クリティカル（AGIが高いほど出やすい・弓使いは+5%・特殊効果「会心」で+8%）
    const ck = clsKey(attacker), thief = ck === "thief";
    const critRate = Math.min(thief ? 60 : 45, stat(attacker, "agi") * 0.5 + (ck === "archer" ? 5 : 0) + (thief ? (isAdv(attacker) ? 15 : 10) : 0) + 3 + fxOf(attacker, "会心") * 8);
    const crit = Math.random() * 100 < critRate;
    if (crit) { bonus += (damage + bonus) * (ck === "archer" || thief ? (isAdv(attacker) ? 1.0 : 0.8) : 0.5); inc(attacker, "crits"); }
    const net = bonus - damage * (1 - 1 / (1 + enemyK() * (L - 1)));
    const before = hp.currentValue;
    if (Math.abs(net) > 0.01) hp.setCurrentValue(Math.min(hp.effectiveMax, Math.max(1, hp.currentValue - net)));
    showDamage(hurtEntity, damage + Math.max(0, before - hp.currentValue), crit);
    if (crit) sfx(attacker, "crit");
    // 武器の特殊効果「吸血」
    const drain = fxOf(attacker, "吸血");
    if (drain) { try { const ah = attacker.getComponent("minecraft:health"); ah?.setCurrentValue(Math.min(ah.effectiveMax, ah.currentValue + (damage + Math.max(0, before - hp.currentValue)) * 0.08 * drain)); } catch (e) {} }
    if (hasSet4(attacker, "knight")) { try { const ah = attacker.getComponent("minecraft:health"); ah?.setCurrentValue(Math.min(ah.effectiveMax, ah.currentValue + (damage + bonus) * 0.05)); } catch (e) {} }
    if (cfg().hpbar && !BOSS_TYPES.includes(hurtEntity.typeId)) showHpBar(attacker, hurtEntity, L, hp);
    else notify(attacker, `§cLv.${L} ${mobName(hurtEntity)}  §fHP ${Math.ceil(hp.currentValue)}/${Math.ceil(hp.effectiveMax)}`, 30);
  } catch (e) {}
});


// =====================================================================
//  v2.5 新モンスター・昼夜の湧き・エリアボス・素材クラフト・納品依頼・転職の試練・称号
// =====================================================================
// ---- 新しいモンスター（名前・経験値） ----
const NEW_MOBS = {
  "rpg:horn_rabbit": ["角ウサギ", 4], "rpg:gray_wolf": ["グレイウルフ", 7], "rpg:goblin": ["ゴブリン", 7],
  "rpg:treant": ["トレント", 14], "rpg:wisp": ["ウィスプ", 11], "rpg:goblin_archer": ["ゴブリンアーチャー", 10],
  "rpg:rock_golem": ["岩ゴーレム", 20], "rpg:scorpion": ["大サソリ", 16], "rpg:bandit": ["盗賊", 18],
  "rpg:orc": ["オーク", 28], "rpg:demon_eye": ["デーモンアイ", 24], "rpg:lich": ["リッチ", 34],
  "rpg:flame_imp": ["炎のインプ", 26], "rpg:magma_beast": ["マグマビースト", 34], "rpg:hell_knight": ["獄炎の騎士", 48],
  "rpg:void_walker": ["虚空の歩き手", 50], "rpg:void_eye": ["虚空の眼", 42], "rpg:void_slime": ["虚空スライム", 40],
  "rpg:giant_boar": ["草原の主 ギガントボア", 400], "rpg:elder_treant": ["森の主 エルダートレント", 700],
  "rpg:ancient_golem": ["採石場の主 エンシェントゴーレム", 1000], "rpg:death_knight": ["聖堂の主 デスナイト", 1500],
};
for (const [id, [jp, xp]] of Object.entries(NEW_MOBS)) { MOB_JP[id] = jp; XP_BY_TYPE[id] = xp; WILD_RPG.add(id); }

// ---- エリアボス（そのエリアで魔物を一定数倒すと現れる） ----
const AREA_BOSS = {
  meadow: { type: "rpg:giant_boar",    name: "草原の主 ギガントボア",        area: "ゴブリンの巣", need: 30, minLv: 4,  key: "k_boar",    gear: [1, 0.35] },
  forest: { type: "rpg:elder_treant",  name: "森の主 エルダートレント",      area: "迷いの森の祠", need: 40, minLv: 9,  key: "k_treant",  gear: [1, 0.6] },
  waste:  { type: "rpg:ancient_golem", name: "採石場の主 エンシェントゴーレム", area: "古代の採石場", need: 50, minLv: 16, key: "k_agolem",  gear: [2, 0.35] },
  demon:  { type: "rpg:death_knight",  name: "聖堂の主 デスナイト",          area: "死者の聖堂", need: 60, minLv: 26, key: "k_dknight", gear: [2, 0.6] },
};
for (const b of Object.values(AREA_BOSS)) { BOSS_TYPES.push(b.type); BOSS_MIN_LV[b.type] = b.minLv; BOSS_GEAR[b.type] = b.gear; }

const HIT_FX = {
  "rpg:scorpion": (a, p) => { p.addEffect("poison", 80, { amplifier: 0 }); },
  "rpg:lich": (a, p) => { p.addEffect("wither", 60, { amplifier: 0 }); particle(p.dimension, "minecraft:soul_particle", p.getHeadLocation()); },
  "rpg:flame_imp": (a, p) => p.setOnFire(3, true),
  "rpg:magma_beast": (a, p) => p.setOnFire(3, true),
  "rpg:hell_knight": (a, p) => p.setOnFire(5, true),
  "rpg:void_walker": (a, p) => p.addEffect("blindness", 40, { amplifier: 0 }),
  "rpg:void_eye": (a, p) => p.addEffect("levitation", 20, { amplifier: 0 }),
  "rpg:demon_eye": (a, p) => p.addEffect("weakness", 60, { amplifier: 0 }),
  "rpg:wisp": (a, p) => p.addEffect("slowness", 40, { amplifier: 0 }),
  "rpg:gray_wolf": (a, p) => { if (Math.random() < 0.15) p.addEffect("slowness", 30, { amplifier: 1 }); },
  "rpg:bandit": (a, p) => {
    if (Math.random() >= 0.3) return;
    const g = Math.min(getGold(p), 5 + Math.floor(Math.random() * 16));
    if (g <= 0) return;
    addGold(p, -g);
    a.setDynamicProperty("rpg:stolen", (a.getDynamicProperty("rpg:stolen") ?? 0) + g);
    notify(p, `§c盗賊に ${g}G 盗まれた！ §7倒せば取り返せる`);
  },
};
function mobHitFx(attacker, p) { const f = HIT_FX[attacker.typeId]; if (f) f(attacker, p); }

// ---- エリアボスの技 ----
function charge(b, players, name, dmg) {
  const t = pick(players), dim = b.dimension;
  notify(t, `§6§l${name}が突進してくる！ よけろ！`, 30);
  sound(dim, "mob.ravager.roar", b.location);
  system.runTimeout(() => {
    if (!valid(b) || !valid(t)) return;
    const dx = t.location.x - b.location.x, dz = t.location.z - b.location.z, len = Math.hypot(dx, dz) || 1;
    try { b.teleport({ x: t.location.x - (dx / len) * 1.5, y: t.location.y, z: t.location.z - (dz / len) * 1.5 }); } catch (e) {}
    particle(dim, "minecraft:huge_explosion_emitter", b.location);
    for (const pl of dim.getPlayers({ location: b.location, maxDistance: 3.5 })) {
      try { pl.applyDamage(dmg, { cause: EntityDamageCause.entityAttack, damagingEntity: b }); pl.applyKnockback({ x: (dx / len) * 1.2, z: (dz / len) * 1.2 }, 0.4); } catch (e) {}
    }
  }, 25);
}
Object.assign(BOSS_AI, {
  "rpg:giant_boar": {
    name: "ギガントボア", interval: [6, 4],
    phase2(b) { summonMinions(b, 3, "rpg:horn_rabbit", "§6ギガントボアが仲間を呼んだ！", 6); },
    moves: [
      (b, ph, players) => charge(b, players, "ギガントボア", ph === 2 ? 9 : 6),
      (b, ph) => shockwave(b, ph, 5, "§6§lギガントボアが地面を踏み鳴らす…！", (pl) => pl.addEffect("slowness", 60, { amplifier: 1 })),
      (b, ph) => summonMinions(b, ph === 2 ? 2 : 1, "rpg:horn_rabbit", "§6角ウサギが集まってきた！", 5),
    ],
  },
  "rpg:elder_treant": {
    name: "エルダートレント", interval: [7, 4],
    phase2(b) { summonMinions(b, 3, "rpg:wisp", "§2森の精霊たちが集まってきた！", 6); },
    moves: [
      (b, ph, players) => areaStrike(b, pick(players), 3, ph === 2 ? 9 : 6, "minecraft:villager_happy", "§2§l足元から根が伸びてくる… 動け！", (pl) => pl.addEffect("slowness", 80, { amplifier: 2 })),
      (b, ph) => shockwave(b, ph, 6, "§2§lエルダートレントが毒の花粉をまき散らす…", (pl) => pl.addEffect("poison", 80, { amplifier: 0 })),
      (b, ph) => summonMinions(b, ph === 2 ? 2 : 1, "rpg:treant", "§2トレントが目を覚ました！", 4),
    ],
  },
  "rpg:ancient_golem": {
    name: "エンシェントゴーレム", interval: [7, 4],
    phase2(b) { summonMinions(b, 2, "rpg:rock_golem", "§7岩ゴーレムが動き出した！", 4); },
    moves: [
      (b, ph) => shockwave(b, ph, 8, "§7§lエンシェントゴーレムが拳を振り上げた… 離れろ！", (pl) => pl.applyKnockback({ x: Math.random() - 0.5, z: Math.random() - 0.5 }, 0.8)),
      (b, ph, players) => areaStrike(b, pick(players), 3, ph === 2 ? 12 : 8, "minecraft:huge_explosion_emitter", "§7§l頭上から岩が降ってくる！", null),
      (b, ph, players) => charge(b, players, "エンシェントゴーレム", ph === 2 ? 12 : 8),
    ],
  },
  "rpg:death_knight": {
    name: "デスナイト", interval: [6, 4],
    phase2(b) { summonMinions(b, 3, T.KNIGHT, "§4デスナイトが闇の騎士団を呼び出した！", 6); },
    moves: [
      (b, ph, players) => blink(b, players, "デスナイト"),
      (b, ph, players) => areaStrike(b, pick(players), 3, ph === 2 ? 14 : 10, "minecraft:soul_particle", "§4§l死の刻印が刻まれた… 逃げろ！", (pl) => pl.addEffect("wither", 80, { amplifier: 1 })),
      (b, ph) => shockwave(b, ph, 7, "§4§lデスナイトが闇の力を解き放つ…", (pl) => pl.addEffect("blindness", 40, { amplifier: 0 })),
      (b, ph) => summonMinions(b, ph === 2 ? 2 : 1, T.KNIGHT, "§4闇の騎士が現れた！", 4),
    ],
  },
});
// ---- 魔物図鑑 ----
// ダンジョンごとに、初めて出てくる魔物を並べる
const BESTIARY = [];
DIFFS.forEach((d, i) => { for (const t of [...d.pool, ...d.late]) if (t.startsWith("rpg:") && (NEW_MOBS[t] || WILD_RPG.has(t)) && !BESTIARY.some(([x]) => x === t)) BESTIARY.push([t, i]); });
const BESTIARY_NOTE = {
  "rpg:horn_rabbit": "すばしっこい。獣の角を落とす", "rpg:goblin": "群れで襲ってくる", "rpg:gray_wolf": "群れ。かまれると足が遅くなる",
  "rpg:treant": "硬くて遅い。古木の枝を落とす", "rpg:wisp": "魔法の矢。当たると鈍足", "rpg:goblin_archer": "遠くから弓で狙う",
  "rpg:rock_golem": "とても硬い。岩の核を落とす", "rpg:scorpion": "毒のハサミ", "rpg:bandit": "お金を盗む！ 倒すと取り返せる",
  "rpg:orc": "力自慢。闇の結晶を落とす", "rpg:demon_eye": "遠距離。当たると攻撃力ダウン", "rpg:lich": "呪いの魔法（ウィザー）",
  "rpg:flame_imp": "素早い炎の小鬼。燃やしてくる", "rpg:magma_beast": "灼熱の獣", "rpg:hell_knight": "炎獄の火山を守る騎士",
  "rpg:void_slime": "虚空のスライム", "rpg:void_eye": "当たると浮き上がる", "rpg:void_walker": "瞬間移動で迫ってくる",
  "rpg:slime": "どこにでもいるスライム", "rpg:skeleton_mage": "呪いの矢", "rpg:dark_knight": "強力な闇の騎士",
};
function bk(p, typeId) { return get(p, "bk_" + typeId.split(":")[1]); }
function bestiaryDone(p) { return BESTIARY.filter(([t]) => bk(p, t) > 0).length; }
async function bestiaryMenu(p) {
  const lines = [];
  let last = -1;
  for (const [t, a] of BESTIARY) {
    if (a !== last) { lines.push(`§6― ${a + 1}. ${DIFFS[a].name} ―`); last = a; }
    const n = bk(p, t);
    lines.push(n > 0 ? `§f${MOB_JP[t]} §7×${n}  §8${BESTIARY_NOTE[t] ?? ""}` : "§8？？？（まだ倒していない）");
  }
  lines.push("§6― ダンジョンの主 ―");
  for (const B of Object.values(AREA_BOSS)) lines.push(get(p, B.key) > 0 ? `§e${B.name} §7×${get(p, B.key)}` : `§8？？？ §7（${B.area}の奥にいる）`);
  return menu(p, "§l魔物図鑑", `§e登録 ${bestiaryDone(p)} / ${BESTIARY.length}\n§7全部埋めると称号「魔物博士」\n\n` + lines.join("\n"), [["戻る", () => mainMenu(p)]]);
}

// ---- 称号（実績以外でもらえる称号） ----
function addTitle(p, t) {
  const list = extraTitles(p);
  if (list.includes(t)) return;
  list.push(t);
  p.setDynamicProperty("rpg:xtitles", JSON.stringify(list));
  p.sendMessage(`§6★ 称号 [${t}] を手に入れた！ §7メニューの「実績・称号」からつけられます`);
  sfx(p, "achieve");
}

// ---- 倒したときの追加処理（図鑑・エリアボス・盗賊） ----
function onKillV25(killer, dead, typeId, dim, loc) {
  const isNew = NEW_MOBS[typeId] || WILD_RPG.has(typeId);
  if (isNew) {
    const k = "bk_" + typeId.split(":")[1];
    if (get(killer, k) === 0 && BESTIARY.some(([t]) => t === typeId)) notify(killer, `§a魔物図鑑に「${MOB_JP[typeId]}」が登録された！`, 60);
    inc(killer, k);
  }
  if (inInstanceArea(dim.id, loc)) inc(killer, "k_night"); // ダンジョンで倒した数（実績用。保存名は昔のまま）
  if (typeId === "rpg:bandit") {
    try { const g = dead.getDynamicProperty("rpg:stolen") ?? 0; if (g > 0) { addGold(killer, g); notify(killer, `§6盗まれた ${g}G を取り返した！`); } } catch (e) {}
  }
  for (const B of Object.values(AREA_BOSS)) if (B.type === typeId && Math.random() < 0.25) giveAcc(killer, makeAcc(B.gear[0], get(killer, "level", 1)));
  for (const B of Object.values(AREA_BOSS)) if (B.type === typeId) for (const m of partyNear(killer, 48)) { inc(m, B.key); try { weeklyEvent(m, "areaboss"); guildQuestEvent(m, "areaboss"); } catch (e) {} checkAch(m); }
}

// =====================================================================
//  素材クラフト：装備づくり（採掘Lvで品質が上がる）
// =====================================================================
const QUALITY = [
  { name: "並",   c: "§f", mult: 1.0, lv: 1 },
  { name: "良質", c: "§a", mult: 1.3, lv: 5 },
  { name: "上質", c: "§9", mult: 1.6, lv: 15 },
  { name: "極上", c: "§6", mult: 2.0, lv: 30 },
];
const GEAR_RECIPES = [
  { name: "鋼の剣",     out: "minecraft:iron_sword",        life: 1,  stats: { str: 3 },         mats: [["minecraft:iron_ingot", 6, "鉄インゴット"], ["minecraft:coal", 4, "石炭"], ["rpg:wolf_fang", 2, "狼の牙"]] },
  { name: "狩人の弓",   out: "minecraft:bow",               life: 3,  stats: { agi: 3, str: 1 }, mats: [["rpg:ancient_wood", 3, "古木の枝"], ["minecraft:leather", 2, "革"], ["rpg:beast_horn", 2, "獣の角"]] },
  { name: "狼牙の兜",   out: "minecraft:iron_helmet",       life: 3,  stats: { vit: 2, agi: 1 }, mats: [["minecraft:iron_ingot", 5, "鉄インゴット"], ["rpg:wolf_fang", 3, "狼の牙"]] },
  { name: "疾風の靴",   out: "minecraft:iron_boots",        life: 5,  stats: { agi: 3 },         mats: [["minecraft:iron_ingot", 4, "鉄インゴット"], ["rpg:beast_horn", 3, "獣の角"], ["rpg:spirit_dust", 1, "精霊の粉"]] },
  { name: "岩の鎧",     out: "minecraft:iron_chestplate",   life: 8,  stats: { vit: 4, str: 1 }, mats: [["minecraft:iron_ingot", 8, "鉄インゴット"], ["rpg:golem_core", 2, "岩の核"]] },
  { name: "毒牙の斧",   out: "minecraft:iron_axe",          life: 10, stats: { str: 4, agi: 1 }, mats: [["minecraft:iron_ingot", 5, "鉄インゴット"], ["rpg:venom_sac", 2, "毒袋"], ["rpg:wolf_fang", 2, "狼の牙"]] },
  { name: "精霊の脚甲", out: "minecraft:iron_leggings",     life: 12, stats: { int: 3, vit: 2 }, mats: [["minecraft:iron_ingot", 7, "鉄インゴット"], ["rpg:spirit_dust", 3, "精霊の粉"], ["minecraft:lapis_lazuli", 4, "ラピスラズリ"]] },
  { name: "闇晶の剣",   out: "minecraft:diamond_sword",     life: 15, stats: { str: 6, int: 2 }, mats: [["minecraft:diamond", 2, "ダイヤモンド"], ["rpg:dark_crystal", 3, "闇の結晶"]] },
  { name: "闇晶の鎧",   out: "minecraft:diamond_chestplate", life: 18, stats: { vit: 6, str: 2 }, mats: [["minecraft:diamond", 4, "ダイヤモンド"], ["rpg:dark_crystal", 4, "闇の結晶"], ["rpg:golem_core", 2, "岩の核"]] },
  { name: "炎核の大剣", out: "minecraft:diamond_sword",     life: 22, stats: { str: 8, vit: 2 }, mats: [["minecraft:diamond", 3, "ダイヤモンド"], ["rpg:flame_core", 4, "炎のコア"]], set: "inferno" },
  { name: "炎核の鎧",   out: "minecraft:diamond_chestplate", life: 24, stats: { vit: 8, str: 2 }, mats: [["minecraft:diamond", 5, "ダイヤモンド"], ["rpg:flame_core", 5, "炎のコア"]], set: "inferno" },
  { name: "虚空の刃",   out: "minecraft:netherite_sword",   life: 30, stats: { str: 10, agi: 4 }, mats: [["minecraft:diamond", 4, "ダイヤモンド"], ["rpg:void_shard", 5, "虚空の欠片"], ["minecraft:netherite_scrap", 1, "ネザライトの欠片"]], set: "void" },
];
function qualityFor(p) {
  const lv = lifeLv(p, "mine");
  let qi = 0;
  QUALITY.forEach((q, i) => { if (lv >= q.lv) qi = i; });
  // 会心の出来（品質が1段上がる）
  if (qi < QUALITY.length - 1 && Math.random() * 100 < Math.min(20, lv * 0.6)) return [qi + 1, true];
  return [qi, false];
}
function makeCraftGear(r, qi, p) {
  const Q = QUALITY[qi];
  const item = new ItemStack(r.out, 1);
  item.nameTag = `${Q.c}[${Q.name}] ${r.name}`;
  const lore = [`${Q.c}レア度: クラフト（${Q.name}）`];
  const lvBonus = Math.floor(get(p, "level", 1) / 15);
  for (const [k, v] of Object.entries(r.stats)) lore.push(`§a${k.toUpperCase()} +${Math.max(1, Math.round(v * Q.mult)) + lvBonus}`);
  if (r.set && SETS[r.set]) lore.push(`§dセット: ${SETS[r.set].name}`);
  const wk = weaponSkillKey(item.typeId);
  if (wk) lore.push(`§b${WSKILL[wk].sneak ? "しゃがんで右クリック" : "右クリック"}: ${WSKILL[wk].name}`);
  lore.push(`§7作った人: ${p.name}`);
  item.setLore(lore);
  return item;
}
async function gearCraftMenu(p) {
  const lv = lifeLv(p, "mine");
  let qi = 0;
  QUALITY.forEach((q, i) => { if (lv >= q.lv) qi = i; });
  const items = GEAR_RECIPES.map((r, i) => {
    const ok = r.mats.every(([id, n]) => countItem(p, id) >= n);
    return [`${lv >= r.life ? (ok ? "§2" : "§1") : "§8"}${r.name} §r(採掘Lv${r.life})\n§8${Object.entries(r.stats).map(([k, v]) => `${k.toUpperCase()}+${v}`).join(" ")}`, () => gearCraftDetail(p, i)];
  });
  items.push(["戻る", () => craftMenu(p)]);
  return menu(p, "§l装備づくり",
    `§e採掘Lv ${lv} → 品質「${QUALITY[qi].c}${QUALITY[qi].name}§e」（能力×${QUALITY[qi].mult}）\n§7採掘Lv 5で良質・15で上質・30で極上。たまに「会心の出来」で1段上の品質になります。\n§7作った装備は鍛冶屋で強化もできます。\n§2緑＝材料がそろっている`, items);
}
async function gearCraftDetail(p, i) {
  const r = GEAR_RECIPES[i];
  const body = `§e${r.name}\n§7基本性能: ${Object.entries(r.stats).map(([k, v]) => `${k.toUpperCase()}+${v}`).join(" ")}${r.set ? `\n§dセット: ${SETS[r.set]?.name ?? ""}` : ""}\n\n§f材料:\n` +
    r.mats.map(([id, n, jp]) => `${countItem(p, id) >= n ? "§a" : "§c"}${jp} ×${n}（所持 ${countItem(p, id)}）`).join("\n") + `\n\n§7必要な採掘Lv: ${r.life}（今 ${lifeLv(p, "mine")}）`;
  return menu(p, "§l装備づくり", body, [
    ["§a作る", () => {
      if (lifeLv(p, "mine") < r.life) { p.sendMessage(`§c採掘Lv${r.life}が必要です`); return gearCraftMenu(p); }
      if (!r.mats.every(([id, n]) => countItem(p, id) >= n)) { p.sendMessage("§c材料が足りません"); return gearCraftDetail(p, i); }
      for (const [id, n] of r.mats) removeItem(p, id, n);
      const [qi, crit] = qualityFor(p);
      give(p, makeCraftGear(r, qi, p));
      addLife(p, "mine", 10 + r.life);
      inc(p, "crafts"); dailyEvent(p, "craft");
      if (qi === QUALITY.length - 1) set(p, "f_gokujo", 1);
      sfx(p, "craft");
      notify(p, `${crit ? "§6§l会心の出来！ " : ""}§a${QUALITY[qi].c}[${QUALITY[qi].name}]§a ${r.name}を作った！`, 60);
      if (crit && qi >= 2) world.sendMessage(`§6${p.name} が ${QUALITY[qi].c}[${QUALITY[qi].name}] ${r.name}§6 を作り上げた！`);
      checkAch(p);
      return gearCraftDetail(p, i);
    }],
    ["戻る", () => gearCraftMenu(p)],
  ]);
}

// =====================================================================
//  村の納品依頼 ＆ 評判
// =====================================================================
const DELIVERY_POOL = [
  { id: "minecraft:coal", n: 32, jp: "石炭", val: 2, rep: 1 },
  { id: "minecraft:raw_copper", n: 24, jp: "銅の原石", val: 2, rep: 1 },
  { id: "minecraft:raw_iron", n: 20, jp: "鉄の原石", val: 4, rep: 1 },
  { id: "minecraft:raw_gold", n: 8, jp: "金の原石", val: 10, rep: 2 },
  { id: "minecraft:lapis_lazuli", n: 16, jp: "ラピスラズリ", val: 4, rep: 1 },
  { id: "minecraft:redstone", n: 16, jp: "レッドストーン", val: 4, rep: 1 },
  { id: "minecraft:diamond", n: 2, jp: "ダイヤモンド", val: 80, rep: 3 },
  { id: "minecraft:wheat", n: 30, jp: "小麦", val: 2, rep: 0 },
  { id: "minecraft:carrot", n: 30, jp: "ニンジン", val: 2, rep: 0 },
  { id: "minecraft:potato", n: 30, jp: "ジャガイモ", val: 2, rep: 0 },
  { id: "minecraft:beetroot", n: 20, jp: "ビートルート", val: 3, rep: 1 },
  { id: "minecraft:bread", n: 12, jp: "パン", val: 6, rep: 1 },
  { id: "minecraft:cod", n: 8, jp: "タラ", val: 6, rep: 1 },
  { id: "minecraft:salmon", n: 6, jp: "サケ", val: 8, rep: 1 },
  { id: "rpg:beast_horn", n: 5, jp: "獣の角", val: 10, rep: 2 },
  { id: "rpg:wolf_fang", n: 5, jp: "狼の牙", val: 12, rep: 2 },
  { id: "rpg:ancient_wood", n: 6, jp: "古木の枝", val: 14, rep: 2, rank: 1 },
  { id: "rpg:spirit_dust", n: 5, jp: "精霊の粉", val: 16, rep: 2, rank: 1 },
  { id: "rpg:golem_core", n: 3, jp: "岩の核", val: 30, rep: 3, rank: 2 },
  { id: "rpg:venom_sac", n: 4, jp: "毒袋", val: 24, rep: 3, rank: 2 },
  { id: "rpg:dark_crystal", n: 3, jp: "闇の結晶", val: 45, rep: 4, rank: 3 },
  { id: "rpg:hearty_stew", n: 3, jp: "具だくさんシチュー", val: 40, rep: 3, rank: 1 },
  { id: "rpg:fish_meal", n: 3, jp: "焼き魚定食", val: 40, rep: 3, rank: 1 },
];
const REP_RANKS = [[0, "よそ者"], [100, "顔なじみ"], [300, "頼れる人"], [700, "遺跡の恩人"], [1500, "遺跡の英雄"]];
function repRank(p) { const r = get(p, "rep"); let i = 0; REP_RANKS.forEach(([v], k) => { if (r >= v) i = k; }); return i; }
function loadOrders(p) {
  let list = [];
  try { list = JSON.parse(p.getDynamicProperty("rpg:dlv") ?? "[]"); } catch (e) {}
  const rank = repRank(p);
  const pool = DELIVERY_POOL.map((d, i) => i).filter((i) => (DELIVERY_POOL[i].rank ?? 0) <= rank);
  list = list.filter((i) => DELIVERY_POOL[i] && (DELIVERY_POOL[i].rank ?? 0) <= rank);
  while (list.length < 3) {
    const cand = pool.filter((i) => !list.includes(i));
    if (!cand.length) break;
    list.push(pick(cand));
  }
  p.setDynamicProperty("rpg:dlv", JSON.stringify(list));
  return list;
}
function orderReward(p, d) {
  const rank = repRank(p);
  return { gold: Math.round(d.val * d.n * (1 + 0.1 * rank) * goldMult()), rep: 10 + d.rep * 5, xp: Math.round(d.val * d.n * 0.8) };
}
async function deliveryMenu(p) {
  const list = loadOrders(p), rank = repRank(p), rep = get(p, "rep");
  const next = REP_RANKS[rank + 1];
  const inVillage = areaName(p) === "始まりの遺跡";
  const items = list.map((i, k) => {
    const d = DELIVERY_POOL[i], R = orderReward(p, d), have = countItem(p, d.id);
    return [`${have >= d.n ? "§2" : "§1"}${d.jp} ×${d.n} §8(所持 ${have})\n§8報酬 ${R.gold}G・評判+${R.rep}・${R.xp}XP`, () => deliverOrder(p, k)];
  });
  const today = dayNum();
  items.push([get(p, "dlv_swap") === today ? `依頼を入れかえる §7(${30 + rank * 10}G)` : "依頼を入れかえる §a(今日は無料)", () => {
    const free = get(p, "dlv_swap") !== today, cost = 30 + rank * 10;
    if (!free && getGold(p) < cost) { p.sendMessage("§cお金が足りません"); return deliveryMenu(p); }
    if (free) set(p, "dlv_swap", today); else addGold(p, -cost);
    p.setDynamicProperty("rpg:dlv", "[]");
    p.sendMessage("§a新しい依頼が届きました");
    return deliveryMenu(p);
  }]);
  items.push(["戻る", () => mainMenu(p)]);
  return menu(p, "§l遺跡の納品依頼",
    `§f遺跡に集まる冒険者たちからの頼みごとです。品物を届けると、お金と「評判」がもらえます。\n\n§e評判: ${REP_RANKS[rank][1]} §7(${rep}${next ? ` / 次の「${next[1]}」まで ${next[0] - rep}` : "・最高"})\n§7評判が上がると報酬+10%ずつ・珍しい依頼も届きます\n${inVillage ? "§a遺跡の中なので届けられます" : "§c届けるには始まりの遺跡に戻ってください"}\n§7※バッグの中の品物は、取り出してから届けてください`, items);
}
function deliverOrder(p, k) {
  const list = loadOrders(p), d = DELIVERY_POOL[list[k]];
  if (!d) return deliveryMenu(p);
  if (areaName(p) !== "始まりの遺跡") { p.sendMessage("§c届けるには始まりの遺跡に戻ってください"); return deliveryMenu(p); }
  if (countItem(p, d.id) < d.n) { p.sendMessage(`§c${d.jp}が足りません（${countItem(p, d.id)}/${d.n}）`); return deliveryMenu(p); }
  const before = repRank(p);
  removeItem(p, d.id, d.n);
  const R = orderReward(p, d);
  addGold(p, R.gold); addXp(p, R.xp); inc(p, "rep", R.rep); inc(p, "dlv_done"); dailyEvent(p, "deliver");
  list.splice(k, 1);
  p.setDynamicProperty("rpg:dlv", JSON.stringify(list));
  sfx(p, "quest_done");
  showTitle(p, "§a§l納品完了！", { subtitle: `§6+${R.gold}G §e評判+${R.rep}`, fadeInDuration: 5, stayDuration: 40, fadeOutDuration: 10 });
  const after = repRank(p);
  if (after > before) {
    world.sendMessage(`§e${p.name} の遺跡での評判が「${REP_RANKS[after][1]}」になった！`);
    if (after >= 3) addTitle(p, REP_RANKS[after][1]);
  }
  checkAch(p);
  return deliveryMenu(p);
}

// =====================================================================
//  転職の試練（上位職になるための試練）
// =====================================================================
const TRIALS = {
  warrior: [["kill", "rpg:orc", 10, "オークを10体倒す"], ["kill", "rpg:elder_treant", 1, "森の主 エルダートレントを倒す"], ["item", "rpg:boss_proof", 1, "主の証を1つ納める"]],
  mage:    [["kill", "rpg:wisp", 15, "ウィスプを15体倒す"], ["kill", "rpg:elder_treant", 1, "森の主 エルダートレントを倒す"], ["item", "rpg:spirit_dust", 5, "精霊の粉を5つ納める"]],
  archer:  [["kill", "rpg:gray_wolf", 20, "グレイウルフを20体倒す"], ["kill", "rpg:giant_boar", 1, "草原の主 ギガントボアを倒す"], ["item", "rpg:wolf_fang", 5, "狼の牙を5つ納める"]],
  priest:  [["kill", "rpg:treant", 10, "トレントを10体倒す"], ["kill", "rpg:elder_treant", 1, "森の主 エルダートレントを倒す"], ["item", "rpg:boss_proof", 1, "主の証を1つ納める"]],
  thief:   [["kill", "rpg:bandit", 15, "魔物の盗賊を15体倒す（荒野の夜）"], ["kill", "rpg:giant_boar", 1, "草原の主 ギガントボアを倒す"], ["item", "rpg:venom_sac", 3, "毒袋を3つ納める（大サソリが落とす）"]],
};
function trialKills(p, typeId) {
  const B = Object.values(AREA_BOSS).find((b) => b.type === typeId);
  const now = B ? get(p, B.key) : bk(p, typeId);
  return Math.max(0, now - get(p, `tb_${typeId.split(":")[1]}`));
}
function trialStatus(p) {
  const t = TRIALS[clsKey(p)];
  if (!t) return { lines: [], ok: true };
  let ok = true;
  const lines = t.map(([kind, id, n, text]) => {
    const v = kind === "kill" ? trialKills(p, id) : countItem(p, id);
    if (v < n) ok = false;
    return `${v >= n ? "§a■" : "§8□"} ${text} §7(${Math.min(v, n)}/${n})`;
  });
  return { lines, ok };
}
function startTrial(p) {
  const t = TRIALS[clsKey(p)];
  for (const [kind, id] of t) {
    if (kind !== "kill") continue;
    const B = Object.values(AREA_BOSS).find((b) => b.type === id);
    set(p, `tb_${id.split(":")[1]}`, B ? get(p, B.key) : bk(p, id));
  }
  set(p, "trial", clsIndex(p) + 1);
  p.sendMessage(`§6「${CLASSES[clsIndex(p)].adv}」への試練が始まった！ §7職業メニューで進み具合を確認できます`);
  sfx(p, "info");
}

// =====================================================================
//  v2.9 福引き・旅の行商人・ギルド対抗戦・テストキット
// =====================================================================

// ---- 福引き（券はアイテムではなく数字で持つので、なくしたり盗まれたりしない）----
const LOTTO_TIERS = [
  { name: "特賞", c: "§6§l", w: 1 },
  { name: "1等", c: "§d", w: 5 },
  { name: "2等", c: "§b", w: 14 },
  { name: "3等", c: "§a", w: 30 },
  { name: "4等", c: "§f", w: 50 },
];
const LOTTO_PITY = 40; // この回数続けて1等以上が出なければ、次は必ず1等以上
const LOTTO_TITLE = "強運の持ち主";
function tickets(p) { return get(p, "ticket"); }
function addTickets(p, n, why) {
  if (n <= 0) return;
  inc(p, "ticket", n);
  if (why) p.sendMessage(`§e【福引き券】${n}枚もらった！ §7（${why}・所持 ${tickets(p)}枚。ギルド受付の「福引き所」で引けます）`);
}
function addXTitle(p, title) {
  const xt = extraTitles(p);
  if (xt.includes(title)) return false;
  xt.push(title);
  p.setDynamicProperty("rpg:xtitles", JSON.stringify(xt));
  return true;
}
function lottoTier(p) {
  if (get(p, "lotto_pity") >= LOTTO_PITY - 1) return Math.random() < 0.15 ? 0 : 1;
  let r = Math.random() * 100;
  for (let i = 0; i < LOTTO_TIERS.length; i++) { r -= LOTTO_TIERS[i].w; if (r < 0) return i; }
  return LOTTO_TIERS.length - 1;
}
function giveN(p, id, n) { give(p, new ItemStack(id, n)); }
function fxGear(ri, lv) {
  const it = makeGear(ri, lv);
  if (!fxOfItem(it)) setItemFx(it, pick(Object.keys(fxTable(it))));
  return it;
}
// 景品を渡して、その説明を返す
function lottoPrize(p, tier) {
  const lv = get(p, "level", 1), gk = cfg().gold / 100;
  const gold = (n) => { const g = Math.max(1, Math.round(n * gk)); addGold(p, g); return `${g}G`; };
  switch (tier) {
    case 0: {
      const t = addXTitle(p, LOTTO_TITLE) ? ` ＋称号[${LOTTO_TITLE}]` : "";
      if (Math.random() < 0.5) { const a = makeAcc(3, lv); giveAcc(p, a, true); return `アクセサリー ${a.n}${t}`; }
      const g = makeGear(3, lv); give(p, g); return `${g.nameTag}${t}`;
    }
    case 1: return pick([
      () => { const a = makeAcc(2, lv); giveAcc(p, a, true); return `アクセサリー ${a.n}`; },
      () => { giveN(p, T.EGG, 1); return "ペットの卵"; },
      () => gold(800 + lv * 20),
      () => { const it = fxGear(2, lv); give(p, it); return `${it.nameTag}（特殊効果つき）`; },
    ])();
    case 2: return pick([
      () => { giveN(p, "rpg:boss_proof", 1); return "主の証"; },
      () => { giveN(p, "rpg:void_shard", 1); return "虚空の欠片"; },
      () => { giveN(p, "rpg:dark_crystal", 2); return "闇の結晶 ×2"; },
      () => { giveN(p, "rpg:xp_elixir", 2); return "経験の秘薬 ×2"; },
      () => { giveN(p, "rpg:xp_elixir", 1); return "経験の秘薬"; },
    ])();
    case 3: return pick([
      () => { giveN(p, "rpg:hp_potion_hi", 2); return "上級HP回復薬 ×2"; },
      () => { giveN(p, "rpg:mp_potion_hi", 2); return "上級MP回復薬 ×2"; },
      () => { giveN(p, "rpg:spirit_dust", 3); return "精霊の粉 ×3"; },
      () => gold(200 + lv * 5),
    ])();
    default: return pick([
      () => { giveN(p, "rpg:hp_potion", 2); return "HP回復薬 ×2"; },
      () => { giveN(p, "rpg:mp_potion", 2); return "MP回復薬 ×2"; },
      () => { giveN(p, "minecraft:bread", 8); return "パン ×8"; },
      () => gold(50 + lv * 2),
    ])();
  }
}
async function lottoMenu(p, back = guildMenu) {
  const n = tickets(p);
  const items = [];
  items.push([`${n >= 1 ? "§e§l" : "§8"}1回引く §r§7(券1枚)`, () => lottoDraw(p, 1, back)]);
  items.push([`${n >= 10 ? "§6§l" : "§8"}10回引く §r§7(券10枚)`, () => lottoDraw(p, 10, back)]);
  items.push(["戻る", () => back(p)]);
  return menu(p, "§l福引き所",
    `§e福引き券: ${n}枚\n\n§f【景品】\n§6§l特賞§r§7(1%) レジェンド装備かアクセサリー＋限定称号[${LOTTO_TITLE}]\n§d1等§7(5%) エピックのアクセサリー／ペットの卵／大金／特殊効果つき装備\n§b2等§7(14%) 珍しい素材・経験の秘薬\n§a3等§7(30%) 上級回復薬・お金・精霊の粉\n§f4等§7(50%) 回復薬・お金・パン\n\n§7${LOTTO_PITY}回続けて1等以上が出なければ、次は必ず1等以上！（あと${Math.max(1, LOTTO_PITY - get(p, "lotto_pity"))}回）\n§7券のもらい方：デイリー全達成・ウィークリー全達成・実績・ギルドクエスト・試練の塔(10階ごと)・旅の行商人・ギルド対抗戦`, items);
}
async function lottoDraw(p, times, back = guildMenu) {
  if (tickets(p) < times) { p.sendMessage(`§c福引き券が足りません（${tickets(p)}枚）`); return lottoMenu(p, back); }
  inc(p, "ticket", -times);
  const lines = [];
  let best = LOTTO_TIERS.length - 1;
  for (let i = 0; i < times; i++) {
    const t = lottoTier(p);
    if (t <= 1) set(p, "lotto_pity", 0); else inc(p, "lotto_pity");
    inc(p, "lotto_n");
    if (t === 0) set(p, "f_lotto0", 1);
    best = Math.min(best, t);
    let prize = "?";
    try { prize = lottoPrize(p, t); } catch (e) {}
    lines.push(`${LOTTO_TIERS[t].c}${LOTTO_TIERS[t].name}§r §f${prize}`);
  }
  const B = LOTTO_TIERS[best];
  showTitle(p, `${B.c}${B.name}！`, { subtitle: times > 1 ? `§f${times}回の結果` : "", fadeInDuration: 3, stayDuration: 30, fadeOutDuration: 8 });
  p.playSound(best === 0 ? "random.totem" : best <= 1 ? "random.levelup" : "random.orb");
  if (best === 0) world.sendMessage(`§6§l${p.name} が福引きで特賞を当てた！`);
  checkAch(p);
  return menu(p, "§l福引きの結果", lines.join("\n") + `\n\n§7残りの券: ${tickets(p)}枚`, [
    ...(tickets(p) >= times ? [[`もう${times}回引く`, () => lottoDraw(p, times, back)]] : []),
    ["福引き所に戻る", () => lottoMenu(p, back)],
  ]);
}

// ---- 旅の行商人（ときどき村の広場にやってきて、毎回ちがう品を売る）----
T.MERCHANT = "rpg:merchant";
const MERCHANT_STAY_MS = 12 * 60 * 1000;
const MERCHANT_GAP_MIN = [35, 60]; // 次に来るまでの分数
const MER_MATS = [
  ["rpg:boss_proof", 1, "主の証", 900],
  ["rpg:void_shard", 2, "虚空の欠片", 900],
  ["rpg:dark_crystal", 3, "闇の結晶", 600],
  ["rpg:flame_core", 1, "炎のコア", 400],
  ["rpg:spirit_dust", 4, "精霊の粉", 300],
  ["rpg:golem_core", 1, "岩の核", 350],
];
const MER_FOOD = [
  ["rpg:xp_elixir", 2, "経験の秘薬", 500],
  ["rpg:swift_elixir", 3, "疾風の秘薬", 250],
  ["rpg:hunter_bento", 3, "狩人の弁当", 300],
  ["rpg:hp_potion_hi", 4, "上級HP回復薬", 350],
  ["rpg:mp_potion_hi", 4, "上級MP回復薬", 350],
];
let merchantCache; // undefined = まだ読んでいない / null = 来ていない
let nextMerchantAt = 0;
function loadMerchant() {
  if (merchantCache === undefined) { try { merchantCache = JSON.parse(world.getDynamicProperty("rpg:merchant") ?? "null"); } catch (e) { merchantCache = null; } }
  return merchantCache;
}
function saveMerchant(m) { merchantCache = m; world.setDynamicProperty("rpg:merchant", m ? JSON.stringify(m) : undefined); }
function merchantGap() { const [a, b] = MERCHANT_GAP_MIN; return (a + Math.random() * (b - a)) * 60000; }
function merchantStock(lv) {
  const st = [];
  const at = Math.random() < 0.25 ? 3 : 2;
  st.push({ t: "acc", a: makeAcc(at, lv), price: at === 3 ? 6000 : 1800 });
  const gr = Math.random() < 0.1 ? 3 : 2;
  st.push({ t: "gear", ri: gr, price: gr === 3 ? 8000 : 1500 });
  for (const m of shuffle([...MER_MATS]).slice(0, 2)) st.push({ t: "item", id: m[0], n: m[1], jp: m[2], price: m[3] });
  const f = pick(MER_FOOD);
  st.push({ t: "item", id: f[0], n: f[1], jp: f[2], price: f[3] });
  if (Math.random() < 0.35) st.push({ t: "item", id: T.EGG, n: 1, jp: "ペットの卵", price: 400 });
  else st.push({ t: "item", id: "rpg:xp_elixir", n: 1, jp: "経験の秘薬", price: 280 });
  st.push({ t: "ticket", price: 250, max: 3 });
  return st;
}
function merchantSpot() {
  const v = loadVillageCached();
  return v ? { dim: v.dim, x: v.x + 0.5, y: v.y, z: v.z - 6.5, village: true } : null;
}
function spawnMerchantNpc(m) {
  const e = spawnRpg(world.getDimension(m.dim), T.MERCHANT, { x: m.x, y: m.y, z: m.z });
  e.nameTag = "§6旅の行商人";
  return e;
}
function merchantArrive() {
  if (loadMerchant()) return false;
  const spot = merchantSpot();
  if (!spot) return false;
  const ps = allPlayers();
  const lv = ps.length ? Math.round(ps.reduce((a, p) => a + get(p, "level", 1), 0) / ps.length) : 1;
  const m = { v: Date.now(), until: Date.now() + MERCHANT_STAY_MS, dim: spot.dim, x: spot.x, y: spot.y, z: spot.z, stock: merchantStock(lv) };
  try { spawnMerchantNpc(m); } catch (e) { return false; }
  saveMerchant(m);
  world.sendMessage(spot.village ? "§6§l旅の行商人が始まりの遺跡の広場にやってきた！ §r§7（珍しい品を売っています。12分ほどで旅立ちます）" : `§6§l旅の行商人が ${spot.near} の近くにやってきた！ §r§7（珍しい品を売っています。12分ほどで旅立ちます）`);
  for (const p of ps) { try { sfx(p, "merchant"); } catch (e) {} }
  return true;
}
function merchantLeave(announce = true) {
  const m = loadMerchant();
  if (m) { try { for (const e of world.getDimension(m.dim).getEntities({ type: T.MERCHANT, location: { x: m.x, y: m.y, z: m.z }, maxDistance: 24 })) e.remove(); } catch (e) {} }
  saveMerchant(null);
  nextMerchantAt = Date.now() + merchantGap();
  if (announce && m) world.sendMessage("§7旅の行商人は次の町へ旅立っていった…");
}
function merchantTick(players) {
  const m = loadMerchant();
  if (m) {
    if (Date.now() >= m.until) return merchantLeave(true);
    // 近くに人がいるのにNPCがいなければ置き直す
    try {
      const dim = world.getDimension(m.dim), loc = { x: m.x, y: m.y, z: m.z };
      if (dim.getPlayers({ location: loc, maxDistance: 48 }).length && !dim.getEntities({ type: T.MERCHANT, location: loc, maxDistance: 16 }).length) spawnMerchantNpc(m);
    } catch (e) {}
    return;
  }
  if (!nextMerchantAt) nextMerchantAt = Date.now() + merchantGap();
  if (players.length && Date.now() >= nextMerchantAt && eventsOn()) { if (!merchantArrive()) nextMerchantAt = Date.now() + 5 * 60000; }
}
// プレイヤーごとの購入記録（行商人が来るたびにリセット）
function merBought(p, m) {
  if (get(p, "mer_v") !== m.v) { set(p, "mer_v", m.v); set(p, "mer_b", 0); set(p, "mer_t", 0); }
  return get(p, "mer_b");
}
function merSoldOut(p, m, i) { const s = m.stock[i]; return s.t === "ticket" ? get(p, "mer_t") >= s.max : Math.floor(merBought(p, m) / Math.pow(2, i)) % 2 === 1; }
function merLabel(s) {
  if (s.t === "acc") return accText(s.a);
  if (s.t === "gear") return `${RARITY[s.ri].c}[${RARITY[s.ri].name}] 特殊効果つき装備 §7（種類はおまかせ）`;
  if (s.t === "ticket") return "§e福引き券";
  return `§f${s.jp} ×${s.n}`;
}
async function merchantMenu(p, ent) {
  const m = loadMerchant();
  if (!m) { try { if (ent && valid(ent)) ent.remove(); } catch (e) {} p.sendMessage("§7行商人はもう店じまいのようだ…"); return; }
  merBought(p, m);
  const left = Math.max(1, Math.ceil((m.until - Date.now()) / 60000));
  const items = m.stock.map((s, i) => {
    const out = merSoldOut(p, m, i);
    const rest = s.t === "ticket" ? ` §7(あと${Math.max(0, s.max - get(p, "mer_t"))}枚)` : "";
    return [`${out ? "§8" : ""}${merLabel(s)}\n${out ? "§8売り切れ（お一人さま1回まで）" : `§6${s.price}G${rest}`}`, () => merchantBuy(p, i, m.v)];
  });
  items.push(["閉じる", null]);
  return menu(p, "§l§6旅の行商人", `§f「やあ旅の方、遠くの町から珍しい品を仕入れてきたよ。どれもお一人さま1回限りだ」\n§7あと約${left}分で旅立ちます。\n§6所持金: ${getGold(p)}G`, items);
}
function merchantBuy(p, i, v) {
  const m = loadMerchant();
  if (!m || m.v !== v) { p.sendMessage("§c行商人はもう旅立ってしまった"); return; }
  const s = m.stock[i];
  if (!s) return;
  if (merSoldOut(p, m, i)) { p.sendMessage("§7もう買いました"); return merchantMenu(p); }
  if (getGold(p) < s.price) { p.sendMessage("§cお金が足りません"); return merchantMenu(p); }
  if (s.t === "acc" && loadAcc(p).bag.length >= ACC_BAG_MAX) { p.sendMessage("§cアクセサリーのポーチがいっぱいです"); return merchantMenu(p); }
  addGold(p, -s.price);
  if (s.t === "ticket") inc(p, "mer_t"); else set(p, "mer_b", merBought(p, m) + Math.pow(2, i));
  inc(p, "mer_spent", s.price);
  const lv = get(p, "level", 1);
  if (s.t === "acc") giveAcc(p, JSON.parse(JSON.stringify(s.a)));
  else if (s.t === "gear") { const it = fxGear(s.ri, lv); give(p, it); p.sendMessage(`§6${it.nameTag} §6を買った！`); }
  else if (s.t === "ticket") addTickets(p, 1, "行商人から購入");
  else { giveN(p, s.id, s.n); p.sendMessage(`§6${s.jp} ×${s.n} を買った！`); }
  sfx(p, "coin");
  checkAch(p);
  return merchantMenu(p);
}

// ---- ギルド対抗戦（毎週 土曜0時〜日曜24時・日本時間。ギルドごとにポイントを競う）----
const GW_PTS = { anykill: 1, dungeon: 20, areaboss: 40, deliver: 5, tower: 3, boss: 25 };
const GW_MIN = 100;                 // 入賞に必要なポイント
const GW_EXP = [6000, 4000, 2000];  // 1〜3位のギルド経験値
const GW_GOLD = [2000, 1200, 700];
const GW_TICKET = [5, 3, 2];
const GW_TITLE = "対抗戦の覇者", GW_MVP_TITLE = "対抗戦MVP";
const gwPending = new Map(), gwMvpPending = new Map();
let gwCache = null;
function loadGwar() {
  if (!gwCache) { try { gwCache = JSON.parse(world.getDynamicProperty("rpg:gwar") ?? "null"); } catch (e) {} }
  if (!gwCache) gwCache = { on: false, week: -1, last: -1, pts: {}, mvp: {}, force: false, result: null };
  return gwCache;
}
function saveGwar(g) { gwCache = g; world.setDynamicProperty("rpg:gwar", JSON.stringify(g)); }
function gwActive() { const g = loadGwar(); return g.force || isWeekend(); }
function guildWarEvent(p, t, typeId) {
  if (!loadGwar().on) return;
  const g = guildOf(p);
  if (!g) return;
  let pts = GW_PTS[t] ?? 0;
  if (t === "anykill" && BOSS_TYPES.includes(typeId)) pts += GW_PTS.boss;
  if (!pts) return;
  gwPending.set(g.id, (gwPending.get(g.id) ?? 0) + pts);
  const r = gwMvpPending.get(p.id) ?? [p.name, 0, g.id];
  r[1] += pts;
  gwMvpPending.set(p.id, r);
}
function gwarTick() {
  const g = loadGwar(), w = weekNum(), act = gwActive();
  let dirty = false;
  if (g.on && (gwPending.size || gwMvpPending.size)) {
    for (const [id, n] of gwPending) g.pts[id] = (g.pts[id] ?? 0) + n;
    for (const [pid, [name, n, gid]] of gwMvpPending) { const r = g.mvp[pid] ?? [name, 0, gid]; r[0] = name; r[1] += n; r[2] = gid; g.mvp[pid] = r; }
    dirty = true;
  }
  gwPending.clear(); gwMvpPending.clear();
  if (g.on && (!act || (!g.force && g.week !== w))) { settleGwar(g); return; }
  if (!g.on && act && (g.force || g.last !== w)) {
    Object.assign(g, { on: true, week: w, pts: {}, mvp: {} });
    if (!g.force) g.last = w;
    saveGwar(g);
    world.sendMessage(`§c§l【ギルド対抗戦】開幕！ §r§f${g.force ? "管理者が対抗戦を始めました。" : "日曜24時まで、"}ギルドのみんなで魔物・ダンジョン・エリアボス・納品・試練の塔でポイントを稼ごう！ §7（ギルドメニューで順位を確認できます）`);
    for (const p of allPlayers()) { try { p.playSound("raid.horn"); } catch (e) {} }
    return;
  }
  if (dirty) saveGwar(g);
}
function gwRanking(g) {
  const gs = loadGuilds();
  return Object.entries(g.pts).filter(([id]) => gs[id]).sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ id, name: gs[id].name, pts: n }));
}
function settleGwar(g) {
  const gs = loadGuilds();
  const ranks = gwRanking(g).filter((r) => r.pts >= GW_MIN).slice(0, 3).map((r) => ({ ...r, m: Object.keys(gs[r.id].members) }));
  ranks.forEach((r, i) => { gs[r.id].exp = (gs[r.id].exp ?? 0) + GW_EXP[i]; });
  if (ranks.length) saveGuilds(gs);
  const top = Object.entries(g.mvp).sort((a, b) => b[1][1] - a[1][1])[0];
  const mvp = top && top[1][1] >= GW_MIN / 2 ? { id: top[0], name: top[1][0], pts: top[1][1] } : null;
  g.result = { week: g.week, ranks, mvp, claimed: [] };
  g.on = false; g.force = false;
  if (isWeekend()) g.last = weekNum(); // 週末に途中で終わらせたときは、その週末はもう始めない
  saveGwar(g);
  const medal = ["§6§l1位", "§f§l2位", "§c§l3位"];
  world.sendMessage(ranks.length
    ? `§c§l【ギルド対抗戦】結果発表！\n${ranks.map((r, i) => `${medal[i]} §r§b${r.name} §7${r.pts}pt §e(ギルド経験値+${GW_EXP[i]})`).join("\n")}${mvp ? `\n§dMVP: ${mvp.name} §7${mvp.pts}pt` : ""}\n§7入賞したギルドのメンバーは、ギルドメニューの「ギルド対抗戦」で報酬を受け取れます`
    : `§c【ギルド対抗戦】終了！ §7今回は${GW_MIN}ポイント以上のギルドがなかったため、入賞はありません`);
}
function gwRewardOf(p) {
  const R = loadGwar().result;
  if (!R || R.claimed.includes(p.id)) return null;
  const i = R.ranks.findIndex((r) => r.m.includes(p.id));
  const mvp = R.mvp?.id === p.id;
  return i < 0 && !mvp ? null : { i, mvp };
}
function claimGwReward(p) {
  const g = loadGwar(), rw = gwRewardOf(p);
  if (!rw) return;
  g.result.claimed.push(p.id);
  saveGwar(g);
  const lv = get(p, "level", 1), got = [];
  if (rw.i >= 0) {
    const gold = Math.round((GW_GOLD[rw.i] + lv * 10) * (cfg().gold / 100));
    addGold(p, gold); addTickets(p, GW_TICKET[rw.i]); inc(p, "gw_win");
    got.push(`${gold}G`, `福引き券×${GW_TICKET[rw.i]}`);
    if (rw.i === 0 && addXTitle(p, GW_TITLE)) got.push(`称号[${GW_TITLE}]`);
  }
  if (rw.mvp) {
    addGold(p, 1000); addTickets(p, 3); set(p, "f_gwmvp", 1);
    got.push("MVP賞 1000G・福引き券×3");
    if (addXTitle(p, GW_MVP_TITLE)) got.push(`称号[${GW_MVP_TITLE}]`);
  }
  showTitle(p, "§c§lギルド対抗戦の報酬", { subtitle: rw.i >= 0 ? `§f${rw.i + 1}位入賞！` : "§dMVP！", fadeInDuration: 5, stayDuration: 50, fadeOutDuration: 10 });
  p.sendMessage(`§c【ギルド対抗戦】報酬: §f${got.join("、")}`);
  sfx(p, "achieve");
  checkAch(p);
}
async function guildWarMenu(p) {
  gwarTick();
  const g = loadGwar(), my = guildOf(p), rows = gwRanking(g);
  const rk = rows.slice(0, 5).map((r, i) => `  §e${i + 1}位 ${my?.id === r.id ? "§a" : "§f"}${r.name} §7${r.pts}pt`).join("\n") || "  §7まだ記録がありません";
  const myRank = my ? rows.findIndex((r) => r.id === my.id) : -1;
  const me = g.mvp[p.id]?.[1] ?? 0;
  const R = g.result;
  const last = R ? (R.ranks.length ? R.ranks.map((r, i) => `  §e${i + 1}位 §f${r.name} §7${r.pts}pt`).join("\n") + (R.mvp ? `\n  §dMVP ${R.mvp.name} §7${R.mvp.pts}pt` : "") : "  §7入賞なし") : "  §7まだ開催されていません";
  const status = g.on ? "§a§l開催中！ §r§7（日曜24時まで）" : "§7次回は土曜0時（日本時間）から";
  const items = [];
  const rw = gwRewardOf(p);
  if (rw) items.push(["§a§l報酬を受け取る", () => { claimGwReward(p); return guildWarMenu(p); }]);
  items.push(["戻る", () => guildMenuG(p)]);
  return menu(p, "§lギルド対抗戦",
    `${status}\n§f毎週末、ギルドのみんなで稼いだポイントを競います。\n§7魔物1pt・ボス+${GW_PTS.boss}pt・ダンジョン${GW_PTS.dungeon}pt・エリアボス${GW_PTS.areaboss}pt・納品${GW_PTS.deliver}pt・塔1階${GW_PTS.tower}pt\n§7上位3ギルド（${GW_MIN}pt以上）にギルド経験値、メンバーにお金と福引き券。1位は限定称号[${GW_TITLE}]、個人1位はMVP！\n\n${g.on ? `§fあなたのギルド: ${my ? `§b${my.name} §f${myRank >= 0 ? `${myRank + 1}位・${rows[myRank].pts}pt` : "0pt"}` : "§7未加入"}\n§fあなたの貢献: ${me}pt §7(反映は最大30秒遅れ)\n\n§c【現在の順位】\n${rk}\n\n` : ""}§6【前回の結果】\n${last}`, items);
}

// ---- テストキット（管理者用：/scriptevent rpg:test）----
function slider(f, label, min, max, step, def) {
  try { f.slider(label, min, max, { valueStep: step, defaultValue: def }); } catch (e) { f.slider(label, min, max, step, def); }
  return f;
}
// 新しい機能をすぐ試せるようにするためのメニュー。普通の遊びでは使わない
const CUSTOM_ITEMS = () => [...new Set([
  ...Object.values(SKILLS).map((s) => s.item), ...RECIPES.map((r) => r.out),
  T.BOOK, T.KEY, T.DKEY, T.EGG, T.WHISTLE, "rpg:admin_wand", "rpg:boss_proof", "rpg:spirit_dust", "rpg:dark_crystal", "rpg:void_shard",
  "rpg:flame_core", "rpg:golem_core", "rpg:venom_sac", "rpg:wolf_fang", "rpg:beast_horn", "rpg:ancient_wood", "rpg:slime_crown", "rpg:inferno_sigil", "rpg:void_sigil",
  ...Object.keys(UNIQUE),
])].filter((id) => typeof id === "string" && id.startsWith("rpg:"));
const CUSTOM_ENTITIES = () => [...new Set([
  ...BOSS_TYPES, ...Object.keys(XP_BY_TYPE), ...Object.keys(MOB_JP), ...Object.values(AREA_BOSS).map((b) => b.type),
  T.NPC, T.INN, T.FORTUNE, T.VQUEST, T.WARP, T.CHEST, T.MERCHANT, "rpg:pet_slime", "rpg:pet_fairy", "rpg:pet_golem", "rpg:hp_bar", "rpg:label", "rpg:damage_text",
])].filter((id) => typeof id === "string" && id.startsWith("rpg:"));
function selfCheck(p) {
  const out = [];
  // アイテム・エンティティがゲームに登録されているか
  const IT = MC.ItemTypes, ET = MC.EntityTypes;
  if (IT?.get) { const miss = CUSTOM_ITEMS().filter((id) => { try { return !IT.get(id); } catch (e) { return true; } }); out.push(miss.length ? `§cアイテム未登録: ${miss.join(", ")}` : `§aアイテム ${CUSTOM_ITEMS().length}種類 OK`); }
  else out.push("§7アイテムの確認はこのバージョンではできません");
  if (ET?.get) { const miss = CUSTOM_ENTITIES().filter((id) => { try { return !ET.get(id); } catch (e) { return true; } }); out.push(miss.length ? `§cエンティティ未登録: ${miss.join(", ")}` : `§aエンティティ ${CUSTOM_ENTITIES().length}種類 OK`); }
  else out.push("§7エンティティの確認はこのバージョンではできません");
  // データのつじつま
  const bad = [];
  for (const c of CLASSES) {
    if (!SKILLS[c.skill] || !SKILLS[c.ult]) bad.push(`${c.name}のスキル`);
    if (!PASSIVES[c.key]) bad.push(`${c.name}のパッシブ`);
    if (!TRIALS[c.key]) bad.push(`${c.name}の試練`);
    if (!SKILL_FN[c.skill] || !SKILL_FN[c.ult]) bad.push(`${c.name}のスキル処理`);
  }
  for (const k of Object.keys(SKILLS)) if (!SKILL_FN[k]) bad.push(`スキル処理 ${k}`);
  if (ACH.length > 44 + 52) bad.push(`実績が多すぎる(${ACH.length})`);
  out.push(bad.length ? `§cデータの不整合: ${bad.join("、")}` : `§a職業${CLASSES.length}・スキル${Object.keys(SKILLS).length}・実績${ACH.length}・ストーリー${STORY.length}章 OK`);
  // 今の状態
  const m = loadMerchant(), g = loadGwar();
  out.push(`§fワールドイベント: ${worldEvent ? eventName(worldEvent.type) : "なし"} ／ ダンジョン: ${dungeons.size ? [...dungeons.values()].map((D) => `${D.d.tower ? "塔" : D.d.name}(${D.state})`).join("・") : "なし"}`);
  out.push(`§f行商人: ${m ? `滞在中（あと${Math.ceil((m.until - Date.now()) / 60000)}分）` : nextMerchantAt ? `次は約${Math.max(0, Math.ceil((nextMerchantAt - Date.now()) / 60000))}分後` : "まだ予定なし"} ／ 対抗戦: ${g.on ? `開催中（${Object.keys(g.pts).length}ギルド）` : "休み"}`);
  out.push(`§f遺跡: ${loadVillageCached() ? "あり" : "なし"} ／ ギルド: ${Object.keys(loadGuilds()).length} ／ オンライン: ${allPlayers().length}人`);
  return out.join("\n");
}
async function testMenu(p) {
  if (!isAdmin(p)) { p.sendMessage("§c管理者だけが使えます（/scriptevent rpg:admin で管理者になれます）"); return; }
  return menu(p, "§l§cテストキット", "§7新しい機能をすぐ試すための管理者メニューです。\n§c※ふつうの遊びで使うとバランスがこわれます", [
    ["§a自己診断", () => menu(p, "§l自己診断", selfCheck(p), [["戻る", () => testMenu(p)]])],
    ["レベル・お金・回復", () => testBasics(p)],
    ["装備・アクセサリー・素材", () => testItems(p)],
    ["職業・ペット・ストーリー", () => testProgress(p)],
    ["イベント・行商人・対抗戦・塔", () => testWorld(p)],
    ["閉じる", null],
  ]);
}
async function testBasics(p) {
  return menu(p, "§lレベル・お金・回復", `§fLv.${get(p, "level", 1)} ／ ${getGold(p)}G ／ 福引き券 ${tickets(p)}枚`, [
    ["レベルを決める", async () => {
      const r = await show(p, slider(new ModalFormData().title("レベル"), "レベル", 1, MAX_LEVEL, 1, get(p, "level", 1)));
      if (!r || r.canceled || !r.formValues) return testBasics(p);
      const lv = Math.round(Number(r.formValues[0]));
      set(p, "level", lv); set(p, "xp", 0);
      const used = STAT_KEYS.reduce((a, k) => a + get(p, k), 0);
      set(p, "points", Math.max(0, lv * POINTS_PER_LEVEL - used));
      set(p, "mp", maxMp(p));
      p.sendMessage(`§aLv.${lv} にしました（ステータスポイント ${get(p, "points")}）`);
      return testBasics(p);
    }],
    ["+10000G", () => { addGold(p, 10000); return testBasics(p); }],
    ["福引き券 +10", () => { addTickets(p, 10); return testBasics(p); }],
    ["HP・MP全回復＋クールダウン解除", () => {
      const hp = p.getComponent("minecraft:health"); hp?.setCurrentValue(hp.effectiveMax);
      set(p, "mp", maxMp(p));
      for (const k of [...cooldowns.keys()]) if (k.startsWith(p.id + ":")) cooldowns.delete(k);
      priestCd.delete(p.id);
      p.sendMessage("§a全回復しました");
      return testBasics(p);
    }],
    [p.hasTag("rpg_god") ? "§e無敵モードを切る" : "無敵モード（ほぼダメージを受けない）", () => {
      if (p.hasTag("rpg_god")) { p.removeTag("rpg_god"); try { p.removeEffect("resistance"); } catch (e) {} p.sendMessage("§7無敵モードを切りました"); }
      else { p.addTag("rpg_god"); p.sendMessage("§a無敵モードにしました（もう一度押すと切れます）"); }
      return testBasics(p);
    }],
    ["デイリー・ウィークリーを全部達成にする", () => {
      ensureDaily(p); ensureWeekly(p);
      todayDaily().forEach((q, i) => set(p, "dq_p" + i, q.n));
      thisWeekly().forEach((q, i) => set(p, "wk_p" + i, q.n));
      p.sendMessage("§aデイリー・ウィークリーを達成状態にしました（受け取りはメニューから）");
      return testBasics(p);
    }],
    ["戻る", () => testMenu(p)],
  ]);
}
async function testItems(p) {
  const lv = get(p, "level", 1);
  return menu(p, "§l装備・アクセサリー・素材", "", [
    ...RARITY.map((R, i) => [`${R.c}${R.name}装備をもらう`, () => { give(p, makeGear(i, lv)); return testItems(p); }]),
    ["§6特殊効果つきレジェンド装備 ×3", () => { for (let i = 0; i < 3; i++) give(p, fxGear(3, lv)); return testItems(p); }],
    ["§dレジェンドのアクセサリー ×3", () => { giveAcc(p, makeAcc(3, lv, "ring")); giveAcc(p, makeAcc(3, lv, "ring")); giveAcc(p, makeAcc(3, lv, "neck")); return testItems(p); }],
    ["素材セット（付け替え・転職用）", () => {
      for (const [id, n] of [["rpg:dark_crystal", 10], ["rpg:void_shard", 6], ["rpg:spirit_dust", 10], ["rpg:boss_proof", 3], ["rpg:venom_sac", 3], ["rpg:wolf_fang", 5]]) giveN(p, id, n);
      return testItems(p);
    }],
    ["戻る", () => testMenu(p)],
  ]);
}
async function testProgress(p) {
  const ci = clsIndex(p);
  const items = [];
  if (ci >= 0 && !isAdv(p)) items.push([`上位職「${CLASSES[ci].adv}」にする`, () => { set(p, "adv", 1); set(p, "trial", 0); setScore(sb.cls, p, clsScore(ci, true)); applyStats(p); p.sendMessage(`§a${CLASSES[ci].adv}にしました`); return testProgress(p); }]);
  if (ci >= 0) items.push(["職業を外す（選び直し無料）", () => { set(p, "cls", -1); set(p, "adv", 0); set(p, "trial", 0); setScore(sb.cls, p, 0); p.sendMessage("§7職業を外しました"); return testProgress(p); }]);
  if (ci >= 0 && !isAdv(p) && get(p, "trial") === ci + 1) items.push(["転職の試練の討伐を達成にする", () => {
    for (const [kind, id, n] of TRIALS[clsKey(p)]) if (kind === "kill") set(p, `tb_${id.split(":")[1]}`, get(p, `tb_${id.split(":")[1]}`) - n);
    p.sendMessage("§a討伐の条件を達成にしました（納品アイテムは素材セットで）");
    return testProgress(p);
  }]);
  if (get(p, "pet_type", -1) >= 0) {
    for (const lv of PET_EVO_LV) items.push([`ペットを Lv.${lv - 1}（進化の直前）にする`, () => { set(p, "pet_lv", lv - 1); set(p, "pet_xp", petNeedXp(lv - 1) - 1); p.sendMessage("§aペットのレベルを変えました。呼び出した状態で敵を1体倒すと進化します"); return testProgress(p); }]);
  } else items.push(["ペットの卵をもらう", () => { giveN(p, T.EGG, 1); return testProgress(p); }]);
  const si = get(p, "story");
  if (si < STORY.length) {
    items.push([`ストーリー「${STORY[si].title}」の目標を達成にする`, () => {
      const g = STORY[si].goal;
      set(p, "sstarted", 1);
      if (g.type === "level" || g.type === "class") { if (get(p, "level", 1) < g.n) { set(p, "level", g.n); set(p, "points", get(p, "points") + (g.n - 1) * POINTS_PER_LEVEL); } }
      else if (g.type === "tower") set(p, "tower_best", Math.max(get(p, "tower_best"), g.n));
      else set(p, "sprog", g.n ?? 1);
      p.sendMessage(`§aストーリーの目標を達成にしました${g.type === "class" && clsIndex(p) < 0 ? "（職業も選んでください）" : ""}。ギルド受付で報告できます`);
      return testProgress(p);
    }]);
  }
  items.push(["戻る", () => testMenu(p)]);
  return menu(p, "§l職業・ペット・ストーリー", `§f職業: ${clsName(p)} ／ ペット: ${get(p, "pet_type", -1) >= 0 ? `Lv.${get(p, "pet_lv", 1)}` : "なし"} ／ ストーリー: ${Math.min(si + 1, STORY.length)}/${STORY.length}章`, items);
}
async function testWorld(p) {
  const m = loadMerchant(), g = loadGwar();
  return menu(p, "§lイベント・行商人・対抗戦・塔", selfCheck(p).split("\n").slice(3).join("\n"), [
    ["ワールドイベントを始める", () => menu(p, "§lワールドイベント", "§7今のイベントは終わらせてから始めます", [
      ...EVENT_TYPES.map((t) => [eventName(t), () => { if (worldEvent) endWorldEvent(false); startWorldEvent(t); }]),
      ["戻る", () => testWorld(p)],
    ])],
    m ? ["§e行商人を帰らせる", () => { merchantLeave(true); return testWorld(p); }] : ["行商人を今すぐ呼ぶ", () => { if (!merchantArrive()) p.sendMessage("§c行商人を呼べませんでした（先に管理者メニューで「始まりの遺跡」を建ててください）"); return testWorld(p); }],
    g.on ? ["§eギルド対抗戦を終わらせて集計する", () => { gwarTick(); settleGwar(loadGwar()); return testWorld(p); }] : ["ギルド対抗戦を今すぐ始める", () => { const g2 = loadGwar(); g2.force = true; saveGwar(g2); gwarTick(); return testWorld(p); }],
    ...(g.on && guildOf(p) ? [["自分のギルドに +200pt", () => { for (let i = 0; i < 200; i++) guildWarEvent(p, "anykill"); gwarTick(); p.sendMessage("§a+200pt"); return testWorld(p); }]] : []),
    [`試練の塔を途中の階から始める${get(p, "t_towerfrom") ? ` §7(次は${get(p, "t_towerfrom")}階から)` : ""}`, async () => {
      const r = await show(p, slider(new ModalFormData().title("試練の塔"), "何階から始める？", 1, 50, 1, 9));
      if (!r || r.canceled || !r.formValues) return testWorld(p);
      const f = Math.round(Number(r.formValues[0]));
      set(p, "t_towerfrom", f);
      p.sendMessage(`§a次の試練の塔は${f}階から始まります。§7その前の階の報酬はもらえません`);
      return testWorld(p);
    }],
    ["戻る", () => testMenu(p)],
  ]);
}

// テスト用・管理用コマンド（チート有効時）
system.afterEvents.scriptEventReceive.subscribe(({ id, message, sourceEntity: p }) => {
  const msg = message.trim();
  if (id === "rpg:sidebar") { world.setDynamicProperty("rpg:sidebar", msg !== "off"); applyDisplay(); return; }
  if (id === "rpg:events") { world.setDynamicProperty("rpg:events", msg !== "off"); world.sendMessage(`§7ワールドイベント: ${msg !== "off" ? "ON" : "OFF"}`); return; }
  if (id === "rpg:event") { startWorldEvent(EVENT_TYPES.includes(msg) ? msg : pick(EVENT_TYPES)); return; }
  if (!p || p.typeId !== "minecraft:player") return;
  const n = parseInt(msg) || 0;
  if (id === "rpg:xp") addXp(p, Math.max(0, n));
  else if (id === "rpg:gold") addGold(p, n);
  else if (id === "rpg:gear") give(p, makeGear(Math.max(0, Math.min(3, n)), get(p, "level", 1)));
  else if (id === "rpg:boss") {
    const map = { king: T.KING, inferno: T.INFERNO, void: T.VOID };
    summonBoss(p, map[msg] ?? T.BOSS);
  }
  else if (id === "rpg:arena") {
    if (msg === "clear") { world.setDynamicProperty("rpg:arena", undefined); p.sendMessage("§7アリーナの場所を解除しました"); }
    else { world.setDynamicProperty("rpg:arena", JSON.stringify({ dim: p.dimension.id, x: p.location.x, y: p.location.y, z: p.location.z })); p.sendMessage("§aここをPvPアリーナの中心に設定しました"); }
  }
  else if (id === "rpg:pet") give(p, new ItemStack(T.EGG, 1));
  else if (id === "rpg:chest") spawnChest(p.dimension, { x: p.location.x + 2, y: p.location.y, z: p.location.z }, msg === "mimic" ? 1 : 0, 1, 5 * 60 * 20);
  else if (id === "rpg:build") { if (msg === "npc") respawnVillagePeople(p); else startBuildVillage(p, msg === "rebuild"); }
  else if (id === "rpg:bag") bagMenu(p);
  else if (id === "rpg:perf") {
    // 動作状況の確認用
    let named = 0, mobs = 0, bosses = 0;
    for (const d of ["overworld", "nether", "the_end"]) {
      try {
        for (const m of world.getDimension(d).getEntities({ families: ["monster"] })) { mobs++; if (m.getDynamicProperty("rpg:autoname") === true) named++; }
        bosses += world.getDimension(d).getEntities({ families: ["boss"] }).length;
      } catch (e) {}
    }
    p.sendMessage(`§e[動作状況] モンスター ${mobs}体（名前つき ${named}） ／ ボス ${bosses} ／ HPバー ${hpBars.size} ／ ペット ${petOf.size} ／ 宝箱 ${chests.size} ／ 軽量モード ${cfg().lite ? "ON" : "OFF"}`);
  }
  else if (id === "rpg:admin") { p.addTag("rpg_admin"); if (!hasItem(p, "rpg:admin_wand")) give(p, new ItemStack("rpg:admin_wand", 1)); p.sendMessage("§aあなたを管理者にしました。§f「管理者の杖」を使うと管理者メニューが開きます"); }
  else if (id === "rpg:lifearea") { if (isAdmin(p)) startLifeAreaJob(p); else p.sendMessage("§c管理者だけが使えます"); }
  else if (id === "rpg:wand") { if (isAdmin(p)) give(p, new ItemStack("rpg:admin_wand", 1)); else p.sendMessage("§c管理者だけが受け取れます"); }
  else if (id === "rpg:home") teleportHome(p);
  else if (id === "rpg:daily") { set(p, "dq_day", -1); ensureDaily(p); p.sendMessage("§7デイリーをリセットしました"); }
  else if (id === "rpg:weekly") { set(p, "wk_week", -1); ensureWeekly(p); p.sendMessage("§7ウィークリーをリセットしました"); }
  else if (id === "rpg:reset") { initPlayer(p); applyStats(p); p.sendMessage("§eステータスを初期化しました"); }
  else if (id === "rpg:test") testMenu(p);
  else if (id === "rpg:ticket") { if (isAdmin(p)) addTickets(p, Math.max(1, n), "管理者"); }
  else if (id === "rpg:merchant") { if (!isAdmin(p)) return; if (msg === "leave") merchantLeave(true); else if (!merchantArrive()) p.sendMessage("§c行商人を呼べませんでした（すでに来ているか、置ける場所がありません）"); }
  else if (id === "rpg:gwar") {
    if (!isAdmin(p)) return;
    const g = loadGwar();
    if (msg === "end") { gwarTick(); if (loadGwar().on) settleGwar(loadGwar()); else p.sendMessage("§7対抗戦は開催されていません"); }
    else { g.force = true; saveGwar(g); gwarTick(); }
  }
});

// 定期処理
let tickCount = 0;
const lastAreaName = new Map();
const hudLast = new Map();
const EV_LABEL = { xp2: "§d[XP2倍", gold2: "§d[お金2倍", drop2: "§e[ドロップ2倍", fishing: "§b[釣り大会" };

// ---- バニラの画面表示（体力・空腹ゲージ／経験値バー）----
function hideHudOn() { return cfg().hideHud !== false; }
function xpSyncOn() { return cfg().xpSync !== false; }
const hudApplied = new Map();
// 体力・空腹・防御ゲージを隠す（設定を切ったら元に戻す）
function applyVanillaHud(p, force = false) {
  const want = hideHudOn();
  if (!force && hudApplied.get(p.id) === want) return;
  const HV = MC.HudVisibility, HE = MC.HudElement;
  if (!HV || !HE || typeof p.onScreenDisplay?.setHudVisibility !== "function") return;
  try { p.onScreenDisplay.setHudVisibility(want ? HV.Hide : HV.Reset, [HE.Health, HE.Hunger, HE.Armor]); hudApplied.set(p.id, want); } catch (e) {}
}
// アドオンのレベルと経験値を、バニラの経験値バー（レベルの数字と緑のバー）に映す
const xpSyncAt = new Map();
function syncXpBar(p, force = false) {
  if (!xpSyncOn()) return;
  const lv = get(p, "level", 1);
  // バニラの経験値を書き換えるのは3秒に1回まで（戦闘中に何度も書き換えない）。倒れている間はさわらない
  const now = system.currentTick;
  if (!force && now - (xpSyncAt.get(p.id) ?? -999) < 60) return;
  try { const h = p.getComponent("minecraft:health"); if (!h || h.currentValue <= 0) return; } catch (e) { return; }
  xpSyncAt.set(p.id, now);
  try {
    if (p.level !== lv) { p.resetLevel(); p.addLevels(lv); }
    const total = p.totalXpNeededForNextLevel;
    const want = lv >= MAX_LEVEL || !total ? 0 : Math.max(0, Math.min(total - 1, Math.floor((get(p, "xp") / needXp(lv)) * total)));
    const cur = p.xpEarnedAtCurrentLevel;
    if (cur === want) return;
    if (cur > want) { p.resetLevel(); p.addLevels(lv); }
    if (want > 0) p.addExperience(want - p.xpEarnedAtCurrentLevel);
  } catch (e) {}
}
function vanillaHudTick(p) {
  if (tickCount % 10 === 0) applyVanillaHud(p, true); else applyVanillaHud(p);
  syncXpBar(p);
  // 空腹ゲージを隠しているときは、おなかが減らないようにする
  if (hideHudOn() && tickCount % 5 === 0) { try { p.addEffect("saturation", 1, { amplifier: 0, showParticles: false }); } catch (e) {} }
}
// エンチャント台・金床はバニラのレベルを使うので、同期中は使えないようにする（同期で戻るとタダでエンチャントできてしまうため）
const XP_BLOCKS = new Set(["minecraft:enchanting_table", "minecraft:anvil", "minecraft:chipped_anvil", "minecraft:damaged_anvil"]);
try {
  world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
    if (!xpSyncOn()) return;
    let id;
    try { id = ev.block.typeId; } catch (e) { return; }
    if (!XP_BLOCKS.has(id)) return;
    ev.cancel = true;
    const p = ev.player;
    system.run(() => { try { notify(p, "§cレベルを経験値バーに表示している間は、エンチャント台と金床は使えません §7（装備の強化は鍛冶屋で）", 60); } catch (e) {} });
  });
} catch (e) {}

// 画面下のHUD（同じ内容なら2秒間は送り直さない）
function sendHud(p, text, now) {
  const l = hudLast.get(p.id);
  if (l && l[0] === text && now - l[1] < 40) return;
  try { p.onScreenDisplay.setActionBar(text); hudLast.set(p.id, [text, now]); } catch (e) {}
}
// プレイヤーごとの処理（毎秒）
function playerTick(p, now) {
  try { vanillaHudTick(p); } catch (e) {}
  if (tickCount % 5 === 2) { try { instanceGuard(p); } catch (e) {} }
  if (p.hasTag("rpg_god")) { try { p.addEffect("resistance", 40, { amplifier: 4, showParticles: false }); const h = p.getComponent("minecraft:health"); h?.setCurrentValue(h.effectiveMax); } catch (e) {} }
  refreshEquip(p);
  applyStats(p);
  const inbox = score(sb.xpin, p);
  if (inbox && inbox > 0) { setScore(sb.xpin, p, 0); scoreCache.delete(sb.xpin.id + "|" + p.id); addXp(p, inbox); notify(p, `§b+${inbox} XP を受け取った！`); }
  const lv = get(p, "level", 1);
  setScore(sb.lv, p, lv);
  setScore(sb.rank, p, lv);
  if (tickCount % 5 === 0) {
    setScore(sb.kills, p, get(p, "kills"));
    setScore(sb.clears, p, get(p, "clears"));
    setScore(sb.cls, p, clsScore(clsIndex(p), isAdv(p)));
    setScore(sb.pvp, p, get(p, "pvp", 1000));
    if (get(p, "pet_type", -1) >= 0) setScore(sb.petlv, p, get(p, "pet_lv", 1));
    const gs = score(sb.gold, p);
    if (gs === undefined) setGold(p, get(p, "gold"));
    else if (gs < 0) setGold(p, 0);
    else if (gs !== get(p, "gold")) set(p, "gold", gs); // コマンドで変えた所持金を反映
  }
  if (tickCount % 10 === (p.id.length % 10)) checkAch(p); // 実績チェックはプレイヤーごとに時間をずらす
  if (tickCount % 60 === 0) loginCheck(p);
  try { lifeAreaEnter(p); } catch (e) {}
  if (tickCount % 3 === 0 && hasSet4(p, "slime")) healTarget(p, 1);
  if (tickCount % 5 === 0) { const rg = fxOf(p, "再生"); if (rg) { try { const h = p.getComponent("minecraft:health"); if (h && h.currentValue > 0) h.setCurrentValue(Math.min(h.effectiveMax, h.currentValue + rg)); } catch (e) {} } }
  const max = maxMp(p);
  let mp = getMp(p);
  if (tickCount % 2 === 0 && mp < max) { const mm = clsKey(p) === "mage" ? (isAdv(p) ? (advPath(p) === 2 ? 2.5 : 2) : 1.5) : 1; mp = Math.min(max, mp + Math.round((1 + Math.floor(stat(p, "int") / 5)) * mm)); set(p, "mp", mp); }
  if (tickCount % 5 === 0 && clsKey(p) === "priest") { const h = isAdv(p) ? (advPath(p) === 2 ? 3 : 2) : 1; for (const m of partyNear(p, 8)) { try { healTarget(m, h); } catch (e) {} } }
  const an = areaName(p), prevName = lastAreaName.get(p.id);
  lastAreaName.set(p.id, an);
  if (prevName !== undefined && an !== prevName && discover(p, an)) return;
  if (prevName !== undefined && an !== prevName) { notify(p, `§6§l― ${an} ―${an === "始まりの遺跡" ? "  §r§7（安全地帯）" : ""}`, 80); sfx(p, "area"); return; }
  if ((hudHold.get(p.id) ?? 0) > now) return;
  const xp = get(p, "xp"), need = needXp(lv), pts = get(p, "points");
  const xpText = lv >= MAX_LEVEL ? "§6MAX" : bar(xp, need);
  const ev = worldEvent ? `${EV_LABEL[worldEvent.type] ?? "§d["} ${mmss(worldEvent.endTick - now)}] ` : "";
  const cds = [];
  for (const k of Object.keys(SKILLS)) {
    const left = (cooldowns.get(p.id + ":" + k) ?? 0) - now;
    if (left > 0) cds.push(`§7${SKILLS[k].name}${Math.ceil(left / 20)}s`);
  }
  const wkey = weaponSkillKey(mainhand(p)?.typeId);
  if (wkey) {
    const left = (cooldowns.get(p.id + ":w_" + wkey) ?? 0) - now;
    const how = isMobile(p) ? "しゃがむ" : WSKILL[wkey].sneak ? "しゃがみ右" : "右";
    cds.unshift(left > 0 ? `§8[${how}]${WSKILL[wkey].name}${Math.ceil(left / 20)}s` : `§b[${how}]${WSKILL[wkey].name}`);
  }
  const nav = navText(p);
  // HP・MPはゲージ、経験値は経験値バーに出ているときは、ここでは省く
  const mpText = hideHudOn() ? "" : `  §bMP ${mp}/${max}`;
  sendHud(p, `${ev}§eLv.${lv}${xpSyncOn() ? "" : " " + xpText}${mpText}  §6${getGold(p)}G${pts > 0 ? `  §d+${pts}pt` : ""}${nav ? `\n${nav}` : ""}${cds.length ? `\n${cds.slice(0, 3).join(" ")}` : ""}`, now);
}
// ワールド全体の処理（毎秒・プレイヤー処理と時間をずらす）
function worldTick(players, now) {
  // ボスは「boss」ファミリーでまとめて1回だけ検索（プレイヤーのいるディメンションだけ）
  const dims = new Set(players.map((pl) => pl.dimension.id));
  for (const d of dims) {
    try { for (const b of world.getDimension(d).getEntities({ families: ["boss"] })) { try { if (BOSS_AI[b.typeId]) bossAI(b); } catch (e) {} } } catch (e) {}
  }
  try { dungeonTick(); } catch (e) {}
  try { portalTick(players); } catch (e) {}
  try { petTick(tickCount); } catch (e) {}
  try { arenaTick(); } catch (e) {}
  try { hpBarTick(); } catch (e) {}
  try { hookTick(); } catch (e) {}
  try { chestTick(); } catch (e) {}
  try { mountTick(); } catch (e) {}
  if (tickCount % 15 === 5) { try { sweepNamed(); } catch (e) {} }
  if (tickCount % 2 === 0) { try { safeZoneTick(); } catch (e) {} }
  if (tickCount % 30 === 20) { try { villageGuardTick(); } catch (e) {} }
  if (tickCount % 20 === 3) { try { lifeRegenTick(); } catch (e) {} }
  // 読み込まれたバニラのモブは出現イベントで片付くので、全体の見回りは1分に1回で十分
  if (tickCount % 60 === 4 || tickCount === 3) { try { sweepVanilla(); } catch (e) {} }
  if (tickCount % 30 === 15) { try { flushGuildExp(); } catch (e) {} }
  if (tickCount % 30 === 16) { try { gwarTick(); } catch (e) {} }
  if (tickCount % 10 === 6) { try { merchantTick(players); } catch (e) {} }
  if (tickCount % 60 === 1) { try { seasonTick(); } catch (e) {} }
  if (tickCount % 60 === 30) pruneMaps(now);
  try {
    if (worldEvent && now >= worldEvent.endTick) endWorldEvent(true);
    else if (!worldEvent && eventsOn() && players.length > 0 && now >= nextEventTick) startWorldEvent(pick(EVENT_TYPES));
  } catch (e) {}
}
// 表示の処理（軽量モードでは2秒ごと）
let uiCount = 0;
function uiTick(players) {
  uiCount++;
  if (cfg().lite && uiCount % 2 === 1) return;
  if (cfg().personal) { try { updatePersonal(); } catch (e) {} }
  else for (const p of players) { try { boardLast.delete(p.id); pushScreen(p); } catch (e) {} }
  if (uiCount % 2 === 0) {
    try { updatePanel(); } catch (e) {}
    for (const p of players) { try { tutTick(p); } catch (e) {} }
  }
}
// 使い終わった記録を定期的に掃除（メモリの増加を防ぐ）
function pruneMaps(now) {
  for (const m of [cooldowns, hudHold, titleHold, uniqueCd, useCd, warpCd, homeCd, talkCd, chestCd, priestCd]) {
    for (const [k, v] of m) if (typeof v === "number" && v < now) m.delete(k);
  }
  const online = new Set(allPlayers().map((p) => p.id));
  for (const m of [equipCache, equipSig, lastAreaName, hudLast, boardLast, titleInfo, screenLast, propCache, swordCombo, sneakPrev, ctrlCache, lifeZoneLast, hudApplied, xpSyncAt, portalIn]) for (const k of [...m.keys()]) if (!online.has(k)) m.delete(k);
}

system.run(() => {
  loadParties();
  setupScoreboard();
  // 前回のダンジョン（インスタンス）の読み込み範囲が残っていれば消す
  for (let i = 0; i < INST.max; i++) { try { world.getDimension("overworld").runCommand(`tickingarea remove rpg_inst${i}`); } catch (e) {} }
  nextEventTick = system.currentTick + cfg().eventMin * 1200;
  // 3つの処理を別々のtickに分けて、1tickに負荷が集中しないようにする
  system.runInterval(() => {
    tickCount++;
    const now = system.currentTick;
    for (const p of allPlayers()) { try { playerTick(p, now); } catch (e) {} }
  }, 20);
  system.runTimeout(() => system.runInterval(() => {
    try { worldTick(allPlayers(), system.currentTick); } catch (e) {}
  }, 20), 7);
  // スマホ用：しゃがんだ瞬間を見逃さないよう、2tickごとに確認
  system.runInterval(() => { try { sneakSkillTick(); } catch (e) {} }, 2);
  system.runTimeout(() => system.runInterval(() => {
    try { uiTick(allPlayers()); } catch (e) {}
  }, 20), 14);
});

// =====================================================================
//  v2.14 持ち物の整理（並べ替え・自動売却・自動でバッグへ）
// =====================================================================
const autoSellCache = new Map();
const AUTOSELL_MAX = 20;
function loadAutoSell(p) {
  if (!autoSellCache.has(p.id)) {
    let l = [];
    try { l = JSON.parse(p.getDynamicProperty("rpg:autosell") ?? "[]"); } catch (e) {}
    autoSellCache.set(p.id, Array.isArray(l) ? l : []);
  }
  return autoSellCache.get(p.id);
}
function saveAutoSell(p, l) { autoSellCache.set(p.id, l); p.setDynamicProperty("rpg:autosell", l.length ? JSON.stringify(l) : undefined); }
function rarityNameOf(item) {
  const rl = item.getLore().find((l) => l.includes("レア度: "));
  return rl ? rl.replace(/§./g, "").replace("レア度: ", "").trim() : null;
}
function matName(id) { return DELIVERY_POOL.find((d) => d.id === id)?.jp ?? id.replace("minecraft:", "").replace("rpg:", ""); }
const autoSoldSum = new Map();
function autoSell(p, item) {
  const g = sellPrice(item) * item.amount;
  if (g <= 0) return false;
  addGold(p, g); inc(p, "sold_g", g);
  const now = system.currentTick;
  let s = autoSoldSum.get(p.id);
  if (!s || now - s.t > 100) s = { g: 0, n: 0 };
  s.g += g; s.n += item.amount; s.t = now;
  autoSoldSum.set(p.id, s);
  notify(p, `§6自動売却 +${s.g}G §7（${s.n}個）`, 40);
  return true;
}
// 自動回収したドロップを設定に合わせて処理する。売った・バッグに入れたら null、残りはそのアイテムを返す
function lootFilter(p, it) {
  try {
    const rn = rarityNameOf(it);
    if (rn) {
      const lim = get(p, "lf_gear", -1), ri = RARITY.findIndex((R) => R.name === rn);
      if (lim >= 0 && ri >= 0 && ri <= lim && enhOf(it) === 0 && autoSell(p, it)) return null;
      return it;
    }
    if (it.nameTag || it.getLore().length) return it;
    if (loadAutoSell(p).includes(it.typeId) && autoSell(p, it)) return null;
    if (get(p, "lf_bag") && bagCategory({ t: it.typeId }) === "mat" && !it.getComponent("minecraft:durability") && canStore(it)) {
      const list = loadBag(p), left = bagPut(p, list, it);
      if (left < it.amount) {
        saveBag(p, list);
        notify(p, `§aバッグへ: ${matName(it.typeId)} ×${it.amount - left}`, 30);
        if (left <= 0) return null;
        it.amount = left;
      }
    }
  } catch (e) {}
  return it;
}
// インベントリ（ホットバー以外）を種類・レア度・名前の順に並べ、同じ物をまとめる
function sortInventory(p) {
  const c = inventory(p);
  if (!c) return 0;
  const list = [];
  for (let i = 9; i < c.size; i++) { const it = c.getItem(i); if (it) list.push(it); }
  if (!list.length) return 0;
  const order = { weapon: 0, armor: 1, use: 2, mat: 3 };
  const rk = (it) => { const n = rarityNameOf(it); if (n === "ユニーク") return -9; const i = RARITY.findIndex((R) => R.name === n); return i >= 0 ? -i : 1; };
  list.sort((a, b) => order[bagCategory({ t: a.typeId })] - order[bagCategory({ t: b.typeId })] || rk(a) - rk(b) ||
    a.typeId.localeCompare(b.typeId) || (a.nameTag ?? "").localeCompare(b.nameTag ?? ""));
  const merged = [];
  for (const it of list) {
    let left = it.amount;
    for (const m of merged) {
      if (left <= 0) break;
      if (m.amount >= m.maxAmount) continue;
      let ok = false;
      try { ok = m.isStackableWith(it); } catch (e) {}
      if (!ok) continue;
      const add = Math.min(left, m.maxAmount - m.amount);
      m.amount += add; left -= add;
    }
    if (left > 0) { it.amount = left; merged.push(it); }
  }
  for (let i = 9; i < c.size; i++) c.setItem(i, merged[i - 9]);
  return list.length;
}
async function invMenu(p) {
  const g = get(p, "lf_gear", -1), bag = get(p, "lf_bag"), list = loadAutoSell(p);
  const gearLabel = ["しない", "コモンだけ", "レア以下"][g + 1];
  const body = `§f持ち物を片付けるための設定です。\n§7・「整理」：ホットバー（1〜9番目）以外を、武器→防具→消耗品→素材の順に並べ、同じ物をまとめます\n§7・自動売却：倒した敵から拾った物を、その場で買い取り価格でお金にします（強化した装備は売りません）\n§7・自動でバッグへ：拾った素材を冒険バッグに入れます\n${cfg().autoloot ? "" : "\n§c※ワールド設定の「ドロップを自動でインベントリへ」がOFFのため、自動売却・自動でバッグへは働きません\n"}\n§f自動売却する素材: §e${list.length ? list.map(matName).join("、") : "なし"}`;
  return menu(p, "§l持ち物の整理", body, [
    ["§aインベントリを整理する（並べ替え・まとめる）", () => {
      const n = sortInventory(p);
      p.sendMessage(n ? "§aインベントリを整理しました §7（ホットバーはそのまま）" : "§7整理する物がありません");
      if (n) sfx(p, "bag");
      return invMenu(p);
    }],
    ["§aバッグに素材・消耗品をしまう", () => bagStoreAll(p, 0, "all")],
    [`拾った装備の自動売却: §e${gearLabel}`, () => { set(p, "lf_gear", g >= 1 ? -1 : g + 1); return invMenu(p); }],
    [`拾った素材を自動でバッグへ: ${bag ? "§aON" : "§cOFF"}`, () => { set(p, "lf_bag", bag ? 0 : 1); return invMenu(p); }],
    ["自動売却する素材を選ぶ", () => autoSellMenu(p)],
    ["戻る", () => mainMenu(p)],
  ]);
}
async function autoSellMenu(p) {
  const list = loadAutoSell(p), cands = new Set(), c = inventory(p);
  if (c) for (let i = 0; i < c.size; i++) {
    const it = c.getItem(i);
    if (!it || it.nameTag || it.getLore().length || list.includes(it.typeId) || !sellPrice(it)) continue;
    cands.add(it.typeId);
  }
  const items = [];
  for (const id of [...cands].slice(0, 10)) items.push([`§a＋ ${matName(id)} §7(1個 ${sellPrice(new ItemStack(id, 1))}G)`, () => {
    const l = loadAutoSell(p);
    if (l.length >= AUTOSELL_MAX) { p.sendMessage(`§c登録できるのは${AUTOSELL_MAX}種類までです`); return autoSellMenu(p); }
    if (!l.includes(id)) saveAutoSell(p, [...l, id]);
    return autoSellMenu(p);
  }]);
  for (const id of list) items.push([`§c－ ${matName(id)} §7（登録をやめる）`, () => { saveAutoSell(p, loadAutoSell(p).filter((x) => x !== id)); return autoSellMenu(p); }]);
  items.push(["戻る", () => invMenu(p)]);
  return menu(p, "§l自動売却する素材", `§f「＋」はインベントリにある売れる素材です。登録すると、次から拾ったときに自動で売ります。\n§7（今持っている物は売りません。買い取り屋で売ってください）\n§f登録中: ${list.length}/${AUTOSELL_MAX}`, items);
}

// =====================================================================
//  v2.14 職業専用ユニーク武器・第2上位職
// =====================================================================
const ADV_SWITCH_COST = 3000;
async function switchAdvPath(p, path) {
  const c = CLASSES[clsIndex(p)];
  if (!c || !isAdv(p)) return classMenu(p);
  const u = SKILLS[path === 2 ? c.ult2 : c.ult];
  return menu(p, "上位職の道を変える", `§f${advName(c, advPath(p))} → §6${advName(c, path)}\n§7${path === 2 ? c.adv2Desc : c.advDesc}\n§f奥義: §b${u.name}§7（${u.desc}）\n\n§6費用: ${ADV_SWITCH_COST}G（所持 ${getGold(p)}G）`, [
    ["§6変える", () => {
      if (getGold(p) < ADV_SWITCH_COST) return p.sendMessage("§cお金が足りません");
      addGold(p, -ADV_SWITCH_COST);
      set(p, "adv", path);
      showTitle(p, `§6§l${advName(c, path)}`, { subtitle: "§fに道を変えた！", fadeInDuration: 5, stayDuration: 40, fadeOutDuration: 10 });
      sfx(p, "class_up");
      p.sendMessage(`§6${advName(c, path)}になった！ §7奥義「${u.name}」はスキル画面で受け取れます`);
      applyStats(p);
    }],
    ["戻る", () => classMenu(p)],
  ]);
}
const rampageUntil = new Map();
function rampageOn(p) { return (rampageUntil.get(p.id) ?? 0) > system.currentTick; }
function classWeaponOk(p, id) { return UNIQUE[id]?.cls === clsKey(p); }
const classWpnCd = new Map();
// 職業専用武器で殴ったときの効果（追加ダメージを返す）
function classWeaponHit(p, target, id, damage) {
  if (!classWeaponOk(p, id)) {
    if ((classWpnCd.get(p.id + ":warn") ?? 0) < system.currentTick) { classWpnCd.set(p.id + ":warn", system.currentTick + 200); notify(p, "§7職業がちがうため、この武器の特殊効果は出ません", 40); }
    return 0;
  }
  const dim = target.dimension;
  if (id === "rpg:holy_sword") {
    if (Math.random() >= 0.2) return 0;
    for (const e of monstersAround(dim, target.location, 4)) if (e.id !== target.id) { try { e.applyDamage(6 + stat(p, "str") * 0.4, { cause: EntityDamageCause.magic, damagingEntity: p }); } catch (err) {} }
    healTarget(p, 4);
    for (let i = 0; i < 8; i++) particle(dim, "minecraft:totem_particle", { x: target.location.x + Math.random() * 2 - 1, y: target.location.y + 1, z: target.location.z + Math.random() * 2 - 1 });
    notify(p, "§e§l聖光！", 20);
    return 4 + stat(p, "str") * 0.3;
  }
  if (id === "rpg:astral_staff") {
    const near = monstersAround(dim, target.location, 6).filter((e) => e.id !== target.id).slice(0, 2);
    for (const e of near) {
      magicHit(e, 4 + stat(p, "int") * 0.4, p);
      const a = target.location, b = e.location, len = dist(a, b) || 1;
      particleLine(dim, { x: a.x, y: a.y + 1, z: a.z }, { x: (b.x - a.x) / len, y: (b.y - a.y) / len, z: (b.z - a.z) / len }, len, "minecraft:electric_spark_particle");
    }
    return 0;
  }
  if (id === "rpg:saint_rod") {
    const k = p.id + ":rod";
    if ((classWpnCd.get(k) ?? 0) > system.currentTick) return 0;
    classWpnCd.set(k, system.currentTick + 20);
    for (const m of partyNear(p, 8)) healTarget(m, (2 + stat(p, "int") * 0.05) * healMult(p));
    return 0;
  }
  if (id === "rpg:shadow_dagger") {
    try { target.addEffect("slowness", 40, { amplifier: 1 }); } catch (e) {}
    let behind = false;
    try {
      const v = target.getViewDirection(), dx = p.location.x - target.location.x, dz = p.location.z - target.location.z;
      behind = v.x * dx + v.z * dz < 0;
    } catch (e) {}
    if (behind) { notify(p, "§8§l背後から！", 15); return damage * 0.6; }
  }
  return 0;
}
// 職業専用武器のスキル（右クリック）
Object.assign(WSKILL_FN, {
  holyslash(p, pw) {
    const list = monstersAround(p.dimension, p.location, 5);
    for (const e of list) { try { e.applyDamage((10 + stat(p, "str") * 0.8) * pw, { cause: EntityDamageCause.magic, damagingEntity: p }); } catch (err) {} }
    healTarget(p, 6 * pw);
    for (let a = 0; a < 360; a += 24) { const r = (a * Math.PI) / 180; particle(p.dimension, "minecraft:totem_particle", { x: p.location.x + Math.cos(r) * 4, y: p.location.y + 0.6, z: p.location.z + Math.sin(r) * 4 }); }
    sound(p.dimension, "random.totem", p.location);
    return `${list.length}体を聖なる光で斬った`;
  },
  starfall(p, pw) {
    const c = aimPoint(p, 32), dim = p.dimension, dmg = (12 + stat(p, "int") * 0.8) * pw;
    for (let i = 0; i < 3; i++) {
      system.runTimeout(() => {
        if (!valid(p)) return;
        const loc = { x: c.x + Math.random() * 4 - 2, y: c.y, z: c.z + Math.random() * 4 - 2 };
        for (let j = 0; j < 8; j++) particle(dim, "minecraft:endrod", { x: loc.x, y: loc.y + 6 - j * 0.7, z: loc.z });
        particle(dim, "minecraft:huge_explosion_emitter", loc);
        sound(dim, "random.explode", loc);
        for (const e of monstersAround(dim, loc, 3.5)) magicHit(e, dmg, p);
      }, i * 8);
    }
    return "星が降りそそぐ！";
  },
  gale(p, pw) {
    const d = p.getViewDirection(), head = p.getHeadLocation();
    for (const deg of [-16, -8, 0, 8, 16]) {
      const r = (deg * Math.PI) / 180, x = d.x * Math.cos(r) - d.z * Math.sin(r), z = d.x * Math.sin(r) + d.z * Math.cos(r);
      try {
        const a = p.dimension.spawnEntity("minecraft:arrow", { x: head.x + x, y: head.y - 0.1, z: head.z + z });
        const pc = a.getComponent("minecraft:projectile");
        if (pc) { pc.owner = p; pc.shoot({ x: x * 3 * pw, y: d.y * 3, z: z * 3 * pw }); }
        system.runTimeout(() => { try { if (valid(a)) a.remove(); } catch (e) {} }, 80); // 拾って増やせないように消す
      } catch (e) {}
    }
    sound(p.dimension, "random.bow", p.location);
    return "5本の矢を放った";
  },
  blessing(p, pw) {
    const list = partyNear(p, 10);
    for (const m of list) { healTarget(m, (6 + stat(p, "int") * 0.4) * healMult(p) * pw); try { m.addEffect("regeneration", 100, { amplifier: 1 }); } catch (e) {} }
    sound(p.dimension, "random.levelup", p.location);
    return `${list.length}人を祝福した`;
  },
  shadowbind(p, pw) {
    const list = monstersAround(p.dimension, p.location, 5);
    for (const e of list) {
      try { e.addEffect("slowness", 60, { amplifier: 10 }); } catch (err) {}
      try { e.applyDamage((6 + stat(p, "agi") * 0.6) * pw, { cause: EntityDamageCause.entityAttack, damagingEntity: p }); } catch (err) {}
      particle(p.dimension, "minecraft:large_smoke_particle", e.location);
    }
    sound(p.dimension, "mob.endermen.portal", p.location);
    return `${list.length}体の影を縫いとめた`;
  },
});
// 第2上位職の奥義
Object.assign(SKILL_FN, {
  rampage(p, pw) {
    const t = Math.round(240 * pw);
    rampageUntil.set(p.id, system.currentTick + t);
    try { p.addEffect("strength", t, { amplifier: 1 }); p.addEffect("speed", t, { amplifier: 0 }); } catch (e) {}
    for (let i = 0; i < 16; i++) particle(p.dimension, "minecraft:lava_particle", { x: p.location.x + Math.random() * 2 - 1, y: p.location.y + Math.random() * 2, z: p.location.z + Math.random() * 2 - 1 });
    sound(p.dimension, "mob.ravager.roar", p.location);
    notify(p, `§c§l狂戦士化！ §f${Math.round(t / 20)}秒間 攻撃でHPを吸い取る`);
    return true;
  },
  elemstorm(p, pw) {
    const dim = p.dimension, dmg = (6 + stat(p, "int") * 0.5) * pw;
    const fx = ["minecraft:basic_flame_particle", "minecraft:snowflake_particle", "minecraft:electric_spark_particle"];
    for (let i = 0; i < 6; i++) {
      system.runTimeout(() => {
        if (!valid(p)) return;
        const el = i % 3, c = p.location;
        for (let j = 0; j < 14; j++) { const a = Math.random() * Math.PI * 2, r = Math.random() * 7; particle(dim, fx[el], { x: c.x + Math.cos(a) * r, y: c.y + 0.5 + Math.random() * 2, z: c.z + Math.sin(a) * r }); }
        for (const e of monstersAround(dim, c, 7)) {
          magicHit(e, dmg, p);
          try { if (el === 0) e.setOnFire(3, true); else if (el === 1) e.addEffect("slowness", 40, { amplifier: 2 }); } catch (err) {}
        }
        sound(dim, ["mob.blaze.shoot", "random.glass", "ambient.weather.thunder"][el], c);
      }, i * 10);
    }
    notify(p, "§b§lエレメンタルストーム！");
    return true;
  },
  volley(p, pw) {
    const hit = monsterInSight(p, 40);
    if (!hit) { notify(p, "§7ターゲットが見つかりません（敵を見て使おう）"); return false; }
    const t = hit.entity, dmg = (4 + stat(p, "agi") * 0.5 + stat(p, "str") * 0.2) * pw;
    for (let i = 0; i < 10; i++) {
      system.runTimeout(() => {
        try {
          if (!valid(p) || !valid(t)) return;
          const h = p.getHeadLocation(), a = t.location, len = dist(h, a) || 1;
          particleLine(p.dimension, h, { x: (a.x - h.x) / len, y: (a.y + 1 - h.y) / len, z: (a.z - h.z) / len }, len, "minecraft:electric_spark_particle");
          t.applyDamage(dmg, { cause: EntityDamageCause.projectile, damagingEntity: p });
          sound(p.dimension, "crossbow.shoot", p.location);
        } catch (e) {}
      }, i * 5);
    }
    notify(p, "§a§l魔弾連射！");
    return true;
  },
  gaia(p, pw) {
    const dim = p.dimension, c = { ...p.location };
    for (let i = 0; i < 8; i++) {
      system.runTimeout(() => {
        if (!valid(p)) return;
        for (let a = 0; a < 360; a += 30) { const r = (a * Math.PI) / 180; particle(dim, "minecraft:villager_happy", { x: c.x + Math.cos(r) * 6, y: c.y + 0.3, z: c.z + Math.sin(r) * 6 }); }
        for (const m of partyNear(p, 12)) if (dist(m.location, c) <= 8) healTarget(m, (3 + stat(p, "int") * 0.2) * healMult(p) * pw);
        for (const e of monstersAround(dim, c, 7)) { magicHit(e, (3 + stat(p, "int") * 0.3) * pw, p); try { e.addEffect("slowness", 40, { amplifier: 1 }); } catch (err) {} }
      }, i * 20);
    }
    sound(dim, "random.levelup", c);
    notify(p, "§a§l大地の恵み！ §f8秒間 仲間を回復し続ける");
    return true;
  },
  phantom(p, pw) {
    const list = monstersAround(p.dimension, p.location, 10).slice(0, 6);
    if (!list.length) { notify(p, "§7近くに敵がいません"); return false; }
    list.forEach((e, i) => system.runTimeout(() => {
      try {
        if (!valid(p) || !valid(e)) return;
        const d = p.getViewDirection();
        try { p.teleport({ x: e.location.x - d.x * 1.2, y: e.location.y, z: e.location.z - d.z * 1.2 }, { facingLocation: e.location }); } catch (err) {}
        e.applyDamage((8 + stat(p, "agi") * 0.8 + strBonus(p)) * pw, { cause: EntityDamageCause.entityAttack, damagingEntity: p });
        particle(p.dimension, "minecraft:large_smoke_particle", e.location);
        let stolen = false;
        try { stolen = e.getDynamicProperty("rpg:stolen") === true; } catch (err) {}
        if (!stolen) {
          try { e.setDynamicProperty("rpg:stolen", true); } catch (err) {}
          const g = Math.max(1, Math.round((3 + levelOf(e) * 1.5) * (cfg().gold / 100)));
          addGold(p, g); inc(p, "stolen_g", g);
        }
        sound(p.dimension, "mob.endermen.portal", p.location);
      } catch (err) {}
    }, i * 4));
    notify(p, `§5§l怪盗乱舞！ §f${list.length}体`);
    return true;
  },
});

// =====================================================================
//  v2.14 レイド「深淵の覇王」（インスタンス・予告攻撃・集合／散開・結界・激昂）
// =====================================================================
const RAID_BOSS = "rpg:abyss_overlord";
const RAID = { name: "深淵の覇王", title: "レイド「深淵の覇王」", raid: true, req: 30, waves: 1, time: 480, enrage: 300, gold: 3000, xp: 6000, gear: 3 };
const RAID_THEME = { floor: ["minecraft:polished_blackstone", "minecraft:blackstone"], alt: ["minecraft:red_nether_brick", "minecraft:nether_brick", "minecraft:stonebrick"],
  wall: ["minecraft:polished_blackstone_bricks", "minecraft:nether_brick", "minecraft:stonebrick"], pillar: ["minecraft:gilded_blackstone", "minecraft:blackstone"],
  light: ["minecraft:shroomlight", "minecraft:glowstone"], deco: ["minecraft:crying_obsidian", "minecraft:obsidian"] };
async function raidInfo(p) {
  return menu(p, `§l${RAID.title}`,
    `§f深淵の覇王に挑むレイドです（Lv${RAID.req}〜・4人推奨）\n\n§c予告攻撃§7：足元に赤い炎の円 → 2〜3秒後に爆発。円の外へ逃げよう\n§a集合§7：緑の円がついた人のところへみんなで集まる。人数が多いほどダメージが分散される\n§b散開§7：全員に青い円。仲間と離れないと、重なった人数だけダメージが増える\n§e覇王の咆哮§7：覇王の足元（6ブロック以内）だけが安全\n§5結界§7：HP70%・35%で眷属を呼び、結界を張る。眷属を全滅させるまでダメージがほとんど通らない\n§4激昂§7：${RAID.enrage / 60}分たつと攻撃が激しくなる。制限時間は${RAID.time / 60}分\n\n§6報酬§7：大量のゴールドと経験値、伝説の宝箱、覇王のセット装備、自分の職業の専用ユニーク武器（週の初回クリアは確定）`, [
      ["§4§l挑戦する", () => startDungeon(p, "raid")],
      ["戻る", () => dungeonMenu(p)],
    ]);
}
function raidWave(D) {
  D.wave = 1;
  const ps = [...D.players].map(playerById).filter(Boolean);
  const avg = ps.length ? ps.reduce((a, m) => a + get(m, "level", 1), 0) / ps.length : RAID.req;
  const lv = Math.min(99, Math.max(35, Math.round(avg) + 5) + (ps.length - 1) * 3);
  D.raid = { lv, phase: 1, next: system.currentTick + 160, enraged: false, shield: false, mech: shuffle([0, 1, 2, 3]), mi: 0 };
  try {
    const e = spawnRpg(D.dim, RAID_BOSS, { x: D.center.x, y: D.center.y + 0.5, z: D.center.z + 4 });
    trackDungeonMob(D, e, RAID_BOSS, lv, false);
  } catch (err) { D.queue.push({ type: RAID_BOSS, lv, elite: false }); D.lost++; }
  for (const m of ps) { showTitle(m, "§4§l深淵の覇王", { subtitle: `§cLv.${lv}  §7予告の円をよく見よう`, fadeInDuration: 5, stayDuration: 50, fadeOutDuration: 10 }); sfx(m, "boss"); }
}
function raidBoss(D) {
  for (const [id, sp] of D.mobs) if (sp.type === RAID_BOSS) { try { const e = world.getEntity(id); if (e && valid(e)) return e; } catch (err) {} }
  return null;
}
function tgFx(dim, c, r, id, n = 20) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    try { spawnFx(dim, id, { x: c.x + Math.cos(a) * r, y: c.y + 0.2, z: c.z + Math.sin(a) * r }); } catch (e) {} // 予告は大事なので軽量モードでも必ず出す
  }
}
// 予告の円を出し続けてから発動（getCenter は毎回の中心。人についていく円にも使える）
function telegraph(dim, getCenter, r, id, ticks, done) {
  for (let t = 0; t < ticks; t += 10) system.runTimeout(() => { try { const c = getCenter(); if (c) { tgFx(dim, c, r, id); if (r >= 2.5) tgFx(dim, c, r * 0.5, id, 10); } } catch (e) {} }, t);
  system.runTimeout(() => { try { done(getCenter()); } catch (e) {} }, ticks);
}
function raidHit(D, m, base, b) {
  const R = D.raid;
  const amount = base * (cfg().enemy / 100) * (R?.enraged ? 1.5 : 1) * (hasSet4(m, "overlord") ? 0.75 : 1);
  try { m.applyDamage(amount, b && valid(b) ? { cause: EntityDamageCause.magic, damagingEntity: b } : { cause: EntityDamageCause.magic }); } catch (e) {}
}
function raidAlive(D) { return dungeons.get(D.slot) === D && D.state === "fight"; }
function raidMechanic(D, b, ps) {
  const R = D.raid, dim = D.dim;
  const kind = R.mech[R.mi++ % R.mech.length];
  if (R.mi % R.mech.length === 0) R.mech = shuffle([0, 1, 2, 3]);
  const inRoom = () => [...D.players].map(playerById).filter((m) => m && valid(m) && dist(m.location, D.center) <= INST.r + 6);
  if (kind === 0) { // 予告攻撃（全員の足元）
    for (const m of ps) notify(m, "§c§l足元に炎の円！ 外へ逃げろ！", 40);
    sound(dim, "mob.blaze.shoot", b.location);
    for (const m of ps) {
      const loc = { ...m.location };
      telegraph(dim, () => loc, 3, "minecraft:basic_flame_particle", 60, (c) => {
        if (!raidAlive(D)) return;
        try { dim.spawnParticle("minecraft:huge_explosion_emitter", c); } catch (e) {}
        sound(dim, "random.explode", c);
        for (const x of inRoom()) if (dist(x.location, c) <= 3.2) raidHit(D, x, 14, b);
      });
    }
  } else if (kind === 1) { // 集合（シェア）
    const t = pick(ps);
    for (const m of ps) showTitle(m, "§a§l集合！", { subtitle: `§f${m.id === t.id ? "あなた" : t.name}のところに集まれ！`, fadeInDuration: 2, stayDuration: 50, fadeOutDuration: 5 });
    telegraph(dim, () => (valid(t) ? t.location : null), 3, "minecraft:villager_happy", 80, (c) => {
      if (!raidAlive(D) || !c) return;
      const group = inRoom().filter((x) => dist(x.location, c) <= 3.5);
      const total = inRoom().length > 1 ? 48 : 18;
      for (const x of group) raidHit(D, x, Math.max(6, total / Math.max(1, group.length)), b);
      for (let i = 0; i < 10; i++) { try { dim.spawnParticle("minecraft:totem_particle", { x: c.x + Math.random() * 3 - 1.5, y: c.y + Math.random() * 2, z: c.z + Math.random() * 3 - 1.5 }); } catch (e) {} }
      sound(dim, "random.anvil_land", c);
      for (const x of group) notify(x, `§a${group.length}人で受け止めた！`, 30);
    });
  } else if (kind === 2) { // 散開
    for (const m of ps) showTitle(m, "§b§l散開！", { subtitle: "§f仲間から離れろ！", fadeInDuration: 2, stayDuration: 50, fadeOutDuration: 5 });
    for (const m of ps) {
      telegraph(dim, () => (valid(m) ? m.location : null), 3, "minecraft:soul_particle", 80, (c) => {
        if (!raidAlive(D) || !c || !valid(m)) return;
        const near = inRoom().filter((x) => x.id !== m.id && dist(x.location, c) <= 4).length;
        raidHit(D, m, 6 + near * 12, b);
        try { dim.spawnParticle("minecraft:huge_explosion_emitter", c); } catch (e) {}
        if (near) notify(m, `§c${near}人と重なっていた！`, 30);
      });
    }
  } else { // 覇王の咆哮（足元だけ安全）
    for (const m of ps) showTitle(m, "§e§l覇王の咆哮", { subtitle: "§f覇王の足元へ走れ！", fadeInDuration: 2, stayDuration: 50, fadeOutDuration: 5 });
    sound(dim, "mob.ravager.roar", b.location);
    try { b.addEffect("slowness", 90, { amplifier: 10, showParticles: false }); } catch (e) {} // 叫んでいる間は動かない
    telegraph(dim, () => (valid(b) ? b.location : null), 6, "minecraft:totem_particle", 80, (c) => {
      if (!raidAlive(D) || !c) return;
      sound(dim, "mob.warden.sonic_boom", c);
      for (const x of inRoom()) if (dist(x.location, c) > 6.3) raidHit(D, x, 20, b);
    });
  }
}
function raidAdds(D, b, ps) {
  const R = D.raid, n = 2 + ps.length;
  for (let i = 0; i < n; i++) D.queue.push({ type: pick(["rpg:dark_knight", "rpg:skeleton_mage", "rpg:hell_knight"]), lv: R.lv - 5, elite: false });
  spawnFromQueue(D, n);
  R.shield = true;
  try { b.addEffect("resistance", LONG, { amplifier: 3, showParticles: false }); } catch (e) {}
  for (const m of ps) { showTitle(m, "§5§l結界", { subtitle: "§f眷属を全滅させて結界を砕け！", fadeInDuration: 5, stayDuration: 50, fadeOutDuration: 10 }); sfx(m, "boss"); }
}
function raidBossTick(D, ps, now) {
  const R = D.raid;
  if (!R) return;
  const b = raidBoss(D);
  if (!b) { D.hudText = "§4覇王が現れるのを待っています…"; return; }
  if (!ps.length) return;
  const hp = b.getComponent("minecraft:health");
  const ratio = hp ? hp.currentValue / hp.effectiveMax : 1;
  if (R.shield) {
    const left = [...D.mobs.values()].filter((m) => m.type !== RAID_BOSS).length + D.queue.filter((q) => q.type !== RAID_BOSS).length;
    if (left === 0) {
      R.shield = false;
      try { b.removeEffect("resistance"); } catch (e) {}
      for (const m of ps) { showTitle(m, "§d§l結界が砕けた！", { subtitle: "§f今がチャンス！", fadeInDuration: 2, stayDuration: 30, fadeOutDuration: 5 }); sfx(m, "rare"); }
    } else tgFx(D.dim, b.location, 1.6, "minecraft:soul_particle", 12);
  }
  if (R.phase === 1 && ratio <= 0.7) { R.phase = 2; raidAdds(D, b, ps); }
  else if (R.phase === 2 && ratio <= 0.35) { R.phase = 3; raidAdds(D, b, ps); try { b.addEffect("speed", LONG, { amplifier: 0, showParticles: false }); } catch (e) {} }
  const since = now - D.startTick;
  if (!R.enraged && since >= RAID.enrage * 20) {
    R.enraged = true;
    try { b.addEffect("strength", LONG, { amplifier: 3, showParticles: false }); b.addEffect("speed", LONG, { amplifier: 1, showParticles: false }); } catch (e) {}
    for (const m of ps) { showTitle(m, "§4§l激昂", { subtitle: "§c覇王の怒りが頂点に達した！", fadeInDuration: 5, stayDuration: 50, fadeOutDuration: 10 }); sfx(m, "bloodmoon"); }
  }
  if (now >= R.next && !R.shield) { R.next = now + (R.enraged ? 120 : R.phase === 3 ? 160 : 200); raidMechanic(D, b, ps); }
  else if (R.shield && now >= R.next) R.next = now + 60; // 結界中は眷属と戦う時間
  const enr = Math.max(0, RAID.enrage * 20 - since);
  D.hudText = `§4覇王 §f${Math.ceil(ratio * 100)}%${R.shield ? " §5[結界]" : ""} §b残り${mmss(D.endTick - now)} ${R.enraged ? "§4§l激昂" : `§c激昂まで${mmss(enr)}`}`;
}
function raidEnd(D, success, reason, ps) {
  if (!success) {
    for (const m of ps) { showTitle(m, "§c§lレイド失敗…", { subtitle: `§7${reason}`, fadeInDuration: 5, stayDuration: 50, fadeOutDuration: 10 }); sfx(m, "fail"); }
      return;
  }
  world.sendMessage(`§4§l${ps.map((m) => m.name).join("、")} が深淵の覇王を討ち果たした！`);
  D.chest = spawnChest(D.dim, { x: D.center.x, y: D.center.y + 0.5, z: D.center.z }, 0, 3, 3 * 60 * 20)?.id;
  const wk = weekNum();
  for (const m of ps) {
    const lv = get(m, "level", 1), first = get(m, "raid_week", -1) !== wk;
    set(m, "raid_week", wk); inc(m, "raid_clears");
    showTitle(m, "§6§lレイド制覇！", { subtitle: `§f${RAID.gold}G＋${RAID.xp}XP${first ? "  §e週の初回ボーナス" : ""}`, fadeInDuration: 5, stayDuration: 60, fadeOutDuration: 10 });
    sfx(m, "legend");
    addGold(m, RAID.gold); addXp(m, RAID.xp);
    if (first || Math.random() < 0.5) give(m, makeGear(3, lv, "overlord"));
    const wid = Object.keys(UNIQUE).find((id) => UNIQUE[id].cls && UNIQUE[id].cls === clsKey(m));
    if (wid && (first || Math.random() < 0.25)) {
      give(m, makeUnique(wid, lv));
      set(m, "f_unique", 1);
      world.sendMessage(`§6§l★ ${m.name} が職業専用武器「${UNIQUE[wid].name}§6§l」を手に入れた！`);
    } else if (!wid) give(m, makeGear(3, lv));
    try { addTickets(m, 2, "レイド制覇"); } catch (e) {}
    inc(m, "clears"); setScore(sb.clears, m, get(m, "clears"));
    dailyEvent(m, "dungeon");
    checkAch(m);
  }
  for (const m of ps) m.sendMessage("§6中心に伝説の宝箱が現れた！");
}

// =====================================================================
//  v2.14 迷宮探索（部屋を廊下でつないだランダムな迷宮）
//   スタート → 戦闘・罠・宝・鍵の部屋 → 鍵で開く扉の先にボス
// =====================================================================
const MAZE = { name: "迷宮", title: "迷宮探索", maze: true, req: 8, waves: 1, time: 900, gold: 600, xp: 900, gear: 2 };
const MAZE_ROOM_R = 6, MAZE_STEP = 20, MAZE_GRID = 2, MAZE_H = 6, MAZE_ROOMS = 7;
const MAZE_EXTENT = MAZE_GRID * MAZE_STEP + MAZE_ROOM_R + 1;
const ROOM_JP = { start: "入口", battle: "戦いの間", trap: "罠の間", treasure: "宝物庫", key: "鍵の間", boss: "ボスの間" };
async function mazeInfo(p) {
  return menu(p, "§l迷宮探索",
    `§f入るたびに形が変わる迷宮です（Lv${MAZE.req}〜・制限時間${MAZE.time / 60}分）\n\n§7・部屋どうしは廊下でつながっています。部屋に入ると扉が閉まり、敵を全滅させると開きます\n§c罠の間§7：床が光ったら離れよう。20秒生き延びれば開く\n§6宝物庫§7：宝箱が置いてある（ミミックに注意）\n§e鍵の間§7：番人を倒すと鍵が手に入る\n§4ボスの間§7：鍵がないと扉が開かない。ボスを倒せば踏破！\n\n§7敵の強さは、挑戦する人のレベルに合わせて決まります`, [
      ["§2§l挑戦する", () => startDungeon(p, "maze")],
      ["戻る", () => dungeonMenu(p)],
    ]);
}
function mazeLayout() {
  const cells = [[0, 0]], seen = new Set(["0,0"]), edges = [];
  for (let guard = 0; cells.length < MAZE_ROOMS && guard < 500; guard++) {
    const fi = Math.floor(Math.random() * cells.length), [dx, dz] = pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
    const to = [cells[fi][0] + dx, cells[fi][1] + dz];
    if (Math.abs(to[0]) > MAZE_GRID || Math.abs(to[1]) > MAZE_GRID || seen.has(to.join(","))) continue;
    seen.add(to.join(",")); cells.push(to); edges.push([fi, cells.length - 1]);
  }
  // 入口からの距離
  const depth = cells.map(() => -1); depth[0] = 0;
  for (let changed = true; changed;) { changed = false; for (const [a, b] of edges) { if (depth[a] >= 0 && depth[b] < 0) { depth[b] = depth[a] + 1; changed = true; } if (depth[b] >= 0 && depth[a] < 0) { depth[a] = depth[b] + 1; changed = true; } } }
  const degree = cells.map((_, i) => edges.filter((e) => e.includes(i)).length);
  const order = cells.map((_, i) => i).filter((i) => i > 0).sort((a, b) => depth[b] - depth[a]);
  const leaves = order.filter((i) => degree[i] === 1);
  const types = cells.map(() => "battle"); types[0] = "start";
  const boss = leaves[0] ?? order[0];
  types[boss] = "boss";
  const keyRoom = leaves.find((i) => i !== boss) ?? order.find((i) => i !== boss);
  types[keyRoom] = "key";
  const rest = shuffle(order.filter((i) => i !== boss && i !== keyRoom));
  if (rest[0] !== undefined) types[rest[0]] = "treasure";
  if (rest[1] !== undefined) types[rest[1]] = "trap";
  return { cells, edges, types, boss };
}
function mazeDoorBox(D, room, other) { // room から other へ向かう出入口の面
  const y = Math.floor(D.center.y), sx = Math.sign(other.cx - room.cx), sz = Math.sign(other.cz - room.cz);
  if (sx) { const x = room.x + sx * (MAZE_ROOM_R + 1); return [x, y, room.z - 1, x, y + 2, room.z + 1]; }
  const z = room.z + sz * (MAZE_ROOM_R + 1); return [room.x - 1, y, z, room.x + 1, y + 2, z];
}
function* buildMaze(D) {
  const dim = D.dim, T0 = D.theme, r = MAZE_ROOM_R, h = MAZE_H;
  const x = Math.floor(D.center.x), y = Math.floor(D.center.y), z = Math.floor(D.center.z), E = MAZE_EXTENT + 2;
  const name = `rpg_inst${D.slot}`;
  try { dim.runCommand(`tickingarea remove ${name}`); } catch (e) {}
  try { dim.runCommand(`tickingarea add ${x - E} ${y} ${z - E} ${x + E} ${y + h} ${z + E} ${name}`); } catch (e) {}
  const L = mazeLayout();
  D.rooms = L.cells.map(([cx, cz], i) => ({ i, cx, cz, x: x + cx * MAZE_STEP, z: z + cz * MAZE_STEP, type: L.types[i], done: L.types[i] === "start", started: false }));
  D.edges = L.edges.map(([a, b]) => ({ a, b, boss: a === L.boss || b === L.boss }));
  const loaded = () => D.rooms.every((rm) => { try { return !!dim.getBlock({ x: rm.x, y, z: rm.z }) && !!dim.getBlock({ x: rm.x + r + 1, y, z: rm.z + r + 1 }) && !!dim.getBlock({ x: rm.x - r - 1, y, z: rm.z - r - 1 }); } catch (e) { return false; } });
  const until = system.currentTick + 400;
  while (!loaded() && system.currentTick < until) yield;
  if (!loaded()) return false;
  for (const rm of D.rooms) {
    if (!fillBox(dim, rm.x - r - 1, y - 1, rm.z - r - 1, rm.x + r + 1, y + h, rm.z + r + 1, T0.wall, "hollow")) return false;
    fillBox(dim, rm.x - r, y - 1, rm.z - r, rm.x + r, y - 1, rm.z + r, rm.type === "boss" ? T0.alt : T0.floor);
    fillBox(dim, rm.x - 1, y - 1, rm.z - 1, rm.x + 1, y - 1, rm.z + 1, rm.type === "treasure" ? ["minecraft:gold_block"] : rm.type === "key" ? ["minecraft:emerald_block"] : T0.alt);
    for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) place(dim, rm.x + dx, y + h, rm.z + dz, T0.light);
    if (rm.type === "trap") for (let i = 0; i < 10; i++) place(dim, rm.x + Math.floor(Math.random() * 11) - 5, y - 1, rm.z + Math.floor(Math.random() * 11) - 5, ["minecraft:cracked_stone_bricks", "minecraft:stonebrick"]);
    if (rm.type === "boss") for (const [dx, dz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) fillBox(dim, rm.x + dx, y, rm.z + dz, rm.x + dx, y + h - 1, rm.z + dz, T0.pillar);
    yield;
  }
  for (const ed of D.edges) {
    const A = D.rooms[ed.a], B = D.rooms[ed.b];
    const a = mazeDoorBox(D, A, B), b = mazeDoorBox(D, B, A);
    const x1 = Math.min(a[0], b[0]), x2 = Math.max(a[3], b[3]), z1 = Math.min(a[2], b[2]), z2 = Math.max(a[5], b[5]);
    const wide = A.cx !== B.cx;
    fillBox(dim, x1 - (wide ? 0 : 1), y - 1, z1 - (wide ? 1 : 0), x2 + (wide ? 0 : 1), y + 3, z2 + (wide ? 1 : 0), T0.wall, "hollow");
    fillBox(dim, x1, y - 1, z1, x2, y - 1, z2, T0.floor);
    fillBox(dim, x1, y, z1, x2, y + 2, z2, ["minecraft:air"]);
    place(dim, Math.floor((x1 + x2) / 2), y + 3, Math.floor((z1 + z2) / 2), T0.light);
    ed.boxA = a; ed.boxB = b;
    yield;
  }
  // ボスの間への扉は、鍵を手に入れるまで閉じておく
  for (const ed of D.edges) if (ed.boss) { mazeDoor(D, ed.boxA, false); mazeDoor(D, ed.boxB, false); }
  return true;
}
function mazeDoor(D, box, open) { fillBox(D.dim, box[0], box[1], box[2], box[3], box[4], box[5], [open ? "minecraft:air" : "minecraft:iron_bars"]); }
function mazeRoomDoors(D, rm, open) {
  for (const ed of D.edges) {
    if (ed.a !== rm.i && ed.b !== rm.i) continue;
    if (open && ed.boss && !D.hasKey) continue;
    mazeDoor(D, ed.a === rm.i ? ed.boxA : ed.boxB, open);
  }
}
function mazeRoomAt(D, loc) {
  return D.rooms.find((rm) => Math.abs(loc.x - (rm.x + 0.5)) <= MAZE_ROOM_R - 0.3 && Math.abs(loc.z - (rm.z + 0.5)) <= MAZE_ROOM_R - 0.3) ?? null;
}
function mazeLv(D) {
  if (D.mlv) return D.mlv;
  const ps = [...D.players].map(playerById).filter(Boolean);
  D.mlv = Math.max(3, Math.min(90, Math.round(ps.length ? ps.reduce((a, m) => a + get(m, "level", 1), 0) / ps.length : 5)));
  return D.mlv;
}
function mazePool(lv) { return TOWER_POOLS.filter(([from]) => Math.max(1, Math.floor((lv - 4) / 2) + 1) >= from).pop()[1]; }
function mazeRoomStart(D, rm, ps, now) {
  rm.started = true;
  const c = { x: rm.x + 0.5, y: D.center.y, z: rm.z + 0.5 };
  const lv = mazeLv(D), n = ps.length;
  if (rm.type === "treasure") {
    rm.done = true;
    spawnChest(D.dim, { x: c.x, y: c.y + 0.5, z: c.z }, 0.15, Math.min(3, 1 + Math.floor(lv / 20)), 10 * 60 * 20);
    for (const m of ps) { notify(m, "§6§l宝物庫！ §f宝箱を見つけた（ミミックに注意）", 60); sfx(m, "discover"); inc(m, "maze_tr"); }
    return;
  }
  D.active = rm; D.spawnC = c;
  mazeRoomDoors(D, rm, false);
  // 部屋の外にいる仲間は呼び寄せる（廊下に閉じ込められないように）
  for (const m of ps) if (mazeRoomAt(D, m.location) !== rm) { try { m.teleport({ x: c.x, y: c.y, z: c.z - MAZE_ROOM_R + 2 }); } catch (e) {} }
  const pool = mazePool(lv), cnt = Math.min(14, 4 + Math.floor(lv / 10) + (n - 1) * 2);
  let sub = "";
  if (rm.type === "battle") { for (let i = 0; i < cnt; i++) D.queue.push({ type: pick(pool), lv, elite: false }); sub = "§f敵を全滅させろ！"; }
  else if (rm.type === "key") { D.queue.push({ type: T.KNIGHT, lv: lv + 4, elite: true }); for (let i = 0; i < Math.ceil(cnt / 2); i++) D.queue.push({ type: pick(pool), lv, elite: false }); sub = "§f番人を倒して鍵を手に入れろ！"; }
  else if (rm.type === "trap") { rm.trapEnd = now + 20 * 20; sub = "§f20秒間 生き延びろ！ 光った床から離れろ"; }
  else if (rm.type === "boss") {
    D.queue.push({ type: lv < 15 ? T.KING : lv < 30 ? T.BOSS : lv < 45 ? T.INFERNO : T.VOID, lv: lv + 3, elite: false });
    for (let i = 0; i < Math.ceil(cnt / 2); i++) D.queue.push({ type: pick(pool), lv, elite: false });
    sub = "§cボスを倒せ！";
  }
  spawnFromQueue(D, 4);
  for (const m of ps) { showTitle(m, `§l${rm.type === "boss" ? "§4" : rm.type === "trap" ? "§c" : rm.type === "key" ? "§e" : "§f"}${ROOM_JP[rm.type]}`, { subtitle: sub, fadeInDuration: 3, stayDuration: 40, fadeOutDuration: 5 }); sfx(m, rm.type === "boss" ? "boss" : "area"); }
}
function mazeRoomClear(D, rm, ps) {
  rm.done = true; D.active = null; D.spawnC = null;
  if (rm.type === "boss") return endDungeon(D, true);
  if (rm.type === "key") {
    D.hasKey = true;
    for (const ed of D.edges) if (ed.boss) { mazeDoor(D, ed.boxA, true); mazeDoor(D, ed.boxB, true); }
    for (const m of ps) { showTitle(m, "§e§l鍵を手に入れた！", { subtitle: "§fボスの間の扉が開いた", fadeInDuration: 3, stayDuration: 40, fadeOutDuration: 5 }); sfx(m, "reward"); }
  }
  mazeRoomDoors(D, rm, true);
  const lv = mazeLv(D), g = Math.round((20 + lv * 3) * (cfg().gold / 100)), xp = Math.round((30 + lv * 6) * (cfg().xp / 100));
  for (const m of ps) { addGold(m, g); addXp(m, xp); if (rm.type !== "key") { notify(m, `§a${ROOM_JP[rm.type]}を突破！ §6+${g}G §b+${xp}XP`, 50); sfx(m, "quest_step"); } }
}
function mazeTrapTick(D, rm, ps, now) {
  if (now >= rm.trapEnd) return mazeRoomClear(D, rm, ps);
  const dim = D.dim, y = D.center.y;
  const spots = ps.filter((m) => mazeRoomAt(D, m.location) === rm).map((m) => ({ x: m.location.x, y, z: m.location.z }));
  for (let i = 0; i < 2; i++) spots.push({ x: rm.x + 0.5 + Math.random() * 10 - 5, y, z: rm.z + 0.5 + Math.random() * 10 - 5 });
  for (const s of spots) {
    telegraph(dim, () => s, 1.6, "minecraft:basic_flame_particle", 30, (c) => {
      if (dungeons.get(D.slot) !== D || D.state !== "fight") return;
      try { dim.spawnParticle("minecraft:huge_explosion_emitter", c); } catch (e) {}
      for (const m of ps) if (valid(m) && dist(m.location, c) <= 1.9) { try { m.applyDamage(4 + mazeLv(D) * 0.15, { cause: EntityDamageCause.magic }); } catch (e) {} }
    });
  }
  sound(dim, "random.fuse", { x: rm.x, y, z: rm.z });
  for (const m of ps) notify(m, `§c罠の間 §fあと${Math.ceil((rm.trapEnd - now) / 20)}秒`, 25);
}
function mazeTick(D, ps, now) {
  if (D.state === "countdown") { if (now >= D.startTick) { D.state = "fight"; for (const m of ps) notify(m, "§2迷宮を進め！ §7鍵を見つけてボスの間へ", 60); } return; }
  for (const [id, spec] of [...D.mobs]) {
    const e = world.getEntity(id);
    if (e && valid(e)) { try { const C = D.spawnC ?? D.center; if (dist(e.location, C) > MAZE_ROOM_R + 3) e.teleport({ x: C.x, y: C.y + 1, z: C.z }); } catch (err) {} continue; }
    D.mobs.delete(id);
    if (D.dead.has(id)) continue;
    D.lost++;
    D.queue.push({ type: spec.type, lv: spec.lv, elite: spec.elite });
  }
  if (D.lost >= 25 && D.kills === 0) return endDungeon(D, false, "敵が出現できません（難易度がピースフル？）");
  spawnFromQueue(D, 3);
  if (ps.length === 0) { if (++D.away >= 15) return endDungeon(D, false, "挑戦者が全員いなくなった"); }
  else D.away = 0;
  if (now >= D.endTick) return endDungeon(D, false, "時間切れ");
  const rm = D.active;
  if (rm) {
    if (rm.type === "trap") mazeTrapTick(D, rm, ps, now);
    else if (D.mobs.size === 0 && D.queue.length === 0) mazeRoomClear(D, rm, ps);
  } else {
    for (const m of ps) { const r = mazeRoomAt(D, m.location); if (r && !r.done && !r.started) { mazeRoomStart(D, r, ps, now); break; } }
  }
  if (D.state !== "fight") return;
  const done = D.rooms.filter((r) => r.done).length, total = D.rooms.length;
  if (sb.dg && dgOwner === D.slot) {
    setScore(sb.dg, "§2突破した部屋", done);
    setScore(sb.dg, "§7全部屋", total);
    setScore(sb.dg, "§c残りの敵", D.mobs.size + D.queue.length);
    setScore(sb.dg, "§b残り秒数", Math.max(0, Math.ceil((D.endTick - now) / 20)));
  } else if (!D.active || D.active.type !== "trap") {
    for (const m of ps) notify(m, `§2迷宮 §f部屋${done}/${total}${D.hasKey ? " §e[鍵]" : ""}${D.active ? ` §c敵${D.mobs.size + D.queue.length}` : ""} §b${mmss(D.endTick - now)}`, 25);
  }
}
function mazeEnd(D, success, reason, ps) {
  if (!success) {
    for (const m of ps) { showTitle(m, "§c§l迷宮探索 失敗…", { subtitle: `§7${reason}`, fadeInDuration: 5, stayDuration: 50, fadeOutDuration: 10 }); sfx(m, "fail"); }
      return;
  }
  const lv = mazeLv(D), boss = D.rooms.find((r) => r.type === "boss");
  world.sendMessage(`§2§l${ps.map((m) => m.name).join("、")} が迷宮を踏破した！`);
  if (boss) D.chest = spawnChest(D.dim, { x: boss.x + 0.5, y: D.center.y + 0.5, z: boss.z + 0.5 }, 0, Math.min(3, 1 + Math.floor(lv / 15)), 3 * 60 * 20)?.id;
  const gold = Math.round((MAZE.gold + lv * 20) * (cfg().gold / 100)), xp = Math.round((MAZE.xp + lv * 40) * (cfg().xp / 100));
  for (const m of ps) {
    showTitle(m, "§2§l迷宮踏破！", { subtitle: `§f${gold}G＋装備＋${xp}XP`, fadeInDuration: 5, stayDuration: 60, fadeOutDuration: 10 });
    sfx(m, "achieve");
    addGold(m, gold); addXp(m, xp);
    give(m, makeGear(Math.min(3, (lv >= 30 ? 2 : 1) + (Math.random() < 0.25 ? 1 : 0)), get(m, "level", 1)));
    inc(m, "clears"); inc(m, "maze_clears"); setScore(sb.clears, m, get(m, "clears"));
    dailyEvent(m, "dungeon");
    checkAch(m);
    m.sendMessage("§6ボスの間にごほうびの宝箱が現れた！");
  }
}
