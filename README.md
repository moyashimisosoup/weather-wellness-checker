# 気象病チェッカー

**APP-040** ｜ [Session Deck 全体台帳](https://github.com/moyashimisosoup/session-deck/blob/main/docs/APP_PORTFOLIO.md)
日々の体調と過去の気象データを照合し、個人の傾向を振り返るWebアプリ。

App Factory Issue #56（Public生成済み）。初期UIは開発用デモで、実際の健康情報の保存・送信は行わない。診断や発症予測をするものではない。
- [設計仕様](docs/SPEC.md)
- [ロードマップ](docs/ROADMAP.md)
- [開発規則](AGENTS.md)

評価試作は静的HTTPサーバー経由で index.html を開く（例：python -m http.server 8000）。file:// 直開きはESモジュール制約により非対応。G案（にわとり・気圧計・観測グラフ）を採用。実APIの公開地点試験・端末内保存・PWAのChromium評価は成功。実際の健康データの利用、気象分析の表示、通知、実機検収、ライセンス、Pages公開は未完または別承認。

- [M1試作仕様](docs/M1_PROTOTYPE.md)
- [アイコン素材一覧](assets/icons/README.md)

## 端末内保存・AI入力・オフライン試作
- [端末内保存・AI入力](docs/M4A_LOCAL_AI.md)（架空データのみ、設定で有効化）。
- [PWAオフライン試作](docs/M4B_OFFLINE.md)（初回オンライン準備、静的画面のみキャッシュ）。

- [現在の検証状況と公開評価版の条件](docs/RELEASE_READINESS.md)
- [分析の条件別比較・別期間検証](docs/M3D_VALIDATION.md)
- [AI Bridge共通提案 #64](https://github.com/moyashimisosoup/app-factory/issues/64)
