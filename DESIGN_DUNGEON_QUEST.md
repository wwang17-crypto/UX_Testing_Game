# 副本與任務系統設計稿 v0.3

> Claude 初稿 → Gemini（gemini-3.1-pro-preview）三輪審閱｜v0.3 加入熱門遊戲研究與實作結果｜2026-12-09
> 數值依據：`config.js`、`monsters.js`、`rpg.js` 的現有公式。實作後再用實測調整。

---

## 0. 問題與目標

**現況問題**
- 沒有目標：只有「打怪 → 升級 → 買裝備」，玩家約 10 分鐘後就不知道要去哪。
- 沒有威脅：5 種怪物只有蝙蝠和哥布林會攻擊，主角幾乎不會死。
- 地圖大但內容均勻：沒有理由去特定地點。
- 觸覺測試情境單一。

**目標**
1. 20–60 分鐘的 session 裡，玩家隨時有下一個明確目標。
2. 副本提供**可控、可重複**的觸覺測試情境，讓受測者之間可以比較。
3. 重用現有系統（小屋室內的傳送做法、怪物 AI、商店、寵物、農場）。
4. MVP 新美術控制在 11 張以內，用 `tools/gemini_gen.py` 生成。

---

## 1. 兩種遊戲模式（共識）

| | 測試模式 | 自由模式 |
|---|---|---|
| 用途 | UX／觸覺研究，受測者之間可比較 | 一般遊玩，可玩性與回訪動機 |
| 流程 | 固定種子、線性：主線 1–4 → 碎石礦坑 | 全部內容自由進行 |
| 屬性 | **鎖定預設面板**（每級自動配點：力量 1、體力 1、敏捷 1）＋固定裝備 | 自由配點、自由購買 |
| Boss HP | 依玩家傷害倍率動態縮放，確保戰鬥長度一致 | 固定數值 |
| 告示板委託、寵物跟隨 | 關閉 | 開啟（第二階段） |
| 環境震動 | 副本內：進入提示 2 秒 → 降為底噪 0.05 | 同左 |

> 野外的泥沼／碎石持續震動是原本的核心測試項目，**兩種模式在野外都維持原樣**；只有副本內降噪，避免背景震動蓋過預警震動。野外與副本因此自然形成一組 A/B 對照。

---

## 2. 任務系統（quests.js）

### 2.1 任務來源
- **主線：老村長（新 NPC）**：在安全區、小屋旁，給線性故事任務。
- **委託告示板**：自由模式、第二階段。同時掛 3 張隨機委託。
- **寵物心願**：自由模式、第二階段。

### 2.2 任務類型
討伐 `kill`、收集 `harvest`／交付 `deliver`、探索 `reach`、副本 `clear`；自由模式另有照顧 `care` 和觸覺挑戰 `haptic`。全部掛在現有事件上判定（怪物死亡、收成、位置、寵物愛心）。

### 2.3 主線 1–4（目標：8 分鐘到 Lv4）
Lv4 需要累積 380 XP：任務給 330，路上打怪約 50。

| # | 名稱 | 目標 | XP | 其他獎勵 |
|---|---|---|---|---|
| 1 | 荒原的早晨 | 收成 1 個作物，回來找村長 | 80（→ Lv2） | 30 金、金創藥 ×2 |
| 2 | 清理道路 | 擊倒 5 隻史萊姆 | 150（→ Lv3） | 鐵劍 |
| 3 | 裂隙的低語 | 找到地圖上標記的裂隙水晶 | 100（→ Lv4） | 回家卷軸 ×1 |
| 4 | 礦坑的哥布林 | 進入「碎石礦坑」並通關 | 200 | 礦工護腕（新裝備） |

主線 5–8（泥沼洞窟、寵物、野外精英、裂隙核心）沿用 v0.1 的構想，XP 一樣壓縮：Lv7 約 18 分鐘、Lv10 約 30 分鐘。

### 2.4 介面
- 追蹤欄放在 HP 條下方，最多 3 條任務。
- 目標在畫面外時，畫面邊緣出現方向箭頭和距離。
- 按 J 開關任務日誌；完成時跳 toast，並觸發 `reward` 觸覺事件。
- 存檔：在 `rw_save_v1` 裡新增 `quests` 與 `mode` 欄位。

---

## 3. 新戰鬥機制：翻滾與完美閃避（共識）

| 參數 | 數值 |
|---|---|
| 按鍵 | Space（目前沒有綁定） |
| 位移 | 4.0 公尺，朝移動方向；沒有移動時朝游標方向 |
| 無敵時間 | 0.4 秒 |
| 冷卻 | 1.0 秒 |
| 完美判定窗口 | Boss 攻擊判定前 0.25 → 0 秒（已預留 20–50ms 的觸覺延遲） |
| 完美閃避獎勵 | `dodge_perfect` 觸覺事件，Boss 進入 2 秒破防（受到傷害 ×2） |

