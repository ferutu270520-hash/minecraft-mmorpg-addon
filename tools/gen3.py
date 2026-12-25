import json, os
from PIL import Image, ImageDraw
R="RPG_RP"; B="RPG_BP"; V=[1,2,0]
def w(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path,"w",encoding="utf-8") as f:
        f.write(data if isinstance(data,str) else json.dumps(data,ensure_ascii=False,indent=2))
DESC="職業/スキル/クエスト/ストーリー/ダンジョン/ボス/装備強化/パーティ v1.2"
for m in (f"{B}/manifest.json", f"{R}/manifest.json"):
    j=json.load(open(m,encoding="utf-8"))
    j["header"]["version"]=V; j["header"]["description"]=DESC
    for mod in j["modules"]: mod["version"]=V
    for d in j["dependencies"]:
        if "uuid" in d: d["version"]=V
    w(m,j)
NEW={"skill_brave":("rpg_brave",30),"skill_meteor":("rpg_meteor",20),"skill_arrowrain":("rpg_arrowrain",15),"skill_sanctuary":("rpg_sanctuary",30)}
for k,(cat,dur) in NEW.items():
    w(f"{B}/items/{k}.json",{"format_version":"1.21.0","minecraft:item":{
      "description":{"identifier":f"rpg:{k}","menu_category":{"category":"equipment"}},
      "components":{"minecraft:icon":f"rpg_{k}","minecraft:max_stack_size":1,"minecraft:glint":True,
        "minecraft:cooldown":{"category":cat,"duration":dur}}}})
w(f"{B}/items/dungeon_key.json",{"format_version":"1.21.0","minecraft:item":{
  "description":{"identifier":"rpg:dungeon_key","menu_category":{"category":"items"}},
  "components":{"minecraft:icon":"rpg_dungeon_key","minecraft:max_stack_size":16,"minecraft:glint":True}}})
tex=json.load(open(f"{R}/textures/item_texture.json",encoding="utf-8"))
for k in list(NEW)+["dungeon_key"]:
    tex["texture_data"][f"rpg_{k}"]={"textures":f"textures/items/{k}"}
w(f"{R}/textures/item_texture.json",tex)
ja=open(f"{R}/texts/ja_JP.lang",encoding="utf-8").read()+"""item.rpg:skill_brave=剣士スキル：ブレイブハート
item.rpg:skill_meteor=魔法使いスキル：メテオ
item.rpg:skill_arrowrain=弓使いスキル：アローレイン
item.rpg:skill_sanctuary=僧侶スキル：サンクチュアリ
item.rpg:dungeon_key=ダンジョンゲート
"""
en=open(f"{R}/texts/en_US.lang",encoding="utf-8").read()+"""item.rpg:skill_brave=Warrior Skill: Brave Heart
item.rpg:skill_meteor=Mage Skill: Meteor
item.rpg:skill_arrowrain=Archer Skill: Arrow Rain
item.rpg:skill_sanctuary=Priest Skill: Sanctuary
item.rpg:dungeon_key=Dungeon Gate
"""
w(f"{R}/texts/ja_JP.lang",ja); w(f"{R}/texts/en_US.lang",en)
def icon(name, draw):
    ic=Image.new("RGBA",(16,16),(0,0,0,0)); d=ImageDraw.Draw(ic); draw(d); ic.save(f"{R}/textures/items/{name}.png")
def scroll(d,col):
    d.rectangle([3,2,12,13],fill=(232,215,170,255)); d.rectangle([2,1,13,2],fill=(150,100,50,255)); d.rectangle([2,13,13,14],fill=(150,100,50,255))
    d.ellipse([5,4,10,11],fill=col)
icon("skill_brave",lambda d:(scroll(d,(200,40,40,255)),d.line([(5,10),(10,5)],fill=(230,230,240,255),width=1)))
icon("skill_meteor",lambda d:(scroll(d,(120,30,10,255)),d.ellipse([7,7,10,10],fill=(255,150,30,255)),d.line([(5,5),(7,7)],fill=(255,220,80,255))))
icon("skill_arrowrain",lambda d:(scroll(d,(40,120,60,255)),d.line([(6,5),(6,10)],fill=(255,255,255,255)),d.line([(9,5),(9,10)],fill=(255,255,255,255))))
icon("skill_sanctuary",lambda d:(scroll(d,(230,200,60,255)),d.ellipse([6,6,9,9],outline=(255,255,255,255))))
icon("dungeon_key",lambda d:(d.rectangle([3,2,12,14],fill=(70,60,55,255)),d.rectangle([5,4,10,14],fill=(15,10,25,255)),d.ellipse([5,2,10,7],fill=(15,10,25,255)),d.point([(7,9),(8,9)],fill=(255,200,60,255))))
