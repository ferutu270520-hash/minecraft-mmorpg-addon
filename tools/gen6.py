import json, os, random
from PIL import Image, ImageDraw
random.seed(6)
R="RPG_RP"; B="RPG_BP"; V=[1,5,0]
def w(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path,"w",encoding="utf-8") as f:
        f.write(data if isinstance(data,str) else json.dumps(data,ensure_ascii=False,indent=2))
DESC="転生/ライフスキル/マウント/管理者設定/宝箱/HPバー/自動回収 v1.5"
for m in (f"{B}/manifest.json", f"{R}/manifest.json"):
    j=json.load(open(m,encoding="utf-8"))
    j["header"]["version"]=V; j["header"]["description"]=DESC
    for mod in j["modules"]: mod["version"]=V
    for d in j["dependencies"]:
        if "uuid" in d: d["version"]=V
    w(m,j)
def entity(ident, comps, groups=None, events=None):
    d={"format_version":"1.21.0","minecraft:entity":{"description":{"identifier":ident,"is_spawnable":True,"is_summonable":True},"components":comps}}
    if groups: d["minecraft:entity"]["component_groups"]=groups
    if events: d["minecraft:entity"]["events"]=events
    w(f"{B}/entities/{ident.split(':')[1]}.json",d)

# HPバー用の見えないエンティティ（ボスバーを表示するだけ）
entity("rpg:hp_bar",{
  "minecraft:type_family":{"family":["rpg_hpbar","inanimate"]},
  "minecraft:health":{"value":100,"max":100},
  "minecraft:boss":{"should_darken_sky":False,"hud_range":10},
  "minecraft:collision_box":{"width":0.01,"height":0.01},
  "minecraft:physics":{"has_gravity":False,"has_collision":False},
  "minecraft:pushable":{"is_pushable":False,"is_pushable_by_piston":False},
  "minecraft:damage_sensor":{"triggers":[{"cause":"all","deals_damage":"no"}]},
  "minecraft:breathable":{"total_supply":15,"suffocate_time":0,"breathes_water":True},
  "minecraft:fire_immune":{},"minecraft:nameable":{"always_show":False}})

# 宝箱
entity("rpg:treasure_chest",{
  "minecraft:type_family":{"family":["rpg_chest","inanimate"]},
  "minecraft:health":{"value":20,"max":20},
  "minecraft:collision_box":{"width":0.9,"height":0.9},
  "minecraft:physics":{},"minecraft:pushable":{"is_pushable":False,"is_pushable_by_piston":False},
  "minecraft:damage_sensor":{"triggers":[{"cause":"all","deals_damage":"no"}]},
  "minecraft:breathable":{"total_supply":15,"suffocate_time":0,"breathes_water":True},
  "minecraft:fire_immune":{},"minecraft:nameable":{},"minecraft:persistent":{},
  "minecraft:interact":{"interactions":[{"on_interact":{"filters":{"test":"is_family","subject":"other","value":"player"},"event":"rpg:open","target":"self"},
     "interact_text":"action.interact.rpg_open","swing":True}]}},
  groups={"rpg:opened":{}}, events={"rpg:open":{"add":{"component_groups":["rpg:opened"]}}})

# ミミック
entity("rpg:mimic",{
  "minecraft:type_family":{"family":["mimic","monster","mob"]},
  "minecraft:health":{"value":70,"max":70},
  "minecraft:attack":{"damage":8},
  "minecraft:collision_box":{"width":0.9,"height":0.9},
  "minecraft:movement":{"value":0.3},
  "minecraft:navigation.walk":{"can_path_over_water":True,"avoid_damage_blocks":True},
  "minecraft:movement.basic":{},"minecraft:jump.static":{},
  "minecraft:physics":{},"minecraft:pushable":{"is_pushable":True,"is_pushable_by_piston":True},
  "minecraft:breathable":{"total_supply":15,"suffocate_time":0},
  "minecraft:nameable":{},"minecraft:knockback_resistance":{"value":0.5},
  "minecraft:follow_range":{"value":24,"max":24},
  "minecraft:experience_reward":{"on_death":"query.last_hit_by_player ? 15 : 0"},
  "minecraft:behavior.hurt_by_target":{"priority":1},
  "minecraft:behavior.nearest_attackable_target":{"priority":2,"must_see":False,"reselect_targets":True,
     "entity_types":[{"filters":{"test":"is_family","subject":"other","value":"player"},"max_dist":24}]},
  "minecraft:behavior.melee_attack":{"priority":3,"speed_multiplier":1.3,"track_target":True},
  "minecraft:behavior.random_stroll":{"priority":6,"speed_multiplier":0.8}})

