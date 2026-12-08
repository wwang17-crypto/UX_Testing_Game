# 還缺的素材清單 + Gemini 提示詞

> **2026-12-08 更新：** 清單上的素材已全部用 `tools/gemini_gen.py` 透過 Gemini API 生成並放進 `assets/`。
> 尚未接進遊戲的只有：地面無縫貼圖 `ground_*`（地面目前是程式畫的整張地圖）、主角動作 `hero_attack` / `hero_dead`。
> 要重做某張：`python3 tools/gemini_gen.py <檔名> --redo`，再跑 `python3 tools/build_assets.py`。

> 對照 `ASSET_LIST.md` 與 `assets/` 資料夾整理（2026-12-08）。
> 已完成 29 張：主角、商人、怪物 15、寵物 8、小屋外觀、水井、乾草、柵欄門。

## 使用方式（每一批都一樣）

1. 在 Gemini **開一個新對話**，先上傳 `assets/hero_hunter.png` 和 `assets/pets_cat.jfif` 當風格參考。
2. 先貼「風格開場白」，再逐一貼該批的提示詞。**同一批在同一個對話裡做完**，風格最一致。
3. 下載後照檔名改名，放進 `assets/`，告訴我，我會接進遊戲。

### 風格開場白（每個新對話先貼這段）

```
You are making sprites for one cohesive 2D game. Match the attached images EXACTLY:
chibi anime pixel-art, crisp 1-2px dark brown outline, flat cel shading with 3-4 tone ramps,
hard-edged pixel clusters (no soft airbrush, no painterly gradients), warm saturated palette,
light from the top-left, 3/4 view. Every image: ONE object only, centered with a small margin,
background perfectly flat solid #00FF00 green, no gradient, no ground shadow, no text,
no watermark, no border. Do not use any green close to #00FF00 inside the object.
Reply "OK" and wait for my requests.
```

> 注意：現有的 `pets_corgi`、`pets_goat` 等幾張比較「平滑」，像素感比 `pets_cat` 弱。如果要統一，可以用上面的開場白重做那幾張（選配）。

### 大量小圖的省力做法：一張拼 9 格

圖示、作物這類小圖，可以叫 Gemini 一次畫 **3×3 九宮格**（每格之間留純綠空隙），我再用程式切成單張、命名。風格會比一張一張生更一致。下面標了「九宮格」的批次都可以這樣做。

---

## 第 1 批：補完寵物（1 張）

| 檔名 | 提示詞 |
|---|---|
| `pets_hedgehog.png` | `Draw a cute chibi hedgehog pet facing right, big head, blush cheeks, a small pink flower on top of its spines. About 1.5m tall in game scale (wider than tall).` |

---

## 第 2 批：農作物 crops/（20 張）（遊戲現在還沒接這類圖，我會接上）

共同要求先貼：
```
All crop images: same size and framing, plant standing on a small mound of tilled brown soil
at the bottom, viewed from the front-3/4. Keep soil mound identical in every image.
```

| 檔名 | 提示詞 |
|---|---|
| `crops_wheat_0~4.png` | `Wheat in 5 growth stages as a 5-panel horizontal strip with green gaps: 1 seeds in soil, 2 tiny sprout, 3 green grass blades, 4 green ears, 5 ripe golden wheat ears.` |
| `crops_carrot_0~4.png` | `Carrot in 5 growth stages (same 5-panel strip): seeds, sprout, leafy tuft, bushier leaves, ripe with orange carrot top visible above soil.` |
| `crops_corn_0~4.png` | `Corn in 5 growth stages (same 5-panel strip): seeds, sprout, young stalk, tall stalk with tassel, ripe with yellow corn cobs.` |
| `crops_cabbage.png` | `A ripe round green cabbage.` |
| `crops_tomato.png` | `A ripe tomato plant tied to a wooden stake, several red tomatoes.` |
| `crops_strawberry.png` | `A ripe strawberry plant with white flowers and red strawberries.` |
| `crops_melon.png` | `A ripe striped watermelon on its vine with leaves.` |
| `crops_apple.png` | `A small apple tree with red apples, taller than the other crops (about 200x240 proportion).` |

---

## 第 3 批：場景物件 props/（17 張）（灌木和室內裝飾目前沒接，我會接上）

| 檔名 | 提示詞 |
|---|---|
| `prop_bush_white/pink/lavender/yellow.png` | `A round flowering bush, [white / pink / lavender / yellow] flowers. Make all four the same shape, only the flower color changes.`（九宮格可一次做四色） |
| `decor_window.png` | `A cozy cottage window with wooden frame and shutters, flower box below, front view.` |
| `decor_painting.png` | `A small framed landscape painting hanging on a wall, front view.` |
| `decor_clock.png` | `A wooden pendulum wall clock, front view.` |
| `decor_plant.png` | `A potted leafy houseplant in a terracotta pot.` |
| `decor_lamp.png` | `A warm-glowing oil lamp / lantern on a small stand.` |
| `decor_hay.png` | `A small square hay bale.` |
| `decor_barrel.png` | `A wooden barrel with iron hoops.` |
| `decor_crate.png` | `A wooden storage crate.` |
| `decor_trough.png` | `A long wooden water trough with water inside.` |
| `decor_basket.png` | `A woven basket with a tiny cute animal (bunny) peeking out.` |
| `decor_fence.png` | `One section of wooden picket fence, 2.5m wide, front view, same wood as the attached gate.`（請一併上傳 `decor_gate.jfif`） |
| `decor_cattail.png` | `A clump of cattail reeds.` |

