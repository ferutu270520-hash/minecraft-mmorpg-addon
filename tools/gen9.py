import json, os, random, math
from PIL import Image, ImageDraw
random.seed(9)
os.chdir("/home/claude/build")
R="RPG_RP"; B="RPG_BP"
def w(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path,"w",encoding="utf-8") as f:
        f.write(data if isinstance(data,str) else json.dumps(data,ensure_ascii=False,indent=2))
def ai_hostile(melee=True, rng=20):
    c={"minecraft:behavior.float":{"priority":0},
       "minecraft:behavior.hurt_by_target":{"priority":1},
       "minecraft:behavior.nearest_attackable_target":{"priority":2,"must_see":True,"reselect_targets":True,
          "entity_types":[{"filters":{"any_of":[{"test":"is_family","subject":"other","value":"player"},{"test":"is_family","subject":"other","value":"rpg_pet"}]},"max_dist":rng}]},
       "minecraft:behavior.random_stroll":{"priority":6,"speed_multiplier":0.8},
       "minecraft:behavior.look_at_player":{"priority":7,"look_distance":8},
       "minecraft:behavior.random_look_around":{"priority":8}}
    if melee: c["minecraft:behavior.melee_attack"]={"priority":3,"speed_multiplier":1.2,"track_target":True}
    return c
def base(fam,hp,col,scale,speed,extra=None,boss=False):
    c={"minecraft:type_family":{"family":fam},
       "minecraft:health":{"value":hp,"max":hp},
       "minecraft:collision_box":{"width":round(col[0],2),"height":round(col[1],2)},
       "minecraft:scale":{"value":scale},
       "minecraft:movement":{"value":speed},
       "minecraft:navigation.walk":{"can_path_over_water":True,"avoid_damage_blocks":True},
       "minecraft:movement.basic":{},"minecraft:jump.static":{},
       "minecraft:physics":{},"minecraft:pushable":{"is_pushable":True,"is_pushable_by_piston":True},
       "minecraft:breathable":{"total_supply":15,"suffocate_time":0},
       "minecraft:nameable":{}}
    if boss:
        c["minecraft:persistent"]={}
        c["minecraft:knockback_resistance"]={"value":1.0}
        c["minecraft:pushable"]={"is_pushable":False,"is_pushable_by_piston":False}
        c["minecraft:damage_sensor"]={"triggers":[{"cause":"fall","deals_damage":"no"},{"cause":"suffocation","deals_damage":"no"}]}
    else:
        c["minecraft:despawn"]={"despawn_from_distance":{}}
    if extra: c.update(extra)
    return c
BOSSBAR_GROUPS={"rpg:bossbar":{"minecraft:boss":{"should_darken_sky":False,"hud_range":48}}}
BOSSBAR_EVENTS={"rpg:bossbar_on":{"add":{"component_groups":["rpg:bossbar"]}},"rpg:bossbar_off":{"remove":{"component_groups":["rpg:bossbar"]}}}
def entity(ident, comps, boss=False):
    ent={"description":{"identifier":ident,"is_spawnable":True,"is_summonable":True},"components":comps}
    if boss: ent["component_groups"]=BOSSBAR_GROUPS; ent["events"]=BOSSBAR_EVENTS
    w(f"{B}/entities/{ident.split(':')[1]}.json",{"format_version":"1.21.0","minecraft:entity":ent})
def loot(name,pools): w(f"{B}/loot_tables/entities/{name}.json",{"pools":pools})
def item(name,n,c,s): return {"rolls":1,"entries":[{"type":"item","name":name,"weight":1,"functions":[{"function":"set_count","count":{"min":n,"max":c}}]},{"type":"empty","weight":s}]}

