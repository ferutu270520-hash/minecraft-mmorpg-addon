# v2.14: 新しいアイテムとレイドボスの見た目・定義
#  - 職業専用ユニーク武器5種、第2上位職の奥義の書5種（16x16で描いて、gen12.py で32x32の派手な絵に仕上げる）
#  - レイドボス「深淵の覇王」（影の魔王の絵を深紅と金に塗り替え）
import json, os, colorsys
from PIL import Image
BP, RP = "RPG_BP", "RPG_RP"

def draw(rows, pal):
    im = Image.new("RGBA", (16, 16), (0, 0, 0, 0)); px = im.load()
    for y, row in enumerate(rows):
        for x, ch in enumerate(row.ljust(16, ".")[:16]):
            if ch != ".": px[x, y] = pal[ch] + (255,)
    return im

SWORD = [  # 斜めの剣（右上が切っ先）
    "..............AA",
    ".............ABA",
    "............ABA.",
    "...........ABA..",
    "..........ABA...",
    ".........ABA....",
    "........ABA.....",
    ".......ABA......",
    "..GG..ABA.......",
    "..GCGABA........",
    "...GCGA.........",
    "....GCG.........",
    "...HGGCG........",
    "..HH..GG........",
    ".HH.............",
    "OH..............",
]
STAFF = [
    "...........OOO..",
    "..........OCCCO.",
    "..........OCWCO.",
    "..........OCCCO.",
    ".........G.OOO..",
    "........GHG.....",
    ".......HG.......",
    "......HH........",
    ".....HH.........",
    "....HH..........",
    "...HH...........",
    "..HH............",
    ".HH.............",
    "HH..............",
    "H...............",
    "................",
]
BOW = [
    "......AAAA......",
    "....AA....S.....",
    "...A......S.....",
    "..A.......S.....",
    "..A.......S.....",
    ".A........S.....",
    ".A........S.....",
    ".GG.......S.....",
    ".GG.......S.....",
    ".A........S.....",
    ".A........S.....",
    "..A.......S.....",
    "..A.......S.....",
    "...A......S.....",
    "....AA....S.....",
    "......AAAA......",
]
DAGGER = [
    "................",
    "................",
    "...........A....",
    "..........ABA...",
    ".........ABA....",
    "........ABA.....",
    ".......ABA......",
    "......ABA.......",
    "...GGABA........",
    "....GCA.........",
    "....HGG.........",
    "...HH.G.........",
    "..HH............",
    "..O.............",
    "................",
    "................",
]
BOOK = [
    "................",
    "..OOOOOOOOOOO...",
    "..OAAAAAAAAAAO..",
    "..OAAAAAAAAAAO..",
    "..OAAAGGGAAAAO..",
    "..OAAGCCCGAAAO..",
    "..OAAGCWCGAAAO..",
    "..OAAGCCCGAAAO..",
    "..OAAAGGGAAAAO..",
    "..OAAAAAAAAAAO..",
    "..OAAAAAAAAAAO..",
    "..OBBBBBBBBBBO..",
    "..OWWWWWWWWWWO..",
    "...OOOOOOOOOOO..",
    "................",
    "................",
]
ITEMS = {
    # id: (形, 色, 日本語名, 英語名)
    "holy_sword":    (SWORD,  {"A": (255, 250, 220), "B": (255, 220, 90), "G": (230, 180, 40), "C": (90, 200, 255), "H": (250, 240, 230), "O": (255, 215, 0)}, "聖剣グランセイバー", "Holy Sword Grand Saber"),
    "astral_staff":  (STAFF,  {"O": (60, 40, 140), "C": (130, 110, 255), "W": (240, 240, 255), "G": (200, 170, 255), "H": (70, 60, 110)}, "星霜の杖", "Astral Staff"),
    "gale_bow":      (BOW,    {"A": (60, 190, 120), "G": (230, 230, 230), "S": (220, 255, 240)}, "疾風の弓", "Gale Bow"),
    "saint_rod":     (STAFF,  {"O": (230, 200, 90), "C": (255, 255, 200), "W": (255, 255, 255), "G": (255, 230, 120), "H": (240, 235, 220)}, "聖女の錫杖", "Saint's Rod"),
    "shadow_dagger": (DAGGER, {"A": (110, 90, 160), "B": (200, 180, 255), "G": (60, 50, 80), "C": (220, 40, 80), "H": (40, 30, 50), "O": (150, 30, 60)}, "影縫いの短剣", "Shadowstitch Dagger"),
    "skill_rampage":   (BOOK, {"O": (60, 10, 10), "A": (160, 30, 30), "G": (90, 10, 10), "C": (255, 80, 40), "W": (255, 220, 120), "B": (110, 20, 20)}, "バーサーカー奥義：狂戦士化", "Berserker Ultimate: Rampage"),
    "skill_elemstorm": (BOOK, {"O": (20, 30, 70), "A": (50, 90, 170), "G": (30, 50, 110), "C": (120, 255, 200), "W": (255, 255, 255), "B": (40, 70, 140)}, "精霊術師奥義：エレメンタルストーム", "Elementalist Ultimate: Elemental Storm"),
    "skill_volley":    (BOOK, {"O": (20, 50, 30), "A": (50, 130, 80), "G": (30, 80, 50), "C": (200, 255, 120), "W": (255, 255, 255), "B": (40, 100, 60)}, "魔弾の射手奥義：魔弾連射", "Spellshot Ultimate: Volley"),
    "skill_gaia":      (BOOK, {"O": (40, 50, 10), "A": (110, 150, 50), "G": (70, 100, 30), "C": (180, 255, 90), "W": (255, 250, 200), "B": (90, 120, 40)}, "ドルイド奥義：大地の恵み", "Druid Ultimate: Gaia's Blessing"),
    "skill_phantom":   (BOOK, {"O": (30, 10, 40), "A": (90, 40, 120), "G": (50, 20, 70), "C": (255, 210, 90), "W": (255, 255, 255), "B": (70, 30, 90)}, "怪盗奥義：怪盗乱舞", "Phantom Thief Ultimate: Phantom Dance"),
}
WEAPONS = {"holy_sword": 12, "astral_staff": 8, "gale_bow": 7, "saint_rod": 7, "shadow_dagger": 10}

