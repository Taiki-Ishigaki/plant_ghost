# deformable-observer

変形する現場を観測するための研究・プロトタイプ基盤です。

最初のMVPでは、iPad Safari上で植物を観察するWebアプリを作ります。ライブカメラ映像に前回撮影した画像を半透明の「ゴースト画像」として重ね、現在の状態との差分を観察しやすくします。撮影した前回画像と現在画像はローカルのFastAPIバックエンドへ送り、初期段階ではOpenCVベースの簡単な幾何変化抽出を試します。

## 構成

```text
apps/ipad-web/        iPad Safari向け React/Vite フロントエンド
server/               FastAPI バックエンド
python/observer/      Python画像処理プロトタイプ用パッケージ
schemas/              観察データ・イベントの共有スキーマ
crates/observer-core/ 将来のRustコアライブラリ
data/                 ローカル撮影データ置き場
docs/                 MVP計画などのドキュメント
```

## 実行

### フロントエンド

```sh
cd apps/ipad-web
npm install
npm run dev
```

iPadから確認する場合は、開発機とiPadを同じネットワークに置き、Viteの表示するNetwork URLへアクセスします。

### バックエンド

```sh
cd server
uv sync
uv run uvicorn app.main:app --reload
```

リポジトリルートから起動する場合:

```sh
make install-backend
make backend
```

ヘルスチェック:

```sh
curl http://127.0.0.1:8000/health
```

## 方針

- まずはWeb + Pythonで速く観察体験を検証する。
- 重いMLやネイティブiPad実装にはまだ進まない。
- Rustコアは将来の再利用対象として場所だけ用意する。