設計意圖：讓受測者有動機去「感受預警震動 → 閃避 → 反擊」，這正是 Boss 戰要測的觸覺循環。

**怪物調整**：骷髏改為主動攻擊（傷害 15，前搖 0.5 秒）；魔像加霸體（不受擊退）。讓玩家在野外就學會走位。

---

## 4. 副本框架（dungeon.js）

- **入口**：地圖上的裂隙傳送門，站上去按 E 進入；未解鎖時顯示需求。
- **場景**：比照小屋室內，建在地圖外的座標，淡出傳送進出；副本內暫停野外怪物的更新。
- **房間**：進房 → 鎖門 → 清完波次 → 開門。每個房間都有檢查點。
- **評分**：依通關時間與被打中次數給 S／A／B／C。第一次通關給專屬裝備；重複通關給金幣、卷軸，並有機率掉落裂隙碎片。
- **長度**：一趟 5–8 分鐘。

---

## 5. 副本一：碎石礦坑（MVP）

| 房間 | 內容 | 測試重點 |
|---|---|---|
| 1. 入口坑道 | 哥布林 6 隻分兩波，純戰鬥 | 命中與受擊回饋（副本降噪後的基準） |
| 2. 礦車軌道 | 礦車每 4 秒沿軌道衝過，撞到扣 15 HP 並擊退；同時有骷髏 | 礦車接近時 `telegraph` 預警，強度隨距離遞增 |
| Boss 房 | 哥布林工頭 | 「預警 → 完美閃避 → 反擊」循環 |

v0.1 的「落石走廊」移到第二階段，讓 MVP 少一個房間。

### Boss 數值（共識）
`最終 HP = 基礎 HP × 玩家當下傷害倍率`（測試模式）。目標戰鬥長度 60–90 秒（以有效 DPS 約為理論值的 50% 計算）。

| Boss | 基礎 HP | 主要招式（前搖） | 傷害 | 破防 |
|---|---|---|---|---|
| **哥布林工頭**（礦坑） | ~~1800~~ **5000**（見 §9） | 揮鎬（0.6s）；**震地**（1.2s，低頻漸強，砸地後衝擊波擴散 8m）；HP 50% 時叫出 4 隻哥布林 | 揮鎬 18／震地 25 | 震地後 3.0s |
| 沼澤史萊姆王（泥沼，第二階段） | 2400 | **跳壓**（1.0s，地面陰影鎖定，落地留下泥沼）；HP 每降 1/3 就分裂；HP 30% 以下吸入（2s 低頻拉扯） | 跳壓 20 | 跳壓後 3.0s |
| 裂隙泰坦（核心，第三階段） | 3500 | **水晶刺**（0.8s，地面發光）；**脈衝波**（1.5s，要躲到掩體後） | 尖刺 30／脈衝 40 | 尖刺後 3.0s |

**v0.1 的修正**
- Boss HP 從 600／900／1500 大幅上調。原本只用基礎傷害計算，忽略了力量與武器的倍率。
- 裂隙核心砍掉「共鳴水晶記憶遊戲」（認知負擔過高），改為「方向性與極限反應」主題。
- 黑暗沼澤的下沉不再扣血，只加深阻力震動，以免受測者慌亂亂按。

---

## 6. 觸覺事件（共識，含單馬達降級）

| 事件 | 理想硬體（多馬達） | 單馬達降級：用節奏區分 |
|---|---|---|
| `telegraph` | 0.2 → 0.8 線性漸強，40Hz，長度 = 前搖時間 | 同左 |
| `shockwave` | 1.0、150Hz、120ms，之後 0.4 遞減 | 同左 |
| `dodge_perfect` | 雙側 180Hz 清脆兩連震 | 120Hz、1.0：震 30ms → 停 20ms → 震 30ms |
| `damage_front` | 正面強衝擊 | 80Hz、0.8，單次 100ms |
| `damage_side` | 單側馬達 | 100Hz、0.6，快速兩連擊 |
| `damage_back` | 下方沉悶震動 | 40Hz、0.9，單次 200ms 長拖尾 |
| `env_enter`（副本內） | 進入碎石／泥沼時提示 2 秒，之後降為 0.05 | 同左 |
| `lowhp` | HP < 25% 時每 0.8 秒兩下，0.5、30Hz | 同左 |
| `reward` | 三下遞增短脈衝 | 同左 |

受擊方向以「攻擊來源相對主角面向的角度」判定：±60° 內算正面，±60–120° 算側面，其餘算背面。

