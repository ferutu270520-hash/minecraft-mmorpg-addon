import json, os, random
from PIL import Image, ImageDraw
random.seed(8)
R="RPG_RP"; B="RPG_BP"; V=[1,7,0]
def w(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path,"w",encoding="utf-8") as f:
        f.write(data if isinstance(data,str) else json.dumps(data,ensure_ascii=False,indent=2))
def r(path): return json.load(open(path,encoding="utf-8"))
DESC="ワープ/セット効果/拠点防衛/シーズン/村人NPC/頭上Lv表示 v1.7"
for m in (f"{B}/manifest.json", f"{R}/manifest.json"):
    j=r(m); j["header"]["version"]=V; j["header"]["description"]=DESC
    for mod in j["modules"]: mod["version"]=V
    for d in j["dependencies"]:
        if "uuid" in d: d["version"]=V
    w(m,j)

# ボスバーは「名前をつけてから」出すため、イベントで付け外しできるようにする
for f in ["hp_bar","shadow_lord","king_slime","inferno_lord","void_warden"]:
    p=f"{B}/entities/{f}.json"; j=r(p); e=j["minecraft:entity"]
    boss=e["components"].pop("minecraft:boss",{"should_darken_sky":False,"hud_range":10})
    e.setdefault("component_groups",{})["rpg:bossbar"]={"minecraft:boss":boss}
    e.setdefault("events",{})
    e["events"]["rpg:bossbar_on"]={"add":{"component_groups":["rpg:bossbar"]}}
    e["events"]["rpg:bossbar_off"]={"remove":{"component_groups":["rpg:bossbar"]}}
    w(p,j)

def npc(ident, text_key):
    w(f"{B}/entities/{ident.split(':')[1]}.json",{"format_version":"1.21.0","minecraft:entity":{
      "description":{"identifier":ident,"is_spawnable":True,"is_summonable":True},
      "component_groups":{"rpg:talked":{}},
      "components":{
        "minecraft:type_family":{"family":["npc","rpg_npc"]},
        "minecraft:health":{"value":20,"max":20},
        "minecraft:collision_box":{"width":0.6,"height":1.9},
        "minecraft:movement":{"value":0.0},
        "minecraft:physics":{},"minecraft:pushable":{"is_pushable":False,"is_pushable_by_piston":False},
        "minecraft:breathable":{"total_supply":15,"suffocate_time":0},
        "minecraft:persistent":{},"minecraft:nameable":{},"minecraft:fire_immune":{},
        "minecraft:damage_sensor":{"triggers":[
          {"on_damage":{"filters":{"test":"has_ability","subject":"other","value":"instabuild"}},"deals_damage":"yes"},
          {"cause":"all","deals_damage":"no"}]},
        "minecraft:interact":{"interactions":[{"on_interact":{"filters":{"test":"is_family","subject":"other","value":"player"},"event":"rpg:on_talk","target":"self"},
          "interact_text":text_key,"swing":True}]},
        "minecraft:behavior.look_at_player":{"priority":1,"look_distance":8,"probability":1.0}},
      "events":{"rpg:on_talk":{"add":{"component_groups":["rpg:talked"]}}}}})
npc("rpg:innkeeper","action.interact.rpg_talk")
npc("rpg:fortune_teller","action.interact.rpg_talk")
npc("rpg:villager_quest","action.interact.rpg_talk")
npc("rpg:warp_stone","action.interact.rpg_warp")
# ワープ石碑は人型でなく石柱っぽく：当たり判定と見た目を変更
j=r(f"{B}/entities/warp_stone.json"); c=j["minecraft:entity"]["components"]
c["minecraft:type_family"]={"family":["rpg_warp","inanimate"]}; c["minecraft:collision_box"]={"width":0.9,"height":1.8}
c.pop("minecraft:behavior.look_at_player",None)
w(f"{B}/entities/warp_stone.json",j)

def client(ident, tex, egg, geo="geometry.rpg.dark_knight", humanoid=True):
    d={"identifier":ident,"materials":{"default":"entity_alphatest"},"textures":{"default":tex},"geometry":{"default":geo},
       "render_controllers":["controller.render.rpg_default"],"spawn_egg":{"base_color":egg[0],"overlay_color":egg[1]}}
    if humanoid:
        d["animations"]={"look_at_target":"animation.common.look_at_target"}; d["scripts"]={"animate":["look_at_target"]}
    else:
        d["animations"]={"a":"animation.rpg.spin"}; d["scripts"]={"animate":["a"]}
    w(f"{R}/entity/{ident.split(':')[1]}.entity.json",{"format_version":"1.10.0","minecraft:client_entity":{"description":d}})
