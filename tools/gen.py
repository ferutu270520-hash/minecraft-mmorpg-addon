import json, uuid, os, random
from PIL import Image, ImageDraw
random.seed(7)
R="RPG_RP"; B="RPG_BP"
def w(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path,"w",encoding="utf-8") as f:
        f.write(data if isinstance(data,str) else json.dumps(data,ensure_ascii=False,indent=2))
bp_h,bp_d,bp_s,rp_h,rp_r=[str(uuid.uuid4()) for _ in range(5)]
V=[1,0,0]; ENG=[1,21,90]
w(f"{B}/manifest.json",{"format_version":2,"header":{"name":"RPGアドオン BP","description":"レベル・ステータス・闇の騎士","uuid":bp_h,"version":V,"min_engine_version":ENG},
 "modules":[{"type":"data","uuid":bp_d,"version":V},{"type":"script","language":"javascript","uuid":bp_s,"version":V,"entry":"scripts/main.js"}],
 "dependencies":[{"uuid":rp_h,"version":V},{"module_name":"@minecraft/server","version":"2.0.0"},{"module_name":"@minecraft/server-ui","version":"2.0.0"}]})
w(f"{R}/manifest.json",{"format_version":2,"header":{"name":"RPGアドオン RP","description":"レベル・ステータス・闇の騎士","uuid":rp_h,"version":V,"min_engine_version":ENG},
 "modules":[{"type":"resources","uuid":rp_r,"version":V}],"dependencies":[{"uuid":bp_h,"version":V}]})

# ---- entity BP
w(f"{B}/entities/dark_knight.json",{"format_version":"1.21.0","minecraft:entity":{
 "description":{"identifier":"rpg:dark_knight","is_spawnable":True,"is_summonable":True},
 "components":{
  "minecraft:type_family":{"family":["dark_knight","monster","mob"]},
  "minecraft:health":{"value":40,"max":40},
  "minecraft:attack":{"damage":6},
  "minecraft:collision_box":{"width":0.7,"height":2.2},
  "minecraft:scale":{"value":1.15},
  "minecraft:movement":{"value":0.25},
  "minecraft:navigation.walk":{"can_path_over_water":True,"avoid_damage_blocks":True},
  "minecraft:movement.basic":{},"minecraft:jump.static":{},"minecraft:can_climb":{},
  "minecraft:physics":{},"minecraft:pushable":{"is_pushable":True,"is_pushable_by_piston":True},
  "minecraft:breathable":{"total_supply":15,"suffocate_time":0},
  "minecraft:nameable":{},
  "minecraft:follow_range":{"value":24,"max":24},
  "minecraft:knockback_resistance":{"value":0.3},
  "minecraft:loot":{"table":"loot_tables/entities/dark_knight.json"},
  "minecraft:experience_reward":{"on_death":"query.last_hit_by_player ? 10 : 0"},
  "minecraft:despawn":{"despawn_from_distance":{}},
  "minecraft:behavior.float":{"priority":0},
  "minecraft:behavior.nearest_attackable_target":{"priority":2,"must_see":True,"reselect_targets":True,
     "entity_types":[{"filters":{"test":"is_family","subject":"other","value":"player"},"max_dist":20}]},
  "minecraft:behavior.hurt_by_target":{"priority":1},
  "minecraft:behavior.melee_attack":{"priority":3,"speed_multiplier":1.2,"track_target":True},
  "minecraft:behavior.random_stroll":{"priority":6,"speed_multiplier":0.8},
  "minecraft:behavior.look_at_player":{"priority":7,"look_distance":8},
  "minecraft:behavior.random_look_around":{"priority":8}
 }}})
w(f"{B}/loot_tables/entities/dark_knight.json",{"pools":[
 {"rolls":1,"entries":[{"type":"item","name":"minecraft:iron_ingot","weight":1,"functions":[{"function":"set_count","count":{"min":1,"max":2}}]}]},
 {"rolls":1,"entries":[{"type":"item","name":"minecraft:emerald","weight":1},{"type":"empty","weight":3}]}]})
w(f"{B}/spawn_rules/dark_knight.json",{"format_version":"1.8.0","minecraft:spawn_rules":{
 "description":{"identifier":"rpg:dark_knight","population_control":"monster"},
 "conditions":[{"minecraft:spawns_on_surface":{},"minecraft:spawns_underground":{},
  "minecraft:brightness_filter":{"min":0,"max":7,"adjust_for_weather":True},
  "minecraft:difficulty_filter":{"min":"easy","max":"hard"},
  "minecraft:weight":{"default":15},"minecraft:herd":{"min_size":1,"max_size":1},
  "minecraft:biome_filter":{"test":"has_biome_tag","value":"monster"}}]}})
w(f"{B}/items/status_book.json",{"format_version":"1.21.0","minecraft:item":{
 "description":{"identifier":"rpg:status_book","menu_category":{"category":"items"}},
 "components":{"minecraft:icon":"rpg_status_book","minecraft:max_stack_size":1,"minecraft:glint":True}}})
w(f"{B}/recipes/status_book.json",{"format_version":"1.20.10","minecraft:recipe_shapeless":{
 "description":{"identifier":"rpg:status_book_recipe"},"tags":["crafting_table"],
 "ingredients":[{"item":"minecraft:book"},{"item":"minecraft:lapis_lazuli"}],
 "unlock":[{"item":"minecraft:book"}],"result":{"item":"rpg:status_book"}}})