**研究工具**：ConsoleBackend 加上「錄製／匯出」功能，把觸覺事件、玩家輸入（閃避時間點）、受擊時間點存成 JSON，方便事後分析受測者的反應時間。

---

## 7. MVP 範圍（共識）

1. 模式選擇（開始畫面：測試模式／自由模式），以及測試模式的鎖定面板。
2. `quests.js`：主線 1–4、追蹤欄、方向箭頭、存檔。
3. 新 NPC 老村長、地圖上的裂隙傳送門。
4. 翻滾與完美閃避；骷髏改為主動攻擊。
5. `dungeon.js`：副本框架，加上碎石礦坑的 2 個房間和 Boss 房。
6. `boss.js`：哥布林工頭（招式排程、前搖、破防、動態 HP）。
7. 觸覺事件：`telegraph`、`shockwave`、`dodge_perfect`、`damage_*`、`env_enter`、`lowhp`、`reward`，以及錄製匯出。

**第二階段**：告示板委託、寵物跟隨、落石走廊、泥沼洞窟、野外精英、黑暗沼澤（含畫面邊緣脈衝的視覺替代）。
**第三階段**：裂隙核心、方向性彈幕、困難模式、結局。

### MVP 新美術（11 張，Gemini 生成）
特效（陰影、衝擊波）改用程式繪製，因為半透明效果無法乾淨去背；空白鍵提示改用 HTML。

| 檔名 | 比例 | 內容 |
|---|---|---|
| `npc_elder` | 3:4 | 老村長：白鬍子、木杖、斗笠、布袍，友善 |
| `prop_portal` | 3:4 | 裂隙傳送門：岩石間發光的紫色裂縫，周圍浮著水晶碎片 |
| `floor_mine` | 1:1 無縫 | 礦坑地面：夯實泥土與碎石，俯視 |
| `wall_mine` | 1:1 無縫 | 礦坑岩壁：層狀岩石，側視 |
| `prop_minecart` | 4:3 | 生鏽礦車，裝滿礦石，側視 |
| `prop_rail` | 21:9 | 一段礦車軌道：木枕木＋鐵軌，正面略俯視 |
| `prop_support` | 3:4 | 礦坑木支架：兩根柱子加一根橫樑，掛著油燈 |
| `prop_ore` | 1:1 | 牆角的礦石堆，夾帶發光藍水晶 |
| `prop_boulder` | 4:3 | 大塊落石 |
| `mobs_foreman_0` | 1:1 | 哥布林工頭（待機）：體型大、頭戴礦工安全帽（附頭燈）、扛巨大十字鎬、朝右 |
| `mobs_foreman_0_atk` | 1:1 | 同一隻哥布林工頭，十字鎬高舉過頭準備砸地 |

---

## 8. 仍待決定

- 測試模式的固定裝備組合（建議：鐵劍＋皮帽＋籐甲，讓 Boss 動態 HP 的倍率落在約 1.5）。
- 錄製資料的格式與匯出方式（下載 JSON 檔，或複製到剪貼簿）。

---

## 9. v0.3：實作與模擬結果（2026-12-09）

### 已實作（MVP）
- 模式：預設為自由模式；網址加 `?mode=test` 進入測試模式（線性流程、每級自動配點各 +1、商店不能購買、Boss HP 依傷害倍率縮放、獨立存檔）。
- 詞條：`?affix=noise|speed|blind|none` 可指定；自由模式每次進入隨機一個，並在傳送門提示上顯示。`?assist=0` 關閉盲目之霾的畫面邊緣脈衝（純觸覺受測者用）。
- 主線 1–4、老村長、追蹤欄、畫面外方向箭頭、對話框。
- 空白鍵翻滾＋完美閃避（成功時慢動作 0.35 秒、Boss 破防 2 秒）。
- 碎石礦坑 3 房：哥布林兩波 → 礦車軌道＋骷髏（盲目之霾時加 3 顆隱形地雷）→ 哥布林工頭。每房都是檢查點，結算有評級。
- 新觸覺事件：`OnTelegraph`、`OnShockwave`、`OnPerfectDodge`、`OnDodge`、`OnPlayerHurt`（含方向與單馬達節奏）、`OnLowHp`、`OnReward`、`OnEnvEnter`／`OnDungeonFloor`、`OnAffixNoise`。
- 研究紀錄：除錯面板的「匯出紀錄」會下載 JSON，內容含所有觸覺 payload、翻滾、完美閃避、受擊（方向與來源）、Boss 招式、房間進度、死亡與通關。
- 骷髏改為主動攻擊；魔像加霸體（擊退只剩 25%）。

