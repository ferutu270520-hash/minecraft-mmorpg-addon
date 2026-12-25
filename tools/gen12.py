# v2.13: 派手なファンタジー風の見た目
#  - アドオンのアイテム53種：32x32に拡大して、立体感の陰影・レア度の色の縁取り・きらめきを付ける
#  - レア装備に使うバニラの鉄・ダイヤ・ネザライト装備と弓：レア度に合わせて色を塗り替え（ダイヤ＝エピックの紫、ネザライト＝レジェンドの金）
#    元の絵はMojangの bedrock-samples（tools/vanilla/ に置く）を使う
#  - アイテム名にレア度の色を付ける（ja_JP / en_US の .lang）
import os, re, colorsys, sys
from PIL import Image
R = "RPG_RP"
VAN = sys.argv[1] if len(sys.argv) > 1 else "tools/vanilla"

# レア度：0 コモン / 1 レア / 2 エピック / 3 レジェンド / 4 ユニーク / 5 管理者
TIER = {}
for k in "hp_potion mp_potion power_food guard_food hearty_stew fish_meal hunter_bento miner_tonic wolf_fang beast_horn ancient_wood venom_sac status_book skill_step".split(): TIER[k] = 0
for k in "hp_potion_hi mp_potion_hi swift_elixir xp_elixir flame_ward void_tonic spirit_dust golem_core skill_fireball skill_heal skill_whirlwind skill_thunder skill_shadowstep spell_focus pet_egg mount_whistle dungeon_key".split(): TIER[k] = 1
for k in "dark_crystal flame_core void_shard skill_brave skill_meteor skill_arrowrain skill_sanctuary boss_proof".split(): TIER[k] = 2
for k in "skill_holyblade skill_blizzard skill_snipe skill_resurrection skill_assassinate skill_rampage skill_elemstorm skill_volley skill_gaia skill_phantom inferno_sigil void_sigil slime_crown boss_key".split(): TIER[k] = 3
for k in "demon_blade slime_scepter inferno_staff void_blade holy_sword astral_staff gale_bow saint_rod shadow_dagger".split(): TIER[k] = 4
TIER["admin_wand"] = 5
CODE = ["§f", "§9", "§5", "§6", "§c", "§d"]
OUTLINE = [(38, 30, 34), (18, 40, 120), (70, 18, 112), (150, 82, 0), (150, 16, 24), (130, 20, 110)]
SPARK = [None, (150, 200, 255), (225, 150, 255), (255, 240, 150), (255, 170, 120), (255, 160, 240)]
GLOW = [None, None, (190, 110, 255, 120), (255, 210, 80, 130), (255, 90, 60, 130), (255, 120, 230, 120)]

def up2(im):
    return im.resize((im.width * 2, im.height * 2), Image.NEAREST)

def shade(im):
    # 左上が透明なら明るく、右下が透明なら暗く（立体感）
    w, h = im.size; src = im.copy(); px = im.load(); s = src.load()
    op = lambda x, y: 0 <= x < w and 0 <= y < h and s[x, y][3] > 0
    for y in range(h):
        for x in range(w):
            r, g, b, a = s[x, y]
            if a == 0: continue
            f = 1.0
            if not op(x - 1, y) or not op(x, y - 1): f = 1.28
            elif not op(x + 1, y) or not op(x, y + 1): f = 0.72
            if f != 1.0: px[x, y] = (min(255, int(r * f)), min(255, int(g * f)), min(255, int(b * f)), a)
    return im