client("rpg:innkeeper","textures/entity/innkeeper",("#a0522d","#ffe4b5"))
client("rpg:fortune_teller","textures/entity/fortune_teller",("#4b0082","#e0b0ff"))
client("rpg:villager_quest","textures/entity/villager_quest",("#2e8b57","#f5deb3"))
client("rpg:warp_stone","textures/entity/warp_stone",("#555566","#40c8ff"),"geometry.rpg.pillar",False)
w(f"{R}/models/entity/rpg_pillar.geo.json",{"format_version":"1.12.0","minecraft:geometry":[{
 "description":{"identifier":"geometry.rpg.pillar","texture_width":64,"texture_height":32,"visible_bounds_width":2,"visible_bounds_height":3,"visible_bounds_offset":[0,1,0]},
 "bones":[{"name":"base","pivot":[0,0,0],"cubes":[{"origin":[-7,0,-7],"size":[14,4,14],"uv":[0,0]}]},
          {"name":"body","pivot":[0,4,0],"cubes":[{"origin":[-4,4,-4],"size":[8,20,8],"uv":[0,0]}]},
          {"name":"gem","pivot":[0,28,0],"cubes":[{"origin":[-2,26,-2],"size":[4,4,4],"uv":[56,0]}]}]}]})
anim=r(f"{R}/animations/rpg.animation.json")
anim["animations"]["animation.rpg.spin"]={"loop":True,"bones":{"gem":{"rotation":[0,"query.life_time * 90",0],"position":[0,"math.sin(query.life_time * 120) * 1",0]}}}
w(f"{R}/animations/rpg.animation.json",anim)

def jit(c,a=10): return tuple(max(0,min(255,v+random.randint(-a,a))) for v in c)+(255,)
def skin(path, spec):
    img=Image.new("RGBA",(64,32),(0,0,0,0)); px=img.load()
    def fill(x0,y0,x1,y1,c,a=10):
        for y in range(y0,y1):
            for x in range(x0,x1): px[x,y]=jit(c,a)
    spec(fill,px); img.save(path)
def person(hair, cloth, trim, hat=None):
    def f(fill,px):
        SK=(214,170,130)
        fill(0,0,32,16,hair); fill(8,8,16,16,SK,6); fill(0,10,8,16,SK,6); fill(16,10,24,16,SK,6)
        px[9,11]=(40,30,30,255); px[14,11]=(40,30,30,255); fill(10,14,14,15,(160,90,80),3)
        if hat: fill(0,0,32,6,hat,8)
        fill(16,16,40,32,cloth); fill(23,20,25,32,trim,6)
        fill(40,16,56,32,cloth); fill(40,29,56,32,SK,6)
        fill(0,16,16,32,cloth); fill(0,29,16,32,(60,40,25),5)
    return f
skin(f"{R}/textures/entity/innkeeper.png",person((90,60,30),(160,60,40),(250,240,220)))
skin(f"{R}/textures/entity/fortune_teller.png",person((30,20,40),(70,20,110),(220,180,60),hat=(90,30,140)))
skin(f"{R}/textures/entity/villager_quest.png",person((120,80,40),(50,120,70),(230,210,150),hat=(180,150,90)))
img=Image.new("RGBA",(64,32),(0,0,0,0)); px=img.load()
for y in range(32):
    for x in range(64): px[x,y]=jit((110,110,120),12)
for y in range(0,32,6):
    for x in range(64): px[x,y]=(80,80,90,255)
for x in range(8,40):
    for y in range(14,18): px[x,y]=jit((60,200,255),20)
for x in range(56,64):
    for y in range(0,8): px[x,y]=jit((80,220,255),20)
img.save(f"{R}/textures/entity/warp_stone.png")

ja=open(f"{R}/texts/ja_JP.lang",encoding="utf-8").read()+"""entity.rpg:innkeeper.name=宿屋の主人
entity.rpg:fortune_teller.name=占い師
entity.rpg:villager_quest.name=困っている村人
entity.rpg:warp_stone.name=ワープの石碑
item.spawn_egg.entity.rpg:innkeeper.name=宿屋の主人のスポーンエッグ
item.spawn_egg.entity.rpg:fortune_teller.name=占い師のスポーンエッグ
item.spawn_egg.entity.rpg:villager_quest.name=困っている村人のスポーンエッグ
item.spawn_egg.entity.rpg:warp_stone.name=ワープの石碑のスポーンエッグ
action.interact.rpg_warp=調べる
"""
en=open(f"{R}/texts/en_US.lang",encoding="utf-8").read()+"""entity.rpg:innkeeper.name=Innkeeper
entity.rpg:fortune_teller.name=Fortune Teller
entity.rpg:villager_quest.name=Troubled Villager
entity.rpg:warp_stone.name=Warp Stone
action.interact.rpg_warp=Inspect
"""
w(f"{R}/texts/ja_JP.lang",ja); w(f"{R}/texts/en_US.lang",en)