# ---- RP
w(f"{R}/entity/dark_knight.entity.json",{"format_version":"1.10.0","minecraft:client_entity":{"description":{
 "identifier":"rpg:dark_knight",
 "materials":{"default":"entity_alphatest"},
 "textures":{"default":"textures/entity/dark_knight"},
 "geometry":{"default":"geometry.rpg.dark_knight"},
 "scripts":{"initialize":["variable.gliding_speed_value = 1.0;"],
   "pre_animation":["variable.tcos0 = (math.cos(query.modified_distance_moved * 38.17) * query.modified_move_speed / variable.gliding_speed_value) * 57.3;"],
   "animate":["look_at_target","move"]},
 "animations":{"look_at_target":"animation.common.look_at_target","move":"animation.humanoid.move"},
 "render_controllers":["controller.render.rpg_default"],
 "spawn_egg":{"base_color":"#1b1b2a","overlay_color":"#b01818"}}}})
w(f"{R}/render_controllers/rpg.render_controllers.json",{"format_version":"1.8.0","render_controllers":{
 "controller.render.rpg_default":{"geometry":"Geometry.default","materials":[{"*":"Material.default"}],"textures":["Texture.default"]}}})
def bone(name,pivot,origin,size,uv,mirror=False,parent=None):
    b={"name":name,"pivot":pivot,"cubes":[{"origin":origin,"size":size,"uv":uv}]}
    if mirror: b["mirror"]=True
    if parent: b["parent"]=parent
    return b
w(f"{R}/models/entity/dark_knight.geo.json",{"format_version":"1.12.0","minecraft:geometry":[{
 "description":{"identifier":"geometry.rpg.dark_knight","texture_width":64,"texture_height":32,
   "visible_bounds_width":2,"visible_bounds_height":3,"visible_bounds_offset":[0,1.5,0]},
 "bones":[{"name":"root","pivot":[0,0,0]},
  bone("body",[0,24,0],[-4,12,-2],[8,12,4],[16,16],parent="root"),
  bone("head",[0,24,0],[-4,24,-4],[8,8,8],[0,0],parent="body"),
  bone("rightArm",[-5,22,0],[-8,12,-2],[4,12,4],[40,16],parent="body"),
  bone("leftArm",[5,22,0],[4,12,-2],[4,12,4],[40,16],True,parent="body"),
  bone("rightLeg",[-1.9,12,0],[-3.9,0,-2],[4,12,4],[0,16],parent="root"),
  bone("leftLeg",[1.9,12,0],[-0.1,0,-2],[4,12,4],[0,16],True,parent="root")]}]})
w(f"{R}/textures/item_texture.json",{"resource_pack_name":"rpg","texture_name":"atlas.items",
 "texture_data":{"rpg_status_book":{"textures":"textures/items/status_book"}}})
w(f"{R}/texts/languages.json",["ja_JP","en_US"])
w(f"{R}/texts/language_names.json",[["ja_JP","日本語"],["en_US","English (US)"]])
ja="item.rpg:status_book=ステータスの書\nentity.rpg:dark_knight.name=闇の騎士\nitem.spawn_egg.entity.rpg:dark_knight.name=闇の騎士のスポーンエッグ\n"
en="item.rpg:status_book=Status Book\nentity.rpg:dark_knight.name=Dark Knight\nitem.spawn_egg.entity.rpg:dark_knight.name=Spawn Dark Knight\n"
w(f"{R}/texts/ja_JP.lang",ja); w(f"{R}/texts/en_US.lang",en)

# ---- textures
def jit(c,a=10): return tuple(max(0,min(255,v+random.randint(-a,a))) for v in c)+(255,)
img=Image.new("RGBA",(64,32),(0,0,0,0)); px=img.load()
def fill(x0,y0,x1,y1,c,a=10):
    for y in range(y0,y1):
        for x in range(x0,x1): px[x,y]=jit(c,a)
ARM=(42,42,58); DARK=(28,28,38); TRIM=(110,40,150); STEEL=(90,92,105)
fill(0,0,32,16,ARM)            # helmet
fill(8,11,16,13,(8,8,10),3)    # visor slit (front face)
for x in (9,10,13,14): px[x,11]=(255,40,40,255); px[x,12]=(200,20,20,255)
fill(8,8,16,9,TRIM,6)          # helmet trim
fill(11,0,13,8,TRIM,6)         # crest on top
fill(16,16,40,32,ARM)          # body
fill(16,28,40,29,TRIM,5)       # belt
fill(23,21,25,27,TRIM,5)       # chest emblem
fill(40,16,56,32,DARK)         # arms
fill(40,20,56,22,STEEL)        # shoulder band
fill(40,28,56,32,STEEL)        # gauntlets
fill(0,16,16,32,DARK)          # legs
fill(0,28,16,32,(20,20,24),5)  # boots
os.makedirs(f"{R}/textures/entity",exist_ok=True); img.save(f"{R}/textures/entity/dark_knight.png")
# book icon 16x16
ic=Image.new("RGBA",(16,16),(0,0,0,0)); d=ImageDraw.Draw(ic)
d.rectangle([2,1,13,14],fill=(60,30,120,255)); d.rectangle([3,2,12,13],fill=(90,45,170,255))
d.rectangle([2,1,3,14],fill=(40,20,80,255)); d.rectangle([13,2,13,13],fill=(235,225,200,255))
d.rectangle([7,5,9,9],fill=(255,210,60,255)); d.point([(8,4),(6,7),(10,7),(8,10)],fill=(255,240,150,255))
os.makedirs(f"{R}/textures/items",exist_ok=True); ic.save(f"{R}/textures/items/status_book.png")
# pack icon
pi=img.crop((8,8,16,16)).resize((128,128),Image.NEAREST)
pi.save(f"{R}/pack_icon.png"); pi.save(f"{B}/pack_icon.png")