# ---------------- ジオメトリ（四つ足の獣） ----------------
w(f"{R}/models/entity/rpg_beast.geo.json",{"format_version":"1.12.0","minecraft:geometry":[{
 "description":{"identifier":"geometry.rpg.beast","texture_width":64,"texture_height":64,"visible_bounds_width":3,"visible_bounds_height":2,"visible_bounds_offset":[0,0.6,0]},
 "bones":[
  {"name":"root","pivot":[0,0,0]},
  {"name":"body","parent":"root","pivot":[0,9,0],"cubes":[{"origin":[-4,6,-7],"size":[8,7,14],"uv":[0,0]}]},
  {"name":"head","parent":"body","pivot":[0,10,-7],"cubes":[{"origin":[-3.5,7,-13],"size":[7,6,6],"uv":[0,22]},
     {"origin":[-3,13,-11],"size":[1,3,1],"uv":[0,36]},{"origin":[2,13,-11],"size":[1,3,1],"uv":[0,36]}]},
  {"name":"tail","parent":"body","pivot":[0,12,7],"cubes":[{"origin":[-0.5,11,7],"size":[1,1,5],"uv":[52,22]}]},
  {"name":"leg_fl","parent":"root","pivot":[-2.5,6,-5],"cubes":[{"origin":[-4,0,-6.5],"size":[3,6,3],"uv":[28,22]}]},
  {"name":"leg_fr","parent":"root","pivot":[2.5,6,-5],"cubes":[{"origin":[1,0,-6.5],"size":[3,6,3],"uv":[40,22]}]},
  {"name":"leg_bl","parent":"root","pivot":[-2.5,6,5],"cubes":[{"origin":[-4,0,3.5],"size":[3,6,3],"uv":[28,32]}]},
  {"name":"leg_br","parent":"root","pivot":[2.5,6,5],"cubes":[{"origin":[1,0,3.5],"size":[3,6,3],"uv":[40,32]}]}]}]})
anim=json.load(open(f"{R}/animations/rpg.animation.json",encoding="utf-8"))
sw="math.cos(query.modified_distance_moved * 38.17) * 40 * query.modified_move_speed"
anim["animations"]["animation.rpg.beast_walk"]={"loop":True,"bones":{
  "leg_fl":{"rotation":[sw,0,0]},"leg_br":{"rotation":[sw,0,0]},
  "leg_fr":{"rotation":[f"-{sw}",0,0]},"leg_bl":{"rotation":[f"-{sw}",0,0]},
  "tail":{"rotation":[20,"math.sin(query.life_time * 300) * 20",0]},
  "head":{"rotation":["query.target_x_rotation * 0.5","query.target_y_rotation * 0.5",0]}}}
w(f"{R}/animations/rpg.animation.json",anim)

# ---------------- テクスチャ ----------------
def jit(c,a=10): return tuple(max(0,min(255,v+random.randint(-a,a))) for v in c[:3])+(255,)
def beast_tex(name, body, belly, eye=(250,220,60), horn=None, stripe=None):
    img=Image.new("RGBA",(64,64),(0,0,0,0)); px=img.load()
    for y in range(64):
        for x in range(64): px[x,y]=jit(body,9)
    # お腹（胴体の下面: uv(0,0) w8 d14 → 下面は (22,0)-(30,14)）
    for y in range(0,14):
        for x in range(22,30): px[x,y]=jit(belly,6)
    if stripe:
        for x in range(0,44,4):
            for y in range(14,21): px[x,y]=jit(stripe,5); px[x+1,y]=jit(stripe,5)
    # 顔（頭 uv(0,22) w7 h6 d6 → 正面 (6,28)-(13,34)）
    for (x,y) in [(7,30),(8,30),(11,30),(12,30)]: px[x,y]=eye+(255,)
    for x in range(8,12): px[x,33]=jit(tuple(max(0,v-70) for v in body),3)
    if horn:
        for y in range(36,40):
            for x in range(0,4): px[x,y]=jit(horn,6)
    img.save(f"{R}/textures/entity/{name}.png")
