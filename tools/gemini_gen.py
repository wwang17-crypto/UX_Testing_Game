"""Generate the missing game art with the Gemini API and save it into assets/.
Every request sends hero_hunter.png + pets_cat.jfif as the style reference, one image per asset.
Existing files are skipped, so it can be stopped and resumed.

Key:    put your Gemini API key in ~/.config/gemini/api_key  (or set GEMINI_API_KEY)
Usage:  python3 tools/gemini_gen.py --list                 show the batches and what is still missing
        python3 tools/gemini_gen.py pets                   generate one batch
        python3 tools/gemini_gen.py crops_wheat_0 icon_w1  generate specific assets
        python3 tools/gemini_gen.py all                    everything still missing
Options: --model NAME   force a model (default: the newest image model the key can use)
         --redo         regenerate even if the file already exists
Then run tools/build_assets.py so the game picks the new art up."""
import base64, json, os, pathlib, sys, time, urllib.request, urllib.error

ROOT = pathlib.Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'assets'
API = 'https://generativelanguage.googleapis.com/v1beta'
REFS = ['hero_hunter.png', 'pets_cat.jfif']

STYLE = ('Use the attached images as the exact style reference; they are sprites from the same game. '
         'Chibi anime pixel-art, crisp 1-2px dark brown outline, flat cel shading with 3-4 tone ramps, '
         'hard-edged pixel clusters (no soft airbrush, no painterly gradients), warm saturated palette, '
         'light from the top-left, 3/4 view. ')
SPRITE = (' ONE object only, centered with a small margin. Background: perfectly flat solid #00FF00 green, '
          'no gradient, no ground shadow, no text, no watermark, no border. Do not use any green close to #00FF00 inside the object.')
TILE = (' This is a seamless tileable top-down texture that fills the whole square image edge to edge; '
        'the left/right and top/bottom edges must wrap perfectly. No objects, no border, no text, no green screen.')
SOIL = ' The plant stands on a small mound of tilled brown soil at the bottom; keep the soil mound the same size in every crop image.'
ICON = (' Inventory icon: a single item centered, front view (weapons slightly diagonal), bold readable silhouette even at 64px. '
        'Ancient Chinese wuxia fantasy item. ')

def tier(i, n):  # cheap items plain, expensive items ornate
    f = (i - 1) / max(1, n - 1)
    if f < 0.34: return 'Low tier: plain wood, cloth or iron, simple.'
    if f < 0.67: return 'Mid tier: bronze, silk or jade, some decoration.'
    return 'High tier: ornate, gold trim, glowing gems, dragon or phoenix engravings, soft magical glow.'

JOBS = {}  # name -> (batch, prompt, aspect ratio)
def add(batch, name, prompt, ar='1:1'): JOBS[name] = (batch, prompt, ar)

# 1 pets
add('pets', 'pets_hedgehog', 'A cute chibi hedgehog pet facing right, big head, blush cheeks, a small pink flower on top of its spines.' + SPRITE, '5:4')

# 2 crops
stages = {'wheat': ['seeds just planted in the soil', 'a tiny green sprout', 'green grass-like blades', 'tall stalks with green ears', 'ripe golden wheat ears'],
          'carrot': ['seeds just planted in the soil', 'a tiny green sprout', 'a small leafy tuft', 'a bushy leafy top', 'a ripe carrot with its orange top showing above the soil'],
          'corn': ['seeds just planted in the soil', 'a tiny green sprout', 'a young corn stalk', 'a tall corn stalk with a tassel', 'a ripe corn plant with yellow cobs']}
EMPTY = ('A freshly planted farm plot: ONLY a small mound of tilled brown soil with a few tiny seeds and a small dimple on top. '
         'NO plant, NO sprout, NO leaves, NO stalk, nothing growing yet.')
for crop, ss in stages.items():
    for i, s in enumerate(ss):
        add('crops', 'crops_%s_%d' % (crop, i), (EMPTY if i == 0 else '%s plant, growth stage %d of 5: %s.' % (crop.capitalize(), i + 1, s)) + SOIL + SPRITE, '4:5')
for name, desc in [('cabbage', 'a ripe round green cabbage'), ('tomato', 'a ripe tomato plant tied to a wooden stake with several red tomatoes'),
                   ('strawberry', 'a ripe strawberry plant with white flowers and red strawberries'), ('melon', 'a ripe striped watermelon on its vine with leaves')]:
    add('crops', 'crops_' + name, desc.capitalize() + '.' + SOIL + SPRITE, '4:5')
add('crops', 'crops_apple', 'A small apple tree with red apples, taller than a crop plant.' + SOIL + SPRITE, '4:5')

# 3 props / indoor decor
for c in ['white', 'pink', 'lavender', 'yellow']:
    add('props', 'prop_bush_' + c, 'A round flowering garden bush covered in %s flowers. Same round shape for every color variant.' % c + SPRITE, '5:4')
