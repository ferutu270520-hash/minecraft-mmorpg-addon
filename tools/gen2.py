import json, os, random
from PIL import Image, ImageDraw
random.seed(11)
R="RPG_RP"; B="RPG_BP"; V=[1,1,0]
def w(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path,"w",encoding="utf-8") as f:
        f.write(data if isinstance(data,str) else json.dumps(data,ensure_ascii=False,indent=2))
# bump versions, keep UUIDs
for m in (f"{B}/manifest.json", f"{R}/manifest.json"):
    j=json.load(open(m,encoding="utf-8"))
    j["header"]["version"]=V; j["header"]["description"]="レベル/スキル/クエスト/ボス/レア装備/パーティ"
    for mod in j["modules"]: mod["version"]=V
    for d in j["dependencies"]:
        if "uuid" in d: d["version"]=V
    w(m,j)

# ---------- items ----------
ITEMS={"skill_fireball":("rpg_fireball",2),"skill_heal":("rpg_heal",8),"skill_whirlwind":("rpg_whirlwind",6),"skill_thunder":("rpg_thunder",15)}
for k,(cat,dur) in ITEMS.items():
    w(f"{B}/items/{k}.json",{"format_version":"1.21.0","minecraft:item":{
      "description":{"identifier":f"rpg:{k}","menu_category":{"category":"equipment"}},
      "components":{"minecraft:icon":f"rpg_{k}","minecraft:max_stack_size":1,"minecraft:glint":True,
        "minecraft:cooldown":{"category":cat,"duration":dur}}}})
w(f"{B}/items/boss_key.json",{"format_version":"1.21.0","minecraft:item":{
  "description":{"identifier":"rpg:boss_key","menu_category":{"category":"items"}},
  "components":{"minecraft:icon":"rpg_boss_key","minecraft:max_stack_size":16,"minecraft:glint":True}}})

# ---------- boss ----------
w(f"{B}/entities/shadow_lord.json",{"format_version":"1.21.0","minecraft:entity":{
 "description":{"identifier":"rpg:shadow_lord","is_spawnable":True,"is_summonable":True},
 "components":{
  "minecraft:type_family":{"family":["shadow_lord","boss","monster","mob"]},
  "minecraft:health":{"value":300,"max":300},
  "minecraft:attack":{"damage":10},
  "minecraft:boss":{"should_darken_sky":True,"hud_range":48},
  "minecraft:collision_box":{"width":1.1,"height":3.4},
  "minecraft:scale":{"value":1.8},
  "minecraft:movement":{"value":0.27},
  "minecraft:navigation.walk":{"can_path_over_water":True,"avoid_damage_blocks":True},
  "minecraft:movement.basic":{},"minecraft:jump.static":{},
  "minecraft:physics":{},"minecraft:pushable":{"is_pushable":False,"is_pushable_by_piston":False},
  "minecraft:breathable":{"total_supply":15,"suffocate_time":0},
  "minecraft:fire_immune":{},
  "minecraft:damage_sensor":{"triggers":[{"cause":"fall","deals_damage":"no"},{"cause":"suffocation","deals_damage":"no"}]},
  "minecraft:persistent":{},"minecraft:nameable":{},
  "minecraft:follow_range":{"value":40,"max":40},
  "minecraft:knockback_resistance":{"value":1.0},
  "minecraft:loot":{"table":"loot_tables/entities/shadow_lord.json"},
  "minecraft:experience_reward":{"on_death":"query.last_hit_by_player ? 100 : 0"},
  "minecraft:behavior.float":{"priority":0},
  "minecraft:behavior.hurt_by_target":{"priority":1},
  "minecraft:behavior.nearest_attackable_target":{"priority":2,"must_see":False,"reselect_targets":True,
     "entity_types":[{"filters":{"test":"is_family","subject":"other","value":"player"},"max_dist":32}]},
  "minecraft:behavior.melee_attack":{"priority":3,"speed_multiplier":1.2,"track_target":True},
  "minecraft:behavior.random_stroll":{"priority":6,"speed_multiplier":0.7},
  "minecraft:behavior.look_at_player":{"priority":7,"look_distance":12},
  "minecraft:behavior.random_look_around":{"priority":8}}}})