### 用模擬調整後的數值
- 以 Lv4、力量 4、鐵劍的自動玩家模擬 Boss 戰：HP 1800 時 **14 秒**就打完。原因是玩家可以貼身連續輸出，實際有效輸出遠高於假設的 50%。
- 調整為 **HP 5000、破防傷害倍率 1.5×** 後，自動玩家約 **47 秒**打完、被擊中 13–18 次、0 死亡。真人估計約 60–90 秒，符合目標。
- 完美閃避判定：揮鎬前搖 0.6 秒中，最後 0.3 秒（0.25 秒窗口＋0.05 秒延遲寬容）都算完美，對新手友善；若太寬鬆，可調整 `config.js` 的 `DODGE.perfect`。

### 第四輪 Gemini 審閱後的優化（v0.3.1）
- 揮鎬前搖 0.6 → **0.8 秒**；完美判定窗口 0.25 → **0.2 秒**（加 0.05 秒寬容）。
- 音效：翻滾、完美閃避、震地、獎勵，以及與預警觸覺同步的低頻轟鳴（Boss 蓄力、礦車接近、地雷附近的音高各不同）。
- 首次遇到 Boss 蓄力時，畫面近乎靜止並跳出翻滾教學（每個存檔只出現一次）。
- Boss 蓄力時頭上出現紅色「！」、身體閃紅光，作為觸覺的視覺替代。
- 觸覺優先權：預警播放中，副本地面的微弱震動會暫停，避免遮蔽預警（「碎石共振」詞條是刻意的遮蔽測試，所以不暫停）。
- 工頭召喚的哥布林 4 → 2 隻，減少受擊震動蓋過預警的機會。
- 「盲目之霾」的礦車房：不放礦車、骷髏減為 2 隻，變成單純的觸覺導航（掃雷）測試。

### 試玩網址
| 用途 | 網址 |
|---|---|
| 一般遊玩（自由模式） | https://wwang17-crypto.github.io/UX_Testing_Game/ |
| 研究：無詞條（對照組） | https://wwang17-crypto.github.io/UX_Testing_Game/?mode=test&affix=none |
| 研究：碎石共振（遮蔽測試） | …?mode=test&affix=noise |
| 研究：狂暴過載（反應極限） | …?mode=test&affix=speed |
| 研究：盲目之霾（觸覺導航） | …?mode=test&affix=blind |
| 盲目之霾、關閉視覺輔助 | …?mode=test&affix=blind&assist=0 |

測試結束後，在除錯面板（F1）按「匯出紀錄」下載 JSON。

## 10. 熱門遊戲借鏡 → 第二階段候選（研究結果，與 Gemini 討論後排序）

| 順序 | 借鏡 | 在本作的做法 |
|---|---|---|
| 1 | Hades 房間三選一祝福 | 每清完一房從 3 個祝福選 1 個（翻滾無敵延長、完美閃避回血……），不需要新美術 |
| 2 | 薩爾達神廟＋Astro Bot：觸覺試煉 | 地圖上 5–8 個 1–2 分鐘的小房間，每間只測一種觸覺（實驗室型）；副本詞條則是實戰型，兩者互補 |
| 3 | Diablo IV 血染徽記：難度鑰匙 | 用裂隙碎片打造指定詞條的鑰匙，挑戰強化工頭 |
| 4 | Stardew 骷髏洞穴：無盡礦坑 | 隨機樓層，每 5 層選擇撤退或繼續，越深越好拿 |
| 5 | Diablo IV 地獄浪潮：裂隙潮汐 | 野外每 10 分鐘一區變成限時事件區 |
| 6 | 原神 4.1：彈性每日目標 | 任何活動都累積冒險點數 |
| 7 | Astro Bot 企鵝快艇：礦車騎乘關 | 騎礦車沿軌道閃避障礙，測速度與慣性觸覺 |

## 11. 裝備欄與寶物（v0.4，2026-12-09）

- **裝備欄（按 I 或左上「裝備」）**：左邊是 6 個欄位（武器欄最大）和角色預覽，點欄位可以卸下；右邊分成「武器／防具／寶物圖鑑」三頁，可以直接換裝，並顯示和目前裝備相比的數值增減（▲▼）。
- **8 件寶物**：商店買不到，只能用找的；圖示由 Gemini 繪製。

| 寶物 | 部位 | 數值／特效 | 取得方式 |
|---|---|---|---|
| 工頭的破岩鎬 | 武器 | 武術 +50、防禦 +5 | 哥布林工頭首次通關 |
| 裂隙晶刃 | 武器 | 武術 +80、身法 +6、吉運 +6 | 工頭 S 評級（或每次通關 1/4 機率） |
| 礦工頭燈盔 | 頭戴 | 防禦 +8、吉運 +6 | 礦坑入口房的寶箱 |
| 史萊姆凝膠甲 | 身穿 | 防禦 +12、靈力 +15 | 西邊沼澤的寶箱 |
| 疾風披風 | 披掛 | 身法 +10，**翻滾冷卻 -30%** | 東邊碎石原的寶箱 |
| 骸骨戰靴 | 腳穿 | 身法 +6、防禦 +5 | 骷髏稀有掉落（5%，吉運會提高） |
| 殘影之心 | 佩戴 | 靈力 +10，**完美閃避回 15 HP** | 礦車軌道房的寶箱 |
| 金蘋果墜飾 | 佩戴 | 吉運 +20 | 村莊東邊的寶箱 |