for n, d, ar in [('window', 'a cozy cottage window with a wooden frame, open shutters and a flower box below, front view', '1:1'),
                 ('painting', 'a small framed landscape painting, front view', '5:4'), ('clock', 'a wooden pendulum wall clock, front view', '2:3'),
                 ('plant', 'a leafy houseplant in a terracotta pot', '3:4'), ('lamp', 'a warm glowing oil lantern on a small wooden stand', '2:3'),
                 ('hay', 'a small square hay bale', '5:4'), ('barrel', 'a wooden barrel with iron hoops', '3:4'), ('crate', 'a wooden storage crate', '1:1'),
                 ('trough', 'a long wooden water trough filled with water', '16:9'), ('basket', 'a woven basket with a tiny cute bunny peeking out', '5:4'),
                 ('fence', 'one section of wooden picket fence, front view, about 2.5 times wider than tall', '21:9'), ('cattail', 'a clump of cattail reeds', '3:4')]:
    add('props', 'decor_' + n, d[0].upper() + d[1:] + '.' + SPRITE, ar)

# 4 icons
GEAR = {'w': ('weapon (sword)', ['wooden training sword', 'iron sword', 'long sword', 'azure-edged jian sword', 'black-iron heavy sword', 'Longquan sword',
                                 'seven-star sword with seven glowing dots on the blade', 'coiled-dragon sword', 'taiji sword with a yin-yang guard', 'flawless white jade-light sword']),
        'h': ('headwear', ['cloth headband', 'leather cap', 'silver hairpin', 'Taoist priest hat', 'phoenix feather hair ornament', 'purple-gold crown',
                           'celestial silk ribbon headband', 'soaring warrior crown']),
        'b': ('body armor / robe', ['plain cloth robe', 'rattan armor', 'iron chainmail shirt', 'black night-stalker suit', 'bronze armor', 'Taoist priest robe',
                                    'refined steel battle armor', 'gold-thread robe', 'celestial silkworm robe', 'azure dragon armor']),
        'c': ('cape / shoulder piece', ['simple cape', 'shoulder guards', 'samurai cape', 'iridescent feather mantle', 'chest protector mirror', 'Buddhist kasaya',
                                        'tiger-stripe cape', 'dragon-pattern cape', 'holy spirit cape']),
        'f': ('footwear', ['straw sandals', 'cloth boots', 'iron greaves shoes', 'deerskin boots', 'swift wind boots', 'tiger-skin boots', 'dragon-scale boots',
                           'cloud-stepping boots', 'phantom boots']),
        'a': ('accessory', ['fragrant sachet', 'bamboo flute', 'leather wrist guard', 'prayer beads', 'jade bracelet', 'bagua mirror', 'universe mirror',
                            'leopard-fang bracelet', 'longevity gourd', 'golden vajra pearl'])}
for slot, (kind, items) in GEAR.items():
    for i, it in enumerate(items, 1):
        add('icons', 'icon_%s%d' % (slot, i), ICON + '%s: %s. %s' % (kind.capitalize(), it, tier(i, len(items))) + SPRITE)
for i, it in enumerate(['candied fruit in a small paper wrap', 'a jar of golden wound ointment', 'a ginseng root', 'a snow lotus seed pod', 'a glowing red revival pill in an open box'], 1):
    add('icons', 'icon_u%d' % i, ICON + 'Healing item: %s.' % it + SPRITE)
add('icons', 'icon_home', ICON + 'A rolled magic scroll with a blue wax seal stamped with a little house symbol (teleport home scroll).' + SPRITE)
add('icons', 'icon_blink', ICON + 'A rolled magic scroll with a purple wax seal stamped with a lightning symbol (blink teleport scroll).' + SPRITE)
add('icons', 'icon_coin', ICON + 'A round shiny gold coin, front view, ancient Chinese style with a square hole in the middle.' + SPRITE)
for n, d in [('wheat', 'a tied bundle of golden wheat'), ('carrot', 'a carrot with leaves'), ('corn', 'an ear of corn with husk'), ('cabbage', 'a green cabbage'),
             ('tomato', 'a red tomato'), ('strawberry', 'a red strawberry'), ('melon', 'half a watermelon'), ('apple', 'a red apple with a leaf')]:
    add('icons', 'icon_' + n, ICON + 'Harvested crop: %s.' % d + SPRITE)

# 5 terrain
for n, d in [('grass', 'lush green grass'), ('flowers', 'green grass dotted with small colorful flowers'), ('path', 'packed brown dirt path'),
             ('cobble', 'rounded cobblestones'), ('sand', 'fine warm sand'), ('mud', 'dark wet sticky mud with puddles, clearly different from dirt'),
             ('gravel', 'coarse grey gravel and pebbles, clearly bumpy'), ('water', 'shallow clear water with small ripples')]:
    add('terrain', 'ground_' + n, 'Ground texture: %s.' % d + TILE)
