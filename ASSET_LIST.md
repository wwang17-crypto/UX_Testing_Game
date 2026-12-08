# 裂隙荒原 素材清單(統一 hero_hunter 風格)

目前除了 `hero_hunter.png`,遊戲裡所有畫面都是程式畫的。這份清單列出每一個可以換成 Gemini 素材的項目。**不需要一次做完**:遊戲會逐項替換,沒有圖的項目繼續用程式畫的版本,所以可以分批做、分批給我。

---

## 0. 全部素材共通規格

**風格錨點:** 每次開新對話,先上傳 `hero_hunter.png` 當風格參考,再下指令。同一批素材在同一個對話裡做,風格最一致。

**通用提示詞模板(英文,貼給 Gemini,把 `[...]` 換成內容):**

```
Use the attached image (hero_hunter.png) as the exact style reference.
Draw [SUBJECT] as a single game sprite: chibi anime pixel-art illustration,
crisp 1-2px dark brown outline, flat cel shading with 3-4 tone ramps,
hard-edged pixel clusters, warm saturated palette, light from the top-left,
3/4 front view, [facing right / facing front], full body centered with a small margin.
Background: perfectly flat solid #00FF00 green, no gradient, no ground shadow,
no text, no watermark, no border.
```

**技術規格:**

| 項目 | 規格 |
|---|---|
| 格式 | PNG |
| 背景 | 單一純綠 `#00FF00`(Gemini 通常不能輸出透明背景;我會在遊戲載入時自動去背,所以綠色必須是純色、不要漸層、不要陰影) |
| 方向 | 角色、怪物、寵物統一**朝右**;建築、道具朝正面 |
| 解析度 | 密度統一約 **110 像素 / 公尺**(hero_hunter 是 1.9 公尺高、220 像素高)。尺寸只要長寬比對就好,我會在程式裡縮放 |
| 輪廓 | 深棕色 1~2 像素外框,跟 hero_hunter 一樣 |
| 光源 | 左上方,全部統一 |
| 一張一個物件 | 不要把多個物件放在同一張圖 |

**資料夾與命名(請照這個放進 `03_RiftWastes/assets/`):**
`chars/` `mobs/` `pets/` `crops/` `props/` `terrain/` `icons/` `fx/`
檔名全小寫英文,例如 `mobs_golem_0.png`。

**⚠ 上傳 GitHub 注意:** 網頁一次最多 100 個檔案。素材超過時,請一個資料夾一個資料夾分批上傳。

---

## 1. 角色 chars/ (優先級 P1)

| 檔名 | 數量 | 建議尺寸 | 說明 |
|---|---|---|---|
| `hero_hunter.png` | ✔ 已有 | 139×220 | 基準,不用做 |
| `npc_merchant.png` | 1 | 640×580 | 商人攤位:紅白遮陽棚、櫃台、草帽商人,櫃台上有劍、藥水、蘋果、胡蘿蔔 |
| `hero_attack.png` | 1 (P2) | 約 200×220 | 主角揮劍姿勢(劍往前揮),選配 |
| `hero_dead.png` | 1 (P3) | 220×139 | 主角倒地,選配 |

## 2. 怪物 mobs/ (P1) ── 5 種 × 3 種配色 = 15 張

每種怪三個配色變體(例如一般/火焰/冰霜),檔名 `mobs_種類_0/1/2.png`。

| 種類 | 檔名 | 建議尺寸 | 外觀 |
|---|---|---|---|
| 魔像 golem | `mobs_golem_0~2.png` | 約 220×250 | 石頭/水晶巨像,體型最大 |
| 蝙蝠 bat | `mobs_bat_0~2.png` | 約 130×90 | 翅膀展開,會飛 |
| 史萊姆 slime | `mobs_slime_0~2.png` | 約 120×85 | 圓滾滾果凍,有表情 |
| 骷髏 skeleton | `mobs_skeleton_0~2.png` | 約 160×220 | 持武器的骷髏 |
| 哥布林 goblin | `mobs_goblin_0~2.png` | 約 150×200 | 綠皮、尖耳、拿短刀 |

選配(P2):每隻再做一張攻擊姿勢 `mobs_種類_N_atk.png`(+15 張)。