def cube_tex(name, body, eye=(20,20,40), alpha=255, glow=None):
    img=Image.new("RGBA",(32,16),(0,0,0,0)); px=img.load()
    for y in range(16):
        for x in range(32): c=jit(body,8); px[x,y]=c[:3]+(alpha,)
    if glow:  # 大きな目玉
        for x in range(9,15):
            for y in range(9,15): px[x,y]=(245,245,240,255)
        for x in range(11,13):
            for y in range(11,13): px[x,y]=glow+(255,)
    else:
        for x,y in [(9,10),(10,10),(13,10),(14,10),(9,11),(10,11),(13,11),(14,11)]: px[x,y]=eye+(255,)
        for x in range(10,14): px[x,13]=(max(0,body[0]-60),max(0,body[1]-60),max(0,body[2]-60),255)
    img.save(f"{R}/textures/entity/{name}.png")
def humanoid_tex(name, skin, cloth, pants, eye=(240,60,40), hood=None, belt=None, armor=False, glow_eye=False):
    img=Image.new("RGBA",(64,32),(0,0,0,0)); px=img.load()
    def fill(x0,y0,x1,y1,c,a=9):
        for y in range(y0,y1):
            for x in range(x0,x1): px[x,y]=jit(c,a)
    fill(0,0,32,16,skin)                       # 頭
    if hood: fill(0,0,32,8,hood); fill(0,8,8,16,hood); fill(16,8,32,16,hood); fill(8,8,16,9,hood)
    ec=eye if not glow_eye else (255,255,255)
    px[9,12]=ec+(255,); px[10,12]=ec+(255,); px[13,12]=ec+(255,); px[14,12]=ec+(255,)
    if not hood:
        for x in range(10,14): px[x,14]=jit(tuple(max(0,v-60) for v in skin),3)
    fill(16,16,40,32,cloth)                    # 胴
    fill(40,16,56,32,cloth if armor else skin)  # 腕
    fill(40,16,56,20,cloth)
    fill(0,16,16,32,pants)                     # 脚
    if belt: fill(16,26,40,27,belt,3)
    if armor:
        for x in range(16,40,3): px[x,20]=(200,200,210,255)
    img.save(f"{R}/textures/entity/{name}.png")

