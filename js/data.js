// ゲームデータ（すべて架空の店名・車名です）
// 価格は円。eat=空腹回復, sleep=眠気変化(マイナスで眠気が取れる), mood=気分, hyg=清潔

export const ITEMS = {};
function add(cat, list) {
  for (const it of list) { it.cat = cat; ITEMS[it.id] = it; }
}

// ---- 食べ物（コンビニ・スーパー・飲食店共通の品） ----
add('food', [
  {id:'onigiri_sake', n:'おにぎり（鮭）', ic:'onigiri', p:160, eat:18, mood:2},
  {id:'onigiri_tuna', n:'おにぎり（ツナマヨ）', ic:'onigiri', p:150, eat:18, mood:3},
  {id:'onigiri_ume', n:'おにぎり（梅）', ic:'onigiri', p:140, eat:16, mood:1},
  {id:'onigiri_mentai', n:'おにぎり（明太子）', ic:'onigiri', p:180, eat:18, mood:3},
  {id:'bento_makunouchi', n:'幕の内弁当', ic:'bento', p:598, eat:55, mood:6},
  {id:'bento_karaage', n:'からあげ弁当', ic:'bento', p:550, eat:58, mood:7},
  {id:'bento_noriben', n:'のり弁当', ic:'bento', p:430, eat:50, mood:4},
  {id:'bento_hamburg', n:'ハンバーグ弁当', ic:'bento', p:620, eat:58, mood:8},
  {id:'sandwich', n:'ミックスサンド', ic:'bread', p:298, eat:24, mood:3},
  {id:'cupnoodle', n:'カップ麺', ic:'food', p:198, eat:30, mood:4},
  {id:'melonpan', n:'メロンパン', ic:'bread', p:140, eat:16, mood:4},
  {id:'karaage_bou', n:'からあげ棒', ic:'food', p:220, eat:14, mood:5},
  {id:'oden', n:'おでんセット', ic:'food', p:320, eat:28, mood:6},
  {id:'nikuman', n:'肉まん', ic:'food', p:170, eat:16, mood:4},
  {id:'coffee_s', n:'ホットコーヒー', ic:'coffee', p:120, eat:2, sleep:-12, mood:3},
  {id:'tea', n:'緑茶ペットボトル', ic:'bottle', p:150, eat:3, mood:2},
  {id:'sports', n:'スポーツドリンク', ic:'bottle', p:160, eat:3, mood:2},
  {id:'energy', n:'エナジードリンク', ic:'bottle', p:230, eat:2, sleep:-30, mood:2},
  {id:'pudding', n:'とろけるプリン', ic:'food', p:180, eat:8, mood:8},
  {id:'icecream', n:'バニラアイス', ic:'food', p:150, eat:6, mood:8},
  {id:'chips', n:'ポテトチップス', ic:'food', p:160, eat:8, mood:6},
  {id:'choco', n:'板チョコ', ic:'food', p:120, eat:6, mood:6},
  {id:'salad', n:'グリーンサラダ', ic:'leaf', p:328, eat:12, mood:3, hyg:0},
  {id:'yakisoba', n:'ソース焼きそば', ic:'food', p:450, eat:45, mood:5},
  {id:'pasta_c', n:'たらこパスタ', ic:'food', p:480, eat:45, mood:5},
  {id:'gyudon_c', n:'牛丼（コンビニ）', ic:'bento', p:520, eat:52, mood:5},
  {id:'dorayaki', n:'どら焼き', ic:'food', p:160, eat:10, mood:6},
  {id:'daifuku', n:'いちご大福', ic:'food', p:210, eat:10, mood:7},
  {id:'milk_tea', n:'ミルクティー', ic:'bottle', p:160, eat:4, mood:3},
  {id:'water', n:'天然水', ic:'drop', p:110, eat:2, mood:1},
  // スーパーの惣菜・食材
  {id:'croquette', n:'コロッケ（惣菜）', ic:'food', p:98, eat:12, mood:3},
  {id:'sushi_pack', n:'にぎり寿司パック', ic:'fish', p:698, eat:45, mood:10},
  {id:'tonkatsu', n:'ロースかつ（惣菜）', ic:'food', p:398, eat:30, mood:6},
  {id:'bread_loaf', n:'食パン', ic:'bread', p:180, eat:20, mood:2, ing:1},
  {id:'banana', n:'バナナ', ic:'apple', p:158, eat:14, mood:3},
  {id:'apple', n:'りんご', ic:'apple', p:198, eat:12, mood:4},
  {id:'mikan', n:'みかん（袋）', ic:'apple', p:398, eat:14, mood:5},
  {id:'yogurt', n:'ヨーグルト', ic:'food', p:158, eat:8, mood:3},
  {id:'juice', n:'オレンジジュース', ic:'bottle', p:198, eat:6, mood:4},
  {id:'udon_frozen', n:'冷凍うどん5玉', ic:'food', p:248, eat:40, mood:3, ing:1},
  {id:'gyoza_frozen', n:'冷凍ぎょうざ', ic:'food', p:248, eat:30, mood:5, ing:1},
  {id:'pasta_big', n:'大容量パスタ1kg', ic:'food', p:298, eat:45, mood:3, ing:1},
  {id:'wagyu', n:'黒毛和牛ステーキ', ic:'food', p:3980, eat:60, mood:25, ing:1},
  {id:'fruit_set', n:'フルーツ盛り合わせ', ic:'apple', p:2480, eat:25, mood:18},
  {id:'melon', n:'マスクメロン', ic:'apple', p:4980, eat:30, mood:22},
  {id:'cheese', n:'カマンベールチーズ', ic:'food', p:780, eat:12, mood:8},
  {id:'eel', n:'うなぎの蒲焼き', ic:'fish', p:1980, eat:40, mood:16},
  // 飲食店メニュー
  {id:'cafe_latte', n:'カフェラテ', ic:'coffee', p:480, eat:4, sleep:-15, mood:8},
  {id:'cake', n:'ショートケーキ', ic:'food', p:520, eat:14, mood:12},
  {id:'cafe_sand', n:'クラブハウスサンド', ic:'bread', p:780, eat:35, mood:9},
  {id:'pancake', n:'ふわふわパンケーキ', ic:'food', p:980, eat:30, mood:15},
  {id:'burger', n:'チーズバーガー', ic:'food', p:390, eat:28, mood:6},
  {id:'fries', n:'フライドポテト', ic:'food', p:290, eat:16, mood:5},
  {id:'burger_set', n:'バーガーセット', ic:'food', p:750, eat:50, mood:9},
  {id:'teishoku', n:'しょうが焼き定食', ic:'bento', p:850, eat:70, mood:10},
  {id:'ramen', n:'しょうゆラーメン', ic:'food', p:880, eat:60, mood:11},
  {id:'curry', n:'カツカレー', ic:'food', p:950, eat:70, mood:10},
  {id:'sushi_set', n:'特上寿司', ic:'fish', p:2800, eat:60, mood:22},
  {id:'yakiniku', n:'焼肉食べ放題', ic:'flame', p:3800, eat:100, mood:30},
  {id:'gyudon', n:'牛丼（並）', ic:'bento', p:460, eat:55, mood:6},
]);

// ---- 食材（家のキッチンで料理） ----
add('ingredient', [
  {id:'rice', n:'お米 5kg', ic:'onigiri', p:2280, uses:20},
  {id:'egg', n:'たまご 10個', ic:'food', p:268, uses:10},
  {id:'milk', n:'牛乳', ic:'bottle', p:228, uses:4},
  {id:'pork', n:'豚こま肉', ic:'food', p:398, uses:2},
  {id:'chicken', n:'鶏もも肉', ic:'food', p:348, uses:2},
  {id:'beef', n:'牛こま肉', ic:'food', p:598, uses:2},
  {id:'salmon', n:'鮭の切り身', ic:'fish', p:358, uses:2},
  {id:'cabbage', n:'キャベツ', ic:'leaf', p:198, uses:4},
  {id:'carrot', n:'にんじん', ic:'sprout', p:138, uses:3},
  {id:'onion', n:'たまねぎ', ic:'seed', p:168, uses:3},
  {id:'potato', n:'じゃがいも', ic:'seed', p:198, uses:3},
  {id:'tomato', n:'トマト', ic:'apple', p:248, uses:2},
  {id:'tofu', n:'とうふ', ic:'box', p:88, uses:1},
  {id:'miso', n:'みそ', ic:'box', p:298, uses:10},
  {id:'curry_roux', n:'カレールー', ic:'box', p:228, uses:2},
  {id:'noodle', n:'中華めん', ic:'food', p:158, uses:1},
  {id:'natto', n:'なっとう', ic:'box', p:98, uses:3},
  // v3.21.0 で追加した材料
  {id:'eggplant', n:'なす', ic:'seed', p:198, uses:3},
  {id:'cucumber', n:'きゅうり', ic:'sprout', p:168, uses:3},
  {id:'greenpepper', n:'ピーマン', ic:'sprout', p:158, uses:3},
  {id:'spinach', n:'ほうれん草', ic:'leaf', p:198, uses:2},
  {id:'daikon', n:'大根', ic:'seed', p:198, uses:4},
  {id:'negi', n:'長ねぎ', ic:'sprout', p:168, uses:3},
  {id:'garlic', n:'にんにく', ic:'seed', p:148, uses:6},
  {id:'ginger', n:'しょうが', ic:'seed', p:148, uses:6},
  {id:'mushroom', n:'しいたけ', ic:'seed', p:248, uses:2},
  {id:'broccoli', n:'ブロッコリー', ic:'leaf', p:248, uses:2},
  {id:'pumpkin', n:'かぼちゃ', ic:'seed', p:298, uses:3},
  {id:'lettuce', n:'レタス', ic:'leaf', p:198, uses:3},
  {id:'corn', n:'コーン缶', ic:'box', p:148, uses:2},
  {id:'moyashi', n:'もやし', ic:'sprout', p:48, uses:1},
  {id:'sweetpotato', n:'さつまいも', ic:'seed', p:248, uses:2},
  {id:'lemon', n:'レモン', ic:'apple', p:128, uses:3},
  {id:'edamame', n:'冷凍えだまめ', ic:'sprout', p:198, uses:2},
  {id:'ichigo', n:'いちご', ic:'apple', p:598, uses:2},
  {id:'hakusai', n:'白菜', ic:'leaf', p:298, uses:4},
  {id:'okra', n:'オクラ', ic:'sprout', p:158, uses:2},
  {id:'avocado', n:'アボカド', ic:'apple', p:198, uses:1},
  {id:'ground_meat', n:'合いびき肉', ic:'food', p:398, uses:2},
  {id:'bacon', n:'ベーコン', ic:'food', p:298, uses:3},
  {id:'sausage', n:'ウインナー', ic:'food', p:348, uses:3},
  {id:'ham', n:'ハム', ic:'food', p:298, uses:3},
  {id:'shrimp', n:'むきえび', ic:'fish', p:598, uses:2},
  {id:'maguro', n:'マグロの刺身', ic:'fish', p:698, uses:1},
  {id:'saba', n:'さばの切り身', ic:'fish', p:348, uses:2},
  {id:'squid', n:'いか', ic:'fish', p:398, uses:2},
  {id:'asari', n:'あさり', ic:'fish', p:398, uses:2},
  {id:'chikuwa', n:'ちくわ', ic:'food', p:128, uses:2},
  {id:'kanikama', n:'カニカマ', ic:'food', p:158, uses:2},
  {id:'chicken_breast', n:'鶏むね肉', ic:'food', p:298, uses:2},
  {id:'tuna_can', n:'ツナ缶', ic:'box', p:198, uses:1},
  {id:'mentaiko', n:'明太子', ic:'fish', p:498, uses:2},
  {id:'pork_loin', n:'豚ロース', ic:'food', p:598, uses:2},
  {id:'soba', n:'そば', ic:'food', p:248, uses:2},
  {id:'somen', n:'そうめん', ic:'food', p:298, uses:4},
  {id:'flour', n:'小麦粉', ic:'box', p:248, uses:10},
  {id:'panko', n:'パン粉', ic:'box', p:198, uses:5},
  {id:'okonomi', n:'お好み焼き粉', ic:'box', p:298, uses:3},
  {id:'mochi', n:'切りもち', ic:'box', p:498, uses:6},
  {id:'gyoza_skin', n:'ぎょうざの皮', ic:'box', p:158, uses:1},
  {id:'harumaki', n:'春巻きの皮', ic:'box', p:198, uses:1},
  {id:'macaroni', n:'マカロニ', ic:'box', p:198, uses:3},
  {id:'nori', n:'のり', ic:'leaf', p:398, uses:10},
  {id:'kimchi', n:'キムチ', ic:'box', p:348, uses:3},
  {id:'soy', n:'しょうゆ', ic:'bottle', p:298, uses:30},
  {id:'sugar', n:'さとう', ic:'box', p:248, uses:30},
  {id:'oil', n:'サラダ油', ic:'bottle', p:348, uses:30},
  {id:'mayo', n:'マヨネーズ', ic:'bottle', p:298, uses:15},
  {id:'ketchup', n:'ケチャップ', ic:'bottle', p:248, uses:15},
  {id:'butter', n:'バター', ic:'box', p:448, uses:10},
  {id:'dashi', n:'だしの素', ic:'box', p:348, uses:20},
  {id:'sauce', n:'中濃ソース', ic:'bottle', p:248, uses:15},
  {id:'cream', n:'生クリーム', ic:'bottle', p:298, uses:2},
  {id:'stew_roux', n:'シチューのルー', ic:'box', p:248, uses:2},
  {id:'hayashi_roux', n:'ハヤシライスのルー', ic:'box', p:248, uses:2},
  {id:'mapo_sauce', n:'麻婆豆腐の素', ic:'box', p:198, uses:1},
  {id:'cheese_shred', n:'とろけるチーズ', ic:'box', p:348, uses:4},
  {id:'sesame', n:'いりごま', ic:'seed', p:198, uses:20},
  {id:'honey', n:'はちみつ', ic:'bottle', p:498, uses:15},
  {id:'choco_bar', n:'板チョコ', ic:'box', p:128, uses:1},
  {id:'mirin', n:'みりん', ic:'bottle', p:298, uses:20},
  {id:'vinegar', n:'お酢', ic:'bottle', p:248, uses:20},
  {id:'anko', n:'あんこ', ic:'box', p:298, uses:2},
]);

