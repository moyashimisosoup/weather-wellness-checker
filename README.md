# 気象病チェッカー

**APP-040** ｜ [Session Deck 全体台帳](https://github.com/moyashimisosoup/session-deck/blob/main/docs/APP_PORTFOLIO.md)
日々の体調と過去の気象データを照合し、個人の傾向を振り返るWebアプリ。

App Factory Issue #56（Public生成済み）。初期UIは開発用デモで、実際の健康情報の保存・送信は行わない。診断や発症予測をするものではない。
- [設計仕様](docs/SPEC.md)
- [ロードマップ](docs/ROADMAP.md)
- [開発規則](AGENTS.md)

M1試作は静的HTTPサーバー経由で index.html を開く（例：python -m http.server 8000）。file:// 直開きはESモジュール制約により非対応。G案（にわとり・気圧計・観測グラフ）を採用。API、永続保存、通知、PWA、実機検証は未完。Pages公開は別承認。ライセンス未選定。

- [M1試作仕様](docs/M1_PROTOTYPE.md)
- [アイコン素材一覧](assets/icons/README.md)

## 端末内保存・AI入力・オフライン試作
- [端末内保存・AI入力](docs/M4A_LOCAL_AI.md)（架空データのみ、設定で有効化）。
- [PWAオフライン試作](docs/M4B_OFFLINE.md)（初回オンライン準備、静的画面のみキャッシュ）。