# ---------------- モンスター定義 ----------------
# ident, 日本語名, 見た目, HP, 攻撃, 速さ, 大きさ, 遠距離, 火に強い, 経験値オーブ, ドロップ, 卵の色
MOBS=[
 ("horn_rabbit","角ウサギ","beast",8,2,0.33,0.55,False,False,2,[item("minecraft:rabbit",1,1,1),item("rpg:beast_horn",1,1,2)],("#d8c8a8","#ffffff")),
 ("gray_wolf","グレイウルフ","beast",16,4,0.32,0.8,False,False,3,[item("rpg:wolf_fang",1,1,2),item("minecraft:leather",1,1,2)],("#7a7a80","#d0d0d8")),
 ("goblin","ゴブリン","humanoid",18,3,0.28,0.75,False,False,3,[item("minecraft:gold_nugget",1,3,1),item("minecraft:leather",1,1,3)],("#4a8a2a","#a07040")),
 ("treant","トレント","humanoid",45,6,0.2,1.3,False,False,5,[item("rpg:ancient_wood",1,2,1),item("minecraft:oak_log",1,3,0)],("#5a3a1a","#3a8a2a")),
 ("wisp","ウィスプ","hover",14,0,0.25,0.55,True,True,4,[item("rpg:spirit_dust",1,2,1),item("minecraft:glowstone_dust",1,2,2)],("#a0f0ff","#ffffff")),
 ("goblin_archer","ゴブリンアーチャー","humanoid",20,0,0.26,0.8,True,False,4,[item("minecraft:arrow",2,4,0),item("minecraft:gold_nugget",1,2,2)],("#3a7a2a","#806030")),
 ("rock_golem","岩ゴーレム","humanoid",60,8,0.19,1.35,False,False,6,[item("rpg:golem_core",1,1,2),item("minecraft:iron_nugget",2,5,0)],("#7a7a72","#c0b090")),
 ("scorpion","大サソリ","beast",30,5,0.3,0.9,False,False,5,[item("rpg:venom_sac",1,1,1),item("minecraft:spider_eye",1,1,2)],("#a07a3a","#3a2a10")),
 ("bandit","盗賊","humanoid",32,6,0.31,1.0,False,False,6,[item("minecraft:gold_ingot",1,1,3),item("minecraft:emerald",1,1,6)],("#5a4a3a","#202020")),
 ("orc","オーク","humanoid",70,10,0.25,1.2,False,False,8,[item("rpg:dark_crystal",1,1,3),item("minecraft:iron_ingot",1,2,2)],("#5a7a3a","#4a3020")),
 ("demon_eye","デーモンアイ","eye",30,0,0.25,0.8,True,False,7,[item("rpg:dark_crystal",1,1,2),item("minecraft:spider_eye",1,2,1)],("#7a1010","#ffffff")),
 ("lich","リッチ","humanoid",60,0,0.24,1.05,True,False,10,[item("rpg:dark_crystal",1,2,1),item("minecraft:bone",2,4,0),item("minecraft:lapis_lazuli",2,4,1)],("#2a1a3a","#60e0c0")),
 ("flame_imp","炎のインプ","humanoid",30,6,0.33,0.7,False,True,8,[item("rpg:flame_core",1,1,2),item("minecraft:blaze_powder",1,2,1)],("#c03010","#ffb020")),
 ("magma_beast","マグマビースト","beast",80,10,0.25,1.4,False,True,10,[item("rpg:flame_core",1,2,1),item("minecraft:magma_cream",1,2,1)],("#3a1a10","#ff6010")),
 ("hell_knight","獄炎の騎士","humanoid",120,14,0.27,1.1,False,True,14,[item("rpg:flame_core",1,2,0),item("minecraft:netherite_scrap",1,1,12),item("minecraft:gold_ingot",1,3,1)],("#2a0a0a","#ff4020")),
 ("void_walker","虚空の歩き手","humanoid",100,14,0.3,1.25,False,True,14,[item("rpg:void_shard",1,2,0),item("minecraft:ender_pearl",1,1,1)],("#100818","#c060ff")),
 ("void_eye","虚空の眼","eye",60,0,0.25,0.9,True,True,12,[item("rpg:void_shard",1,1,1),item("minecraft:ender_eye",1,1,4)],("#1a0a2a","#40ffe0")),
 ("void_slime","虚空スライム","cube",70,11,0.24,1.2,False,True,12,[item("rpg:void_shard",1,1,1),item("minecraft:chorus_fruit",1,3,1)],("#3a1a5a","#e0a0ff")),
]
BOSSES=[
 ("giant_boar","ギガントボア","beast",260,9,0.3,2.4,("#6a4a2a","#e0d0a0")),
 ("elder_treant","エルダートレント","humanoid",420,12,0.22,2.3,("#4a2a10","#40a030")),
 ("ancient_golem","エンシェントゴーレム","humanoid",560,15,0.2,2.5,("#6a6a62","#e0c040")),
 ("death_knight","デスナイト","humanoid",720,18,0.28,2.1,("#101018","#c02020")),
]
def col_of(kind, s):
    return {"beast":(0.9*s,0.9*s),"humanoid":(0.6*s,1.9*s),"hover":(0.6*s,0.6*s),"eye":(0.7*s,0.7*s),"cube":(0.9*s,0.9*s)}[kind]
def client(ident, tex, egg, kind):
    geo={"beast":"geometry.rpg.beast","humanoid":"geometry.rpg.dark_knight","hover":"geometry.rpg.cube","eye":"geometry.rpg.cube","cube":"geometry.rpg.cube"}[kind]
    if kind=="humanoid":
        anims={"look_at_target":"animation.common.look_at_target","move":"animation.humanoid.move"}
        scripts={"initialize":["variable.gliding_speed_value = 1.0;"],
          "pre_animation":["variable.tcos0 = (math.cos(query.modified_distance_moved * 38.17) * query.modified_move_speed / variable.gliding_speed_value) * 57.3;"],
          "animate":["look_at_target","move"]}
    elif kind=="beast": anims={"a":"animation.rpg.beast_walk"}; scripts={"animate":["a"]}
    elif kind in ("hover","eye"): anims={"a":"animation.rpg.hover"}; scripts={"animate":["a"]}
    else: anims={"a":"animation.rpg.bounce"}; scripts={"animate":["a"]}
    w(f"{R}/entity/{ident}.entity.json",{"format_version":"1.10.0","minecraft:client_entity":{"description":{
      "identifier":f"rpg:{ident}","materials":{"default":"entity_alphatest"},"textures":{"default":tex},"geometry":{"default":geo},
      "scripts":scripts,"animations":anims,"render_controllers":["controller.render.rpg_default"],
      "spawn_egg":{"base_color":egg[0],"overlay_color":egg[1]}}}})