add('terrain', 'cliff_rock', 'Rock cliff wall texture seen from the side: layered brown-grey stone.' + TILE)
for v, d in [('green', 'green leaves'), ('autumn', 'orange and red autumn leaves'), ('teal', 'teal crystal-tinted leaves'), ('stone', 'grey petrified stone leaves and trunk')]:
    add('terrain', 'tree_' + v, 'A round fantasy tree with %s. Same tree shape for every variant.' % d + SPRITE, '4:5')
    add('terrain', 'bush_' + v, 'A round low bush with %s. Same bush shape for every variant.' % d + SPRITE, '5:4')
add('terrain', 'rock_0', 'A mossy boulder.' + SPRITE, '3:2')
add('terrain', 'rock_1', 'A small cluster of rocks.' + SPRITE, '3:2')
add('terrain', 'tuft_0', 'A small tuft of grass.' + SPRITE, '5:4')
add('terrain', 'tuft_1', 'A small tuft of grass with tiny flowers.' + SPRITE, '5:4')
add('terrain', 'fence_wood', 'One section of rustic log fence, front view, wider than tall.' + SPRITE, '21:9')
add('terrain', 'crystal', 'A tall glowing cyan rift crystal growing out of a rock.' + SPRITE, '2:3')

# 6 optional poses
add('poses', 'hero_attack', 'The SAME boy as the first attached image (identical hair, outfit, red cape and colors), mid sword swing forward, facing right.' + SPRITE, '1:1')
add('poses', 'hero_dead', 'The SAME boy as the first attached image (identical outfit and colors), lying knocked out on his back, eyes drawn as X, facing right.' + SPRITE, '3:2')

# 7 dungeon MVP (DESIGN_DUNGEON_QUEST.md section 7)
BATCH_STYLE = {}  # batch -> (style text, [reference image paths]) replacing STYLE and REFS for that batch
EXTRA_REFS = {}  # name -> more reference images from assets/ (e.g. the idle pose for an attack pose)
add('dungeon', 'npc_elder', 'A friendly old village chief: long white beard, wooden walking staff, straw hat, simple cloth robe, facing right.' + SPRITE, '3:4')
add('dungeon', 'prop_portal', 'A rift portal: a glowing purple tear in space standing between jagged rocks, small crystal shards floating around it.' + SPRITE, '3:4')
add('dungeon', 'floor_mine', 'Mine floor texture: packed dirt with scattered gravel and small stones, top-down.' + TILE)
add('dungeon', 'wall_mine', 'Mine cave wall texture: layered brown-grey rock strata seen from the side.' + TILE)
add('dungeon', 'prop_minecart', 'A rusty iron mine cart full of ore, side view, on small wheels.' + SPRITE, '4:3')
add('dungeon', 'prop_rail', 'One straight section of mine cart rail track: wooden sleepers with two iron rails, front view slightly from above, much wider than tall.' + SPRITE, '21:9')
add('dungeon', 'prop_support', 'A mine tunnel wooden support frame: two upright posts and one cross beam, a small oil lantern hanging from the beam, front view.' + SPRITE, '3:4')
add('dungeon', 'prop_ore', 'A pile of ore rocks with a few glowing blue crystals sticking out.' + SPRITE, '1:1')
add('dungeon', 'prop_boulder', 'A large jagged grey boulder.' + SPRITE, '4:3')
add('dungeon', 'mobs_foreman_0', 'A big goblin boss, the mine foreman: muscular green goblin wearing a miner hard hat with a head lamp, carrying a huge pickaxe on his shoulder, menacing grin, facing right, standing idle. Same goblin style as a game goblin enemy but larger and tougher.' + SPRITE, '1:1')
add('dungeon', 'mobs_foreman_0_atk', 'A big muscular green goblin boss, the mine foreman: yellow miner hard hat with a head lamp, iron shoulder pads, leather harness, ragged brown loincloth, in a DRAMATICALLY different attack pose: both arms stretched fully straight UP, the huge pickaxe held high ABOVE his head with the pick head pointing up at the sky, body leaning back, mouth wide open roaring, wide stance, about to smash the ground. The pose must be clearly different from the idle pose at a glance, facing right.' + SPRITE, '1:1')
# 8 treasures (unique gear found in chests and dropped by monsters) and the chest itself
TREASURE = ' LEGENDARY unique treasure: ornate, a soft magical glow and a few small sparkles around it, clearly more special than shop gear.'
for n, d in [('t1', 'Weapon: the goblin foreman\'s huge rock-breaking pickaxe, iron head with glowing orange cracks, wrapped leather handle'),
             ('t2', 'Weapon: a sword whose blade is a single purple-cyan rift crystal, golden guard'),
             ('t3', 'Helmet: a dented yellow miner hard hat with a glowing blue crystal head lamp'),
             ('t4', 'Armour: a chest plate made of translucent blue slime jelly with a glowing core'),
             ('t5', 'Cloak: a flowing pale green wind cloak with swirling wind patterns and feathers'),
             ('t6', 'Boots: bone-plated war boots made from skeleton bones, purple ghost flames at the heels'),
             ('t7', 'Amulet: a heart-shaped red gem amulet on a gold chain, with an afterimage glow'),
             ('t8', 'Amulet: a small golden apple pendant on a chain, shining')]:
    add('treasure', 'icon_' + n, ICON + d + '.' + TREASURE + SPRITE)