---

## 第 4 批：道具圖示 icons/（68 張，九宮格最省力）（商店目前用程式畫的圖示，我會換上）

共同要求先貼：
```
Inventory icons: each item centered on its own square cell, front view, slightly tilted for
weapons, bold readable silhouette at 64px. The more valuable the item, the more ornate:
low tier = plain wood/cloth/iron; mid tier = bronze, silk, jade; high tier = gold trim,
glowing gems, dragon/phoenix engravings, soft magical glow. Ancient Chinese wuxia fantasy items.
Make a 3x3 grid with flat #00FF00 gaps between cells.
```

| 檔名 | 一格一個，依序 |
|---|---|
| `icon_w1~w10` 武器 | 木劍、鐵劍、長劍、青鋒劍、玄鐵劍、龍泉劍、七星劍、磐龍劍、太極劍、無塵劍 |
| `icon_h1~h8` 頭戴 | 頭巾、皮帽、銀釵、天師帽、鳳凰羽毛、紫金冠、天蠶絲帶、衝天冠 |
| `icon_b1~b10` 身穿 | 布袍、籐甲、鐵鎖衣、夜行衣、青銅甲、天師道袍、精鐵戰甲、金縷衣、天蠶寶衣、青龍寶甲 |
| `icon_c1~c9` 披掛 | 披風、護肩、武士披風、霓虹羽衣、護心鏡、菩提袈裟、虎紋披風、龍紋披風、聖靈披風 |
| `icon_f1~f9` 鞋子 | 草鞋、布靴、鐵履、鹿皮靴、疾風靴、虎皮靴、龍鱗靴、步雲靴、魅影神靴 |
| `icon_a1~a10` 佩戴 | 香袋、竹笛、護腕、念珠、玉鐲、八卦鏡、乾坤鏡、豹牙手環、壽葫蘆、金罡珠 |
| `icon_u1~u5` 補血 | 蜜餞、金創藥、人參、雪蓮子、還魂丹 |
| `icon_home` / `icon_blink` | 傳送回家卷軸（藍色封蠟、房子印記）、瞬間移動卷軸（紫色封蠟、閃電印記） |
| `icon_coin` | 正面圓形金幣，中間方孔（古錢） |
| `icon_wheat/carrot/corn/cabbage/tomato/strawberry/melon/apple` | 收穫物：一束麥、胡蘿蔔、玉米、高麗菜、番茄、草莓、半顆西瓜、蘋果 |

範例（貼給 Gemini 時用英文名稱效果較好）：
```
3x3 grid, row by row: wooden sword, iron sword, long sword, azure-edge jian sword,
black-iron sword, Longquan sword, seven-star sword with 7 glowing dots, coiled-dragon sword,
taiji sword with yin-yang guard.
```

---

## 第 5 批：地形與自然物件 terrain/（23 張）（遊戲目前沒接，我會接上）

**無縫貼圖（512×512，俯視）：** 這類**不要**綠底。
```
A seamless tileable top-down ground texture, 512x512, pixel-art style matching the reference,
edges must wrap perfectly, no objects, no shadows from outside, fills the whole image: [GROUND].
```
`ground_grass` 草地、`ground_flowers` 有小花的草地、`ground_path` 泥土小路、`ground_cobble` 鵝卵石、`ground_sand` 沙地、`ground_mud` 深色濕泥（緩速區，要明顯）、`ground_gravel` 碎石（顛簸區，要明顯）、`ground_water` 淺水、`cliff_rock` 岩壁（側面看）。

**單一物件（綠底）：**
| 檔名 | 提示詞 |
|---|---|
| `tree_green/autumn/teal/stone.png` | `A round fantasy tree, [green leaves / orange-red autumn leaves / teal crystal-tinted leaves / grey petrified stone].` 四張同形狀 |
| `bush_green/autumn/teal/stone.png` | 同上，換成灌木 |
| `rock_0`、`rock_1` | `A mossy boulder` / `A cluster of small rocks` |
| `tuft_0`、`tuft_1` | `A small grass tuft` / `A grass tuft with tiny flowers` |
| `fence_wood.png` | `One section of rustic log fence.` |
| `crystal.png` | `A tall glowing cyan rift crystal growing from rock.` |

---

## 第 6 批（選配）：主角動作與怪物攻擊

| 檔名 | 提示詞 |
|---|---|
| `hero_attack.png` | `The SAME character as hero_hunter.png, identical outfit and colors, mid sword swing forward, facing right.` |
| `hero_dead.png` | `The SAME character lying knocked out on his back, eyes as X, facing right.` |
| `mobs_[種類]_[0-2]_atk.png` | 上傳對應怪物原圖：`The SAME monster, identical colors, attacking pose.` 共 15 張 |
| `pets_[種類]_2.png` | 上傳對應寵物原圖：`The SAME pet, walking pose (one leg forward).` 共 9 張 |

---

## 不建議交給 Gemini

- **特效 fx/**：需要半透明，綠底去不乾淨，維持程式畫的版本。
- **主角換裝**：維持程式疊圖（ASSET_LIST.md 的方案 A）。
