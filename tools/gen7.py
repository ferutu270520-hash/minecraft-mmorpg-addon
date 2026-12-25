import json, os
from PIL import Image, ImageDraw
R="RPG_RP"; B="RPG_BP"; V=[1,6,0]
def w(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path,"w",encoding="utf-8") as f:
        f.write(data if isinstance(data,str) else json.dumps(data,ensure_ascii=False,indent=2))
DESC="チュートリアル/倉庫・銀行/ユニーク武器/時間イベント/深淵/情報ボード v1.6"
for m in (f"{B}/manifest.json", f"{R}/manifest.json"):
    j=json.load(open(m,encoding="utf-8"))
    j["header"]["version"]=V; j["header"]["description"]=DESC
    for mod in j["modules"]: mod["version"]=V
    for d in j["dependencies"]:
        if "uuid" in d: d["version"]=V
    w(m,j)
W={"demon_blade":(11,"sword"),"slime_scepter":(6,"sword"),"inferno_staff":(7,"sword"),"void_blade":(13,"sword")}
for k,(dmg,slot) in W.items():
    w(f"{B}/items/{k}.json",{"format_version":"1.21.0","minecraft:item":{
      "description":{"identifier":f"rpg:{k}","menu_category":{"category":"equipment","group":"itemGroup.name.sword"}},
      "components":{"minecraft:icon":f"rpg_{k}","minecraft:max_stack_size":1,"minecraft:hand_equipped":True,
        "minecraft:damage":{"value":dmg},"minecraft:durability":{"max_durability":2500},
        "minecraft:enchantable":{"slot":slot,"value":15},"minecraft:glint":True}}})
tex=json.load(open(f"{R}/textures/item_texture.json",encoding="utf-8"))
for k in W: tex["texture_data"][f"rpg_{k}"]={"textures":f"textures/items/{k}"}
w(f"{R}/textures/item_texture.json",tex)
def icon(name, draw):
    ic=Image.new("RGBA",(16,16),(0,0,0,0)); d=ImageDraw.Draw(ic); draw(d); ic.save(f"{R}/textures/items/{name}.png")
def sword(d,blade,edge,hilt,gem):
    for i in range(10):
        d.point([(4+i,11-i)],fill=blade); d.point([(5+i,11-i)],fill=edge); d.point([(4+i,10-i)],fill=edge)
    d.line([(2,10),(6,14)],fill=hilt,width=1); d.line([(1,15),(3,13)],fill=(60,40,30,255),width=1); d.point([(4,12)],fill=gem)
icon("demon_blade",lambda d:sword(d,(60,20,80,255),(150,60,200,255),(200,160,40,255),(255,40,40,255)))
icon("void_blade",lambda d:sword(d,(15,10,30,255),(60,230,230,255),(90,40,130,255),(60,230,230,255)))
def staff(d,shaft,orb,glow):
    d.line([(2,14),(11,5)],fill=shaft,width=1); d.line([(3,14),(12,5)],fill=shaft,width=1)
    d.ellipse([10,1,15,6],fill=orb); d.point([(12,3)],fill=glow)
icon("inferno_staff",lambda d:staff(d,(90,50,30,255),(240,90,20,255),(255,230,120,255)))
icon("slime_scepter",lambda d:(staff(d,(220,180,40,255),(70,160,255,255),(220,240,255,255)),d.point([(10,1),(13,0),(15,1)],fill=(240,200,40,255))))
ja=open(f"{R}/texts/ja_JP.lang",encoding="utf-8").read()+"""item.rpg:demon_blade=魔王の大剣
item.rpg:slime_scepter=スライムの王笏
item.rpg:inferno_staff=炎獄の杖
item.rpg:void_blade=虚空の刃
"""
en=open(f"{R}/texts/en_US.lang",encoding="utf-8").read()+"""item.rpg:demon_blade=Demon Lord's Greatsword
item.rpg:slime_scepter=Slime King's Scepter
item.rpg:inferno_staff=Inferno Staff
item.rpg:void_blade=Void Blade
"""
w(f"{R}/texts/ja_JP.lang",ja); w(f"{R}/texts/en_US.lang",en)