def ring(im, color):
    w, h = im.size; src = im.copy(); px = im.load(); s = src.load()
    for y in range(h):
        for x in range(w):
            if s[x, y][3] > 0: continue
            if any(0 <= x + dx < w and 0 <= y + dy < h and s[x + dx, y + dy][3] > 0 for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                px[x, y] = color if len(color) == 4 else color + (255,)
    return im

def sparkle(im, color, n, seed):
    w, h = im.size; px = im.load()
    spots = [(3, 3), (w - 5, 4), (4, h - 6), (w - 4, h - 4), (w // 2, 2)]
    spots = spots[seed % 2:] + spots[:seed % 2]
    put = 0
    for (cx, cy) in spots:
        if put >= n: break
        cells = [(cx, cy, 255), (cx - 1, cy, 200), (cx + 1, cy, 200), (cx, cy - 1, 200), (cx, cy + 1, 200)]
        if any(px[x, y][3] > 0 for x, y, _ in cells if 0 <= x < w and 0 <= y < h): continue
        for x, y, a in cells:
            if 0 <= x < w and 0 <= y < h: px[x, y] = (255, 255, 255, a) if (x, y) == (cx, cy) else color + (a,)
        put += 1
    return im

def polish(im, tier, seed=0, outline=None):
    im = shade(up2(im.convert("RGBA")))
    im = ring(im, outline or OUTLINE[tier])
    if GLOW[tier]: im = ring(im, GLOW[tier])
    if SPARK[tier] and tier >= 2: im = sparkle(im, SPARK[tier], 2 if tier == 2 else 3, seed)
    return im

def hsv(p):
    r, g, b = [c / 255 for c in p[:3]]
    return colorsys.rgb_to_hsv(r, g, b)

def rgb(h, s, v, a):
    r, g, b = colorsys.hsv_to_rgb(h % 1, max(0, min(1, s)), max(0, min(1, v)))
    return (int(r * 255), int(g * 255), int(b * 255), a)

def is_handle(p):
    h, s, v = hsv(p)
    return 0.04 < h < 0.14 and s > 0.3

def recolor(im, mode):
    im = im.convert("RGBA"); px = im.load(); w, h = im.size
    lums = [sum(px[x, y][:3]) / 3 for y in range(h) for x in range(w) if px[x, y][3] > 0]
    lo, hi = (min(lums), max(lums)) if lums else (0, 255)
    for y in range(h):
        for x in range(w):
            p = px[x, y]
            if p[3] == 0: continue
            hh, s, v = hsv(p)
            if mode == "epic":       # ダイヤの水色 → 魔力の紫
                if 0.38 < hh < 0.62 and not is_handle(p): px[x, y] = rgb(0.78 + (hh - 0.5) * 0.3, s * 1.1 + 0.08, v, p[3])
            elif mode == "legend":   # ネザライトの黒 → 黄金
                if is_handle(p) and s > 0.45: continue
                t = (sum(p[:3]) / 3 - lo) / max(1, hi - lo)
                c0, c1 = (90, 30, 0), (255, 236, 130)
                px[x, y] = tuple(int(c0[i] + (c1[i] - c0[i]) * (t ** 0.8)) for i in range(3)) + (p[3],)
            elif mode == "steel":    # 鉄 → 青みのある鋼
                if s < 0.2: px[x, y] = rgb(0.6, s + 0.12, min(1, v * 1.05), p[3])
            elif mode == "bow":      # 弓の木 → 深い赤茶に金の差し色
                if is_handle(p) or (0.0 <= hh < 0.15 and s > 0.2): px[x, y] = rgb(0.05, min(1, s * 1.05), min(1, v * 1.08 + 0.05), p[3])
    return im

def main():
    # ---- アドオンのアイテム ----
    d = f"{R}/textures/items"
    for i, f in enumerate(sorted(os.listdir(d))):
        k = f[:-4]
        if k not in TIER: continue  # バニラ装備の上書き分
        im = Image.open(f"{d}/{f}")
        if im.size != (16, 16): continue  # 2回目以降は何もしない
        polish(im, TIER[k], i).save(f"{d}/{f}")
    # ---- バニラ装備（レア装備に使うもの）----
    os.makedirs(f"{R}/textures/models/armor", exist_ok=True)
    for mat, mode, tier, outl in (("iron", "steel", 1, (30, 40, 70)), ("diamond", "epic", 2, None), ("netherite", "legend", 3, None)):
        for t in "sword axe helmet chestplate leggings boots".split():
            src = f"{VAN}/{mat}_{t}.png"
            polish(recolor(Image.open(src), mode), tier, hash(t) % 7, outl).save(f"{d}/{mat}_{t}.png")
        for l in (1, 2):
            recolor(Image.open(f"{VAN}/armor/{mat}_{l}.png"), mode).save(f"{R}/textures/models/armor/{mat}_{l}.png")
    for b in "bow_standby bow_pulling_0 bow_pulling_1 bow_pulling_2".split():
        polish(recolor(Image.open(f"{VAN}/{b}.png"), "bow"), 1, 0, (60, 20, 10)).save(f"{d}/{b}.png")
    # ---- アイテム名の色 ----
    for lang in ("ja_JP", "en_US"):
        p = f"{R}/texts/{lang}.lang"
        out = []
        for line in open(p, encoding="utf-8").read().split("\n"):
            m = re.match(r"^item\.rpg:([a-z_]+)(\.name)?=(?:§.)*(.*)$", line)
            if m and m.group(1) in TIER:
                t = TIER[m.group(1)]
                line = f"item.rpg:{m.group(1)}{m.group(2) or ''}={CODE[t]}{'§l' if t == 4 else ''}{m.group(3)}"
            out.append(line)
        open(p, "w", encoding="utf-8").write("\n".join(out))
    print("ok")

main()