// 畑でとれた作物を、スーパーの材料のかわりに使える
export const ING_ALT = { eggplant: 'eggplant_c', cucumber: 'cucumber_c', corn: 'corn_c', daikon: 'radish_c', pumpkin: 'pumpkin_c', ichigo: 'strawberry_c', edamame: 'edamame_c', cabbage: 'cabbage_c', tomato: 'tomato_c', potato: 'potato_c', carrot: 'carrot_c' };
// ---- 料理レシピ（家のコンロ） ----
export const RECIPES = [
  {id:'r_tkg', n:'たまごかけごはん', need:{rice:1, egg:1}, eat:35, mood:6, min:5},
  {id:'r_miso', n:'みそ汁とごはん', need:{rice:1, miso:1, tofu:1}, eat:45, mood:9, min:15},
  {id:'r_curry', n:'手作りカレー', need:{rice:1, curry_roux:1, potato:1, carrot:1, onion:1, pork:1}, eat:85, mood:20, min:40},
  {id:'r_yasaiitame', n:'野菜炒め定食', need:{rice:1, cabbage:1, carrot:1, pork:1}, eat:70, mood:14, min:20},
  {id:'r_oyakodon', n:'親子丼', need:{rice:1, chicken:1, egg:1, onion:1}, eat:75, mood:16, min:20},
  {id:'r_gyudon', n:'手作り牛丼', need:{rice:1, beef:1, onion:1}, eat:75, mood:15, min:20},
  {id:'r_salmon', n:'焼き鮭定食', need:{rice:1, salmon:1, miso:1}, eat:70, mood:15, min:20},
  {id:'r_ramen', n:'おうちラーメン', need:{noodle:1, egg:1, cabbage:1}, eat:60, mood:12, min:15},
  {id:'r_omurice', n:'オムライス', need:{rice:1, egg:1, chicken:1, tomato:1}, eat:75, mood:18, min:25},
  {id:'r_steak', n:'和牛ステーキ', need:{wagyu:1, rice:1}, eat:85, mood:35, min:20},
  {id:'r_natto', n:'なっとうごはん', need:{rice:1, natto:1}, eat:38, mood:5, min:3},
  {id:'r_udon', n:'かけうどん', need:{udon_frozen:1}, eat:45, mood:7, min:8},
  {id:'r_gyoza', n:'焼きぎょうざ', need:{gyoza_frozen:1, rice:1}, eat:60, mood:12, min:12},
  {id:'r_pasta', n:'トマトパスタ', need:{pasta_big:1, tomato:1, onion:1}, eat:65, mood:13, min:15},
  {id:'r_toast', n:'チーズトースト', need:{bread_loaf:1, cheese:1}, eat:30, mood:9, min:5},
  {id:'r_fishset', n:'釣った魚の塩焼き', need:{rice:1, anyfish:1}, eat:65, mood:20, min:20},
  // v3.21.0 で追加した料理
  {id:'r_nikujaga', n:'肉じゃが', need:{pork:1, potato:1, carrot:1, onion:1, soy:1, sugar:1, rice:1}, eat:80, mood:18, min:30},
  {id:'r_shogayaki', n:'しょうが焼き定食', need:{pork_loin:1, ginger:1, soy:1, cabbage:1, rice:1}, eat:80, mood:18, min:15},
  {id:'r_karaage', n:'鶏のから揚げ', need:{chicken:1, flour:1, garlic:1, soy:1, oil:1, rice:1}, eat:80, mood:20, min:25},
  {id:'r_tonkatsu', n:'手作りとんかつ', need:{pork_loin:1, flour:1, egg:1, panko:1, oil:1, cabbage:1, rice:1}, eat:90, mood:24, min:30},
  {id:'r_tempura', n:'天ぷら定食', need:{shrimp:1, sweetpotato:1, eggplant:1, flour:1, oil:1, rice:1}, eat:85, mood:22, min:30},
  {id:'r_sabamiso', n:'さばのみそ煮', need:{saba:1, miso:1, ginger:1, sugar:1, rice:1}, eat:75, mood:16, min:25},
  {id:'r_sukiyaki', n:'すき焼き', need:{beef:1, negi:1, tofu:1, hakusai:1, egg:1, soy:1, sugar:1}, eat:95, mood:32, min:30},
  {id:'r_yosenabe', n:'寄せ鍋', need:{chicken:1, hakusai:1, negi:1, tofu:1, mushroom:1, dashi:1}, eat:80, mood:22, min:30},
  {id:'r_oden', n:'手作りおでん', need:{daikon:1, egg:1, chikuwa:1, dashi:1}, eat:65, mood:16, min:40},
  {id:'r_tamagoyaki', n:'卵焼き', need:{egg:1, sugar:1, oil:1}, eat:25, mood:8, min:8},
  {id:'r_onigiri', n:'手作りおにぎり', need:{rice:1, nori:1}, eat:40, mood:6, min:5},
  {id:'r_misoramen', n:'みそラーメン', need:{noodle:1, miso:1, moyashi:1, negi:1, pork:1}, eat:70, mood:15, min:15},
  {id:'r_zarusoba', n:'ざるそば', need:{soba:1, negi:1, dashi:1}, eat:50, mood:10, min:10},
  {id:'r_somen', n:'冷やしそうめん', need:{somen:1, dashi:1, negi:1}, eat:45, mood:10, min:8},
  {id:'r_yakisoba', n:'ソース焼きそば', need:{noodle:1, pork:1, cabbage:1, moyashi:1, sauce:1}, eat:70, mood:15, min:15},
  {id:'r_okonomiyaki', n:'お好み焼き', need:{okonomi:1, cabbage:1, egg:1, pork:1, sauce:1, mayo:1}, eat:80, mood:20, min:20},
  {id:'r_takikomi', n:'炊き込みごはん', need:{rice:1, chicken:1, carrot:1, mushroom:1, soy:1}, eat:70, mood:16, min:40},
  {id:'r_chahan', n:'パラパラチャーハン', need:{rice:1, egg:1, negi:1, ham:1, oil:1}, eat:70, mood:14, min:12},
  {id:'r_katsudon', n:'カツ丼', need:{rice:1, pork_loin:1, egg:1, onion:1, panko:1, flour:1, soy:1}, eat:95, mood:24, min:30},
  {id:'r_kaisendon', n:'海鮮丼', need:{rice:1, maguro:1, salmon:1, vinegar:1}, eat:75, mood:26, min:10},
  {id:'r_unadon', n:'うな丼', need:{rice:1, eel:1}, eat:80, mood:30, min:10},
  {id:'r_ochazuke', n:'お茶漬け', need:{rice:1, nori:1, dashi:1}, eat:35, mood:6, min:3},
  {id:'r_zoni', n:'おぞうに', need:{mochi:1, chicken:1, daikon:1, dashi:1}, eat:60, mood:18, min:20},
  {id:'r_isobeyaki', n:'いそべ焼き', need:{mochi:1, soy:1, nori:1}, eat:35, mood:10, min:8},
  {id:'r_hiyayakko', n:'冷ややっこ', need:{tofu:1, negi:1, ginger:1, soy:1}, eat:20, mood:6, min:3},
  {id:'r_gomaae', n:'ほうれん草のごまあえ', need:{spinach:1, sesame:1, soy:1, sugar:1}, eat:15, mood:6, min:8},
  {id:'r_kinpira', n:'にんじんのきんぴら', need:{carrot:1, sesame:1, soy:1, sugar:1, oil:1}, eat:15, mood:6, min:10},
  {id:'r_asarijiru', n:'あさりのみそ汁定食', need:{asari:1, miso:1, negi:1, rice:1}, eat:45, mood:12, min:10},
  {id:'r_teriyaki', n:'鶏の照り焼き', need:{chicken:1, soy:1, mirin:1, sugar:1, rice:1}, eat:80, mood:18, min:20},
  {id:'r_dengaku', n:'なすの田楽', need:{eggplant:1, miso:1, sugar:1}, eat:25, mood:9, min:15},
  {id:'r_sunomono', n:'きゅうりの酢の物', need:{cucumber:1, vinegar:1, sugar:1, kanikama:1}, eat:15, mood:6, min:5},
  {id:'r_hamburg', n:'手ごねハンバーグ', need:{ground_meat:1, onion:1, egg:1, panko:1, ketchup:1, rice:1}, eat:85, mood:22, min:30},
  {id:'r_stew', n:'クリームシチュー', need:{chicken:1, potato:1, carrot:1, onion:1, milk:1, stew_roux:1}, eat:80, mood:20, min:40},
  {id:'r_hayashi', n:'ハヤシライス', need:{beef:1, onion:1, mushroom:1, hayashi_roux:1, rice:1}, eat:85, mood:20, min:35},
  {id:'r_gratin', n:'マカロニグラタン', need:{macaroni:1, chicken:1, onion:1, milk:1, butter:1, flour:1, cheese_shred:1}, eat:80, mood:22, min:35},
  {id:'r_carbonara', n:'カルボナーラ', need:{pasta_big:1, bacon:1, egg:1, cheese_shred:1}, eat:70, mood:18, min:15},
  {id:'r_napolitan', n:'ナポリタン', need:{pasta_big:1, sausage:1, greenpepper:1, onion:1, ketchup:1}, eat:70, mood:16, min:15},
  {id:'r_peperoncino', n:'ペペロンチーノ', need:{pasta_big:1, garlic:1, oil:1}, eat:55, mood:12, min:12},
  {id:'r_mentaipasta', n:'明太子パスタ', need:{pasta_big:1, mentaiko:1, butter:1, nori:1}, eat:65, mood:16, min:12},
  {id:'r_pizzatoast', n:'ピザトースト', need:{bread_loaf:1, ham:1, greenpepper:1, cheese_shred:1, ketchup:1}, eat:40, mood:12, min:8},
  {id:'r_frenchtoast', n:'フレンチトースト', need:{bread_loaf:1, egg:1, milk:1, sugar:1, butter:1}, eat:40, mood:15, min:12},
  {id:'r_hotcake', n:'ホットケーキ', need:{flour:1, egg:1, milk:1, sugar:1, butter:1, honey:1}, eat:45, mood:18, min:15},
  {id:'r_sandwich', n:'ミックスサンド', need:{bread_loaf:1, ham:1, egg:1, lettuce:1, mayo:1}, eat:40, mood:12, min:10},
  {id:'r_potesara', n:'ポテトサラダ', need:{potato:1, cucumber:1, ham:1, mayo:1}, eat:30, mood:9, min:15},
  {id:'r_caesar', n:'シーザーサラダ', need:{lettuce:1, bacon:1, cheese_shred:1, tomato:1}, eat:20, mood:8, min:8},
  {id:'r_cornsoup', n:'コーンスープ', need:{corn:1, milk:1, butter:1, onion:1}, eat:30, mood:12, min:15},
  {id:'r_ebifry', n:'エビフライ定食', need:{shrimp:1, flour:1, egg:1, panko:1, oil:1, cabbage:1, rice:1}, eat:85, mood:24, min:25},
  {id:'r_omelette', n:'ふわふわオムレツ', need:{egg:1, milk:1, butter:1, ketchup:1}, eat:30, mood:10, min:8},
  {id:'r_baconegg', n:'ベーコンエッグトースト', need:{bacon:1, egg:1, bread_loaf:1}, eat:40, mood:10, min:6},
  {id:'r_doria', n:'えびドリア', need:{rice:1, shrimp:1, milk:1, butter:1, flour:1, cheese_shred:1}, eat:85, mood:22, min:30},
  {id:'r_mapo', n:'麻婆豆腐', need:{tofu:1, ground_meat:1, mapo_sauce:1, negi:1, rice:1}, eat:80, mood:18, min:15},
  {id:'r_tegyoza', n:'手作りぎょうざ', need:{gyoza_skin:1, ground_meat:1, cabbage:1, garlic:1, ginger:1, rice:1}, eat:85, mood:24, min:40},
  {id:'r_harumaki', n:'春巻き', need:{harumaki:1, pork:1, moyashi:1, mushroom:1, oil:1}, eat:50, mood:16, min:25},
  {id:'r_ebichili', n:'エビチリ', need:{shrimp:1, ketchup:1, garlic:1, ginger:1, rice:1}, eat:75, mood:20, min:20},
  {id:'r_hoikoro', n:'ホイコーロー', need:{pork:1, cabbage:1, greenpepper:1, miso:1, rice:1}, eat:75, mood:16, min:15},
  {id:'r_kimchinabe', n:'キムチ鍋', need:{kimchi:1, pork:1, tofu:1, hakusai:1, negi:1}, eat:80, mood:22, min:25},
  {id:'r_kimchichahan', n:'キムチチャーハン', need:{rice:1, kimchi:1, egg:1, pork:1}, eat:70, mood:16, min:12},
  {id:'r_ikayaki', n:'いかのバター焼き', need:{squid:1, soy:1, butter:1}, eat:35, mood:12, min:10},
  {id:'r_yakitori', n:'焼き鳥', need:{chicken:1, negi:1, soy:1, sugar:1}, eat:45, mood:16, min:20},
  {id:'r_ichigodaifuku', n:'いちご大福', need:{mochi:1, anko:1, ichigo:1}, eat:25, mood:18, min:15},
  {id:'r_chocobanana', n:'チョコバナナ', need:{banana:1, choco_bar:1}, eat:20, mood:14, min:5},
  {id:'r_pudding', n:'手作りプリン', need:{egg:1, milk:1, sugar:1}, eat:18, mood:14, min:30},
  {id:'r_daigakuimo', n:'大学いも', need:{sweetpotato:1, sugar:1, oil:1, sesame:1}, eat:30, mood:14, min:20},
  {id:'r_crepe', n:'いちごクレープ', need:{flour:1, egg:1, milk:1, cream:1, ichigo:1}, eat:35, mood:20, min:20},
  {id:'r_yakiimo', n:'焼きいも', need:{sweetpotato:1}, eat:30, mood:12, min:40},
  {id:'r_smoothie', n:'フルーツスムージー', need:{banana:1, yogurt:1, milk:1, honey:1}, eat:20, mood:12, min:5},
  {id:'r_avocadodon', n:'アボカドまぐろ丼', need:{rice:1, avocado:1, maguro:1, soy:1}, eat:75, mood:22, min:8},
  {id:'r_lemonchicken', n:'鶏むねのレモンソテー', need:{chicken_breast:1, lemon:1, butter:1, rice:1}, eat:70, mood:16, min:15},
  {id:'r_tunamayo', n:'ツナマヨおにぎり', need:{rice:1, tuna_can:1, mayo:1, nori:1}, eat:45, mood:10, min:5},
  {id:'r_okranatto', n:'オクラなっとう丼', need:{okra:1, natto:1, rice:1}, eat:40, mood:8, min:5},
  {id:'r_edamame', n:'ゆでえだまめ', need:{edamame:1}, eat:15, mood:8, min:5},
  {id:'r_kabocha', n:'かぼちゃの煮物', need:{pumpkin:1, soy:1, sugar:1, dashi:1}, eat:30, mood:10, min:20},
  {id:'r_furofuki', n:'ふろふき大根', need:{daikon:1, miso:1, dashi:1}, eat:25, mood:9, min:30},
  {id:'r_broccolisalad', n:'ブロッコリーのたまごサラダ', need:{broccoli:1, mayo:1, egg:1}, eat:20, mood:7, min:8},
  {id:'r_sausageitame', n:'ウインナーとピーマン炒め', need:{sausage:1, greenpepper:1, ketchup:1}, eat:30, mood:9, min:8},
];