add('treasure', 'prop_chest', 'A closed wooden treasure chest with gold metal corners and a lock, 3/4 view.' + SPRITE, '4:3')
add('treasure', 'prop_chest_open', 'The SAME wooden treasure chest, lid wide open, golden light glowing out of it, 3/4 view.' + SPRITE, '4:3')
EXTRA_REFS['prop_chest_open'] = ['prop_chest']
# 9 sword swing frames + chapter 2 heartbeat stones
POSE = (' The SAME boy as the first attached image: identical face, brown hair, silver armour, blue tunic, red cape, brown boots, same sword and colors, '
        'same pixel size and proportions, FULL BODY with both feet visible at the bottom, facing right. ')
add('swing', 'hero_swing_wind', POSE + 'Anticipation pose just before a sword slash: torso twisted back, the sword pulled far back behind him over his left shoulder with both hands, knees bent, weight on the back foot.' + SPRITE, '1:1')
add('swing', 'hero_swing_slash', POSE + 'Mid horizontal sword slash: lunging forward on the front foot, sword arm fully extended to the right, the blade held straight out horizontally pointing right, cape flying out behind. NO grass or ground under his feet, NO slash trail or motion effect, only the character.' + SPRITE, '1:1')
add('swing', 'hero_swing_slam', POSE + 'Finished overhead chop: both hands on the hilt, the sword just brought down hard in front of him so the blade points diagonally down to the right with its tip near the ground, deep knee bend, cape flaring up.' + SPRITE, '1:1')
add('swing', 'prop_heartstone', 'An ancient standing stone monolith carved with spiral runes, a glowing crimson heart-shaped crystal embedded in its centre, thin purple rift light leaking from cracks, moss at the base.' + SPRITE, '2:3')
add('swing', 'icon_t9', ICON + 'Amulet: a small pulsing crimson crystal heart held in a cage of ancient carved stone fragments, hanging on a braided cord.' + TREASURE + SPRITE)
EXTRA_REFS['mobs_foreman_0'] = ['mobs_goblin_0.jfif']
EXTRA_REFS['mobs_foreman_0_atk'] = ['mobs_goblin_0.jfif']  # the idle image as reference made Gemini copy its pose


# 10 fishing
add('fishing', 'hero_fish', POSE + 'Standing on the shore fishing: holding a long bamboo fishing rod with both hands, the rod pointing up and forward to the right at about 45 degrees, a thin line hanging from its tip, relaxed but focused.' + SPRITE, '1:1')
FISH = ' A single fish, side view facing right, whole body visible.'
for n, d in [('f1', 'Small silver-grey wasteland minnow, slim, plain'), ('f2', 'Chubby brown-olive mud carp with whiskers'),
             ('f3', 'Trout with translucent cyan crystal fins and crystal spots along its back, slight glow'),
             ('f4', 'Long dark purple rift eel with glowing violet stripes and tiny sparks'),
             ('f5', 'Legendary koi, white with crimson heart-shaped markings, flowing golden fins, soft magical glow and sparkles')]:
    add('fishing', 'icon_fish' + n[1:], ICON + d + '.' + FISH + SPRITE)

# 11 fishing lodge (a separate room: walk into the hut beside the west pond)
add('fishery', 'house_fishhut', 'A cozy lakeside fishing hut: weathered blue-grey wooden plank walls, a mossy shingle roof, a round wooden fish sign over an open doorway, fishing nets and a rod leaning on the wall, a bucket and a lantern by the door, front view.' + SPRITE, '4:3')
add('fishery', 'floor_deck', 'Wooden boardwalk deck texture: long horizontal warm brown planks with nail heads and fine grain, top-down.' + TILE)
add('fishery', 'wall_lodge', 'Log cabin interior wall texture: stacked horizontal round pine logs with chinking between them, seen from the side.' + TILE)
add('fishery', 'prop_reeds', 'A clump of tall pond reeds and cattails with a few lily pads at the base.' + SPRITE, '3:4')
add('fishery', 'prop_fishrack', 'A wooden drying rack with three small fish and a coiled rope hanging from it, front view.' + SPRITE, '4:3')
add('fishery', 'prop_tackle', 'A fisherman\'s wooden tackle crate with a tin bucket, a folded net and two spare fishing rods leaning against it.' + SPRITE, '1:1')
add('fishery', 'npc_angler', 'A friendly old fisherman NPC: wide straw hat, grey beard, yellow rain coat, rubber boots, holding a small fish proudly, facing right.' + SPRITE, '3:4')
ANGLER = (' The SAME boy as the first attached image: identical face, brown hair, same pixel size and proportions, FULL BODY with both feet visible at the bottom, facing right. '
          'But dressed as a fisherman instead of his armour: a wide woven straw hat, an olive green fishing vest with many pockets over a white shirt with rolled-up sleeves, '
          'rolled-up dark blue trousers, tall yellow rubber boots, a small wicker fish basket on a strap at his hip. NO sword, NO cape, NO armour. ')
