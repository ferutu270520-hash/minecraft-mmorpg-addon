import json, os, random
from PIL import Image, ImageDraw
random.seed(5)
R="RPG_RP"; B="RPG_BP"; V=[1,4,0]
def w(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path,"w",encoding="utf-8") as f:
        f.write(data if isinstance(data,str) else json.dumps(data,ensure_ascii=False,indent=2))
DESC="新モンスター/ボス/ペット/生産/ギルド/PvP v1.4"
for m in (f"{B}/manifest.json", f"{R}/manifest.json"):
    j=json.load(open(m,encoding="utf-8"))
    j["header"]["version"]=V; j["header"]["description"]=DESC
    for mod in j["modules"]: mod["version"]=V
    for d in j["dependencies"]:
        if "uuid" in d: d["version"]=V
    w(m,j)

def ai_hostile(melee=True):
    c={"minecraft:behavior.float":{"priority":0},
       "minecraft:behavior.hurt_by_target":{"priority":1},
       "minecraft:behavior.nearest_attackable_target":{"priority":2,"must_see":True,"reselect_targets":True,
          "entity_types":[{"filters":{"any_of":[{"test":"is_family","subject":"other","value":"player"},{"test":"is_family","subject":"other","value":"rpg_pet"}]},"max_dist":20}]},
       "minecraft:behavior.random_stroll":{"priority":6,"speed_multiplier":0.8},
       "minecraft:behavior.look_at_player":{"priority":7,"look_distance":8},
       "minecraft:behavior.random_look_around":{"priority":8}}
    if melee: c["minecraft:behavior.melee_attack"]={"priority":3,"speed_multiplier":1.2,"track_target":True}
    return c
def base(fam,hp,col,scale,speed,extra=None,boss=None):
    c={"minecraft:type_family":{"family":fam},
       "minecraft:health":{"value":hp,"max":hp},
       "minecraft:collision_box":{"width":col[0],"height":col[1]},
       "minecraft:scale":{"value":scale},
       "minecraft:movement":{"value":speed},
       "minecraft:navigation.walk":{"can_path_over_water":True,"avoid_damage_blocks":True},
       "minecraft:movement.basic":{},"minecraft:jump.static":{},
       "minecraft:physics":{},"minecraft:pushable":{"is_pushable":True,"is_pushable_by_piston":True},
       "minecraft:breathable":{"total_supply":15,"suffocate_time":0},
       "minecraft:nameable":{}}
    if boss:
        c["minecraft:boss"]={"should_darken_sky":True,"hud_range":48}
        c["minecraft:persistent"]={}
        c["minecraft:knockback_resistance"]={"value":1.0}
        c["minecraft:pushable"]={"is_pushable":False,"is_pushable_by_piston":False}
        c["minecraft:damage_sensor"]={"triggers":[{"cause":"fall","deals_damage":"no"},{"cause":"suffocation","deals_damage":"no"}]}
    else:
        c["minecraft:despawn"]={"despawn_from_distance":{}}
    if extra: c.update(extra)
    return c
def entity(ident, comps):
    w(f"{B}/entities/{ident.split(':')[1]}.json",{"format_version":"1.21.0","minecraft:entity":{
      "description":{"identifier":ident,"is_spawnable":True,"is_summonable":True},"components":comps}})
def loot(name,pools): w(f"{B}/loot_tables/entities/{name}.json",{"pools":pools})
def item(name,n,c,s): return {"rolls":1,"entries":[{"type":"item","name":name,"weight":1,"functions":[{"function":"set_count","count":{"min":n,"max":c}}]},{"type":"empty","weight":s}]}

# --- monsters ---
c=base(["rpg_slime","monster","mob"],12,(0.9,0.9),1.0,0.22,{"minecraft:attack":{"damage":3},"minecraft:follow_range":{"value":16,"max":16},
   "minecraft:loot":{"table":"loot_tables/entities/rpg_slime.json"},"minecraft:experience_reward":{"on_death":"query.last_hit_by_player ? 2 : 0"}})