// ---- 道具 ----
add('tool', [
  {id:'fishing_set', n:'釣りセット', ic:'rod', p:0, nosell:1, desc:'最初から持っている釣りセット。お店では買えません'},
  {id:'hoe', n:'クワ', ic:'hoe', p:1980, desc:'畑をたがやします'},
  {id:'can', n:'じょうろ', ic:'drop', p:780, desc:'作物に水をあげます'},
  {id:'bugnet', n:'虫取り網', ic:'net', p:980, desc:'虫を捕まえます（かんたん）'},
  {id:'bugcage', n:'虫かご', ic:'box', p:680, desc:'虫を入れておけます（なくても捕まえられます）'},
  {id:'rake', n:'潮干狩り用の熊手', ic:'shell', p:580, desc:'砂浜で貝をほります'},
  {id:'bucket', n:'バケツ', ic:'bucket', p:398, desc:'貝や魚を入れて運びます'},
  {id:'shovel', n:'スコップ', ic:'shovel', p:1280, desc:'たくさんの貝を一度にほれます'},
  {id:'fertilizer', n:'肥料', ic:'sprout', p:698, use:1, desc:'作物の成長が少し早くなります'},
  {id:'bait', n:'釣りエサ（イソメ）', ic:'bug', p:330, use:1, desc:'魚がかかりやすくなります（10回分）'},
  {id:'lure', n:'ルアーセット', ic:'fish', p:1480, desc:'大物が少しかかりやすくなります'},
  {id:'cooler', n:'クーラーボックス', ic:'box', p:2980, desc:'魚が高く売れるようになります（鮮度キープ）'},
  {id:'lantern', n:'LEDランタン', ic:'bulb', p:2980, desc:'夜の虫取りで虫が見つけやすくなります'},
  {id:'toolkit', n:'カー用品工具セット', ic:'wrench', p:3980, desc:'車の調子を少し回復します'},
  {id:'detergent', n:'洗たく洗剤', ic:'washer', p:398, use:1, desc:'洗濯機で使います（20回分）'},
  {id:'shampoo', n:'シャンプー', ic:'hygiene', p:598, use:1, desc:'お風呂の気分アップが大きくなります'},
  {id:'bathsalt', n:'入浴剤', ic:'bath', p:298, use:1, desc:'お風呂で気分が大きく上がります'},
  {id:'umbrella', n:'ビニール傘', ic:'rain', p:550, desc:'左手か右手に持つと、雨の中でも気分が下がりません'},
  {id:'sleepingbag', n:'高級寝袋', ic:'bed', p:4980, desc:'テントでもぐっすり眠れます'},
  {id:'game_console', n:'ゲーム機', ic:'gamepad', p:32980, desc:'家で遊ぶと気分が大きく上がります'},
  {id:'earphones', n:'ワイヤレスイヤホン', ic:'music', p:3980, desc:'運転中の気分が上がりやすくなります'},
  {id:'camera_lens', n:'カメラレンズ', ic:'camera', p:12800, desc:'カメラアプリで望遠ができるようになります'},
  {id:'novel', n:'小説', ic:'book', p:1200, desc:'家で読むと気分が上がります'},
  {id:'magazine', n:'車の雑誌', ic:'book', p:680, desc:'読むと気分が上がります'},
  {id:'fish_book', n:'さかな図鑑', ic:'book', p:2200, desc:'釣れた魚の説明が見られます'},
  {id:'bug_book', n:'こんちゅう図鑑', ic:'book', p:2200, desc:'捕まえた虫の説明が見られます'},
  {id:'flower_bouquet', n:'花束', ic:'flower', p:1650, desc:'NPCにプレゼントすると仲良くなれます'},
  {id:'gift_sweets', n:'菓子折り', ic:'gift', p:1080, desc:'NPCにプレゼントすると仲良くなれます'},
]);