lang_ent=[]
for (k,jp,kind,hp,dmg,sp,sc,ranged,fire,orb,drops,egg) in MOBS:
    ex={"minecraft:follow_range":{"value":24,"max":24},"minecraft:loot":{"table":f"loot_tables/entities/{k}.json"},
        "minecraft:experience_reward":{"on_death":f"query.last_hit_by_player ? {orb} : 0"}}
    if dmg: ex["minecraft:attack"]={"damage":dmg}
    if fire: ex["minecraft:fire_immune"]={}
    if ranged:
        ex["minecraft:shooter"]={"def":"minecraft:arrow"}
        ex["minecraft:behavior.ranged_attack"]={"priority":3,"attack_interval_min":2.0,"attack_interval_max":3.5,"attack_radius":15}
    if k=="rock_golem": ex["minecraft:knockback_resistance"]={"value":0.6}
    fam=[f"rpg_{k}","monster","mob","rpg_field"]
    if k in ("lich",): fam.append("undead")
    c=base(fam,hp,col_of(kind,sc),sc,sp,ex); c.update(ai_hostile(melee=not ranged))
    entity(f"rpg:{k}",c); loot(k,drops); client(f"rpg:{k}" if False else k, f"textures/entity/rpg_{k}", egg, kind)
    lang_ent.append((k,jp))
BOSS_LOOT={"giant_boar":[item("rpg:beast_horn",3,6,0),item("minecraft:leather",4,8,0),item("rpg:boss_proof",1,1,0)],
 "elder_treant":[item("rpg:ancient_wood",4,8,0),item("rpg:spirit_dust",3,6,0),item("rpg:boss_proof",1,1,0)],
 "ancient_golem":[item("rpg:golem_core",3,5,0),item("minecraft:iron_ingot",6,12,0),item("rpg:boss_proof",1,1,0)],
 "death_knight":[item("rpg:dark_crystal",4,8,0),item("minecraft:diamond",2,4,0),item("rpg:boss_proof",1,1,0)]}
for (k,jp,kind,hp,dmg,sp,sc,egg) in BOSSES:
    ex={"minecraft:attack":{"damage":dmg},"minecraft:follow_range":{"value":40,"max":40},"minecraft:loot":{"table":f"loot_tables/entities/{k}.json"},
        "minecraft:experience_reward":{"on_death":"query.last_hit_by_player ? 80 : 0"}}
    c=base([k,"boss","monster","mob","rpg_areaboss"],hp,col_of(kind,sc),sc,sp,ex,boss=True); c.update(ai_hostile(rng=32))
    c["minecraft:behavior.nearest_attackable_target"]["must_see"]=False
    entity(f"rpg:{k}",c,boss=True); loot(k,BOSS_LOOT[k]); client(k, f"textures/entity/rpg_{k}", egg, kind)
    lang_ent.append((k,jp))
# client() の識別子を正しく
for k,_ in lang_ent:
    p=f"{R}/entity/{k}.entity.json"; j=json.load(open(p,encoding="utf-8")); j["minecraft:client_entity"]["description"]["identifier"]=f"rpg:{k}"; w(p,j)