c.update(ai_hostile()); entity("rpg:slime",c)
loot("rpg_slime",[item("minecraft:slime_ball",1,2,1)])
c=base(["king_slime","boss","monster","mob"],220,(2.6,2.6),3.0,0.25,{"minecraft:attack":{"damage":7},"minecraft:follow_range":{"value":32,"max":32},
   "minecraft:loot":{"table":"loot_tables/entities/king_slime.json"},"minecraft:experience_reward":{"on_death":"query.last_hit_by_player ? 50 : 0"}},boss=True)
c.update(ai_hostile()); entity("rpg:king_slime",c)
loot("king_slime",[item("minecraft:slime_ball",6,12,0),item("minecraft:emerald",2,4,0),item("minecraft:gold_ingot",2,4,0)])
c=base(["skeleton_mage","skeleton","monster","undead","mob"],26,(0.6,1.99),1.0,0.25,{
   "minecraft:shooter":{"def":"minecraft:arrow"},
   "minecraft:behavior.ranged_attack":{"priority":3,"attack_interval_min":2.0,"attack_interval_max":3.5,"attack_radius":16},
   "minecraft:follow_range":{"value":20,"max":20},
   "minecraft:loot":{"table":"loot_tables/entities/skeleton_mage.json"},"minecraft:experience_reward":{"on_death":"query.last_hit_by_player ? 8 : 0"}})
c.update(ai_hostile(melee=False)); entity("rpg:skeleton_mage",c)
loot("skeleton_mage",[item("minecraft:bone",1,3,0),item("minecraft:lapis_lazuli",1,3,1),item("minecraft:sugar",1,2,2)])
c=base(["inferno_lord","boss","monster","mob"],420,(1.2,3.6),2.0,0.27,{"minecraft:attack":{"damage":12},"minecraft:fire_immune":{},
   "minecraft:follow_range":{"value":40,"max":40},"minecraft:loot":{"table":"loot_tables/entities/inferno_lord.json"},
   "minecraft:experience_reward":{"on_death":"query.last_hit_by_player ? 150 : 0"}},boss=True)
c.update(ai_hostile()); c["minecraft:behavior.nearest_attackable_target"]["must_see"]=False; entity("rpg:inferno_lord",c)
loot("inferno_lord",[item("minecraft:diamond",4,7,0),item("minecraft:blaze_rod",4,8,0),item("minecraft:netherite_scrap",1,2,1)])
c=base(["void_warden","boss","monster","mob"],520,(1.2,3.6),2.0,0.28,{"minecraft:attack":{"damage":14},"minecraft:fire_immune":{},
   "minecraft:follow_range":{"value":40,"max":40},"minecraft:loot":{"table":"loot_tables/entities/void_warden.json"},
   "minecraft:experience_reward":{"on_death":"query.last_hit_by_player ? 200 : 0"}},boss=True)
c.update(ai_hostile()); c["minecraft:behavior.nearest_attackable_target"]["must_see"]=False; entity("rpg:void_warden",c)
loot("void_warden",[item("minecraft:diamond",5,9,0),item("minecraft:ender_pearl",4,8,0),item("minecraft:netherite_scrap",2,3,0)])

# --- pets ---
def pet(ident,hp,col,scale,speed,dmg,attack=True):
    c=base(["rpg_pet","pet","mob"],hp,col,scale,speed,{
      "minecraft:persistent":{},
      "minecraft:damage_sensor":{"triggers":[
        {"on_damage":{"filters":{"test":"is_family","subject":"other","value":"player"}},"deals_damage":"no"},
        {"cause":"fall","deals_damage":"no"},{"cause":"suffocation","deals_damage":"no"}]},
      "minecraft:tameable":{"probability":0.0,"tame_items":"minecraft:structure_void"},
      "minecraft:is_tamed":{},
      "minecraft:behavior.follow_owner":{"priority":4,"speed_multiplier":1.3,"start_distance":6,"stop_distance":2},
      "minecraft:behavior.random_stroll":{"priority":8,"speed_multiplier":0.7},
      "minecraft:behavior.look_at_player":{"priority":9,"look_distance":6}})
    c.pop("minecraft:despawn",None)
    if attack:
        c["minecraft:attack"]={"damage":dmg}
        c["minecraft:behavior.melee_attack"]={"priority":3,"speed_multiplier":1.3,"track_target":True}
        c["minecraft:behavior.owner_hurt_by_target"]={"priority":1}
        c["minecraft:behavior.owner_hurt_target"]={"priority":2}
        c["minecraft:behavior.nearest_attackable_target"]={"priority":3,"must_see":True,"reselect_targets":True,
          "entity_types":[{"filters":{"test":"is_family","subject":"other","value":"monster"},"max_dist":12}]}
    entity(ident,c)