def main():
    tex = json.load(open(f"{RP}/textures/item_texture.json", encoding="utf-8"))
    langs = {l: open(f"{RP}/texts/{l}.lang", encoding="utf-8").read() for l in ("ja_JP", "en_US")}
    for k, (rows, pal, jp, en) in ITEMS.items():
        path = f"{RP}/textures/items/{k}.png"
        if not os.path.exists(path): draw(rows, pal).save(path)
        tex["texture_data"][f"rpg_{k}"] = {"textures": f"textures/items/{k}"}
        comp = {"minecraft:icon": f"rpg_{k}", "minecraft:max_stack_size": 1, "minecraft:glint": True}
        if k in WEAPONS:
            comp.update({"minecraft:hand_equipped": True, "minecraft:damage": {"value": WEAPONS[k]},
                         "minecraft:durability": {"max_durability": 3000}, "minecraft:enchantable": {"slot": "sword", "value": 15}})
            cat = {"category": "equipment", "group": "itemGroup.name.sword"}
        else:
            comp["minecraft:cooldown"] = {"category": "rpg_" + k[6:], "duration": 20}
            cat = {"category": "equipment"}
        item = {"format_version": "1.21.0", "minecraft:item": {"description": {"identifier": f"rpg:{k}", "menu_category": cat}, "components": comp}}
        json.dump(item, open(f"{BP}/items/{k}.json", "w", encoding="utf-8"), ensure_ascii=False, indent=2)
        for l, name in (("ja_JP", jp), ("en_US", en)):
            if f"item.rpg:{k}=" not in langs[l]: langs[l] = langs[l].rstrip("\n") + f"\nitem.rpg:{k}={name}\n"
    # ---- レイドボス ----
    b = json.load(open(f"{BP}/entities/shadow_lord.json", encoding="utf-8"))
    d = b["minecraft:entity"]; c = d["components"]
    d["description"]["identifier"] = "rpg:abyss_overlord"
    c["minecraft:type_family"]["family"] = ["abyss_overlord", "boss", "monster", "mob"]
    c["minecraft:health"] = {"value": 1500, "max": 1500}
    c["minecraft:attack"] = {"damage": 10}
    c["minecraft:scale"] = {"value": 2.4}
    c["minecraft:collision_box"] = {"width": 1.4, "height": 4.4}
    c["minecraft:movement"] = {"value": 0.25}
    c["minecraft:loot"] = {"table": "loot_tables/entities/abyss_overlord.json"}
    c["minecraft:experience_reward"] = {"on_death": "0"}
    json.dump(b, open(f"{BP}/entities/abyss_overlord.json", "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    json.dump({"pools": []}, open(f"{BP}/loot_tables/entities/abyss_overlord.json", "w"), indent=2)
    r = json.load(open(f"{RP}/entity/shadow_lord.entity.json", encoding="utf-8"))
    rd = r["minecraft:client_entity"]["description"]
    rd["identifier"] = "rpg:abyss_overlord"; rd["textures"]["default"] = "textures/entity/abyss_overlord"
    rd["spawn_egg"] = {"base_color": "#3a0008", "overlay_color": "#ffcc33"}
    json.dump(r, open(f"{RP}/entity/abyss_overlord.entity.json", "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    im = Image.open(f"{RP}/textures/entity/shadow_lord.png").convert("RGBA"); px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            rr, g, bb, a = px[x, y]
            if a == 0: continue
            h, s, v = colorsys.rgb_to_hsv(rr / 255, g / 255, bb / 255)
            if 0.08 < h < 0.18 and s > 0.4:   # 金はそのまま明るく
                v = min(1, v * 1.15)
            else:                              # それ以外は深紅に
                h, s, v = 0.98, min(1, s * 0.6 + 0.45), min(1, v * 1.25 + 0.04)
            r2, g2, b2 = colorsys.hsv_to_rgb(h, s, v)
            px[x, y] = (int(r2 * 255), int(g2 * 255), int(b2 * 255), a)
    im.save(f"{RP}/textures/entity/abyss_overlord.png")
    for l, name in (("ja_JP", "深淵の覇王"), ("en_US", "Abyss Overlord")):
        if "entity.rpg:abyss_overlord.name" not in langs[l]:
            langs[l] = langs[l].rstrip("\n") + f"\nentity.rpg:abyss_overlord.name={name}\nitem.spawn_egg.entity.rpg:abyss_overlord.name={name}{'のスポーンエッグ' if l == 'ja_JP' else ' Spawn Egg'}\n"
    json.dump(tex, open(f"{RP}/textures/item_texture.json", "w", encoding="utf-8"), ensure_ascii=False, indent=4)
    for l, t in langs.items(): open(f"{RP}/texts/{l}.lang", "w", encoding="utf-8").write(t)
    print("ok")

main()
