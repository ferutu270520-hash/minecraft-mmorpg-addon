import json, os
from PIL import Image, ImageDraw
R="RPG_RP"; B="RPG_BP"; V=[1,3,0]
def w(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path,"w",encoding="utf-8") as f:
        f.write(data if isinstance(data,str) else json.dumps(data,ensure_ascii=False,indent=2))
DESC="上位職/スキルツリー/デイリー/取引所/ワールドイベント/実績 v1.3"
for m in (f"{B}/manifest.json", f"{R}/manifest.json"):
    j=json.load(open(m,encoding="utf-8"))
    j["header"]["version"]=V; j["header"]["description"]=DESC
    for mod in j["modules"]: mod["version"]=V
    for d in j["dependencies"]:
        if "uuid" in d: d["version"]=V
    w(m,j)
NEW={"skill_holyblade":("rpg_holyblade",20),"skill_blizzard":("rpg_blizzard",25),"skill_snipe":("rpg_snipe",15),"skill_resurrection":("rpg_resurrection",45)}
for k,(cat,dur) in NEW.items():
    w(f"{B}/items/{k}.json",{"format_version":"1.21.0","minecraft:item":{
      "description":{"identifier":f"rpg:{k}","menu_category":{"category":"equipment"}},
      "components":{"minecraft:icon":f"rpg_{k}","minecraft:max_stack_size":1,"minecraft:glint":True,
        "minecraft:cooldown":{"category":cat,"duration":dur}}}})
tex=json.load(open(f"{R}/textures/item_texture.json",encoding="utf-8"))
for k in NEW: tex["texture_data"][f"rpg_{k}"]={"textures":f"textures/items/{k}"}
w(f"{R}/textures/item_texture.json",tex)
ja=open(f"{R}/texts/ja_JP.lang",encoding="utf-8").read()+"""item.rpg:skill_holyblade=聖騎士奥義：ホーリーブレード
item.rpg:skill_blizzard=大魔導士奥義：ブリザード
item.rpg:skill_snipe=レンジャー奥義：スナイプ
item.rpg:skill_resurrection=司教奥義：リザレクション
"""
en=open(f"{R}/texts/en_US.lang",encoding="utf-8").read()+"""item.rpg:skill_holyblade=Paladin Ultimate: Holy Blade
item.rpg:skill_blizzard=Archmage Ultimate: Blizzard
item.rpg:skill_snipe=Ranger Ultimate: Snipe
item.rpg:skill_resurrection=Bishop Ultimate: Resurrection
"""
w(f"{R}/texts/ja_JP.lang",ja); w(f"{R}/texts/en_US.lang",en)
def icon(name, draw):
    ic=Image.new("RGBA",(16,16),(0,0,0,0)); d=ImageDraw.Draw(ic); draw(d); ic.save(f"{R}/textures/items/{name}.png")
def gold_scroll(d,col):
    d.rectangle([3,2,12,13],fill=(250,235,190,255)); d.rectangle([2,1,13,2],fill=(220,170,30,255)); d.rectangle([2,13,13,14],fill=(220,170,30,255))
    d.ellipse([5,4,10,11],fill=col)
icon("skill_holyblade",lambda d:(gold_scroll(d,(255,230,120,255)),d.line([(7,4),(7,10)],fill=(255,255,255,255)),d.line([(6,6),(8,6)],fill=(200,150,40,255))))
icon("skill_blizzard",lambda d:(gold_scroll(d,(120,190,255,255)),d.point([(6,6),(9,6),(7,8),(6,9),(9,9)],fill=(255,255,255,255))))
icon("skill_snipe",lambda d:(gold_scroll(d,(30,90,40,255)),d.ellipse([6,6,9,9],outline=(255,60,60,255))))
icon("skill_resurrection",lambda d:(gold_scroll(d,(255,250,220,255)),d.rectangle([7,5,8,10],fill=(230,180,40,255)),d.rectangle([5,7,10,8],fill=(230,180,40,255))))