pet("rpg:pet_slime",20,(0.6,0.6),0.7,0.3,4)
pet("rpg:pet_fairy",16,(0.4,0.4),0.45,0.32,0,attack=False)
pet("rpg:pet_golem",40,(0.6,1.4),0.7,0.25,5)

w(f"{B}/spawn_rules/rpg_slime.json",{"format_version":"1.8.0","minecraft:spawn_rules":{
 "description":{"identifier":"rpg:slime","population_control":"monster"},
 "conditions":[{"minecraft:spawns_on_surface":{},"minecraft:brightness_filter":{"min":0,"max":15,"adjust_for_weather":False},
  "minecraft:difficulty_filter":{"min":"easy","max":"hard"},"minecraft:weight":{"default":12},"minecraft:herd":{"min_size":1,"max_size":3},
  "minecraft:biome_filter":{"test":"has_biome_tag","value":"monster"}}]}})
w(f"{B}/spawn_rules/skeleton_mage.json",{"format_version":"1.8.0","minecraft:spawn_rules":{
 "description":{"identifier":"rpg:skeleton_mage","population_control":"monster"},
 "conditions":[{"minecraft:spawns_on_surface":{},"minecraft:spawns_underground":{},"minecraft:brightness_filter":{"min":0,"max":7,"adjust_for_weather":True},
  "minecraft:difficulty_filter":{"min":"easy","max":"hard"},"minecraft:weight":{"default":10},"minecraft:herd":{"min_size":1,"max_size":1},
  "minecraft:biome_filter":{"test":"has_biome_tag","value":"monster"}}]}})

# --- items ---
def itm(k,cat,stack=16,glint=False):
    comps={"minecraft:icon":f"rpg_{k}","minecraft:max_stack_size":stack}
    if glint: comps["minecraft:glint"]=True
    w(f"{B}/items/{k}.json",{"format_version":"1.21.0","minecraft:item":{
      "description":{"identifier":f"rpg:{k}","menu_category":{"category":cat}},"components":comps}})
ITEMS={"mp_potion":("items",16,False),"hp_potion":("items",16,False),"power_food":("items",16,False),"guard_food":("items",16,False),
       "swift_elixir":("items",16,False),"xp_elixir":("items",16,True),"pet_egg":("items",1,True),
       "inferno_sigil":("items",4,True),"void_sigil":("items",4,True),"slime_crown":("items",4,True)}
for k,(cat,st,g) in ITEMS.items(): itm(k,cat,st,g)
tex=json.load(open(f"{R}/textures/item_texture.json",encoding="utf-8"))
for k in ITEMS: tex["texture_data"][f"rpg_{k}"]={"textures":f"textures/items/{k}"}
w(f"{R}/textures/item_texture.json",tex)

# --- client / geometry / animation ---
w(f"{R}/models/entity/rpg_cube.geo.json",{"format_version":"1.12.0","minecraft:geometry":[{
 "description":{"identifier":"geometry.rpg.cube","texture_width":32,"texture_height":16,"visible_bounds_width":2,"visible_bounds_height":2,"visible_bounds_offset":[0,0.5,0]},
 "bones":[{"name":"body","pivot":[0,0,0],"cubes":[{"origin":[-4,0,-4],"size":[8,8,8],"uv":[0,0]}]}]}]})
