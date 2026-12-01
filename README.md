# まちたんけん

家族で遊べる、マップを歩いて町をたんけんするゲームです。  
広い草原（200×200）の中央あたりに「奥田家」と「内藤家」があります。ミッションなどはこれから少しずつ足していきます。

公開ページ: https://yamahumi.github.io/explore-game/

## あそびかた

- iPhone：画面の大きな十字キー（たて向きは下、よこ向きは左）
- パソコン：矢印キー、または WASD
- ばしょ（X / Y）と、右上（よこ向きは右）の小さな地図で、今いる場所がわかります
  - X は右にいくと増えます（左端が 0、右端が 200）
  - Y は上にいくと増えます（下端が 0、上端が 200）
- 家の中には入れません
- 世界のまわりにはフェンスがあり、その外には出られません

## ファイル構成

ビルドは不要です。HTML / CSS / 素の JavaScript（ES モジュール）だけです。

```
index.html          画面の骨組み（HUD・キャンバス・十字キー）
style.css           たて向き・よこ向きのレイアウト、安全領域
manifest.json       PWA の名前とアイコン
sw.js               サービスワーカー（HTML/JS/CSS/JSON はネットワーク優先）
data/map.json       マップの定義（座標は画面の「ばしょ」と同じ）
js/config.js        バージョン、移動速度などの定数
js/map.js           マップ読み込み、歩行判定、地面と家の描画
js/player.js        キャラクターの移動と描画
js/input.js         十字キーとキーボード
js/camera.js        追従カメラ、座標変換
js/hud.js           座標表示とミニマップ
js/main.js          ゲームループ、画面サイズ、SW 登録
```

## マップにものを足すには

`data/map.json` を編集します。ここに書く X / Y は、画面に出る「ばしょ」と同じです（Y は上向き、基準点は中心）。

```json
{
  "name": "ひろっぱ",
  "width": 200,
  "height": 200,
  "spawn": { "x": 100, "y": 97.5 },
  "objects": [
    {
      "id": "okuda-house",
      "type": "house",
      "name": "奥田家",
      "x": 100,
      "y": 100,
      "anchor": "center",
      "w": 4,
      "h": 3,
      "solid": true,
      "roof": "red"
    }
  ]
}
```

- `anchor: "center"` のとき、`x,y` は家の中心です。その場所に立つとばしょがちょうどその数値になります
- `solid: true` のものは、`js/map.js` の `isWalkable` で壁として扱われます
- 家の見た目は `js/map.js` の `drawHouse` です。屋根の色は `roof`（いまは `"red"` と `"blue"`）
- ミニマップの家マークは `js/hud.js` にあります

いまある家:

- 奥田家：中心 (100, 100)、大きさ 4×3、赤い屋根
- 内藤家：中心 (105, 95)、大きさ 4×3、青い屋根（奥田家の右下）
- うまれ位置：奥田家の玄関まえ (100, 97.5)

キャラクターや操作、カメラを変えるときは、それぞれ `js/player.js` / `js/input.js` / `js/camera.js` を編集します。

## バージョンを上げて公開する

キャッシュ残りの対策のため、公開のたびにバージョン番号をそろえて上げます。

1. `js/config.js` の `VERSION`
2. すべての `?v=N`（`index.html`、`sw.js` のアセット、各 JS の import）
3. `sw.js` のキャッシュ名 `explore-vN`

`python3 tools/bump-version.py` を使うと、これらをまとめて次の番号に更新できます。

そのあとコミットして `main` にプッシュすると、GitHub Pages に反映されます。