add('fishery', 'hero_angler', ANGLER + 'Standing relaxed, idle pose, one hand on the strap of the basket.' + SPRITE, '3:4')
add('fishery', 'hero_angler_fish', ANGLER + 'Standing on the shore fishing: holding a long bamboo fishing rod with both hands, the rod pointing up and forward to the right at about 45 degrees, a thin line hanging from its tip, relaxed but focused.' + SPRITE, '1:1')
EXTRA_REFS['hero_angler_fish'] = ['hero_angler', 'hero_fish']

# 12 archery range (a separate room: walk into the hall right of the spawn plaza)
add('archery', 'house_archery', 'A small wooden archery hall: red-brown timber walls, a green tiled roof, a big round straw target with red and yellow rings hung over the open doorway, crossed bows and a quiver of arrows on the wall, a hay bale by the door, front view.' + SPRITE, '4:3')
add('archery', 'floor_range', 'Archery range ground texture: short trimmed meadow grass with small patches of packed light-brown dirt, top-down.' + TILE)
add('archery', 'wall_range', 'Wooden palisade fence wall texture: vertical sharpened pine log stakes tied with rope, seen from the side.' + TILE)
add('archery', 'prop_haybale', 'A round golden hay bale with a few loose straws, an arrow stuck in it.' + SPRITE, '1:1')
add('archery', 'prop_bowrack', 'A wooden weapon rack holding three longbows and two quivers full of arrows with red feathers, front view.' + SPRITE, '4:3')
add('archery', 'npc_archer', 'A calm female archery master NPC: short dark ponytail, green hooded cloak, leather bracer, a longbow held at her side and a quiver on her back, facing right.' + SPRITE, '3:4')
add('archery', 'hero_bow', POSE + 'But instead of the sword he holds a wooden longbow: standing side-on in an archery stance, the left arm fully extended straight to the right holding the bow vertically, the right hand pulling the string back to his cheek with an arrow nocked and pointing horizontally to the right. NO sword in his hands. NO motion effect, only the character.' + SPRITE, '1:1')
EXTRA_REFS['hero_bow'] = ['hero_swing_slash']

# 14 village style (v1.2): painterly cozy-medieval textures and props for the 3D buildings (optional style reference: tools/refs/village_style.png, not in git)
VSTYLE = ('Art style: stylized hand-painted cozy medieval village game art, like a polished isometric city-builder diorama: warm rich earthy colours, '
          'soft but well-defined painterly shading, chunky readable detail, slightly exaggerated proportions, light from the top-left (NOT pixel art, NOT photo). ')
_vref = ROOT / 'tools' / 'refs' / 'village_style.png'  # optional style reference image (kept out of git)
BATCH_STYLE['village'] = (('Use the attached image as the exact art style reference. ' if _vref.exists() else '') + VSTYLE, [_vref] if _vref.exists() else [])
VT = (' Seamless tileable texture filling the whole square image edge to edge, seen straight on, flat even lighting, '
      'left/right and top/bottom edges wrap perfectly. No objects, no border, no text, no perspective.')
VP = (' ONE object only, 3/4 front view from slightly above, centered with a small margin. Background: perfectly flat solid #00FF00 green, '
      'no ground, no grass base, no shadow, no text. Do not use any green close to #00FF00 inside the object.')
# 15 whole buildings painted in the reference style (v1.3): used as big billboards instead of the box-built 3D houses
BATCH_STYLE['vhouse'] = BATCH_STYLE['village']
VH = (' A single whole building painted like one tile of the reference image: isometric 3/4 view from above (about 35 degrees down), '
      'chunky stylized proportions, thick roof with visible tile rows, rich detail. The building stands on a SMALL flat patch of dirt and grass '
      'only just around its walls. Background: perfectly flat solid #00FF00 green, no text, no watermark. Do not use any green close to #00FF00 in the building '
      '(grass at the base must be a warm olive or yellow-green, clearly different from #00FF00).')