// ---- 種 ----
export const CROPS = {
  cabbage_s:  {n:'キャベツ', seed:198, days:5, yield:2, sell:180, color:0x8fd14f},
  tomato_s:   {n:'トマト', seed:298, days:6, yield:5, sell:90, color:0xe0412e},
  eggplant_s: {n:'ナス', seed:298, days:6, yield:4, sell:80, color:0x5b2a86},
  cucumber_s: {n:'きゅうり', seed:248, days:4, yield:5, sell:60, color:0x3f9b3a},
  potato_s:   {n:'じゃがいも', seed:398, days:7, yield:6, sell:70, color:0xc9a265},
  corn_s:     {n:'とうもろこし', seed:298, days:7, yield:3, sell:160, color:0xf2d43b},
  strawberry_s:{n:'いちご', seed:498, days:8, yield:8, sell:90, color:0xf03e5a},
  sunflower_s:{n:'ひまわり', seed:198, days:6, yield:1, sell:400, color:0xffc91f},
  radish_s:   {n:'ダイコン', seed:198, days:5, yield:1, sell:260, color:0xf3f3ee},
  rice_s:     {n:'お米（苗）', seed:598, days:10, yield:4, sell:420, color:0xd8c46a},
  carrot_s:   {n:'にんじん', seed:198, days:5, yield:4, sell:70, color:0xf08a24},
  watermelon_s:{n:'スイカ', seed:598, days:9, yield:1, sell:1500, color:0x2f8f3a},
  pumpkin_s:  {n:'かぼちゃ', seed:398, days:8, yield:2, sell:380, color:0xe58a1a},
  edamame_s:  {n:'えだまめ', seed:248, days:5, yield:3, sell:150, color:0x7fbf3f},
};
add('seed', Object.entries(CROPS).map(([id,c]) => ({id, n:c.n+'の種', ic:'seed', p:c.seed})));
add('crop', Object.entries(CROPS).map(([id,c]) => ({id:id.replace('_s','_c'), n:c.n, ic:'sprout', p:Math.round(c.sell*1.6), sell:c.sell})));

// ---- 魚 ----
// w: 'sea'|'river'|'pond'  t: 'day'|'night'|'any'  s: 季節(1春2夏3秋4冬, 0=通年)
export const FISH = [
  {id:'aji', n:'アジ', w:'sea', t:'any', s:0, r:30, sell:120, cm:[15,30]},
  {id:'tsukiuo', n:'ツキノウオ（満月の夜だけ）', w:'any', t:'night', s:0, r:12, sell:6000, cm:[40,90], moon:true},
  {id:'saba', n:'サバ', w:'sea', t:'day', s:3, r:22, sell:180, cm:[25,40]},
  {id:'iwashi', n:'イワシ', w:'sea', t:'any', s:0, r:30, sell:60, cm:[10,20]},
  {id:'kasago', n:'カサゴ', w:'sea', t:'night', s:0, r:14, sell:450, cm:[15,28]},
  {id:'mebaru', n:'メバル', w:'sea', t:'night', s:1, r:12, sell:380, cm:[15,30]},
  {id:'suzuki', n:'スズキ', w:'sea', t:'any', s:0, r:8, sell:900, cm:[40,90]},
  {id:'kurodai', n:'クロダイ', w:'sea', t:'any', s:0, r:6, sell:1200, cm:[30,55]},
  {id:'madai', n:'マダイ', w:'sea', t:'day', s:1, r:4, sell:2500, cm:[35,70]},
  {id:'hirame', n:'ヒラメ', w:'sea', t:'any', s:4, r:4, sell:2200, cm:[40,80]},
  {id:'karei', n:'カレイ', w:'sea', t:'day', s:4, r:10, sell:600, cm:[20,40]},
  {id:'tachiuo', n:'タチウオ', w:'sea', t:'night', s:3, r:7, sell:800, cm:[70,120]},
  {id:'ika', n:'アオリイカ', w:'sea', t:'night', s:3, r:7, sell:700, cm:[20,40]},
  {id:'tako', n:'マダコ', w:'sea', t:'day', s:2, r:6, sell:1000, cm:[30,60]},
  {id:'buri', n:'ブリ', w:'sea', t:'day', s:4, r:2, sell:3000, cm:[70,100]},
  {id:'maguro', n:'クロマグロ', w:'sea', t:'day', s:0, r:0.4, sell:15000, cm:[100,200]},
  {id:'fugu', n:'クサフグ', w:'sea', t:'any', s:0, r:12, sell:30, cm:[10,20]},
  {id:'hata', n:'キジハタ', w:'sea', t:'night', s:2, r:3, sell:1800, cm:[25,45]},
  {id:'oikawa', n:'オイカワ', w:'river', t:'day', s:0, r:28, sell:60, cm:[8,15]},
  {id:'ugui', n:'ウグイ', w:'river', t:'any', s:0, r:22, sell:80, cm:[15,30]},
  {id:'ayu', n:'アユ', w:'river', t:'day', s:2, r:10, sell:500, cm:[15,25]},
  {id:'yamame', n:'ヤマメ', w:'river', t:'day', s:1, r:7, sell:700, cm:[15,30]},
  {id:'iwana', n:'イワナ', w:'river', t:'day', s:3, r:5, sell:800, cm:[20,40]},
  {id:'nijimasu', n:'ニジマス', w:'river', t:'any', s:0, r:12, sell:400, cm:[25,45]},
  {id:'namazu', n:'ナマズ', w:'river', t:'night', s:2, r:8, sell:600, cm:[30,70]},
  {id:'unagi', n:'ウナギ', w:'river', t:'night', s:2, r:3, sell:2500, cm:[40,80]},
  {id:'koi', n:'コイ', w:'pond', t:'any', s:0, r:20, sell:300, cm:[30,80]},
  {id:'funa', n:'フナ', w:'pond', t:'any', s:0, r:26, sell:100, cm:[15,30]},
  {id:'bass', n:'ブラックバス', w:'pond', t:'any', s:0, r:14, sell:500, cm:[25,55]},
  {id:'gill', n:'ブルーギル', w:'pond', t:'day', s:0, r:22, sell:40, cm:[10,20]},
  {id:'zarigani', n:'アメリカザリガニ', w:'pond', t:'any', s:2, r:16, sell:50, cm:[8,14]},
  {id:'raigyo', n:'ライギョ', w:'pond', t:'day', s:2, r:4, sell:900, cm:[50,90]},
  {id:'boots', n:'古い長ぐつ', w:'any', t:'any', s:0, r:3, sell:0, junk:1},
  {id:'can_junk', n:'空き缶', w:'any', t:'any', s:0, r:3, sell:10, junk:1},
];
add('fish', FISH.map(f => ({id:'f_'+f.id, n:f.n, ic:f.junk?'trash':'fish', p:f.sell*2, sell:f.sell})));

// ---- 貝・磯の生き物（潮干狩り） ----
export const CLAMS = [
  {id:'asari', n:'アサリ', r:55, sell:30},
  {id:'hamaguri', n:'ハマグリ', r:12, sell:150},
  {id:'mategai', n:'マテガイ', r:12, sell:80},
  {id:'bakagai', n:'バカガイ', r:10, sell:60},
  {id:'kani', n:'コメツキガニ', r:8, sell:40},
  {id:'sakuragai', n:'サクラガイ', r:3, sell:300},
  {id:'stone', n:'きれいな小石', r:6, sell:5},
];
add('clam', CLAMS.map(c => ({id:'c_'+c.id, n:c.n, ic:'shell', p:c.sell*2, sell:c.sell})));

// ---- 虫 ----
// z: 'forest'|'park'|'field'|'river'  t, s は魚と同じ
export const BUGS = [
  {id:'kabuto', n:'カブトムシ', z:'forest', t:'night', s:2, r:10, sell:800, col:0x4a2a12, k:'beetle'},
  {id:'tsukichou', n:'ツキアカリチョウ（満月の夜だけ）', z:'forest', t:'night', s:0, r:8, sell:5000, col:0xc8d8ff, k:'butterfly', moon:true},
  {id:'hotaru2', n:'ギンボタル（満月の夜だけ）', z:'park', t:'night', s:0, r:8, sell:3500, col:0xd8f0ff, k:'firefly', moon:true},
  {id:'nokogiri', n:'ノコギリクワガタ', z:'forest', t:'night', s:2, r:8, sell:1200, col:0x5a2e10, k:'stag'},
  {id:'miyama', n:'ミヤマクワガタ', z:'forest', t:'any', s:2, r:5, sell:1800, col:0x3d2a18, k:'stag'},
  {id:'ookuwa', n:'オオクワガタ', z:'forest', t:'night', s:2, r:1, sell:8000, col:0x111111, k:'stag'},
  {id:'kanabun', n:'カナブン', z:'forest', t:'day', s:2, r:14, sell:60, col:0x2f6b3a, k:'beetle'},
  {id:'tamamushi', n:'タマムシ', z:'forest', t:'day', s:2, r:3, sell:900, col:0x1fa36a, k:'beetle'},
  {id:'monshiro', n:'モンシロチョウ', z:'field', t:'day', s:1, r:25, sell:30, col:0xf6f6f0, k:'butterfly'},
  {id:'ageha', n:'アゲハチョウ', z:'park', t:'day', s:2, r:12, sell:120, col:0xf2d23b, k:'butterfly'},
  {id:'oomurasaki', n:'オオムラサキ', z:'forest', t:'day', s:2, r:3, sell:1500, col:0x5b3aa8, k:'butterfly'},
  {id:'aburazemi', n:'アブラゼミ', z:'park', t:'day', s:2, r:24, sell:40, col:0x6b4a2a, k:'cicada'},
  {id:'minmin', n:'ミンミンゼミ', z:'park', t:'day', s:2, r:16, sell:60, col:0x3a6b4a, k:'cicada'},
  {id:'shiokara', n:'シオカラトンボ', z:'river', t:'day', s:2, r:18, sell:50, col:0x7fa8d8, k:'dragonfly'},
  {id:'oniyanma', n:'オニヤンマ', z:'river', t:'day', s:2, r:4, sell:600, col:0x1c1c1c, k:'dragonfly'},
  {id:'akatombo', n:'アキアカネ', z:'field', t:'day', s:3, r:20, sell:60, col:0xd8402a, k:'dragonfly'},
  {id:'batta', n:'トノサマバッタ', z:'field', t:'day', s:0, r:22, sell:30, col:0x6f9b35, k:'grasshopper'},
  {id:'kamakiri', n:'オオカマキリ', z:'field', t:'day', s:3, r:9, sell:150, col:0x5fa040, k:'mantis'},
  {id:'tentou', n:'ナナホシテントウ', z:'park', t:'day', s:1, r:18, sell:40, col:0xe22a2a, k:'ladybug'},
  {id:'hotaru', n:'ゲンジボタル', z:'river', t:'night', s:2, r:10, sell:300, col:0xd8ff6a, k:'firefly'},
  {id:'koorogi', n:'エンマコオロギ', z:'field', t:'night', s:3, r:20, sell:30, col:0x2a1a10, k:'grasshopper'},
  {id:'suzumushi', n:'スズムシ', z:'park', t:'night', s:3, r:10, sell:200, col:0x2a2010, k:'grasshopper'},
  {id:'kirigirisu', n:'キリギリス', z:'field', t:'day', s:2, r:8, sell:180, col:0x4f8a2a, k:'grasshopper'},
  {id:'dango', n:'ダンゴムシ', z:'park', t:'any', s:0, r:20, sell:10, col:0x555560, k:'ladybug'},
];
add('bug', BUGS.map(b => ({id:'b_'+b.id, n:b.n, ic:'bug', p:b.sell*2, sell:b.sell})));