## 3. 寵物 pets/ (P1) ── 9 張

`pets_cat` `pets_corgi` `pets_hamster` `pets_duck` `pets_hedgehog` `pets_sheep` `pets_redpanda` `pets_goat` `pets_sloth`(.png)
建議尺寸約 190×170(約 1.5 公尺高)。可愛、大頭、有腮紅,風格要跟主角同一套。
- 柯基:背小背包;小貓熊:提燈籠;倉鼠:抱橡果;刺蝟:頭上一朵小花;貓:戴圍巾;樹懶:趴在木頭上。
- 選配(P2):每隻再做第二個動作 `_2.png`(走路),共 +9 張。

## 4. 農作物 crops/ (P1) ── 20 張

| 種類 | 檔名 | 說明 |
|---|---|---|
| 小麥 wheat | `crops_wheat_0~4.png` | 5 個生長階段:種子 → 嫩芽 → 草葉 → 青穗 → 金黃麥穗 |
| 胡蘿蔔 carrot | `crops_carrot_0~4.png` | 5 階段,最後露出橘色胡蘿蔔 |
| 玉米 corn | `crops_corn_0~4.png` | 5 階段,最後有玉米與穗 |
| 高麗菜 cabbage | `crops_cabbage.png` | 成熟 |
| 番茄 tomato | `crops_tomato.png` | 成熟,有支架 |
| 草莓 strawberry | `crops_strawberry.png` | 成熟,開花 |
| 西瓜 melon | `crops_melon.png` | 成熟 |
| 蘋果樹 apple | `crops_apple.png` | 成熟,結果 |

尺寸約 130×150(蘋果樹 200×240),腳下要有一小堆耕土,每張都一致。

## 5. 房子與場景物件 props/ (P1~P2) ── 約 24 張

**P1:**
| 檔名 | 建議尺寸 | 說明 |
|---|---|---|
| `house_exterior.png` | 800×720 | 小屋外觀:赤陶瓦屋頂、煙囪、石頭牆、拱門木門、窗花、燈籠 |
| `prop_well.png` | 160×180 | 水井,有小屋頂 |
| `prop_hay.png` | 180×180 | 乾草堆 |
| `prop_bush_white/pink/lavender/yellow.png` | 150×130 | 開花灌木 4 色,共 4 張 |

**P2(小屋內部裝飾,各一張):**
`decor_window` `decor_painting` `decor_clock` `decor_plant` `decor_lamp` `decor_hay` `decor_barrel` `decor_crate` `decor_trough`(水槽) `decor_basket`(籃子,裡面有小動物) `decor_fence`(柵欄一段,2.5 公尺寬) `decor_gate`(柵欄門) `decor_cattail`(香蒲)
共 13 張。

**P3(可無縫重複的貼圖,512×512):** `floor_wood.png`(木地板) `wall_cream.png`(奶油色牆)。

## 6. 地形與自然物件 terrain/ (P2) ── 約 23 張

| 類別 | 檔名 | 數量 | 說明 |
|---|---|---|---|
| 地面貼圖 | `ground_grass` `ground_flowers` `ground_path` `ground_cobble` `ground_sand` `ground_mud` `ground_gravel` `ground_water` | 8 | **512×512 無縫貼圖**,俯視、可重複拼接。泥沼(mud)是緩速區,碎石(gravel)是顛簸區,要一眼分得出來 |
| 懸崖 | `cliff_rock.png` | 1 | 地圖邊界的岩壁貼圖,512×512 無縫 |
| 樹 | `tree_green/autumn/teal/stone.png` | 4 | 約 260×330 |
| 灌木 | `bush_green/autumn/teal/stone.png` | 4 | 約 160×130 |
| 岩石 | `rock_0~1.png` | 2 | 約 160×110 |
| 草叢 | `tuft_0~1.png` | 2 | 約 100×80 |
| 柵欄 | `fence_wood.png` | 1 | 廣場外圍柵欄一段 |
| 水晶 | `crystal.png` | 1 | 發光水晶,約 100×170 |

## 7. 道具圖示 icons/ (P1~P2) ── 68 張

統一 **128×128**,正面,單一物件置中,用在商店和背包。

