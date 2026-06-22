Frontend:
  React + TypeScript + Vite
  理由：iPad Safariで即UX検証。将来Tauriにも載せやすい。

Camera UI:
  Web getUserMedia + Canvas
  理由：ゴースト表示・撮影・オーバーレイが簡単。

Backend:
  FastAPI
  理由：Python画像処理とWeb UIをつなぎやすい。型ヒントベースでAPI化しやすい。:contentReference[oaicite:9]{index=9}

Vision prototype:
  Python + OpenCV
  理由：試行錯誤が速い。

Core:
  Rust crate
  理由：幾何・時系列・イベント抽出を資産化できる。

Python binding:
  PyO3 + maturin
  理由：RustコアをPython研究コードから呼べる。

Web binding:
  wasm-bindgen
  理由：RustコアをWeb UI側にも持っていける。

Local LLM:
  Ollama or llama-cpp-python
  理由：観察メモ生成をローカルで回せる。

Future app shell:
  Tauri v2
  理由：Web UI + Rustロジックをデスクトップ/モバイルに展開しやすい。