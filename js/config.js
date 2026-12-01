/** バージョン。デプロイのたびにここ・各 ?v=N・sw.js のキャッシュ名をそろえて上げる。 */
export const VERSION = 1;
export const ASSET_Q = `?v=${VERSION}`;
export const CACHE_NAME = `explore-v${VERSION}`;

/** 1秒あたりの移動マス数 */
export const PLAYER_SPEED = 5;

/** 当たり判定の半径（マス）。世界の端で止まるのに使う */
export const PLAYER_RADIUS = 0.35;

/** 目標とするタイルの見た目サイズ（CSSピクセル） */
export const TARGET_TILE_PX = 48;