- **裝備 52 張(P1):** 檔名用商店編號 `icon_w1.png` ~ `icon_w10.png`(武器)、`icon_h1~h8`(頭戴)、`icon_b1~b10`(身穿)、`icon_c1~c9`(披掛)、`icon_f1~f9`(鞋子)、`icon_a1~a10`(佩戴)。名稱對照:

  - 武器 w1~w10:木劍、鐵劍、長劍、青鋒劍、玄鐵劍、龍泉劍、七星劍、磐龍劍、太極劍、無塵劍
  - 頭戴 h1~h8:頭巾、皮帽、銀釵、天師帽、鳳凰羽毛、紫金冠、天蠶絲帶、衝天冠
  - 身穿 b1~b10:布袍、籐甲、鐵鎖衣、夜行衣、青銅甲、天師道袍、精鐵戰甲、金縷衣、天蠶寶衣、青龍寶甲
  - 披掛 c1~c9:披風、護肩、武士披風、霓虹羽衣、護心鏡、菩提袈裟、虎紋披風、龍紋披風、聖靈披風
  - 鞋子 f1~f9:草鞋、布靴、鐵履、鹿皮靴、疾風靴、虎皮靴、龍鱗靴、步雲靴、魅影神靴
  - 佩戴 a1~a10:香袋、竹笛、護腕、念珠、玉鐲、八卦鏡、乾坤鏡、豹牙手環、壽葫蘆、金罡珠

  價值越高的裝備要看起來越華麗(有發光、金邊、紋飾)。
- **補血道具 5 張(P1):** `icon_u1~u5.png`:蜜餞、金創藥、人參、雪蓮子、還魂丹。
- **卷軸 2 張(P1):** `icon_home.png`(傳送回家卷軸)、`icon_blink.png`(瞬間移動卷軸)。
- **作物收穫物 8 張(P2):** `icon_wheat/carrot/corn/cabbage/tomato/strawberry/melon/apple.png`。
- **金幣 1 張(P1):** `icon_coin.png`,正面圓形金幣,掉落物和介面共用。

## 8. 特效 fx/ (P3,選配) ── 約 6 張

`fx_slash_0/1/2.png`(三段連擊的刀光,弧形,透明漸層) `fx_hit_spark.png` `fx_blink.png`(瞬間移動光圈) `fx_levelup.png`(升級光柱) `fx_heart.png`(餵食愛心)。

特效需要半透明,純綠背景會去不乾淨。這部分建議**維持我用程式畫的版本**,除非你有辦法產生透明 PNG。

## 9. 介面 UI(P3,選配)

標題 Logo、面板邊框、血條框、按鈕底圖。目前是純色面板,視覺上不突兀,最後再做也可以。

---

## 建議的製作順序

1. **P1 先做(約 70 張):** 商人 1、怪物 15、寵物 9、作物 20、小屋 + 水井 + 乾草 + 灌木 6、裝備圖示 52 + 道具 5 + 卷軸 2 + 金幣 1。這些是玩家最常看到的東西。
2. **P2:** 小屋內部裝飾 13、地形與自然物件 23、收穫物圖示 8、怪物攻擊姿勢、寵物走路姿勢。
3. **P3:** 特效、UI、無縫貼圖。

## 關於「裝備穿在主角身上」

目前主角身上的裝備變化,是我用程式把原本的 hero_hunter 圖重新上色、疊圖畫出來的。AI 生成的圖很難做到「同一個姿勢、位置完全對齊的裝備圖層」,所以有兩個選項:

- **A. 維持現狀(建議):** 裝備穿戴用程式疊圖,商店圖示用 Gemini 圖。省事、對得準。
- **B. 做整套造型:** 讓 Gemini 以 hero_hunter 為底,畫「穿著某一整套裝備」的全身圖,例如 6 套(新手、鐵甲、青銅、絲綢、黃金、龍鎧),共 6~8 張,尺寸同 hero_hunter。代價是不能再自由搭配,只能依身穿裝備切換整套造型。

## 交給我之後

把檔案放進對應資料夾後告訴我。我會做:
1. 載入時自動把 `#00FF00` 綠色背景去掉。
2. 有圖就用圖,沒圖就用原本程式畫的,所以可以先放一部分。
3. 依實際尺寸調整遊戲裡的大小與腳底位置。
