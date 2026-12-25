# v2.9: 盗賊のスキル巻物・行商人NPC
import json, os, random
from PIL import Image, ImageDraw
random.seed(10)
R="RPG_RP"; B="RPG_BP"
def w(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path,"w",encoding="utf-8") as f:
        f.write(data if isinstance(data,str) else json.dumps(data,ensure_ascii=False,indent=2))
def r(path): return json.load(open(path,encoding="utf-8"))

# ---- 盗賊のスキル巻物 ----
NEW={"skill_shadowstep":("rpg_shadowstep",12),"skill_assassinate":("rpg_assassinate",25)}
for k,(cat,dur) in NEW.items():
    w(f"{B}/items/{k}.json",{"format_version":"1.21.0","minecraft:item":{
      "description":{"identifier":f"rpg:{k}","menu_category":{"category":"equipment"}},
      "components":{"minecraft:icon":f"rpg_{k}","minecraft:max_stack_size":1,"minecraft:glint":True,
        "minecraft:cooldown":{"category":cat,"duration":dur}}}})
tex=r(f"{R}/textures/item_texture.json")
for k in NEW: tex["texture_data"][f"rpg_{k}"]={"textures":f"textures/items/{k}"}
w(f"{R}/textures/item_texture.json",tex)
def icon(name, draw):
    ic=Image.new("RGBA",(16,16),(0,0,0,0)); d=ImageDraw.Draw(ic); draw(d); ic.save(f"{R}/textures/items/{name}.png")
def scroll(d,paper,band,col):
    d.rectangle([3,2,12,13],fill=paper); d.rectangle([2,1,13,2],fill=band); d.rectangle([2,13,13,14],fill=band)
    d.ellipse([5,4,10,11],fill=col)
# 影討ち：紫の巻物に短剣
icon("skill_shadowstep",lambda d:(scroll(d,(225,215,235,255),(90,60,120,255),(50,30,70,255)),
    d.line([(6,10),(9,5)],fill=(220,220,230,255)),d.point([(5,10),(6,11)],fill=(150,110,60,255))))
# 暗殺：金の巻物に黒いドクロ風
icon("skill_assassinate",lambda d:(scroll(d,(250,235,190,255),(220,170,30,255),(30,20,30,255)),
    d.point([(6,7),(9,7)],fill=(220,40,40,255)),d.line([(6,9),(9,9)],fill=(200,200,200,255))))

# ---- 行商人NPC ----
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
          {"on_damage":{"filters":{"all_of":[{"test":"has_ability","subject":"other","value":"instabuild"},{"test":"is_sneaking","subject":"other","value":True}]}},"deals_damage":"yes"},
          {"cause":"all","deals_damage":"no"}]},
        "minecraft:interact":{"interactions":[{"on_interact":{"filters":{"test":"is_family","subject":"other","value":"player"},"event":"rpg:on_talk","target":"self"},
          "interact_text":text_key,"swing":True}]},
        "minecraft:behavior.look_at_player":{"priority":1,"look_distance":8,"probability":1.0}},
      "events":{"rpg:on_talk":{"add":{"component_groups":["rpg:talked"]}}}}})
npc("rpg:merchant","action.interact.rpg_talk")
w(f"{R}/entity/merchant.entity.json",{"format_version":"1.10.0","minecraft:client_entity":{"description":{
  "identifier":"rpg:merchant","materials":{"default":"entity_alphatest"},"textures":{"default":"textures/entity/merchant"},
  "geometry":{"default":"geometry.rpg.dark_knight"},"render_controllers":["controller.render.rpg_default"],
  "spawn_egg":{"base_color":"#8b5a2b","overlay_color":"#ffd700"},
  "animations":{"look_at_target":"animation.common.look_at_target"},"scripts":{"animate":["look_at_target"]}}}})
def jit(c,a=10): return tuple(max(0,min(255,v+random.randint(-a,a))) for v in c)+(255,)
img=Image.new("RGBA",(64,32),(0,0,0,0)); px=img.load()
def fill(x0,y0,x1,y1,c,a=10):
    for y in range(y0,y1):
        for x in range(x0,x1): px[x,y]=jit(c,a)
SK=(214,170,130)
fill(0,0,32,16,(70,45,25)); fill(8,8,16,16,SK,6); fill(0,10,8,16,SK,6); fill(16,10,24,16,SK,6)
px[9,11]=(40,30,30,255); px[14,11]=(40,30,30,255); fill(9,14,15,16,(90,60,40),4)  # ひげ
fill(0,0,32,5,(130,90,40),8)                      # 旅人の帽子
fill(16,16,40,32,(120,75,35)); fill(16,22,40,24,(60,40,20),4)  # 外套とベルト
fill(23,24,25,26,(230,190,60),5)                  # 金の留め具
fill(40,16,56,32,(120,75,35)); fill(40,29,56,32,SK,6)
fill(0,16,16,32,(80,60,40)); fill(0,29,16,32,(50,35,20),5)
img.save(f"{R}/textures/entity/merchant.png")

def addlang(path, text):
    cur=open(path,encoding="utf-8").read()
    add="".join(l+"\n" for l in text.strip().split("\n") if l.split("=")[0]+"=" not in cur)
    if add: w(path, cur if cur.endswith("\n") else cur+"\n"); w(path, open(path,encoding="utf-8").read()+add)
addlang(f"{R}/texts/ja_JP.lang","""item.rpg:skill_shadowstep=盗賊スキル：影討ち
item.rpg:skill_assassinate=アサシン奥義：暗殺
entity.rpg:merchant.name=旅の行商人
item.spawn_egg.entity.rpg:merchant.name=旅の行商人のスポーンエッグ""")
addlang(f"{R}/texts/en_US.lang","""item.rpg:skill_shadowstep=Thief Skill: Shadow Strike
item.rpg:skill_assassinate=Assassin Ultimate: Assassinate
entity.rpg:merchant.name=Traveling Merchant
item.spawn_egg.entity.rpg:merchant.name=Traveling Merchant Spawn Egg""")