- **寶箱**：野外寶箱上方有金色光柱，從遠處就看得到；打開會觸發 OnReward 觸覺、音效和寶物卡片。
  - 野外寶箱只能開一次，會存檔。
  - 礦坑的寶箱每次都會出現：第一次開到寶物，之後改成金幣和繃帶。
  - 已經擁有的寶物再拿到時，換成 60 金幣。
- **測試模式**：仍然可以收集寶物，但不能換裝，以維持受測條件一致。
- **研究紀錄**：新增 `treasure`、`chest` 事件。

## 12. v0.5：探索與故事（2026-12-09）

依據兩份研究報告（開放世界、完整故事）和 Gemini 第 5–6 輪討論，先補「通關前」的探索與故事，無盡裂隙和祝福三選一延後。

### 低語精靈（借鏡 BotW 克洛格、Astro 觸覺探索）
- 野外藏了 36 個精靈，位置用固定種子產生：離村莊和裂隙有一段距離、不在障礙物裡、彼此至少相隔 24 m。
- 冷熱提示：最近的精靈在 22 m 內時會發出脈衝。距離越近，間隔從 1.3 秒縮短到 0.15 秒，強度從 0.15 升到 0.65、頻率從 160 升到 280 Hz（`OnSpiritPulse`，走 telegraph 通道）。
- 精靈只在最後 5 m 才看得到，碰到就收集。每隻給 10 金幣和 8 XP；第 6、12、24、36 隻有里程碑獎勵，並觸發老村長的劇情台詞。
- **研究變數** `?hint=both|haptic|visual|none`（預設 both）：visual 是畫面下方的 ✧ 閃光。紀錄包含 `spirit_detect`（進入範圍）和 `spirit_found`（含搜尋秒數）。

### 故事
- **寶物傳說**：8 件寶物各有一段傳說文字，顯示在寶物圖鑑，拼起來是一條伏筆：40 年前裂隙吞掉舊村，老村長的妹妹米菈被留在裡面。
- **死後回村（借鏡 Hades）**：倒下後老村長會說一句話，依死因（9 類）和死亡次數（第 1、5、10、25 次有專屬台詞）變化。在副本裡倒下時，說話的是「裂隙中的聲音」。
- **工頭的轉折（借鏡 Undertale）**：
  - Boss 戰中，HP 75%、50%、30% 時工頭會說話，不會暫停遊戲。
  - HP 剩 10% 時工頭投降，不再攻擊。玩家可以按 E 饒恕他，或再打一下擊倒他。兩條路線的獎勵相同。
  - 第一次的選擇會存檔，並決定老村長的結尾台詞：饒恕時，老村長會說出妹妹的名字。
- 對話框可以點擊或按 Esc 跳過。

### 數值
- 商店每個部位的前 3 階一開始就能買，第 4 階起依序在 Lv 5、7、9……17 解鎖；已經買到的裝備不受影響。
- 寶物數值調高到「通常取得時，同等級商店裝備的約 1.3 倍」（例如裂隙晶刃攻擊 80 → 100）。

### 下一版候選
1. ~~裂隙心跳石＋節奏謎題（第二章開頭）~~ → 見第 13 節
2. 釣魚
3. 無盡裂隙＋祝福三選一

## 13. v0.6：心跳石與揮劍打擊感（2026-12-09）

### 任務 5「裂隙的心跳」（第二章開頭）
- 通關礦坑（任務 4）後，老村長在結尾台詞之後交代任務 5：荒原上的三塊心跳石醒了。任務 4 之前石頭是冷的，按 E 只會顯示提示。
- 玩法：在石頭旁按 E，角色會定住。石頭先播放一段節奏（聆聽），玩家再用左鍵或空白鍵把節奏敲回去（回應）。Esc 放手；被怪物打到也會自動放手。
- 每塊石頭 3 輪，越後面越長。三塊石頭的風格不同：平穩（撲通、撲通）、切分、漸快。
- 判定看「相鄰兩拍的間隔」，所以第一下什麼時候敲都可以。每個間隔的誤差要在 max(80 ms, 間隔的 30%) 以內；拍數不對也算失敗。失敗會重播一次。
- 獎勵：每塊石頭 60 金幣、60 XP，以及一句米菈的聲音（`mira_voice`）。三塊都完成時：200 金幣、220 XP，加上寶物 t9「米菈的心跳」（飾品，完美閃避判定時間 +40%）和老村長的第二章引子台詞。
- **研究變數**沿用 `?hint=`：
  | hint | 震動 | 石頭閃光與節拍點 | 聲音 |
  |---|---|---|---|
  | both（預設） | ✓ | ✓ | ✓ |
  | haptic | ✓ | | |
  | visual | | ✓ | |
  | none | | | ✓ |
