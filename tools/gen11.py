# v2.12: 自前のHP・MPゲージ、字幕からゲージ情報を除く、効果アイコンを隠す（RPG_RP/ui/hud_screen.json を丸ごと作る）
import json, os
from PIL import Image
R = "RPG_RP"
PANEL = "§u§r§u§r"   # 個人ボード
COMMON = "§u§r"      # どちらにも含まれる（バニラのタイトル表示を隠す）
GAUGE_ON = "RPGG"    # 字幕の先頭：ゲージを出す
T = "#hud_title_text_string"
S = "#hud_subtitle_text_string"

def contains(prop, s): return f"(not (({prop} - '{s}') = {prop}))"
def lacks(prop, s): return f"(({prop} - '{s}') = {prop})"

# ---- テクスチャ ----
os.makedirs(f"{R}/textures/ui", exist_ok=True)
def grad(name, top, bot, h=8):
    im = Image.new("RGBA", (4, h))
    for y in range(h):
        t = y / (h - 1)
        c = tuple(int(top[i] + (bot[i] - top[i]) * t) for i in range(3)) + (255,)
        for x in range(4): im.putpixel((x, y), c)
    im.save(f"{R}/textures/ui/{name}.png")
grad("rpg_hp_fill", (255, 90, 90), (150, 10, 20))
grad("rpg_hp_low", (255, 170, 60), (190, 60, 0))
grad("rpg_mp_fill", (110, 170, 255), (20, 50, 170))
bg = Image.new("RGBA", (8, 8), (35, 25, 25, 230))
for i in range(8):
    for (x, y) in [(i, 0), (i, 7), (0, i), (7, i)]: bg.putpixel((x, y), (200, 190, 170, 255))
bg.save(f"{R}/textures/ui/rpg_bar_bg.png")

BW, BH = 82, 11   # バーの大きさ（枠1pxこみ）。中身は 80x9 で、5%ごとに 4px
def fills(kind, letter, tex, low=None):
    out = []
    for k in range(1, 21):
        out.append({f"{kind}_fill_{k}": {
            "type": "image", "keep_ratio": False,
            "texture": (low if low and k <= 5 else tex),
            "anchor_from": "left_middle", "anchor_to": "left_middle",
            "offset": [1, 0], "size": [4 * k, BH - 2], "layer": 3,
            "bindings": [
                {"binding_name": S},
                {"binding_type": "view", "source_property_name": contains(S, f"{letter}{k:02d}"), "target_property_name": "#visible"}]}})
    return out

REST = f"({S} - ('%.10s' * {S}))"         # 段階の部分を除いた残り
HP_TXT = f"('%.12s' * {REST})"
MP_TXT = f"('%.12s' * ({S} - ('%.22s' * {S})))"   # 先頭22文字（印・段階・HP欄）を除いた次の12文字
SUB_TXT = f"({S} - ('%.34s' * {S}))"

def bar(name, x, letter, tex, low, txt):
    # 枠・中身・数字を、同じ大きさのパネルの中に並べる（大きさはすべてピクセルで指定）
    return {name: {
        "type": "panel",
        "anchor_from": "bottom_middle", "anchor_to": "bottom_middle",
        "offset": [x, -29], "size": [BW, BH], "layer": 1,
        "controls": [
            {f"{name}_bg": {"type": "image", "keep_ratio": False, "texture": "textures/ui/rpg_bar_bg",
                            "anchor_from": "left_middle", "anchor_to": "left_middle",
                            "size": [BW, BH], "layer": 1}},
            *fills(name, letter, tex, low),
            {f"{name}_text": {"type": "label", "text": "#text", "color": [1, 1, 1], "shadow": True,
                              "localize": False, "font_scale_factor": 0.65, "text_alignment": "center",
                              "anchor_from": "center", "anchor_to": "center", "offset": [0, 0.5],
                              "layer": 6, "size": [BW, "default"],
                              "bindings": [{"binding_name": S},
                                           {"binding_type": "view", "source_property_name": txt, "target_property_name": "#text"}]}}]}}

def sub_label(name, txt, vis):
    return {name: {
        "type": "label", "anchor_from": "top_middle", "anchor_to": "top_middle",
        "color": "$title_command_text_color", "enable_profanity_filter": True, "text": "#text",
        "layer": 31, "localize": False, "font_size": "large",
        "variables": [
            {"requires": "$subtitle_initially_visible", "$anim_type": 1.0},
            {"requires": "(not $subtitle_initially_visible)", "$anim_type": "@hud.anim_subtitle_text_alpha_in"},
            {"requires": "(not $title_shadow)", "$show_shadow": False},
            {"requires": "$title_shadow", "$show_shadow": True}],
        "shadow": "$show_shadow", "alpha": "$anim_type", "text_alignment": "center", "offset": [1, 19],
        "bindings": [{"binding_name": S},
                     {"binding_type": "view", "source_property_name": txt, "target_property_name": "#text"},
                     {"binding_type": "view", "source_property_name": vis, "target_property_name": "#visible"}]}}