w(f"{R}/animations/rpg.animation.json",{"format_version":"1.8.0","animations":{
 "animation.rpg.bounce":{"loop":True,"bones":{"body":{
   "position":[0,"math.abs(math.sin(query.life_time * 300)) * 2.5",0],
   "scale":["1 + math.sin(query.life_time * 600) * 0.06","1 - math.sin(query.life_time * 600) * 0.08","1 + math.sin(query.life_time * 600) * 0.06"]}}},
 "animation.rpg.hover":{"loop":True,"bones":{"body":{"position":[0,"4 + math.sin(query.life_time * 200) * 1.5",0],"rotation":[0,"query.life_time * 90",0]}}}}})
def client(ident, tex, egg, geo="geometry.rpg.dark_knight", kind="humanoid"):
    if kind=="humanoid":
        anims={"look_at_target":"animation.common.look_at_target","move":"animation.humanoid.move"}
        scripts={"initialize":["variable.gliding_speed_value = 1.0;"],
          "pre_animation":["variable.tcos0 = (math.cos(query.modified_distance_moved * 38.17) * query.modified_move_speed / variable.gliding_speed_value) * 57.3;"],
          "animate":["look_at_target","move"]}
    else:
        anims={"a":f"animation.rpg.{kind}"}; scripts={"animate":["a"]}
    w(f"{R}/entity/{ident.split(':')[1]}.entity.json",{"format_version":"1.10.0","minecraft:client_entity":{"description":{
      "identifier":ident,"materials":{"default":"entity_alphatest"},"textures":{"default":tex},"geometry":{"default":geo},
      "scripts":scripts,"animations":anims,"render_controllers":["controller.render.rpg_default"],
      "spawn_egg":{"base_color":egg[0],"overlay_color":egg[1]}}}})
client("rpg:slime","textures/entity/rpg_slime",("#3aa0ff","#bfe6ff"),"geometry.rpg.cube","bounce")
client("rpg:king_slime","textures/entity/king_slime",("#2a6fe0","#ffd23a"),"geometry.rpg.cube","bounce")
client("rpg:skeleton_mage","textures/entity/skeleton_mage",("#d8d8d0","#5a2a8a"))
client("rpg:inferno_lord","textures/entity/inferno_lord",("#5a0f05","#ff8a1a"))
client("rpg:void_warden","textures/entity/void_warden",("#0a0614","#3ae0e0"))
client("rpg:pet_slime","textures/entity/pet_slime",("#58d058","#c8ffc8"),"geometry.rpg.cube","bounce")
client("rpg:pet_fairy","textures/entity/pet_fairy",("#ffe27a","#ffffff"),"geometry.rpg.cube","hover")
client("rpg:pet_golem","textures/entity/pet_golem",("#8a8a8a","#5ad05a"))

# --- textures ---
def jit(c,a=10): return tuple(max(0,min(255,v+random.randint(-a,a))) for v in c)+(255,)
def cube_tex(path, body, eye=(20,20,40), crown=None, alpha=255):
    img=Image.new("RGBA",(32,16),(0,0,0,0)); px=img.load()
    for y in range(16):
        for x in range(32):
            c=jit(body,8); px[x,y]=c[:3]+(alpha,)
    # front face: (8,8)-(16,16)
    for x,y in [(9,10),(10,10),(13,10),(14,10),(9,11),(10,11),(13,11),(14,11)]: px[x,y]=eye+(255,)
    for x in range(10,14): px[x,13]=(max(0,body[0]-60),max(0,body[1]-60),max(0,body[2]-60),255)
    if crown:
        for x in range(8,16): px[x,0]=crown+(255,)   # top face (8,0)-(16,8)
        for x in range(8,16):
            for y in range(1,8):
                if x in (8,15) or y in (1,7): px[x,y]=crown+(255,)
        for x in range(8,16): px[x,8]=crown+(255,)   # crown band on front top
        for x in (8,11,12,15): px[x,9]=(255,240,120,255)
        for x in range(0,8): px[x,8]=crown+(255,)
        for x in range(16,32): px[x,8]=crown+(255,)
    img.save(path)
