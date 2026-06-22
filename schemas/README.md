# schemas

観察セッション、画像ペア、視点合わせ、変化イベント、自然言語メモの共有スキーマを管理する場所です。

このスキーマは植物専用ではなく、ロープ、ネット、ホース、柔軟ロボットなどの変形する対象にも使える形にします。

## ファイル

- `observation_event.schema.json`: `/api/compare` が返す `ObservationSession` のJSON Schema。
- `change-event.schema.json`: 初期検討時の簡易イベントスキーマ。今後は `observation_event.schema.json` を優先します。

## 主な概念

- `ObservationSession`: 1回の比較観察結果。
- `ImagePair`: 前回画像と今回画像、その保存場所と画像サイズ。
- `ViewAlignment`: 視点合わせ、または比較前処理に関する指標。
- `ChangeEvent`: 画像処理から得られた構造化変化。
- `ChangeVisualization`: 変化領域を描画した画像と、主要変化領域の矩形。
- `ObservationNote`: 変化イベントから生成した日本語メモ。

## ChangeEvent

`ChangeEvent` は対象物に依存しない共通表現です。

```json
{
  "part": "scene",
  "type": "appearance_change",
  "direction": null,
  "amount_px": 18.2,
  "confidence": "medium",
  "description_ja": "画像全体の平均画素差は 18.2px です。"
}
```

- `part`: 観察対象の部位。例: `scene`, `tip`, `edge`, `surface`, `segment`, `marker`。
- `type`: 変化の種類。例: `appearance_change`, `position_change`, `angle_change`, `length_change`, `size_change`, `deformation`。
- `direction`: 任意。例: `left`, `right`, `upward`, `downward`, `expanded`, `contracted`。
- `amount_px`: ピクセル単位の量。まだ実単位変換しないMVP用。
- `confidence`: `low`, `medium`, `high`。
- `description_ja`: UIや観察メモ生成に使う日本語説明。

## ChangeVisualization

OpenCVなどの画像処理で得られた可視化結果を表します。

```json
{
  "image_path": "data/sessions/20260622T123105154030Z/change_visualization.jpg",
  "image_url": "/data/sessions/20260622T123105154030Z/change_visualization.jpg",
  "regions": [
    {
      "x": 120,
      "y": 80,
      "width": 64,
      "height": 42,
      "area_px": 1850.5
    }
  ]
}
```