# テクスチャを描く
beast_tex("rpg_horn_rabbit",(225,215,195),(250,245,235),eye=(200,30,40),horn=(240,230,200))
beast_tex("rpg_gray_wolf",(120,120,128),(200,200,205),eye=(250,210,40))
beast_tex("rpg_scorpion",(170,120,60),(120,80,30),eye=(20,20,20),stripe=(90,60,20))
beast_tex("rpg_magma_beast",(60,25,15),(255,120,20),eye=(255,230,60),stripe=(255,90,10),horn=(40,20,10))
beast_tex("rpg_giant_boar",(110,75,45),(150,110,70),eye=(220,40,30),horn=(240,235,215),stripe=(80,55,30))
humanoid_tex("rpg_goblin",(90,150,50),(130,90,50),(90,60,30),eye=(255,220,40),belt=(60,40,20))
humanoid_tex("rpg_goblin_archer",(80,140,50),(60,110,50),(80,60,30),eye=(255,220,40),hood=(50,90,40),belt=(60,40,20))
humanoid_tex("rpg_treant",(100,70,40),(90,60,30),(80,55,25),eye=(160,255,90),hood=(50,130,40))
humanoid_tex("rpg_rock_golem",(125,125,118),(110,110,104),(100,100,95),eye=(255,170,40),armor=True)
humanoid_tex("rpg_bandit",(210,170,130),(80,65,50),(40,35,30),eye=(30,30,30),hood=(30,30,30),belt=(120,90,40))
humanoid_tex("rpg_orc",(95,125,60),(80,55,35),(60,45,30),eye=(255,40,40),armor=True,belt=(40,30,20))
humanoid_tex("rpg_lich",(220,215,200),(45,25,65),(35,20,50),eye=(90,255,200),hood=(40,20,60),glow_eye=False)
humanoid_tex("rpg_flame_imp",(200,50,20),(150,30,10),(120,20,10),eye=(255,230,40))
humanoid_tex("rpg_hell_knight",(40,15,15),(60,20,15),(40,12,10),eye=(255,90,20),armor=True,belt=(200,60,20))
humanoid_tex("rpg_void_walker",(20,12,30),(30,15,45),(18,10,28),eye=(220,120,255),glow_eye=False)
humanoid_tex("rpg_elder_treant",(85,55,25),(75,50,22),(70,45,20),eye=(190,255,90),hood=(40,140,40))
humanoid_tex("rpg_ancient_golem",(115,115,108),(100,100,94),(90,90,85),eye=(255,210,60),armor=True,belt=(220,180,50))
humanoid_tex("rpg_death_knight",(25,25,32),(20,20,28),(15,15,22),eye=(255,40,40),armor=True,belt=(150,20,20))
cube_tex("rpg_wisp",(170,240,255),eye=(40,120,200),alpha=200)
cube_tex("rpg_demon_eye",(140,20,20),glow=(200,20,20))
cube_tex("rpg_void_eye",(30,12,50),glow=(60,255,220))
cube_tex("rpg_void_slime",(70,30,110),eye=(230,170,255),alpha=225)