- **觸覺事件**：`OnRhythmBeat`（impact 通道，0.85／60 Hz／90 ms）和 `OnRhythmTap`（玩家自己敲擊的確認，0.3／200 Hz／25 ms，只在有震動的模式送出）。
- **研究紀錄**：`rhythm_start`、`rhythm_attempt`（節奏、實際敲擊時間、每個間隔的誤差、平均誤差、是否通過）、`rhythm_solved`、`rhythm_quit`。
- 節奏用真實時間計時，完美閃避的慢動作和打擊停頓不會影響它。

### 揮劍動作與打擊感
- **三張 Gemini 姿勢圖**：蓄力、橫斬、下劈。每一段連擊都是「蓄力 → 出劍」，第三段改成下劈。
- **前衝**：出劍前角色往前踏一步，普通 0.45 m、終結技 0.8 m。
- **劍光**：順著揮劍方向畫出來，外緣多一道亮邊。順便修正一個舊 bug：橫斬的劍光原本畫在角色背後。
- **命中回饋**：
  - 星形閃光，終結技或擊殺時更大。
  - 傷害數字飄出；終結技是黃色大字。
  - 敵人被打到會壓扁再彈回。
  - 鏡頭震動：普通 0.14，終結技 0.28。
- **打擊停頓（hit-stop）**：普通 0.06 秒、終結技 0.11 秒，擊殺再加 0.04 秒。
- **音效**：在原本清脆的劍聲之外，加一層低頻「咚」；終結技和擊殺更重。
- **觸覺**：
  - 普通命中維持原本的 1.0／150 Hz／80 ms，方便和舊資料比較。
  - 終結技是 1.0／110 Hz／120 ms。
  - 擊殺多一段節奏 `[持續時間, 30, 60]`。
  - `OnSwordHit` 新增 `stage`、`kill` 欄位。

## 14. v0.7：釣魚（2026-12-10）

- **哪裡能釣：** 站在任何池塘（地圖上的 slow 區）岸邊 4.5 m 內，會出現「拋竿」提示。浮標會優先拋向游標方向的水面。
- **流程：**
  1. 拋竿後等 2–6 秒。
  2. 先有 0–3 次「輕咬」：浮標抖一下、弱震動。這時提竿會把魚嚇跑。
  3. 接著是「上鉤」：浮標沉下去、水花、強震動。要在時限內提竿，太慢魚就跑掉。
  4. 提竿成功後進入收線，魚會持續拉扯，收線結束就釣到。
- **操作方式依輸入模式不同：**
  | 模式 | 拋竿／收回 | 提竿 | 收線 | 觸覺 |
  |---|---|---|---|---|
  | 一般滑鼠（UX test 未勾） | E／右鍵 | 左鍵／空白鍵 | 自動 | 只記錄、不送出 |
  | UX test · Immersion | 後側鍵 | 前側鍵 | 自動 | 送到滑鼠：輕咬、上鉤、拉扯、釣到 |
  | UX test · Click | 後側鍵 | **壓住主按鍵（ADC）＋按前側鍵** | 主按鍵要一直壓著，放開就斷線 | 不送 |
  - Click 模式只按前側鍵、沒壓主按鍵時，不會提竿，畫面會提示先壓住主按鍵。
- **魚種：**
  | 魚 | 機率 | 上鉤時限 | 收線 |
  |---|---|---|---|
  | 荒原小鰷 | 50% | 1.0 s | 0.7 s |
  | 泥鯉 | 30% | 0.9 s | 1.1 s |
  | 晶鱒 | 13% | 0.8 s | 1.5 s |
  | 裂隙鰻 | 6% | 0.7 s | 2.0 s |
  | 米菈的錦鯉 | 1% | 0.6 s | 2.6 s |
  - 越稀有的魚，上鉤時限越短、收線越久。
  - Click 模式的上鉤時限是上表的 1.5 倍（1.5 → 0.9 s），因為要先壓住主按鍵再按側鍵。`fish_bite` 紀錄的 `window` 是實際時限。
  - 每種魚有金幣、XP 和尺寸紀錄。裝備欄上方顯示 🐟 已釣到的種類數。
  - 第一次釣到米菈的錦鯉時，老村長會說一段劇情。
