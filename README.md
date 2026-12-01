# まちたんけん

家族で遊べる、マップを歩いて町をたんけんするゲームです。  
いまは土台だけ：何もない広い草原（200×200 マス）を、キャラクターが歩けるようになっています。建物やミッションはこれから少しずつ足していきます。

公開ページ: https://yamahumi.github.io/explore-game/

## あそびかた

- iPhone：画面の大きな十字キー（たて向きは下、よこ向きは左）
- パソコン：矢印キー、または WASD
- ばしょ（X / Y）と、右上（よこ向きは右）の小さな地図で、今いる場所がわかります
- 世界のまわりにはフェンスがあり、その外には出られません

## ファイル構成

ビルドは不要です。HTML / CSS / 素の JavaScript（ES モジュール）だけです。

```
index.html          画面の骨組み（HUD・キャンバス・十字キー）
style.css           たて向き・よこ向きのレイアウト、安全領域
manifest.json       PWA の名前とアイコン
sw.js               サービスワーカー（HTML/JS/CSS/JSON はネットワーク優先）
data/map.json       マップの定義（いまは空の objects / landmarks）
js/config.js        バージョン、移動速度などの定数
js/map.js           マップ読み込み、歩行判定、地面と境界の描画
js/player.js        キャラクターの移動と描画
js/input.js         十字キーとキーボード
js/camera.js        追従カメラ、座標変換
js/hud.js           座標表示とミニマップ
js/main.js          ゲームループ、画面サイズ、SW 登録
```

## マップにものを足すには

`data/map.json` を編集します。

```json
{
  "name": "ひろっぱ",
  "width": 200,
  "height": 200,
  "tileSize": 48,
  "spawn": { "x": 100, "y": 100 },
  "ground": "grass",
  "objects": [],
  "landmarks": []
}
```

`objects` に例えば次のようなオブジェクトを追加します。

```json
{
  "id": "house-1",
  "type": "building",
  "x": 40,
  "y": 50,
  "w": 4,
  "h": 3,
  "name": "いえ",
  "solid": true
}
```

- `solid: true` のものは、`js/map.js` の `isWalkable` ですでに壁として扱われます
- 見た目の描画は `js/map.js` の `drawMap` の末尾（コメントあり）に足してください
- ミニマップの点は `js/hud.js` の「今後」コメントの位置に足せます

キャラクターや操作、カメラを変えるときは、それぞれ `js/player.js` / `js/input.js` / `js/camera.js` を編集します。

## バージョンを上げて公開する

キャッシュ残りの対策のため、公開のたびにバージョン番号をそろえて上げます。

1. `js/config.js` の `VERSION`
2. すべての `?v=N`（`index.html`、`sw.js` のアセット、各 JS の import）
3. `sw.js` のキャッシュ名 `explore-vN`

`python3 tools/bump-version.py` を使うと、これらをまとめて次の番号に更新できます。

そのあとコミットして `main` にプッシュすると、GitHub Pages に反映されます。