add('vhouse', 'house_v_cottage', 'A cozy two-storey half-timbered medieval cottage: cream plaster walls with dark oak timber framing, stone foundation, '
    'steep orange terracotta tile roof with a small dormer, stone chimney with a wisp of smoke, a sturdy wooden front door in the CENTRE of the long front wall '
    'under a little tiled awning, two windows with blue shutters and red flower boxes, a lantern by the door. Seen from the front and slightly from the right: '
    'the long front wall faces the viewer and the right gable end is visible.' + VH, '4:3')
add('vhouse', 'house_v_fishing', 'A fisherman\'s lodge by a pond: weathered blue-grey wooden plank walls, stone foundation, dark slate tile roof, '
    'a wooden door in the CENTRE of the long front wall under a small slate awning, a round wooden hanging sign painted with a fish beside the door, '
    'windows with green-grey shutters, fishing nets drying on a rack and a couple of barrels and crates at the wall. Seen from the front and slightly from the right: '
    'the long front wall faces the viewer and the right gable end is visible.' + VH, '4:3')
add('vhouse', 'house_v_archery', 'An archery hall: warm red-brown wooden plank walls with dark timber posts, stone foundation, brown wooden shingle roof, '
    'a wooden door in the CENTRE of the long front wall under a small shingle awning, a round hanging sign painted as a red-white-blue archery target beside the door, '
    'windows with brown shutters, a bow rack with longbows and a straw archery target on a stand next to the wall, a barrel of arrows. Seen from the front and slightly from the left: '
    'the long front wall faces the viewer and the left gable end is visible.' + VH, '4:3')
# 15b v1.4: the same buildings WITHOUT the painted ground patch, so they stand on the game's own ground; the v1.3 picture (tools/refs/house_v13_*.jpg) is the design reference
NOGROUND = ('Reproduce the building in the attached image EXACTLY: identical design, angle, proportions, colours, roof, windows, door, sign and props attached to the walls. '
            'The ONLY change: REMOVE the patch of grass and dirt it stands on - nothing below or around the building: the bottom of the stone foundation (and the little props '
            'standing against the walls) is the lowest thing, sitting directly on a perfectly flat solid #00FF00 green background. No ground, no grass, no shadow on the ground, no text.')
for _n in ('cottage', 'fishing', 'archery'):
    JOBS['house_v_' + _n] = ('vhouse2', NOGROUND, '4:3'); EXTRA_REFS['house_v_' + _n] = [str(ROOT / 'tools' / 'refs' / ('house_v13_' + _n + '.jpg'))]
BATCH_STYLE['vhouse2'] = ('', [])
# v1.4 painted ground for the plaza and around the buildings
add('vground', 'floor_v_cobble', 'Ground texture seen from straight above: a village square of rounded grey-beige cobblestones and flagstones of mixed sizes, '
    'warm earthy mortar with a little dirt and a few tiny grass tufts in the gaps.' + ' Seamless tileable texture filling the whole square image edge to edge, seen straight down, flat even lighting, edges wrap perfectly. No objects, no border, no text.')
add('vground', 'floor_v_dirt', 'Ground texture seen from straight above: packed warm brown village dirt with small pebbles, a few scattered straw bits and sparse small grass tufts.'
    + ' Seamless tileable texture filling the whole square image edge to edge, seen straight down, flat even lighting, edges wrap perfectly. No objects, no border, no text.')
BATCH_STYLE['vground'] = BATCH_STYLE['village']
# 15c v1.5: painted grass for the whole map and a painted log fence, same reference style
add('vground', 'floor_v_grass', 'Ground texture seen from straight above: lush soft meadow grass, mid green with warmer yellow-green and darker blue-green patches, '
    'painterly clumps of blades, a few tiny scattered white and yellow flowers, no dirt, no stones.'
    + ' Seamless tileable texture filling the whole square image edge to edge, seen straight down, flat even lighting, edges wrap perfectly. No objects, no border, no text.')
JOBS['fence_wood'] = ('vfence', 'One straight section of rustic medieval wooden fence: two thick round posts at the ends and two horizontal split-log rails between them, '
    'warm brown weathered wood, rope lashings at the joints, seen from the front and slightly above, wider than tall.'
    + ' ONE object only, centered with a small margin. Background: perfectly flat solid #00FF00 green, no ground, no grass, no shadow, no text. Do not use any green close to #00FF00 inside the object.', '21:9')
BATCH_STYLE['vfence'] = BATCH_STYLE['village']
JOBS['tuft_0'] = ('vfence', 'A small clump of soft meadow grass blades, mid green with yellow-green tips.' + ' ONE object only, centered with a small margin. Background: perfectly flat solid #00FF00 green, no ground, no shadow, no text. The grass must be a warm or blue-ish green clearly different from #00FF00.', '5:4')
JOBS['tuft_1'] = ('vfence', 'A small clump of soft meadow grass blades with a few tiny white and yellow flowers.' + ' ONE object only, centered with a small margin. Background: perfectly flat solid #00FF00 green, no ground, no shadow, no text. The grass must be a warm or blue-ish green clearly different from #00FF00.', '5:4')
# 15d v1.6: trees, bushes and rocks redrawn in the reference style (same names, so the game picks them up as before)
VNAT = (' ONE object only, 3/4 view from slightly above like the reference, centered with a small margin. Background: perfectly flat solid #00FF00 green, '
        'no ground, no grass base, no shadow, no text. Leaves must be a green clearly different from #00FF00 (warmer or bluer).')