w(f"{B}/loot_tables/entities/shadow_lord.json",{"pools":[
 {"rolls":1,"entries":[{"type":"item","name":"minecraft:diamond","weight":1,"functions":[{"function":"set_count","count":{"min":3,"max":5}}]}]},
 {"rolls":1,"entries":[{"type":"item","name":"minecraft:emerald","weight":1,"functions":[{"function":"set_count","count":{"min":4,"max":8}}]}]},
 {"rolls":1,"entries":[{"type":"item","name":"minecraft:netherite_scrap","weight":3},{"type":"empty","weight":7}]}]})

# ---------- guild NPC ----------
w(f"{B}/entities/quest_master.json",{"format_version":"1.21.0","minecraft:entity":{
 "description":{"identifier":"rpg:quest_master","is_spawnable":True,"is_summonable":True},
 "component_groups":{"rpg:talked":{}},
 "components":{
  "minecraft:type_family":{"family":["npc","quest_master"]},
  "minecraft:health":{"value":20,"max":20},
  "minecraft:collision_box":{"width":0.6,"height":1.9},
  "minecraft:movement":{"value":0.0},
  "minecraft:physics":{},"minecraft:pushable":{"is_pushable":False,"is_pushable_by_piston":False},
  "minecraft:breathable":{"total_supply":15,"suffocate_time":0},
  "minecraft:persistent":{},"minecraft:nameable":{},
  "minecraft:fire_immune":{},
  "minecraft:damage_sensor":{"triggers":[
     {"on_damage":{"filters":{"test":"has_ability","subject":"other","value":"instabuild"}},"deals_damage":"yes"},
     {"cause":"all","deals_damage":"no"}]},
  "minecraft:interact":{"interactions":[{
     "on_interact":{"filters":{"test":"is_family","subject":"other","value":"player"},"event":"rpg:on_talk","target":"self"},
     "interact_text":"action.interact.rpg_talk","swing":True}]},
  "minecraft:behavior.look_at_player":{"priority":1,"look_distance":8,"probability":1.0}},
 "events":{"rpg:on_talk":{"add":{"component_groups":["rpg:talked"]}}}}})

# ---------- client entities ----------
def client(ident, tex, egg, move=True):
    anims={"look_at_target":"animation.common.look_at_target"}
    animate=["look_at_target"]
    scripts={"animate":animate}
    if move:
        anims["move"]="animation.humanoid.move"; animate.append("move")
        scripts["initialize"]=["variable.gliding_speed_value = 1.0;"]
        scripts["pre_animation"]=["variable.tcos0 = (math.cos(query.modified_distance_moved * 38.17) * query.modified_move_speed / variable.gliding_speed_value) * 57.3;"]
    return {"format_version":"1.10.0","minecraft:client_entity":{"description":{
      "identifier":ident,"materials":{"default":"entity_alphatest"},
      "textures":{"default":tex},"geometry":{"default":"geometry.rpg.dark_knight"},
      "scripts":scripts,"animations":anims,
      "render_controllers":["controller.render.rpg_default"],
      "spawn_egg":{"base_color":egg[0],"overlay_color":egg[1]}}}}
w(f"{R}/entity/shadow_lord.entity.json",client("rpg:shadow_lord","textures/entity/shadow_lord",("#120818","#d4a017")))
w(f"{R}/entity/quest_master.entity.json",client("rpg:quest_master","textures/entity/quest_master",("#6b4a2b","#e8d5a0"),move=False))

tex=json.load(open(f"{R}/textures/item_texture.json",encoding="utf-8"))
for k in list(ITEMS)+["boss_key"]:
    tex["texture_data"][f"rpg_{k}"]={"textures":f"textures/items/{k}"}
w(f"{R}/textures/item_texture.json",tex)

ja=open(f"{R}/texts/ja_JP.lang",encoding="utf-8").read()+"""item.rpg:skill_fireball=スキル：ファイアボール
item.rpg:skill_heal=スキル：ヒール
item.rpg:skill_whirlwind=スキル：旋風斬り
item.rpg:skill_thunder=スキル：サンダー
item.rpg:boss_key=魔王の召喚石
entity.rpg:shadow_lord.name=影の魔王
entity.rpg:quest_master.name=ギルド受付
item.spawn_egg.entity.rpg:shadow_lord.name=影の魔王のスポーンエッグ
item.spawn_egg.entity.rpg:quest_master.name=ギルド受付のスポーンエッグ
action.interact.rpg_talk=話す
"""
en=open(f"{R}/texts/en_US.lang",encoding="utf-8").read()+"""item.rpg:skill_fireball=Skill: Fireball
item.rpg:skill_heal=Skill: Heal
item.rpg:skill_whirlwind=Skill: Whirlwind
item.rpg:skill_thunder=Skill: Thunder
item.rpg:boss_key=Summoning Stone
entity.rpg:shadow_lord.name=Shadow Lord
entity.rpg:quest_master.name=Guild Clerk
item.spawn_egg.entity.rpg:shadow_lord.name=Spawn Shadow Lord
item.spawn_egg.entity.rpg:quest_master.name=Spawn Guild Clerk
action.interact.rpg_talk=Talk
"""
w(f"{R}/texts/ja_JP.lang",ja); w(f"{R}/texts/en_US.lang",en)