// ---- 森の幸（地面に生えている。拾って売る・食べる） ----
// z: 'forest'|'park'|'field'  s: 季節(0=通年)  eat: 生で食べられる  grill: 焼いて食べられる
export const FORAGE = [
  {id:'noichigo', n:'野いちご', z:'field', s:1, r:22, sell:60, eat:6, mood:4, k:'berry', col:0xe8303a},
  {id:'kiichigo', n:'木いちご', z:'forest', s:2, r:16, sell:80, eat:6, mood:4, k:'berry', col:0xf08a24},
  {id:'blueberry', n:'ブルーベリー', z:'park', s:2, r:14, sell:120, eat:7, mood:5, k:'berry', col:0x3a4ab0},
  {id:'akebi', n:'あけび', z:'forest', s:3, r:8, sell:220, eat:10, mood:6, k:'fruit', col:0x9a6ac8},
  {id:'kuri', n:'くり', z:'forest', s:3, r:16, sell:90, grill:12, k:'nut', col:0x7a4a2a},
  {id:'donguri', n:'どんぐり', z:'park', s:3, r:24, sell:5, k:'nut', col:0x8a5a2a},
  {id:'shiitake', n:'シイタケ', z:'forest', s:0, r:18, sell:110, grill:10, k:'mush', col:0x7a4a2a},
  {id:'maitake', n:'マイタケ', z:'forest', s:3, r:8, sell:300, grill:14, k:'mush', col:0x8a7a6a},
  {id:'nameko', n:'ナメコ', z:'forest', s:3, r:10, sell:150, grill:9, k:'mush', col:0xd8902a},
  {id:'enoki', n:'エノキ', z:'forest', s:4, r:12, sell:90, grill:8, k:'mush', col:0xf4f0e0},
  {id:'matsutake', n:'マツタケ', z:'forest', s:3, r:1.5, sell:6000, grill:30, k:'mush', col:0xa8845a},
  {id:'beni', n:'ベニテングタケ（毒）', z:'forest', s:0, r:5, sell:30, k:'mush', col:0xe82a2a, poison:1},
  {id:'takenoko', n:'タケノコ', z:'forest', s:1, r:10, sell:400, grill:16, k:'shoot', col:0xc8a05a},
  {id:'fukinoto', n:'ふきのとう', z:'field', s:1, r:12, sell:150, grill:6, k:'shoot', col:0x9ad85a},
  {id:'tsukushi', n:'つくし', z:'field', s:1, r:18, sell:40, grill:4, k:'shoot', col:0xc8a07a},
  {id:'yomogi', n:'よもぎ', z:'field', s:0, r:16, sell:30, k:'leaf', col:0x6a9a4a},
];
add('pet', [{id:'petfood', n:'ペットフード', ic:'paw', p:280, desc:'ペットのごはん。ペットアプリやバッグからあげられます'}, {id:'pettoy', n:'ペットのおもちゃ', ic:'paw', p:680, desc:'ペットとあそぶと、なかよし度がたくさん上がります'}]);
add('craft', [{id:'origami', n:'折り紙', ic:'sparkle', p:300, nosell:true, desc:'何回折ってもなくならない折り紙。バッグの「折る」で遊べます'}, {id:'ori_1', n:'折り紙作品（かんたん）', ic:'sparkle', p:100, sell:60}, {id:'ori_2', n:'折り紙作品（なかなか）', ic:'sparkle', p:250, sell:150}, {id:'ori_3', n:'折り紙作品（力作）', ic:'star', p:600, sell:350}]);
add('forage', FORAGE.map(f => ({id:'g_'+f.id, n:f.n, ic: f.k==='mush'?'leaf':f.k==='berry'||f.k==='fruit'?'apple':'sprout', p:f.sell*2, sell:f.sell, eat:f.eat, mood:f.mood, grill:f.grill, poison:f.poison, desc: f.poison ? '食べられません。昆虫ショップや直売所では売れます' : f.eat ? '生でそのまま食べられます' : f.grill ? '焼くと食べられます' : '売ることができます'})));

// ---- 服（コーデ）：トップス10・ボトムス6・ぼうし5・くつ4 種類 × 20色 = 500種類 ----
const COLORS = [['ホワイト',0xf4f4f0],['ブラック',0x26262a],['ネイビー',0x23345e],['レッド',0xd83a3a],['オレンジ',0xff9f2d],['イエロー',0xf2d23b],['ミント',0x7fd8b8],['スカイ',0x7fbfff],['ピンク',0xf7a6c4],['ラベンダー',0xb9a3e8],['ベージュ',0xd9c4a0],['カーキ',0x7a7a4a],['ブラウン',0x7a4a2a],['グレー',0x8a8a92],['ワイン',0x7a1f2e],['ターコイズ',0x2ab0b0],['オリーブ',0x6b7a3a],['コーラル',0xff7a6a],['チャコール',0x3a3a40],['クリーム',0xf4ecd0]];
export const CLOTH_STYLES = {
  top: [['basic','Tシャツ',1990,'cl_top_'],['hoodie','パーカー',3990,'cl_top2_'],['shirt','シャツ',2990],['polo','ポロシャツ',2490],['sweater','セーター',3490],['jacket','ジャケット',5990],['coat','コート',7990],['tank','タンクトップ',1490],['border','ボーダーT',2290],['cardigan','カーディガン',3290]],
  bottom: [['basic','パンツ',2990,'cl_bottom_'],['jeans','ジーンズ',3990],['shorts','ショートパンツ',1990],['skirt','スカート',2990],['chino','チノパン',3490],['jogger','ジョガーパンツ',2990]],
  hat: [['basic','キャップ',1990,'cl_hat_'],['beanie','ニット帽',1490],['hat','ハット',2990],['beret','ベレー帽',2490],['bucket','バケットハット',1990]],
  shoes: [['basic','スニーカー',4990,'cl_shoes_'],['boots','ブーツ',7990],['sandal','サンダル',1990],['loafer','ローファー',6990]],
};
export const CLOTHES = [];
for (const [slot, styles] of Object.entries(CLOTH_STYLES)) for (const [style, label, price, oldPrefix] of styles) for (const [cn, col] of COLORS) {
  const hex = col.toString(16);
  const id = oldPrefix ? oldPrefix + hex : `cl_${slot}_${style}_${hex}`;   // 前からある服は同じIDのまま
  const c = { id, n: `${cn}の${label}`, slot, col, style, label };
  CLOTHES.push(c);
  ITEMS[id] = { id, n: c.n, ic: slot === 'hat' ? 'hat' : slot === 'shoes' ? 'walk' : slot === 'bottom' ? 'layers' : 'shirt', p: price, cat: 'clothes', slot, col, style };
}
export const clothId = (slot, style, col) => (CLOTHES.find(c => c.slot === slot && c.style === style && c.col === col) || {}).id;
// 最初から持っている15着
export const STARTER_CLOTHES = [['top','basic',0xf4f4f0],['top','border',0x23345e],['top','hoodie',0x8a8a92],['top','shirt',0x7fbfff],['bottom','jeans',0x23345e],['bottom','chino',0xd9c4a0],['bottom','shorts',0x7a7a4a],['bottom','basic',0x26262a],['hat','basic',0xd83a3a],['hat','beanie',0x8a8a92],['hat','bucket',0xd9c4a0],['shoes','basic',0xf4f4f0],['shoes','boots',0x7a4a2a],['shoes','sandal',0x26262a],['shoes','basic',0x26262a]];