- **觸覺事件：**
  - `OnFishNibble`：telegraph 通道，0.5／120 Hz／80 ms（v0.8.1 加強，原本 0.25／140 Hz／40 ms 實機感覺不到）。
  - `OnFishBite`：telegraph 通道，1.0／60 Hz／300 ms，節奏 [100, 50, 150]。
  - `OnFishTug`：impact 通道，強度 0.35–0.75／90 Hz／80 ms，每 0.18–0.38 秒一次。
- 提示管道一樣跟著 `?hint=` 走：haptic 模式沒有浮標動作和水聲，visual 模式沒有震動和聲音，none 模式只有聲音。
- **研究紀錄：**
  - `fish_cast`、`fish_nibble`：拋竿和每次輕咬。
  - `fish_bite`：上鉤，含魚種和時限。
  - `fish_hook`：提竿結果。`result` 是下列其中之一：hooked（含反應時間 `rt` ms）、early、late、no_adc、snap、hurt、reel_in、quit。
  - `fish_caught`：釣到的魚。
  - 每筆都帶 `mode`（mouse / immersion / click），方便比較兩種模式。
- `hwbridge.js` 只改兩處：新增 `RW.hw.adcHeld()`，以及釣魚時前側鍵改走 `RW.fishing.action()`。

## 15. v0.8 釣魚場（獨立房間）
- **位置：** 西邊池塘南岸的釣魚小屋（C.FISHERY，約 -42, 6）。站在門口按 E／右鍵（UX test：後側鍵）進入。房間蓋在地圖外（2400, 2000），和小屋、礦坑一樣淡入淡出傳送。
- **釣魚只能在釣魚場裡進行**，野外池塘不再能拋竿。
- **房間內容：**
  - 木棧板地板、原木牆、中央水池（20 × 8 m），一條棧橋伸進池中。岸邊和棧橋盡頭都能拋竿；水池本身走不進去。
  - 老漁夫：第一次進來會打招呼；之後按 E 對話，輪流給提示（依目前操作模式給 mouse／immersion／click 的提竿說明）、稀有魚提示、漁獲榜說明。
  - 後牆的漁獲榜：5 格，沒釣到是剪影和 ???，釣到顯示魚名和最大尺寸。
  - 走到前方門墊離開，回到小屋門口。F9 回家卷軸在裡面也能用。
- **漁夫裝：** 進入釣魚場時角色換成漁夫裝（草帽、釣魚背心、黃色雨靴、魚簍，Gemini 生成 hero_angler／hero_angler_fish）。離開、回家或死亡重置時換回原本的裝備。
- **釣魚場內不能戰鬥：** 左鍵、前側鍵、ADC 大絕都不會揮劍（釣魚時前側鍵照樣提竿）。翻滾仍可用。
- **紀錄：** 新增 `fishery_enter`、`fishery_leave`。

## 16. v0.9 日夜、尺寸、釣魚場搬家
- **釣魚場搬到重生廣場左邊**（C.FISHERY -15, -2），出生就看得到。
- **日夜循環（src/daynight.js）：**
  - 一天 = 8 分鐘（遊戲 1 小時 = 20 秒），從 08:00 開始。畫面上方中間顯示時鐘（☀️／🌙）。
  - 17:00–19:30 黃昏變暗、偏橘；04:30–07:00 天亮。夜晚光線、霧變暗變藍，主角的燈籠會稍微變亮。只影響野外，小屋、釣魚場、礦坑不受影響。
  - **夜晚（19:00–05:00）野外骷髏攻擊力 ×1.5**（15 → 23），身上泛紅光，時鐘旁顯示「💀 攻擊 ×1.5」。天黑、天亮各跳一次提示。礦坑裡的骷髏不受影響。
  - 紀錄：`day_night { night, hour }`。測試用：網址加 `?hour=21` 可以直接從晚上開始。
- **人物和怪物放大 1.5 倍：**
  - 主角（所有姿勢、漁夫裝）、村長、老漁夫 ×1.5；商人攤位 3.1 → 4.0 m。
  - 怪物 MOB_SCALE 0.5 → 0.75：碰撞半徑一起放大，怪物近戰距離也 ×1.5，不會貼進主角身體才打。
  - Boss 高度 3.4 → 5.1 m、半徑 1.2 → 1.8、揮擊距離 2.8 → 4.2。
  - 劍的距離 3.4 → 4.0，劍光放大 1.2 倍、位置提高。