# ---------------- アイテム（素材・料理・薬） ----------------
ITEMS={
 # 素材
 "beast_horn":("獣の角",64,False,(235,225,200)),"wolf_fang":("狼の牙",64,False,(240,240,235)),
 "ancient_wood":("古木の枝",64,False,(120,80,40)),"spirit_dust":("精霊の粉",64,True,(170,240,255)),
 "golem_core":("岩の核",64,False,(150,140,120)),"venom_sac":("毒袋",64,False,(120,200,60)),
 "dark_crystal":("闇の結晶",64,True,(120,40,160)),"flame_core":("炎のコア",64,True,(255,110,20)),
 "void_shard":("虚空の欠片",64,True,(80,230,220)),"boss_proof":("主の証",16,True,(240,200,60)),
 # 料理・薬
 "hearty_stew":("具だくさんシチュー",16,False,(200,120,60)),"fish_meal":("焼き魚定食",16,False,(240,200,150)),
 "hunter_bento":("狩人の弁当",16,False,(220,180,90)),"miner_tonic":("鉱夫の強壮薬",16,False,(200,160,60)),
 "hp_potion_hi":("上級HP回復薬",16,True,(230,40,60)),"mp_potion_hi":("上級MP回復薬",16,True,(50,110,240)),
 "flame_ward":("耐火の霊薬",16,True,(255,140,40)),"void_tonic":("虚空の霊薬",16,True,(120,60,200)),
}
def icon(k, col, kind):
    img=Image.new("RGBA",(16,16),(0,0,0,0)); d=ImageDraw.Draw(img)
    dark=tuple(max(0,v-70) for v in col); light=tuple(min(255,v+60) for v in col)
    if kind=="potion":
        d.rectangle([6,2,9,4],fill=(200,200,210)); d.rectangle([5,1,10,2],fill=(140,100,60))
        d.ellipse([3,5,12,14],fill=col,outline=dark); d.point([(5,7),(6,7),(5,8)],fill=light)
    elif kind=="food":
        d.ellipse([1,6,14,14],fill=(230,230,235),outline=(150,150,160)); d.ellipse([3,5,12,11],fill=col,outline=dark)
        d.point([(5,7),(9,8),(7,6)],fill=light)
    elif k in ("beast_horn","wolf_fang"):
        d.polygon([(3,13),(6,13),(12,2),(10,2)],fill=col,outline=dark)
    elif k=="ancient_wood":
        d.line([(3,13),(12,2)],fill=col,width=3); d.point([(9,4),(10,7),(5,9)],fill=(80,160,60))
    elif k=="boss_proof":
        d.ellipse([2,2,13,13],fill=col,outline=(150,110,20)); d.polygon([(7,4),(9,7),(12,7),(9,9),(10,12),(7,10),(5,12),(6,9),(3,7),(6,7)],fill=(255,240,150))
    elif k=="venom_sac":
        d.ellipse([3,4,12,13],fill=col,outline=dark); d.point([(6,6),(7,6)],fill=light)
    else:  # 結晶・欠片・粉・核
        d.polygon([(8,1),(13,7),(8,14),(3,7)],fill=col,outline=dark); d.line([(8,2),(8,13)],fill=light)
    img.save(f"{R}/textures/items/{k}.png")
tex=json.load(open(f"{R}/textures/item_texture.json",encoding="utf-8"))
for k,(jp,st,glint,col) in ITEMS.items():
    comps={"minecraft:icon":f"rpg_{k}","minecraft:max_stack_size":st}
    if glint: comps["minecraft:glint"]=True
    cat="items" if k in ("hearty_stew","fish_meal","hunter_bento","miner_tonic","hp_potion_hi","mp_potion_hi","flame_ward","void_tonic") else "items"
    w(f"{B}/items/{k}.json",{"format_version":"1.21.0","minecraft:item":{"description":{"identifier":f"rpg:{k}","menu_category":{"category":cat}},"components":comps}})
    kind="potion" if ("potion" in k or k in ("miner_tonic","flame_ward","void_tonic")) else "food" if k in ("hearty_stew","fish_meal","hunter_bento") else "mat"
    icon(k,col,kind)
    tex["texture_data"][f"rpg_{k}"]={"textures":f"textures/items/{k}"}
w(f"{R}/textures/item_texture.json",tex)

# ---------------- 言語ファイル ----------------
for lf in ("ja_JP","en_US"):
    p=f"{R}/texts/{lf}.lang"; s=open(p,encoding="utf-8").read().rstrip("\n").split("\n")
    keys={l.split("=")[0] for l in s if "=" in l}
    for k,jp in lang_ent:
        for key,val in ((f"entity.rpg:{k}.name",jp),(f"item.spawn_egg.entity.rpg:{k}.name",f"{jp}のスポーンエッグ")):
            if key not in keys: s.append(f"{key}={val}")
    for k,(jp,*_) in ITEMS.items():
        key=f"item.rpg:{k}"
        if key not in keys: s.append(f"{key}={jp}")
    open(p,"w",encoding="utf-8").write("\n".join(s)+"\n")
# 自然湧きはスクリプトで管理する（昼夜・エリア別）ので、古い湧き設定は消す
for f in ("rpg_slime","dark_knight","skeleton_mage"):
    try: os.remove(f"{B}/spawn_rules/{f}.json")
    except FileNotFoundError: pass
print("mobs", len(MOBS), "bosses", len(BOSSES), "items", len(ITEMS))