# ---------- textures ----------
def jit(c,a=10): return tuple(max(0,min(255,v+random.randint(-a,a))) for v in c)+(255,)
def skin(spec):
    img=Image.new("RGBA",(64,32),(0,0,0,0)); px=img.load()
    def fill(x0,y0,x1,y1,c,a=10):
        for y in range(y0,y1):
            for x in range(x0,x1): px[x,y]=jit(c,a)
    spec(fill,px); return img
def boss(fill,px):
    BLK=(22,14,30); PUR=(70,20,100); GOLD=(212,160,23)
    fill(0,0,32,16,BLK); fill(8,8,16,16,(12,6,16),4)
    for x in (9,10,13,14):
        px[x,11]=(230,120,255,255); px[x,12]=(170,60,230,255)
    fill(8,7,16,8,GOLD,8); fill(0,7,8,8,GOLD,8); fill(16,7,32,8,GOLD,8)   # crown band
    for x in (8,10,12,14,15): px[x,6]=(240,190,40,255)                  # crown spikes (front)
    fill(9,0,23,8,BLK)                                                   # top of head stays dark
    fill(16,16,40,32,PUR); fill(20,20,28,32,BLK); fill(23,21,25,31,GOLD,8)
    fill(40,16,56,32,BLK); fill(40,20,56,21,GOLD,8)
    fill(0,16,16,32,PUR); fill(4,20,8,32,BLK)
def clerk(fill,px):
    SK=(214,170,130); HAIR=(70,45,25); ROBE=(120,80,45); TRIM=(220,200,140)
    fill(0,0,32,16,HAIR); fill(8,8,16,16,SK,6); fill(0,10,8,16,SK,6); fill(16,10,24,16,SK,6)
    fill(8,8,16,9,HAIR,6)
    px[9,11]=(40,30,80,255); px[10,11]=(255,255,255,255); px[13,11]=(255,255,255,255); px[14,11]=(40,30,80,255)
    fill(10,14,14,15,(160,90,80),4)
    fill(16,16,40,32,ROBE); fill(23,20,25,32,TRIM,6); fill(16,27,40,28,TRIM,6)
    fill(40,16,56,32,ROBE); fill(40,29,56,32,SK,6)
    fill(0,16,16,32,ROBE); fill(0,29,16,32,(50,35,20),5)
skin(boss).save(f"{R}/textures/entity/shadow_lord.png")
skin(clerk).save(f"{R}/textures/entity/quest_master.png")

def icon(name, draw):
    ic=Image.new("RGBA",(16,16),(0,0,0,0)); d=ImageDraw.Draw(ic); draw(d); ic.save(f"{R}/textures/items/{name}.png")
def scroll(d,col):
    d.rectangle([3,2,12,13],fill=(232,215,170,255)); d.rectangle([2,1,13,2],fill=(150,100,50,255)); d.rectangle([2,13,13,14],fill=(150,100,50,255))
    d.ellipse([5,4,10,11],fill=col)
icon("skill_fireball",lambda d:(scroll(d,(240,110,20,255)),d.ellipse([6,5,9,9],fill=(255,220,60,255))))
icon("skill_heal",lambda d:(scroll(d,(60,190,80,255)),d.rectangle([7,5,8,10],fill=(255,255,255,255)),d.rectangle([5,7,10,8],fill=(255,255,255,255))))
icon("skill_whirlwind",lambda d:(scroll(d,(140,150,170,255)),d.arc([5,4,10,11],0,270,fill=(255,255,255,255))))
icon("skill_thunder",lambda d:(scroll(d,(70,70,160,255)),d.line([(8,4),(6,8),(9,8),(7,11)],fill=(255,240,60,255),width=1)))
icon("boss_key",lambda d:(d.polygon([(8,1),(13,6),(8,15),(3,6)],fill=(90,20,130,255)),d.polygon([(8,3),(11,6),(8,12),(5,6)],fill=(190,90,240,255)),d.point([(7,5)],fill=(255,255,255,255))))