os.makedirs(f"{R}/textures/entity",exist_ok=True)
cube_tex(f"{R}/textures/entity/rpg_slime.png",(70,160,255),alpha=225)
cube_tex(f"{R}/textures/entity/king_slime.png",(40,110,230),crown=(230,180,30),alpha=235)
cube_tex(f"{R}/textures/entity/pet_slime.png",(90,210,90),alpha=230)
cube_tex(f"{R}/textures/entity/pet_fairy.png",(255,230,120),eye=(90,60,20))
def skin(path, spec):
    img=Image.new("RGBA",(64,32),(0,0,0,0)); px=img.load()
    def fill(x0,y0,x1,y1,c,a=10):
        for y in range(y0,y1):
            for x in range(x0,x1): px[x,y]=jit(c,a)
    spec(fill,px); img.save(path)
def mage(fill,px):
    BONE=(225,222,210); ROBE=(80,35,120)
    fill(0,0,32,16,BONE); fill(9,10,11,12,(20,10,30),2); fill(13,10,15,12,(20,10,30),2)
    px[9,10]=(200,120,255,255); px[14,10]=(200,120,255,255)
    fill(10,13,14,14,(60,60,60),3)
    fill(0,0,32,7,ROBE)  # hood
    fill(16,16,40,32,ROBE); fill(23,17,25,32,(210,180,60),5)
    fill(40,16,56,32,ROBE); fill(40,28,56,32,BONE)
    fill(0,16,16,32,ROBE)
def inferno(fill,px):
    A=(90,20,10); F=(255,120,20); D=(40,10,5)
    fill(0,0,32,16,A); fill(8,8,16,16,D,4)
    for x in (9,10,13,14): px[x,11]=(255,220,60,255); px[x,12]=(255,140,20,255)
    fill(8,0,16,3,F,20); fill(0,0,8,2,F,20); fill(16,0,32,2,F,20)
    fill(16,16,40,32,A); fill(20,20,28,32,D); fill(22,22,26,26,F,20)
    fill(40,16,56,32,D); fill(40,16,56,19,F,20)
    fill(0,16,16,32,A); fill(0,28,16,32,F,20)
def void(fill,px):
    K=(12,8,22); P=(60,20,90); C=(60,230,230)
    fill(0,0,32,16,K); fill(8,8,16,16,(5,3,10),3)
    fill(9,11,15,12,C,10)
    fill(16,16,40,32,K); fill(23,18,25,30,C,10); fill(16,24,40,25,P,6)
    fill(40,16,56,32,P); fill(40,29,56,32,C,10)
    fill(0,16,16,32,K); fill(4,20,8,32,P)
def golem(fill,px):
    S=(130,130,125); M=(80,160,70)
    fill(0,0,32,16,S); fill(9,10,11,12,(255,150,40),5); fill(13,10,15,12,(255,150,40),5)
    fill(0,0,32,3,M,15)
    fill(16,16,40,32,S); fill(18,18,22,22,M,15); fill(30,24,36,28,M,15)
    fill(40,16,56,32,S); fill(0,16,16,32,S); fill(0,28,16,32,(90,90,85))
skin(f"{R}/textures/entity/skeleton_mage.png",mage)
skin(f"{R}/textures/entity/inferno_lord.png",inferno)
skin(f"{R}/textures/entity/void_warden.png",void)
skin(f"{R}/textures/entity/pet_golem.png",golem)

def icon(name, draw):
    ic=Image.new("RGBA",(16,16),(0,0,0,0)); d=ImageDraw.Draw(ic); draw(d); ic.save(f"{R}/textures/items/{name}.png")
def bottle(d,col):
    d.rectangle([7,2,8,4],fill=(200,220,230,255)); d.rectangle([6,1,9,2],fill=(140,90,50,255))
    d.ellipse([3,5,12,14],fill=(210,230,240,255)); d.ellipse([4,7,11,13],fill=col)
icon("mp_potion",lambda d:bottle(d,(40,90,230,255)))
icon("hp_potion",lambda d:bottle(d,(220,40,50,255)))
icon("swift_elixir",lambda d:bottle(d,(120,230,230,255)))
icon("xp_elixir",lambda d:bottle(d,(120,230,40,255)))
def plate(d,col):
    d.ellipse([1,8,14,14],fill=(235,235,235,255)); d.ellipse([4,5,11,11],fill=col)