## 17. Archery range and saved time (v1.0)
- **Saved time of day**: the in-game hour is part of the save (`dn`), written every 15 s and when the page closes. `?hour=` still overrides it.
- **Archery range** (`src/archery.js`): a hall just right of the spawn plaza (`C.ARCHERY` 15, -2). E at the door enters a separate room (2800, 2000).
  - Layout: a wooden shooting platform behind a rail on the left, three straw targets on the right (near ×1, mid ×1.5, far ×2), and an archery master NPC with tips per input mode. The hero holds a bow; no sword or combat.
  - Aim: the cursor puts a white ring on a target. The ring sways, and its size is the random spread.
  - Rounds: 10 arrows per round. Rings score 10/8/6/4/2 × the target multiplier. A round pays gold = score/5 and XP = score/3. The best score is saved (`ar`).
  - Input by mode:
    - **mouse**: left click shoots.
    - **immersion**: the front side button shoots. On a target strike, `OnArrowHit` is sent. A bullseye is 1.0 / 70 Hz / 220 ms with pattern [70, 30, 120], a thunk then the quiver. Outer rings get weaker and shorter, with pattern [60, 25, 35]. A miss sends no vibration.
    - **click**: no haptics. Holding the main buttons (ADC) is aiming. The view zooms in like a scope (up to 2.5×, about the spot the cursor was on when aiming began, with a vignette), so mouse movement is 2.5× finer. Sway 0.032 → 0.002 rad and spread 0.026 → 0.003 rad over 1 s. The ring turns from orange to yellow to green. The front side button shoots. Shooting without aiming is wild.
  - Normal (mouse / immersion) sway is 0.016 rad and spread 0.010 rad.
  - Logs: `archery_enter/leave`, `arrow_shot {mode, aimed, aimMs, target, dist}`, `arrow_hit {mode, target, ring, pts, err}`, `arrow_round {score, hits, best}`.

## 18. 3D village buildings (v1.2: cozy-medieval diorama style)
- `src/house3d.js` builds the cottage, the fishing hut and the archery hall as real 3D models in a hand-painted cozy-medieval style (Gemini batch `village`):
  - A stone footing (`wall_v_stone`). Walls are plaster, blue-grey planks or red-brown planks (`wall_v_*`).
  - Corner posts and beams. The cottage also gets half-timbering: a mid beam, braces and studs.
  - 3D windows with frames, mullions, open shutters and flower planters. The glass glows warm at night (`RW.house3d.update`, called from daynight.js).
  - A plank door with a frame, a stone step and a small tiled awning.
  - A thick roof built from overlapping rows of tile slabs, with barge boards, an eave fascia and a round ridge. Roofs are terracotta (cottage), slate (fishing hut) or wooden shingle (archery hall).
  - The cottage has a stone chimney with drifting smoke.
  - The fishing hut and archery hall have a hanging round sign (a fish or a target).
- Painted props stand around the houses: barrel, crates, sacks, lantern post, woodpile, fish-net rack, target stand.
- The ridge runs left-right, so the fixed camera sees the front wall and the front roof slope.
- Sizes:
  - Cottage: 9.4 × 4.2 m, walls 4.2 m on a 0.6 m footing.
  - Fishing hut and archery hall: 7.6 × 3.8 m, walls 3.5 m.
  - Door spots are unchanged.

### v1.3 painted buildings
The cottage, fishing lodge and archery hall are now whole buildings painted by Gemini from the reference image (house_v_cottage / house_v_fishing / house_v_archery, batch `vhouse`), shown as one big billboard each via `RW.house3d.painted`. Colliders reach the billboard so nobody walks behind it; door triggers follow the painted doors. The box-built house3d version stays as the fallback.

### v1.4 grounded buildings and painted ground
The painted buildings were redrawn without their own grass patch (reference: tools/refs/house_v13_*.jpg, not in git) so their foundations stand on the terrain. `RW.house3d.decal` lays a painted tileable texture on the terrain with a soft ragged edge and an optional contact shadow: a dirt patch with shadow under each building, and a painted cobblestone plaza (floor_v_cobble) replacing the pixel brick plaza (art.js draws dirt there when the painted texture exists). Colliders stop players just in front of each billboard.

### v1.5 painted grass and fences, F2 mode switch
The terrain shader blends painted tiles over the pixel ground using a splat map from art.js (grass r, dirt g, noise b for two-scale grass mixing): floor_v_grass everywhere it was grass, floor_v_dirt on paths and the ring around the plaza, which now ends just past the fence (grass beyond). Sand, water and rim rock stay pixel. fence_wood and tuft_0/1 were redrawn in the reference style. With UX test ticked, F2 flips the bridge mode between click and immersion (through its own dropdown, so the bridge does its usual mode change; logged as ux_mode) with a toast.

### v1.6 painted trees, bushes, rocks
tree_green/autumn/teal, bush_green/autumn/teal and rock_0/1 were redrawn in the reference style (batch `vnature`, same names so terrain.js scatters them as before). The stone variants (unused on the overworld) and the crystal kept their old art.