// ---- 店（チェーンごとに品ぞろえが違います） ----
// kind: 施設の種類。job: バイトの種類。buy: 売っている物。sell: 買い取る物のカテゴリ
export const CHAINS = {
  conv_a: {kind:'conv', n:'まいにちマート', color:'#2f9e6a', sub:'24時間営業', ic:'store', job:'register', wage:1150,
    buy:['onigiri_sake','onigiri_tuna','onigiri_mentai','bento_karaage','bento_hamburg','sandwich','cupnoodle','karaage_bou','nikuman','coffee_s','tea','energy','pudding','icecream','chips','water','umbrella','magazine','gift_sweets']},
  conv_b: {kind:'conv', n:'ルミナスストア', color:'#2b6fd6', sub:'からあげが自慢', ic:'store', job:'register', wage:1160,
    buy:['onigiri_ume','onigiri_tuna','bento_makunouchi','bento_noriben','yakisoba','pasta_c','oden','melonpan','coffee_s','milk_tea','sports','choco','dorayaki','daifuku','icecream','water','umbrella','novel']},
  conv_c: {kind:'conv', n:'こもれびストア', color:'#e0742a', sub:'できたてのお弁当', ic:'store', job:'register', wage:1140,
    buy:['onigiri_sake','onigiri_ume','gyudon_c','bento_hamburg','salad','sandwich','cupnoodle','nikuman','oden','coffee_s','tea','energy','pudding','chips','choco','water','umbrella']},
  super_a: {kind:'super', n:'やさいの森', color:'#4caf50', sub:'新鮮な野菜と食材', ic:'cart', job:'sort', wage:1100,
    buy:['petfood','pettoy','rice','egg','milk','pork','chicken','beef','salmon','cabbage','carrot','onion','potato','tomato','tofu','miso','curry_roux','noodle','natto','bread_loaf','banana','apple','yogurt','juice','croquette','tonkatsu','sushi_pack','eggplant','cucumber','greenpepper','spinach','daikon','negi','garlic','ginger','mushroom','broccoli','pumpkin','lettuce','corn','moyashi','sweetpotato','lemon','hakusai','okra','avocado','ground_meat','bacon','sausage','ham','shrimp','saba','squid','asari','chikuwa','kanikama','chicken_breast','tuna_can','mentaiko','pork_loin','soba','somen','flour','panko','okonomi','mochi','gyoza_skin','harumaki','macaroni','nori','kimchi','edamame','soy','sugar','oil','mayo','ketchup','butter','dashi','sauce','cream','stew_roux','hayashi_roux','mapo_sauce','cheese_shred','sesame','honey','choco_bar','mirin','vinegar','anko','maguro','ichigo'], sellCat:['crop','forage']},
  super_b: {kind:'super', n:'ドカ盛り業務スーパー', color:'#c62828', sub:'大容量でお得', ic:'cart', job:'sort', wage:1120,
    buy:['petfood','pettoy','rice','egg','pork','chicken','udon_frozen','gyoza_frozen','pasta_big','cabbage','onion','potato','tofu','curry_roux','noodle','croquette','juice','water','chips','moyashi','negi','ground_meat','sausage','chicken_breast','flour','panko','okonomi','somen','soba','mochi','gyoza_skin','macaroni','soy','sugar','oil','mayo','ketchup','sauce','dashi','mapo_sauce','kimchi','tuna_can','cheese_shred','edamame'], disc:0.88},
  super_c: {kind:'super', n:'グランマルシェ', color:'#6d4c41', sub:'こだわりの高級食材', ic:'cart', job:'register', wage:1200,
    buy:['wagyu','fruit_set','melon','cheese','eel','salmon','beef','egg','milk','tomato','sushi_pack','bread_loaf','apple','mikan','yogurt','juice','flower_bouquet','gift_sweets','maguro','shrimp','ichigo','butter','cream','avocado','honey','bacon','pork_loin','mentaiko','lemon','asari','anko','mirin'], prem:1.15},
  home_a: {kind:'home', n:'ドッシリホーム', color:'#ef6c00', sub:'ホームセンター', ic:'hammer', job:'sort', wage:1120,
    buy:['seed_flower','petfood','pettoy','hoe','can','bugnet','bugcage','rake','bucket','shovel','fertilizer','bait','lantern','toolkit','detergent','umbrella','sleepingbag', ...Object.keys(CROPS)]},
  home_b: {kind:'home', n:'くらしのDIY館', color:'#00897b', sub:'園芸と工具の専門店', ic:'hammer', job:'sort', wage:1100,
    buy:['seed_flower','petfood','pettoy','hoe','can','fertilizer','rake','bucket','shovel','bugnet','toolkit','detergent','shampoo','bathsalt', 'tomato_s','cucumber_s','eggplant_s','strawberry_s','watermelon_s','pumpkin_s','edamame_s','sunflower_s','rice_s']},
  tackle: {kind:'tackle', n:'つりぐのウミネコ', color:'#0277bd', sub:'釣具店', ic:'rod', job:'register', wage:1080,
    buy:['bait','lure','cooler','bucket','rake','fish_book'], sellCat:['fish']},
  fishmarket: {kind:'fishmarket', n:'みなと魚市場', color:'#01579b', sub:'魚と貝を高く買い取ります', ic:'fish', job:'sort', wage:1250,
    buy:['salmon','sushi_pack','eel','maguro','shrimp','saba','squid','asari','mentaiko','chikuwa','kanikama','nori'], sellCat:['fish','clam'], sellBonus:1.15},
  farmstand: {kind:'farmstand', n:'JAこしがや直売所', color:'#689f38', sub:'作物を買い取ります・畑レンタル', ic:'sprout', job:'sort', wage:1100,
    buy:['cabbage','carrot','tomato','potato','onion','rice','eggplant','cucumber','greenpepper','spinach','daikon','negi','pumpkin','sweetpotato','hakusai','okra','mushroom','ichigo', ...Object.keys(CROPS).slice(0,6)], sellCat:['crop','forage'], sellBonus:1.2},
  bugshop: {kind:'bugshop', n:'むしむしハウス', color:'#8d6e63', sub:'昆虫ショップ・虫の買い取り', ic:'bug', job:'register', wage:1050,
    buy:['bugnet','bugcage','lantern','bug_book'], sellCat:['bug'], sellBonus:1.1},
  recycle: {kind:'recycle', n:'もったいないリサイクル', color:'#546e7a', sub:'なんでも買い取ります（少し安め）', ic:'sell', job:'sort', wage:1050,
    buy:['magazine','novel','umbrella','game_console'], sellCat:['fish','clam','bug','crop','forage','tool','clothes','craft'], sellBonus:0.6},
  cloth_a: {kind:'cloth', n:'ゆるっとウェア', color:'#ad1457', sub:'ベーシック服', ic:'shirt', job:'sort', wage:1100, buyCat:'clothes_a'},
  cloth_b: {kind:'cloth', n:'STREET PARADE', color:'#283593', sub:'ストリート服', ic:'hat', job:'register', wage:1120, buyCat:'clothes_b'},
  elec: {kind:'elec', n:'デンキのヒカリ', color:'#fbc02d', sub:'家電量販店', ic:'plug', job:'register', wage:1150,
    buy:['game_console','earphones','camera_lens','lantern']},
  drug: {kind:'drug', n:'すこやかドラッグ', color:'#7cb342', sub:'ドラッグストア', ic:'pill', job:'register', wage:1120,
    buy:['energy','sports','water','shampoo','bathsalt','detergent','chips','choco','yogurt','juice']},
  book: {kind:'book', n:'ほんのいずみ書店', color:'#5d4037', sub:'本屋さん', ic:'book', job:'sort', wage:1050,
    buy:['novel','magazine','fish_book','bug_book']},
  cafe: {kind:'cafe', n:'カフェ ふわり', color:'#8d6e63', sub:'カフェ', ic:'coffee', job:'recipe', wage:1180,
    buy:['cafe_latte','cake','cafe_sand','pancake','coffee_s']},
  burger: {kind:'burger', n:'もぐもぐバーガー', color:'#e53935', sub:'ファストフード', ic:'food', job:'recipe', wage:1130,
    buy:['burger','fries','burger_set','juice','icecream']},
  diner: {kind:'diner', n:'まんぷく食堂', color:'#f57c00', sub:'定食屋', ic:'bento', job:'recipe', wage:1200,
    buy:['teishoku','curry','gyudon','ramen']},
  ramen: {kind:'diner', n:'らーめん ゆげ', color:'#bf360c', sub:'ラーメン店', ic:'food', job:'recipe', wage:1180, buy:['ramen','gyudon']},
  sushi: {kind:'diner', n:'回転すし まわる海', color:'#0288d1', sub:'寿司', ic:'fish', job:'recipe', wage:1250, buy:['sushi_set','sushi_pack']},
  yakiniku: {kind:'diner', n:'焼肉 じゅうじゅう', color:'#4e342e', sub:'焼肉店', ic:'flame', job:'recipe', wage:1300, buy:['yakiniku']},
  gas_a: {kind:'gas', n:'ハヤテ石油', color:'#d32f2f', sub:'ガソリンスタンド', ic:'fuel', job:'fuel', wage:1200, buy:[]},
  gas_b: {kind:'gas', n:'みどりエネルギー', color:'#388e3c', sub:'ガソリン・EV充電', ic:'fuel', job:'fuel', wage:1180, buy:[]},
  dealer: {kind:'dealer', n:'カーランド', color:'#37474f', sub:'新車・中古車ディーラー', ic:'car', job:'register', wage:1300, buy:[]},
  realty: {kind:'realty', n:'すまいる不動産', color:'#00796b', sub:'家の購入・賃貸', ic:'house', buy:[]},
  cityhall: {kind:'cityhall', n:'しやくしょ（市役所）', color:'#455a64', sub:'税金・料金の確認', ic:'bank', buy:[]},
  delivery: {kind:'delivery', n:'はやぶさ宅配', color:'#1565c0', sub:'配達ドライバー募集中', ic:'truck', job:'drive', wage:1500, buy:[]},
  pizza: {kind:'delivery', n:'ピザ・マルゲリ', color:'#c62828', sub:'ピザ配達', ic:'food', job:'drive', wage:1300, buy:['burger_set']},
  sento: {kind:'sento', n:'銭湯 まつのゆ', color:'#3949ab', sub:'銭湯（520円）', ic:'bath', job:'sort', wage:1080, buy:[]},
  capsule: {kind:'hotel', n:'カプセルホテル ねむり', color:'#5e35b1', sub:'一晩 3,500円', ic:'bed', job:'register', wage:1150, buy:[]},
  hotel: {kind:'hotel', n:'シティホテル ルナ', color:'#4527a0', sub:'一晩 12,000円', ic:'bed', job:'register', wage:1250, buy:[]},
  camp: {kind:'camp', n:'かわらキャンプ場', color:'#558b2f', sub:'テントが張れます', ic:'tent', buy:['bait','water','onigiri_sake','cupnoodle']},
  hospital: {kind:'hospital', n:'まちの総合病院', color:'#2a8ad8', sub:'診察・けんこう相談', ic:'pill', job:'register', wage:1400, buy:[]},
  post: {kind:'post', n:'まちライフ郵便局', color:'#d8402a', sub:'手紙・小包・切手', ic:'mail', job:'sort', wage:1150, buy:['kitte_1','kitte_2','kitte_3','kitte_4','kitte_5','letter_set']},
  bank: {kind:'bank', n:'たいよう銀行', color:'#2a7a5a', sub:'預金・ローン', ic:'bank', buy:[]},
  library: {kind:'library', n:'まちの図書館', color:'#7a5a4a', sub:'本を読む・借りる', ic:'book', buy:[]},
  salon: {kind:'salon', n:'ヘアサロン きらり', color:'#d84a8a', sub:'髪型・髪の色', ic:'sparkle', job:'register', wage:1200, buy:[]},
  koban: {kind:'koban', n:'まちの交番', color:'#1a3a7a', sub:'道案内・落とし物', ic:'user', buy:[]},
  cinema: {kind:'cinema', n:'シネマ ほしぞら', color:'#3a2a5a', sub:'映画館', ic:'eye', job:'register', wage:1150, buy:['popcorn','juice']},
  arcade: {kind:'arcade', n:'ゲームセンター ピコピコ', color:'#e8402a', sub:'クレーンゲーム', ic:'gamepad', job:'register', wage:1100, buy:[]},
  karaoke: {kind:'karaoke', n:'カラオケ うたごえ', color:'#a83ad8', sub:'カラオケ', ic:'music', job:'register', wage:1100, buy:['juice','fries']},
  bowling: {kind:'bowling', n:'ボウリング ストライク', color:'#2a5ad8', sub:'ボウリング場', ic:'target', job:'register', wage:1100, buy:['juice']},
  aquarium: {kind:'aquarium', n:'うみの水族館', color:'#1a8ad8', sub:'水族館・魚の寄付', ic:'fish', job:'sort', wage:1200, buy:[]},
  zoo: {kind:'zoo', n:'まちの動物園', color:'#6a8a3a', sub:'動物園', ic:'paw', job:'sort', wage:1150, buy:['icecream']},
  amusement: {kind:'amusement', n:'ゆめいろ遊園地', color:'#e84a8a', sub:'観覧車・ジェットコースター', ic:'star', job:'register', wage:1200, buy:['icecream','popcorn']},
  pool: {kind:'pool', n:'スポーツセンター', color:'#2aa8c8', sub:'プール・ジム', ic:'drop', job:'register', wage:1100, buy:['water','juice']},
  famires: {kind:'diner', n:'ファミリーレストラン にこにこ', color:'#f2a020', sub:'ファミレス', ic:'food', job:'recipe', wage:1150, buy:['teishoku','curry','burger_set','pancake','cake','juice']},
  petshop: {kind:'petshop', n:'ペットショップ わんにゃん', color:'#e8a020', sub:'ペット用品・ペットをむかえる', ic:'paw', job:'register', wage:1100, buy:['petfood','pettoy']},
  florist: {kind:'florist', n:'花屋 はなことば', color:'#e86a9a', sub:'花束・花のたね', ic:'flower', job:'register', wage:1080, buy:['flower_bouquet','seed_flower']},
  station: {kind:'station', n:'駅', color:'#2a6a3a', sub:'まちライフ鉄道', ic:'route', buy:[]},
  airport: {kind:'airport', n:'まちライフ空港', color:'#3a6ad8', sub:'ほかの島への飛行機', ic:'wind', job:'register', wage:1400, buy:['onigiri_sake','juice']},
  ferry: {kind:'ferry', n:'フェリーターミナル', color:'#1a6ad8', sub:'車ごと島へ', ic:'boat', buy:[]},
  // 現実にあるもの（v3.22.0）
  jinja: {kind:'jinja', n:'まちの神社', color:'#c8302a', sub:'お参り・おみくじ・初詣', ic:'gift', buy:['omamori','amazake']},
  rentacar: {kind:'rentacar', n:'まちライフレンタカー', color:'#2a9ad8', sub:'車を1日借りられる', ic:'car', buy:[]},
  onsen: {kind:'onsen', n:'湯けむりの宿 まちの湯', color:'#8a4a2a', sub:'日帰り温泉・宿泊', ic:'bath', job:'sort', wage:1200, buy:['onsen_tamago','coffee_milk']},
  takarakuji: {kind:'takarakuji', n:'宝くじ売り場 チャンスセンター', color:'#e8b020', sub:'ジャンボ・スクラッチ', ic:'ticket', buy:[]},
  observ: {kind:'observ', n:'まちライフスカイタワー', color:'#3a7ad8', sub:'高さ150mの展望台', ic:'eye', buy:[]},
  stadium: {kind:'stadium', n:'まちライフスタジアム', color:'#2a8a4a', sub:'野球・サッカー観戦', ic:'trophy', job:'register', wage:1250, buy:[]},
  golf: {kind:'golf', n:'ゴルフ練習場 ナイスショット', color:'#4aa84a', sub:'打ちっぱなし', ic:'flag', buy:[]},
  ski: {kind:'ski', n:'ゆきやまスキー場', color:'#5ab0e8', sub:'冬だけオープン（12〜3月）', ic:'snow', buy:[]},
  batting: {kind:'batting', n:'バッティングセンター カキーン', color:'#d8602a', sub:'ホームランをねらえ', ic:'target', buy:[]},
  // くらしに役立つ建物（v3.18.0）
  school: {kind:'school', n:'まちライフ自動車教習所', color:'#2a8a5a', sub:'免許のランクアップ・教習コース', ic:'car', buy:[]},
  coinpark: {kind:'coinpark', n:'まちパーク', color:'#f2b01d', sub:'コインパーキング（車をあずける）', ic:'parking', buy:[]},
  evcharge: {kind:'evcharge', n:'ヒカリEVチャージ', color:'#1aa89a', sub:'電気自動車の急速充電', ic:'bolt', buy:[]},
  laundry: {kind:'laundry', n:'コインランドリー ふわふわ', color:'#3a9ad8', sub:'洗濯・乾燥', ic:'washer', job:'sort', wage:1050, buy:['detergent']},
  hellowork: {kind:'hellowork', n:'まちライフ ハローワーク', color:'#2a6ab8', sub:'お仕事の紹介', ic:'briefcase', buy:[]},
  moving: {kind:'moving', n:'まちライフ引越センター', color:'#e8742a', sub:'家具をまとめて運ぶ', ic:'truck', job:'sort', wage:1300, buy:[]},
  cleancenter: {kind:'cleancenter', n:'まちのクリーンセンター', color:'#4a9a4a', sub:'ゴミ処理・リサイクル（エコポイント）', ic:'trash', buy:[]},
  mobile: {kind:'mobile', n:'ウォッチショップ ピピッ', color:'#6a4ad8', sub:'スマートウォッチのアップグレード', ic:'phone', job:'register', wage:1150, buy:[]},
  photostudio: {kind:'photostudio', n:'写真館 えがお', color:'#c8783a', sub:'写真のプリント・額', ic:'camera', buy:[]},
  firestation: {kind:'firestation', n:'まちライフ消防署', color:'#d8302a', sub:'見学・火事のお知らせ', ic:'flame', buy:[]},
  kishodai: {kind:'kishodai', n:'まちライフ気象台', color:'#3a8ac8', sub:'天気とイベントの予報', ic:'cloud', buy:[]},
  park_shop: {kind:'kiosk', n:'こうえん売店', color:'#9e9d24', sub:'売店', ic:'store', job:'register', wage:1050, buy:['icecream','water','tea','dorayaki','bugnet']},
};
// バイトの時給（2.5倍に）
for (const k in CHAINS) if (CHAINS[k].wage) CHAINS[k].wage = Math.round(CHAINS[k].wage * 2.5 / 10) * 10;
// 服屋の品ぞろえ
const A_STYLES = ['basic','shirt','polo','sweater','cardigan','coat','chino','skirt','hat','beret','loafer','sandal'];
CHAINS.cloth_a.buy = CLOTHES.filter(c => A_STYLES.includes(c.style) && !(c.slot === 'shoes' && c.style === 'basic') && !(c.slot === 'hat' && c.style === 'basic')).map(c=>c.id);
CHAINS.cloth_b.buy = CLOTHES.filter(c => !CHAINS.cloth_a.buy.includes(c.id)).map(c=>c.id);