icon("power_food",lambda d:plate(d,(160,70,40,255)))
icon("guard_food",lambda d:plate(d,(220,170,90,255)))
icon("pet_egg",lambda d:(d.ellipse([4,2,11,14],fill=(245,240,220,255)),d.point([(6,6),(9,9),(7,11),(9,5)],fill=(90,200,90,255))))
icon("inferno_sigil",lambda d:(d.ellipse([2,2,13,13],fill=(120,20,10,255)),d.polygon([(8,3),(11,11),(5,11)],fill=(255,140,20,255))))
icon("void_sigil",lambda d:(d.ellipse([2,2,13,13],fill=(20,10,35,255)),d.ellipse([5,5,10,10],outline=(60,230,230,255))))
icon("slime_crown",lambda d:(d.polygon([(2,12),(2,5),(5,8),(8,3),(11,8),(14,5),(14,12)],fill=(230,180,30,255)),d.point([(8,9)],fill=(60,160,255,255))))

ja=open(f"{R}/texts/ja_JP.lang",encoding="utf-8").read()+"""entity.rpg:slime.name=スライム
entity.rpg:king_slime.name=キングスライム
entity.rpg:skeleton_mage.name=スケルトン魔導士
entity.rpg:inferno_lord.name=炎獄の王
entity.rpg:void_warden.name=虚空の番人
entity.rpg:pet_slime.name=スライムの相棒
entity.rpg:pet_fairy.name=光の精霊
entity.rpg:pet_golem.name=小さなゴーレム
item.spawn_egg.entity.rpg:slime.name=スライムのスポーンエッグ
item.spawn_egg.entity.rpg:king_slime.name=キングスライムのスポーンエッグ
item.spawn_egg.entity.rpg:skeleton_mage.name=スケルトン魔導士のスポーンエッグ
item.spawn_egg.entity.rpg:inferno_lord.name=炎獄の王のスポーンエッグ
item.spawn_egg.entity.rpg:void_warden.name=虚空の番人のスポーンエッグ
item.spawn_egg.entity.rpg:pet_slime.name=スライムの相棒のスポーンエッグ
item.spawn_egg.entity.rpg:pet_fairy.name=光の精霊のスポーンエッグ
item.spawn_egg.entity.rpg:pet_golem.name=小さなゴーレムのスポーンエッグ
item.rpg:mp_potion=MP回復薬
item.rpg:hp_potion=HP回復薬
item.rpg:power_food=力の料理
item.rpg:guard_food=守りの料理
item.rpg:swift_elixir=疾風の秘薬
item.rpg:xp_elixir=経験の秘薬
item.rpg:pet_egg=ペットの卵
item.rpg:inferno_sigil=炎獄の紋章
item.rpg:void_sigil=虚空の紋章
item.rpg:slime_crown=スライムの王冠
"""
en=open(f"{R}/texts/en_US.lang",encoding="utf-8").read()+"""entity.rpg:slime.name=Slime
entity.rpg:king_slime.name=King Slime
entity.rpg:skeleton_mage.name=Skeleton Mage
entity.rpg:inferno_lord.name=Inferno Lord
entity.rpg:void_warden.name=Void Warden
entity.rpg:pet_slime.name=Slime Buddy
entity.rpg:pet_fairy.name=Light Fairy
entity.rpg:pet_golem.name=Little Golem
item.rpg:mp_potion=MP Potion
item.rpg:hp_potion=HP Potion
item.rpg:power_food=Power Meal
item.rpg:guard_food=Guard Meal
item.rpg:swift_elixir=Swift Elixir
item.rpg:xp_elixir=XP Elixir
item.rpg:pet_egg=Pet Egg
item.rpg:inferno_sigil=Inferno Sigil
item.rpg:void_sigil=Void Sigil
item.rpg:slime_crown=Slime Crown
"""
w(f"{R}/texts/ja_JP.lang",ja); w(f"{R}/texts/en_US.lang",en)