for _v, _d in [('green', 'lush green leaves with lighter yellow-green highlights'), ('autumn', 'warm orange, red and golden autumn leaves'), ('teal', 'teal blue-green leaves with a faint magical tint')]:
    JOBS['tree_' + _v] = ('vnature', 'A stylized hand-painted round broadleaf tree: thick twisting brown trunk with visible roots, a big puffy canopy of clustered leaf clumps with %s. Same tree shape for every variant.' % _d + VNAT, '4:5')
    JOBS['bush_' + _v] = ('vnature', 'A stylized hand-painted round low bush made of puffy leaf clumps with %s. Same bush shape for every variant.' % _d + VNAT, '5:4')
JOBS['rock_0'] = ('vnature', 'A stylized hand-painted rounded grey boulder with soft moss patches on top and a couple of cracks.' + VNAT, '3:2')
JOBS['rock_1'] = ('vnature', 'A stylized hand-painted small cluster of three or four rounded grey stones with a little moss.' + VNAT, '3:2')
BATCH_STYLE['vnature'] = BATCH_STYLE['village']
# 16 night-window masks for the painted buildings (v1.3): the same image with lit windows; build turns the difference into a glow mask
BATCH_STYLE['vnight'] = ('', [])
VN = ('Reproduce the attached building image EXACTLY: identical composition, framing, size, position, colours, daylight and every detail, on the same flat #00FF00 green background. '
      'The ONLY change: every window (and the glass of any lantern) glows with bright warm yellow-orange candlelight from inside, the panes filled with solid glowing light. '
      'Do not change anything else, do not add or move anything, no night sky, no darkening.')
for _n in ('cottage', 'fishing', 'archery'):
    add('vnight', 'lit_v_' + _n, VN, '4:3'); EXTRA_REFS['lit_v_' + _n] = ['house_v_' + _n]
add('village', 'roof_v_terracotta', 'Roof texture: rows of chunky overlapping terracotta clay roof tiles, warm orange-red with darker worn edges.' + VT)
add('village', 'roof_v_slate', 'Roof texture: rows of chunky overlapping dark blue-grey slate shingles with subtle moss.' + VT)
add('village', 'roof_v_shingle', 'Roof texture: rows of chunky overlapping warm brown wooden shingles.' + VT)
add('village', 'wall_v_plaster', 'Wall texture: cream lime plaster with soft weathering and a few exposed stones, no beams.' + VT)
add('village', 'wall_v_stone', 'Wall texture: rough grey fieldstone masonry, rounded irregular stones with mortar, like a cottage foundation.' + VT)
add('village', 'wall_v_wood', 'Wall texture: vertical weathered warm brown wooden planks with nails.' + VT)
add('village', 'wall_v_bluewood', 'Wall texture: vertical weathered blue-grey painted wooden planks with nails, lakeside look.' + VT)
add('village', 'wall_v_redwood', 'Wall texture: horizontal red-brown stained wooden planks with nails.' + VT)
add('village', 'wall_v_door', 'A sturdy wooden plank door seen straight on, dark iron hinges and a ring handle, filling the whole image edge to edge.' + ' No frame, no wall, no text.', '2:3')
add('village', 'prop_v_barrel', 'A wooden barrel with iron hoops.' + VP)
add('village', 'prop_v_crates', 'Two stacked wooden crates, the top one holding red apples.' + VP)
add('village', 'prop_v_sacks', 'Three burlap grain sacks leaning together.' + VP)
add('village', 'prop_v_planter', 'A long wooden planter box full of red and yellow flowers.' + VP, '4:3')
add('village', 'prop_v_bench', 'A rustic wooden picnic table with two benches.' + VP, '4:3')
add('village', 'prop_v_lamp', 'A wooden lantern post with a glowing iron lantern hanging from it.' + VP, '2:3')
add('village', 'prop_v_nets', 'A wooden fish drying rack with fishing nets, floats and a few hanging fish.' + VP, '4:3')
add('village', 'prop_v_target', 'A round straw archery target on a wooden easel stand, red and yellow rings, two arrows stuck in it.' + VP, '3:4')
add('village', 'prop_v_woodpile', 'A neat stack of chopped firewood logs with an axe stuck in a stump.' + VP, '4:3')