OURS = f"(('%.3s' * {S}) = 'RPG')"
# バニラの字幕（タイトルの下の文字）を、ゲージ用の先頭34文字を除いて出すものに入れ替える
SUBTITLE_FRAME = {"rpg_subtitle_frame": {
    "type": "panel", "size": ["100%", "100%cm"],
    "controls": [
        {"subtitle_background": {
            "type": "image", "size": ["100%sm + 20px", "100%sm + 5px"], "offset": [0, 16],
            "texture": "textures/ui/hud_tip_text_background",
            "variables": [
                {"requires": "$subtitle_initially_visible", "$subtitle_bg": "@hud.anim_title_background_alpha_in"},
                {"requires": "(not $subtitle_initially_visible)", "$subtitle_bg": "@hud.anim_subtitle_background_alpha_in"}],
            "alpha": "$subtitle_bg"}},
        sub_label("rpg_subtitle", SUB_TXT, OURS),
        sub_label("rpg_subtitle_raw", S, f"(not {OURS})")]}}

ui = {
  "namespace": "hud",
  # バニラのタイトル：アドオンの印が入っているときは隠す
  "hud_title_text": {"modifications": [
      {"array_name": "bindings", "operation": "insert_back", "value": [
          {"binding_name": T},
          {"binding_type": "view", "source_property_name": lacks(T, COMMON), "target_property_name": "#visible"}]},
      {"control_name": "subtitle_frame", "operation": "remove"},
      {"array_name": "controls", "operation": "insert_back", "value": [SUBTITLE_FRAME]}]},
  "root_panel": {"modifications": [
      # 効果アイコン：ゲージを出しているときは隠す（効果はステータス画面で見られる）
      {"control_name": "mob_effects_renderer", "operation": "remove"},
      {"array_name": "controls", "operation": "insert_back", "value": [
          {"rpg_mob_effects@hud.mob_effects_renderer": {
              "size": ["100%", "75%"], "offset": [0, 24], "anchor_from": "center", "anchor_to": "center",
              "bindings": [{"binding_name": "#status_effects_visible"}, {"binding_name": S},
                           {"binding_type": "view", "source_property_name": f"(#status_effects_visible and {lacks(S, GAUGE_ON)})", "target_property_name": "#visible"}]}},
          {"rpg_sidebar@hud.rpg_sidebar": {}},
          {"rpg_gauges@hud.rpg_gauges": {}}]}]},
  "rpg_sidebar": {
    "type": "image", "texture": "textures/ui/hud_tip_text_background", "alpha": 0.6,
    "anchor_from": "right_middle", "anchor_to": "right_middle", "offset": [-2, -8],
    "size": ["100%c + 8px", "100%c + 6px"], "layer": 20,
    "controls": [{"rpg_sidebar_label": {
        "type": "label", "anchor_from": "center", "anchor_to": "center", "text": "#text", "color": [1, 1, 1],
        "shadow": True, "localize": False, "font_scale_factor": 0.8, "text_alignment": "left", "layer": 21,
        "size": ["default", "default"],
        "bindings": [{"binding_name": T},
                     {"binding_type": "view", "source_property_name": f"({T} - '{PANEL}')", "target_property_name": "#text"}]}}],
    "bindings": [{"binding_name": T},
                 {"binding_type": "view", "source_property_name": f"({contains(T, PANEL)} and (not (({T} - '{PANEL}') = '')))", "target_property_name": "#visible"}]},
  # ホットバーの上（バニラのハートと空腹ゲージの場所）に HP（左）と MP（右）
  "rpg_gauges": {
    "type": "panel", "size": ["100%", "100%"], "layer": 5,
    "controls": [bar("rpg_hp", -50, "h", "textures/ui/rpg_hp_fill", "textures/ui/rpg_hp_low", HP_TXT),
                 bar("rpg_mp", 50, "m", "textures/ui/rpg_mp_fill", None, MP_TXT)],
    "bindings": [{"binding_name": "#hud_visible_centered_gui_elements"}, {"binding_name": S},
                 {"binding_type": "view", "source_property_name": f"(#hud_visible_centered_gui_elements and {contains(S, GAUGE_ON)})", "target_property_name": "#visible"}]}
}
with open(f"{R}/ui/hud_screen.json", "w", encoding="utf-8") as f:
    json.dump(ui, f, ensure_ascii=False, indent=2)
print("ok")