// ---- 車 ----
// spd: 最高速km/h, acc: 0-100加速の目安(秒), fuel: タンクL, eff: 燃費km/L, type: モデル形状
export const CARS = [
  {id:'bicycle', n:'ママチャリ', maker:'サイクルハウス', p:2000, spd:28, acc:12, fuel:0, eff:0, type:'bicycle', seats:1, desc:'燃料いらず。のんびり移動'},
  {id:'poko_used', n:'ポコ（中古・10年落ち）', maker:'ミナト自動車', p:7600, spd:120, acc:16, fuel:30, eff:18, type:'kei', seats:4, used:1, desc:'お手頃な中古の軽自動車'},
  {id:'leafy_used', n:'リーフィ（中古）', maker:'ソラ自動車', p:10400, spd:150, acc:13, fuel:40, eff:17, type:'compact', seats:5, used:1, desc:'走りやすい中古コンパクト'},
  {id:'hakobi', n:'ハコビ（軽トラ）', maker:'ミナト自動車', p:19600, spd:115, acc:17, fuel:34, eff:16, type:'kei_truck', seats:2, desc:'荷台つき。農業のおともに'},
  {id:'poko', n:'ポコ', maker:'ミナト自動車', p:27600, spd:130, acc:14, fuel:27, eff:24, type:'kei', seats:4, desc:'丸くてかわいい軽自動車'},
  {id:'leafy', n:'リーフィ', maker:'ソラ自動車', p:37800, spd:170, acc:11, fuel:40, eff:21, type:'compact', seats:5, desc:'街乗りにちょうどいいコンパクトカー'},
  {id:'altis', n:'アルティス', maker:'ソラ自動車', p:64000, spd:200, acc:8.5, fuel:50, eff:16, type:'sedan', seats:5, desc:'上品なセダン'},
  {id:'famiel', n:'ファミール', maker:'カエデモーターズ', p:69600, spd:175, acc:10.5, fuel:55, eff:14, type:'minivan', seats:7, desc:'家族みんなで乗れるミニバン'},
  {id:'landhawk', n:'ランドホーク', maker:'カエデモーターズ', p:85600, spd:190, acc:9, fuel:60, eff:12, type:'suv', seats:5, desc:'力強いSUV'},
  {id:'pico_ev', n:'ピコEV（電気自動車）', maker:'ヒカリEV', p:42000, spd:130, acc:9.5, fuel:32, eff:8, type:'compact', seats:4, ev:1, desc:'小さくて安い電気自動車。EVチャージで急速充電'},
  {id:'thunder_ev', n:'サンダーGT（電気自動車）', maker:'ヒカリEV', p:168000, spd:260, acc:3.4, fuel:90, eff:6, type:'sports', seats:2, ev:1, desc:'電気で走るスポーツカー。加速がすごい'},
  {id:'volte', n:'ボルテ（電気自動車）', maker:'ヒカリEV', p:96000, spd:180, acc:6.5, fuel:60, eff:7, type:'ev', seats:5, ev:1, desc:'静かで速い電気自動車。家で充電できます'},
  {id:'strada', n:'ストラーダ GT', maker:'ハヤブサ', p:136000, spd:260, acc:4.8, fuel:65, eff:10, type:'sports', seats:2, desc:'低くて速いスポーツカー'},
  {id:'van', n:'ハコバン', maker:'ミナト自動車', p:52000, spd:150, acc:13, fuel:55, eff:11, type:'van', seats:2, desc:'配達バイトにぴったりのバン'},
  {id:'regalia', n:'レガリア', maker:'ノーブル', p:240000, spd:250, acc:5.5, fuel:80, eff:9, type:'luxury', seats:5, desc:'最高級セダン'},
  {id:'fulmine', n:'フルミネ', maker:'ハヤブサ', p:560000, spd:330, acc:2.9, fuel:80, eff:6, type:'super', seats:2, desc:'夢のスーパーカー'},
];
export const CAR_COLORS = [0xf4f4f2,0x1b1b1f,0xc8ccd2,0xd22f2f,0x1f5fbf,0xff9f2d,0x2f8f5a,0xf2d23b,0xf7a6c4,0x7fd8d0,0x5a3a8a,0x8a6a4a];

// ---- 家 ----
// lot: 'camp'|'res'|'down'|'farm'|'beach'  room: 室内サイズ[w,d]
export const HOUSES = [
  {id:'tent', n:'テント', p:0, kind:'tent', room:[4.4,4.4], lot:'camp', tax:0, desc:'最初から持っているテント。キャンプ場に張ってあります'},
  {id:'apt_1k', n:'コーポさくら（1K）', p:9400, rent:190, kind:'apt', room:[6,8], lot:'res', desc:'駅近のワンルーム'},
  {id:'kominka', n:'田園の古民家', p:17500, rent:160, kind:'kominka', room:[12,10], lot:'farm', desc:'畑が近い広い古民家（畑3マスつき）', field:9},
  {id:'cottage', n:'海辺のコテージ', p:30600, kind:'cottage', room:[10,8], lot:'beach', desc:'海と釣り場がすぐそば'},
  {id:'mansion_2ldk', n:'グランシティ（2LDK）', p:46900, rent:480, kind:'mansion', room:[11,9], lot:'down', desc:'都心のマンション'},
  {id:'house', n:'一戸建て（4LDK）', p:62500, kind:'house', room:[14,11], lot:'res', desc:'庭つきの一戸建て'},
  {id:'tower', n:'スカイタワー最上階', p:150000, kind:'tower', room:[16,12], lot:'down', desc:'都心の夜景が見えるタワーマンション'},
  {id:'villa', n:'丘の上の大豪邸', p:306000, kind:'villa', room:[22,16], lot:'res', desc:'プールつきの大豪邸'},
];

// ---- バイト（ミニゲーム）----
export const JOB_TYPES = {
  register: {n:'レジ打ち', ic:'register', desc:'お客さんの商品を正しく打って、おつりを渡します'},
  sort: {n:'品出し・仕分け', ic:'box', desc:'商品を正しい棚に並べます'},
  recipe: {n:'調理・ドリンク作り', ic:'chef', desc:'注文どおりの順番で材料を入れます'},
  fuel: {n:'給油スタッフ', ic:'fuel', desc:'お客さんの車に正しい燃料を入れます'},
  drive: {n:'配達ドライバー', ic:'truck', desc:'荷物を制限時間内に届けます（車が必要）'},
};

// ---- 光熱費・税金（かなり安め） ----
export const BILLS = {
  elecBase: 600, elecPerKwh: 6,   // 電気
  waterBase: 400, waterPerUse: 8, // 水道
  gasBase: 400, gasPerUse: 10,    // ガス
  residentTax: 1200,              // 住民税（月）
  propertyRate: 0.004,            // 固定資産税（家の価格×率 / 月）
  carTax: 800,                    // 自動車税（1台あたり/月）
  campFee: 2000,                  // キャンプ場利用料（月）
  fieldRent: 1000,                // 畑レンタル（月）
};
export const FUEL_PRICE = {regular: 168, high: 179, ev: 35};