def key():
    k = os.environ.get('GEMINI_API_KEY')
    p = pathlib.Path.home() / '.config' / 'gemini' / 'api_key'
    if not k and p.exists(): k = p.read_text().strip()
    if not k: sys.exit('No API key: save it to %s (or set GEMINI_API_KEY)' % p)
    return k

def call(url, body=None, k=None):
    req = urllib.request.Request(url, data=json.dumps(body).encode() if body else None, headers={'Content-Type': 'application/json', 'x-goog-api-key': k})
    with urllib.request.urlopen(req, timeout=180) as r: return json.load(r)

def pick_model(k):
    ms = call(API + '/models?pageSize=1000', k=k).get('models', [])
    ms = [m['name'].split('/')[-1] for m in ms if 'image' in m['name'] and 'generateContent' in m.get('supportedGenerationMethods', []) and 'imagen' not in m['name']]
    if not ms: sys.exit('This key has no Gemini image model available')
    rank = lambda n: ('preview' not in n, 'lite' not in n, 'flash' in n, n)  # stable, not lite, flash (cheaper), newest name
    return sorted(ms, key=rank)[-1], ms

def existing(name):
    return [p for p in ASSETS.glob(name + '.*') if p.stem == name]

def ref_parts():
    out = []
    for f in REFS:
        p = ASSETS / f
        out.append({'inline_data': {'mime_type': 'image/png' if p.suffix == '.png' else 'image/jpeg', 'data': base64.b64encode(p.read_bytes()).decode()}})
    return out

def gen(name, k, model, refs):
    batch, prompt, ar = JOBS[name]
    style = STYLE
    if batch in BATCH_STYLE:
        style, paths = BATCH_STYLE[batch]
        refs = [{'inline_data': {'mime_type': 'image/png' if str(q).endswith('.png') else 'image/jpeg', 'data': base64.b64encode(pathlib.Path(q).read_bytes()).decode()}} for q in paths]
    for f in EXTRA_REFS.get(name, []):  # a stem (any extension) or a file name in assets/
        p = ASSETS / f if (ASSETS / f).exists() else existing(f)[0]
        refs = refs + [{'inline_data': {'mime_type': 'image/png' if p.suffix == '.png' else 'image/jpeg', 'data': base64.b64encode(p.read_bytes()).decode()}}]
    body = {'contents': [{'parts': refs + [{'text': style + prompt}]}],
            'generationConfig': {'responseModalities': ['IMAGE'], 'imageConfig': {'aspectRatio': ar}}}
    for attempt in range(4):
        try:
            r = call('%s/models/%s:generateContent' % (API, model), body, k)
            for part in r.get('candidates', [{}])[0].get('content', {}).get('parts', []):
                d = part.get('inlineData') or part.get('inline_data')
                if d:
                    ext = '.png' if 'png' in d.get('mimeType', d.get('mime_type', '')) else '.jpg'
                    for old in existing(name): old.unlink()
                    (ASSETS / (name + ext)).write_bytes(base64.b64decode(d['data']))
                    return name + ext
            raise RuntimeError('no image in reply: ' + json.dumps(r)[:300])
        except urllib.error.HTTPError as e:
            msg = e.read().decode()[:400]
            if e.code in (429, 500, 503) and attempt < 3: time.sleep(20 * (attempt + 1)); continue
            raise RuntimeError('HTTP %d %s' % (e.code, msg))

def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    redo = '--redo' in sys.argv
    model = sys.argv[sys.argv.index('--model') + 1] if '--model' in sys.argv else None
    if model in args: args.remove(model)
    batches = sorted({b for b, _, _ in JOBS.values()})
    if not args or '--list' in sys.argv:
        for b in batches:
            ns = [n for n, j in JOBS.items() if j[0] == b]; miss = [n for n in ns if not existing(n)]
            print('%-8s %3d total, %3d missing' % (b, len(ns), len(miss)))
        print(__doc__.split('Usage:')[1]); return
    names = [n for n, j in JOBS.items() if 'all' in args or j[0] in args or n in args]
    unknown = [a for a in args if a != 'all' and a not in batches and a not in JOBS]
    if unknown: sys.exit('unknown: ' + ', '.join(unknown))
    todo = [n for n in names if redo or not existing(n)]
    if not todo: print('nothing to do'); return
    k = key()
    if not model:
        model, avail = pick_model(k); print('image models:', ', '.join(avail))
    print('model:', model, '| generating', len(todo))
    refs, fails = ref_parts(), []
    for i, n in enumerate(todo, 1):
        try: print('[%d/%d] %s' % (i, len(todo), gen(n, k, model, refs)), flush=True)
        except Exception as e: fails.append(n); print('[%d/%d] %s FAILED: %s' % (i, len(todo), n, e), flush=True)
    if fails: print('failed:', ' '.join(fails))
    print('done. next: python3 tools/build_assets.py')

if __name__ == '__main__':
    main()