w(f"{B}/items/mount_whistle.json",{"format_version":"1.21.0","minecraft:item":{
  "description":{"identifier":"rpg:mount_whistle","menu_category":{"category":"equipment"}},
  "components":{"minecraft:icon":"rpg_mount_whistle","minecraft:max_stack_size":1,"minecraft:glint":True}}})
tex=json.load(open(f"{R}/textures/item_texture.json",encoding="utf-8"))
tex["texture_data"]["rpg_mount_whistle"]={"textures":"textures/items/mount_whistle"}
w(f"{R}/textures/item_texture.json",tex)

# client
w(f"{R}/models/entity/rpg_empty.geo.json",{"format_version":"1.12.0","minecraft:geometry":[{
 "description":{"identifier":"geometry.rpg.empty","texture_width":16,"texture_height":16,"visible_bounds_width":1,"visible_bounds_height":1,"visible_bounds_offset":[0,0,0]},
 "bones":[{"name":"root","pivot":[0,0,0]}]}]})
def client(ident, tex, geo, anim=None, egg=None):
    d={"identifier":ident,"materials":{"default":"entity_alphatest"},"textures":{"default":tex},"geometry":{"default":geo},
       "render_controllers":["controller.render.rpg_default"]}
    if anim: d["animations"]={"a":anim}; d["scripts"]={"animate":["a"]}
    if egg: d["spawn_egg"]={"base_color":egg[0],"overlay_color":egg[1]}
    w(f"{R}/entity/{ident.split(':')[1]}.entity.json",{"format_version":"1.10.0","minecraft:client_entity":{"description":d}})
client("rpg:hp_bar","textures/entity/rpg_slime","geometry.rpg.empty")
client("rpg:treasure_chest","textures/entity/treasure_chest","geometry.rpg.cube",None,("#8a5a2a","#ffd23a"))
client("rpg:mimic","textures/entity/mimic","geometry.rpg.cube","animation.rpg.bounce",("#8a5a2a","#c01010"))

def jit(c,a=8): return tuple(max(0,min(255,v+random.randint(-a,a))) for v in c)+(255,)
def chest(path, mimic=False):
    img=Image.new("RGBA",(32,16),(0,0,0,0)); px=img.load()
    WOOD=(140,90,40); BAND=(70,45,20); GOLD=(230,180,40)
    for y in range(16):
        for x in range(32): px[x,y]=jit(WOOD)
    for x in range(32):
        px[x,8]=BAND+(255,); px[x,12]=BAND+(255,)
    for y in range(8,16): px[0,y]=BAND+(255,); px[7,y]=BAND+(255,); px[8,y]=BAND+(255,); px[15,y]=BAND+(255,)
    for x in range(8,16):
        for y in range(0,8):
            if x in (8,15) or y in (0,7): px[x,y]=BAND+(255,)
    # 金具（前面）
    for x in (11,12):
        for y in (11,12,13): px[x,y]=GOLD+(255,)
    if mimic:
        for x in range(8,16): px[x,12]=(20,0,0,255); px[x,13]=(120,10,10,255)
        for x in (8,10,12,14): px[x,12]=(240,240,230,255)
        for x in (9,11,13,15): px[x,13]=(240,240,230,255)
        px[9,10]=(255,40,40,255); px[14,10]=(255,40,40,255)
    img.save(path)
chest(f"{R}/textures/entity/treasure_chest.png")
chest(f"{R}/textures/entity/mimic.png", mimic=True)
ic=Image.new("RGBA",(16,16),(0,0,0,0)); d=ImageDraw.Draw(ic)
d.rectangle([2,6,11,9],fill=(200,170,90,255)); d.ellipse([9,4,14,11],fill=(220,190,100,255)); d.point([(4,7),(6,7)],fill=(80,50,20,255))
d.line([(2,8),(1,12)],fill=(180,40,40,255))
ic.save(f"{R}/textures/items/mount_whistle.png")

ja=open(f"{R}/texts/ja_JP.lang",encoding="utf-8").read()+"""entity.rpg:hp_bar.name=HP
entity.rpg:treasure_chest.name=宝箱
entity.rpg:mimic.name=ミミック
item.spawn_egg.entity.rpg:treasure_chest.name=宝箱のスポーンエッグ
item.spawn_egg.entity.rpg:mimic.name=ミミックのスポーンエッグ
item.rpg:mount_whistle=愛馬の呼び笛
action.interact.rpg_open=開ける
"""
en=open(f"{R}/texts/en_US.lang",encoding="utf-8").read()+"""entity.rpg:hp_bar.name=HP
entity.rpg:treasure_chest.name=Treasure Chest
entity.rpg:mimic.name=Mimic
item.rpg:mount_whistle=Mount Whistle
action.interact.rpg_open=Open
"""
w(f"{R}/texts/ja_JP.lang",ja); w(f"{R}/texts/en_US.lang",en)