// ---- イベント（ゲーム内カレンダー） ----
export const EVENTS = [
  {m:4, d1:1, d2:10, n:'お花見シーズン', ic:'flower', desc:'公園の桜が満開。公園を散歩すると気分が上がります'},
  {m:5, d1:3, d2:5, n:'ゴールデンウィークセール', ic:'tag', desc:'全部のスーパーで10%オフ', sale:0.9},
  {m:6, d1:1, d2:30, n:'梅雨', ic:'rain', desc:'雨の日が多くなります。カエルの声が聞こえるかも'},
  {m:7, d1:20, d2:31, n:'夏休みスタート', ic:'sun', desc:'虫取りのベストシーズン'},
  {m:8, d1:1, d2:31, n:'虫取り大会', ic:'bug', desc:'むしむしハウスで虫が1.5倍の値段で売れます', bugBonus:1.5},
  {m:8, d1:15, d2:15, n:'みなと花火大会', ic:'fireworks', desc:'夜7時から9時まで、いつもの何倍も花火が上がります。市役所から会場へ行けます'},
  {m:9, d1:15, d2:23, n:'お月見', ic:'moon', desc:'夜空がきれいに見えます'},
  {m:10, d1:10, d2:10, n:'まちの運動会', ic:'flag', desc:'スタジアムで運動会！かけっこ・玉入れで賞品がもらえます'},
  {m:10, d1:31, d2:31, n:'ハロウィン', ic:'gift', desc:'NPCがお菓子をくれることがあります'},
  {m:11, d1:1, d2:30, n:'紅葉シーズン', ic:'leaf', desc:'公園と山の木が赤や黄色に色づきます'},
  {m:12, d1:20, d2:25, n:'クリスマス', ic:'star', desc:'街がイルミネーションで光ります'},
  {m:12, d1:31, d2:31, n:'大みそか', ic:'bell', desc:'一年おつかれさま'},
  {m:1, d1:1, d2:3, n:'お正月', ic:'gift', desc:'お年玉 10,000円がもらえます（1月1日）。年賀状がとどきます'},
  {m:1, d1:1, d2:7, n:'初詣', ic:'gift', desc:'まちの神社でお参りすると、気分が大きく上がって甘酒がもらえます'},
  {m:1, d1:15, d2:15, n:'お年玉くじの発表', ic:'ticket', desc:'年賀状のお年玉くじの当選発表'},
  {m:2, d1:14, d2:14, n:'バレンタイン', ic:'heart', desc:'チョコが半額'},
  {m:0, d1:5, d2:5, n:'毎月5日 釣り大会', ic:'fish', desc:'魚市場で魚が1.5倍の値段で売れます', fishBonus:1.5},
  {m:0, d1:20, d2:20, n:'毎月20日 ポイントデー', ic:'star', desc:'コンビニの商品が5%オフ', convSale:0.95},
];

// ---- NPC ----
export const NPC_SPECIES = [
  {k:'usagi', n:'うさぎ'}, {k:'kuma', n:'くま'}, {k:'neko', n:'ねこ'}, {k:'inu', n:'いぬ'},
  {k:'hiyoko', n:'ひよこ'}, {k:'pengin', n:'ペンギン'}, {k:'panda', n:'パンダ'}, {k:'kitsune', n:'きつね'},
  {k:'hitsuji', n:'ひつじ'}, {k:'risu', n:'りす'}, {k:'tanuki', n:'たぬき'}, {k:'koala', n:'コアラ'},
];
export const NPC_NAMES = ['もちこ','ふわり','ぽてと','まろん','こむぎ','しらたま','きなこ','ぷりん','おもち','あずき','みるく','ここあ','わたあめ','ぽぽ','るる','ちゃちゃ','もなか','ゆず','すもも','くるみ','らむね','ころん','ぴの','まめた','たると','べにお','そら','ほっぷ','ぺこ','むぎ','のあ','りんご','ばにら','かすたど','ぽんず','うめ','さくら','つむぎ','はるる','ぴよた'];
export const HUMAN_NAMES = ['たなかさん','さとうさん','すずきさん','たかはしさん','いとうさん','わたなべさん','やまもとさん','なかむらさん','こばやしさん','かとうさん','よしださん','やまださん','ささきさん','やまぐちさん','まつもとさん','いのうえさん','きむらさん','はやしさん','しみずさん','もりさん','あべさん','いけださん','はしもとさん','おがわさん'];
export const NPC_LINES = {
  happy: ['今日はいい天気だね！','ドライブ楽しんでる？','この街、広くて迷っちゃうよね','新しいお店ができたらしいよ','あなたの車、すてき！','夕焼けの海がきれいなんだって'],
  normal: ['こんにちは〜','お仕事帰り？','どこに行くの？','おなかすいたなあ','最近ちょっと忙しいの','川で魚が釣れるらしいよ'],
  sad: ['はあ…ちょっと疲れちゃった','雨だとしょんぼりしちゃう','今日はついてないなあ','おなかぺこぺこ…'],
  night: ['夜の街もきれいだね','そろそろ眠くなってきた…','夜は森でカブトムシが見つかるかも','夜景を見に行こうかな'],
  hint: ['魚市場は魚を高く買ってくれるよ','ホームセンターでクワと種が買えるよ','電気代はエアコンをつけっぱなしにすると上がるよ','直売所で畑を借りられるよ','ガソリンが減ったらスタンドへ！','スマートウォッチでいろんなことができるよ','銭湯でさっぱりすると気分が上がるよ'],
};

// 生きもの（写真をとると図鑑に入る）
export const ANIMALS = [
  { id: 'deer', n: 'シカ', zones: ['FOREST', 'PARK'], time: 'any', ic: 'leaf' },
  { id: 'tanuki', n: 'タヌキ', zones: ['SUBURB', 'FOREST', 'FARM'], time: 'night', ic: 'paw' },
  { id: 'fox', n: 'キツネ', zones: ['FARM', 'FOREST'], time: 'any', ic: 'paw' },
  { id: 'gull', n: 'カモメ', zones: ['BEACH', 'PORT'], time: 'day', ic: 'wind' },
  { id: 'turtle', n: 'ウミガメ', zones: ['BEACH'], time: 'any', island: 'サンゴ島', ic: 'shell' },
  { id: 'dolphin', n: 'イルカ', zones: ['SEA'], time: 'day', ic: 'fish' },
  { id: 'heron', n: 'サギ', zones: ['RIVER', 'POND'], time: 'day', ic: 'wind' },
  { id: 'owl', n: 'フクロウ', zones: ['FOREST'], time: 'night', ic: 'moon' },
];

// しゅみ：絵と花
add('craft', [
  {id:'art_1', n:'らくがき風の絵', ic:'palette', p:0, sell:250, desc:'おえかきで描いた絵'},
  {id:'art_2', n:'すてきな風景画', ic:'palette', p:0, sell:900, desc:'しゅみレベルが上がって描けるようになった絵'},
  {id:'art_3', n:'名画', ic:'palette', p:0, sell:3200, desc:'まるで美術館の絵みたい'},
  {id:'fl_tulip', n:'チューリップ', ic:'flower', p:0, sell:180, desc:'ガーデニングで育てた花'},
  {id:'fl_rose', n:'バラ', ic:'flower', p:0, sell:320, desc:'ガーデニングで育てた花'},
  {id:'fl_lily', n:'ユリ', ic:'flower', p:0, sell:420, desc:'ガーデニングで育てた花'},
  {id:'fl_rainbow', n:'にじいろの花', ic:'sparkle', p:0, sell:2500, desc:'とてもめずらしい花'},
]);
add('tool', [
  {id:'seed_flower', n:'花のたね', ic:'seed', p:120, desc:'ガーデニングアプリで植えられます'},
]);

add('tool', [
  {id:'treasure_map', n:'宝の地図', ic:'map', p:0, nosell:1, desc:'×じるしのところをほると宝物が出てくる。もちもので「見る」'},
]);
add('craft', [
  {id:'crystal', n:'光る石', ic:'sparkle', p:0, sell:1500, desc:'洞くつで見つけた青く光る石'},
]);

// 木を切る・石をほる
add('craft', [
  {id:'lumber', n:'木材', ic:'leaf', p:0, sell:40, desc:'木を切ってとれた。市役所で建物を建てるのに使う'},
  {id:'stoneblk', n:'石材', ic:'box', p:0, sell:40, desc:'岩をほってとれた。市役所で建物を建てるのに使う'},
]);

// あたらしい建物のアイテム
add('craft', [
  {id:'kitte_1', n:'切手（さくら）', ic:'mail', p:84, sell:40, desc:'郵便局で買える。あつめるとたのしい'},
  {id:'kitte_2', n:'切手（ふじさん）', ic:'mail', p:84, sell:40, desc:'郵便局で買える'},
  {id:'kitte_3', n:'切手（しんかんせん）', ic:'mail', p:120, sell:60, desc:'郵便局で買える'},
  {id:'kitte_4', n:'切手（ねこ）', ic:'mail', p:120, sell:60, desc:'郵便局で買える'},
  {id:'kitte_5', n:'切手（記念・金色）', ic:'mail', p:500, sell:300, desc:'郵便局で買える記念切手'},
  {id:'letter_set', n:'レターセット', ic:'mail', p:300, sell:90, desc:'かわいい便せん'},
  {id:'plush_bear', n:'くまのぬいぐるみ', ic:'heart', p:0, sell:400, desc:'クレーンゲームの景品'},
  {id:'plush_cat', n:'ねこのぬいぐるみ', ic:'heart', p:0, sell:400, desc:'クレーンゲームの景品'},
  {id:'plush_car', n:'ミニカー', ic:'car', p:0, sell:500, desc:'クレーンゲームの景品'},
  {id:'plush_big', n:'おおきなぬいぐるみ', ic:'heart', p:0, sell:1500, desc:'クレーンゲームのレアな景品'},
  {id:'etc_card', n:'ETCカード', ic:'ticket', p:0, nosell:1, desc:'市役所で無料で作れる。車に乗ってカーナビの「ETC」で挿入すると、料金所のETCレーンを止まらずに通れて、高速料金が半額（1ICにつき1円）'},
  {id:'omamori', n:'交通安全のお守り', ic:'gift', p:800, nosell:1, desc:'持っていると、パトカーにつかまったときの反則金が半分になる'},
  {id:'amazake', n:'あまざけ', ic:'bottle', p:200, eat:6, mood:8, desc:'あったかくてほっとする'},
  {id:'onsen_tamago', n:'温泉たまご', ic:'food', p:150, eat:12, mood:6, desc:'温泉でゆっくりゆでたたまご'},
  {id:'coffee_milk', n:'コーヒー牛乳（びん）', ic:'bottle', p:160, eat:4, mood:8, desc:'お風呂あがりにぐいっと'},
  {id:'nengajo', n:'年賀はがき', ic:'note', p:85, desc:'12月に郵便局で買える。友だちに出すと1月1日にとどく'},
  {id:'bousai', n:'防災セット', ic:'box', p:0, nosell:1, desc:'市役所でもらえる。雨や台風の日に気分が下がりにくくなる'},
  {id:'furusato_meat', n:'ふるさとの黒毛和牛', ic:'food', p:0, eat:45, mood:18, desc:'ふるさと納税のお礼の品'},
  {id:'furusato_fruit', n:'ふるさとのメロン', ic:'apple', p:0, eat:20, mood:15, desc:'ふるさと納税のお礼の品'},
  {id:'furusato_rice', n:'ふるさとの新米おにぎり', ic:'onigiri', p:0, eat:30, mood:8, desc:'ふるさと納税のお礼の品'},
  {id:'lost_wallet', n:'落とし物のさいふ', ic:'wallet', p:0, nosell:1, desc:'交番にとどけよう'},
  {id:'kippu', n:'きっぷ', ic:'ticket', p:0, nosell:1, desc:'駅の改札に入れると電車に乗れる'},
  {id:'lib_book', n:'図書館の本', ic:'book', p:0, nosell:1, desc:'もちもので「読む」と気分が上がる'},
]);
add('food', [
  {id:'popcorn', n:'ポップコーン', ic:'food', p:450, eat:10, mood:6},
]);

for (const id of ['furusato_meat', 'furusato_fruit', 'furusato_rice']) ITEMS[id].cat = 'food';
// ---- 値下げ（v3.17.0）：食べ物は少し、料理の材料は大きく ----
for (const it of Object.values(ITEMS)) {
  if (!it.p) continue;
  if (it.cat === 'food') it.p = Math.max(10, Math.round(it.p * 0.85 * 0.4 / 10) * 10);   // v3.19.0 でさらに大きく値下げ
  else if (it.cat === 'ingredient') it.p = Math.max(10, Math.round(it.p * 0.22 / 10) * 10);   // v3.20.0：自炊しやすいようにもっと安く（お米5kg 500円）
}
