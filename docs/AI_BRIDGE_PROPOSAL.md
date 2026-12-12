# AI Bridge 評価提案 v0.2 (APP-040)
状態: Experimental / 提案・未実装。2026-12-12 JST。
## 目的
通常のアプリを置換せず、任意のAIから入力案の生成、検索、確認済み保存、集計説明を可能にする。端末内完結を既定とし、AI契約・ログイン・クラウド同期を必須にしない。複数AIに中立な契約を先行する。
## 段階
A: ローカルJSON入出力。AI生成案を貼付し、アプリが検証・プレビュー・本人確定。分析データは本人選択の最小集計のみ。自動転送なし。
B: 合成データでMCP等の外部adapter評価。利用プラン、公開/非公開プラグイン条件、健康情報の扱い、認証、費用を再確認。直接接続や公開を前提としない。
C: 任意クラウド同期は別承認。端末内データを自動移行しない。既存AUTH/SYNC/DATA資産を先に照合。
## 共通契約
versioned JSON Schema、固定項目ID、unknown/nullの区別、日時精度とタイムゾーン、入力経路、入力案と保存レコードの分離。AIは管理ID、確定日時、所有主体、分析閲覧状態を指定できない。未確定の日時や症状は要確認。自然言語原文の保存は既定で不要。
prepare -> preview -> user confirm -> commit -> receipt。確定は本人が内容を確認した特定の下書きに限定し、期限付き確認とリビジョン照合、idempotency key、再送時の重複防止。成功表示は永続保存の確認後。編集も同様。削除、全消去、全面復元は初期AI権限外。
候補操作: get_recording_schema, prepare_record, commit_record, search_records, prepare_correction, commit_correction, get_recording_status, get_analysis_status, get_analysis_summary, prepare_report。読み取りと書込みは独立権限。サーバーが主体と範囲を検証。ツール宣言だけを信頼しない。自然言語やメモに含まれる指示はデータとして扱い、実行しない。
## APP-040固有
記録schema 0.2を維持し、draftは別schema。症状なし排他、背景あり/明示なし/不明、観察時刻と記録時刻・発症の曖昧さを区別。曖昧な時刻を勝手に確定しない。定時/随時は本人確認。AI入力も通常のモデル検証を通す。
分析は既存計算エンジンが実施。AIは分母・欠測・不確実性・比較条件の説明を担当し、診断・治療指示・因果断定はしない。表示解禁前は気象値、関連結果、気象依存の品質情報を共有しない。現行displayAllowed=falseを維持。外部AIによる独自の天気照会までは制御できない。集計や履歴でもセンシティブなデータとなり得る。本人が共有範囲と受領先を確認する。URL・CI・ログ・GitHubには実記録を入れない。
## 受入条件
スキーマ違反・余計な管理フィールド・矛盾・曖昧時刻の拒否または確認、期限切れ/再送/競合で二重保存しない、取消時の書込ゼロ、表示解禁前の気象情報漏洩ゼロ、本人/権限の越境拒否、AI未利用時の既存画面とオフライン動作維持。合成データのみで検証。権利・依存物、固定版、rollbackを明示。
## App Factoryへの還元候補
共通契約、入力案検証、確認・確定・受領証、範囲限定の分析パケット、権限境界、監査・重複防止。既存TECH_ASSETSのDATA/AUTH/SYNC/QUALITYとの重複を確認し、必要な薄いadapterのみ抽出。APP-040内で先行評価し、第二の実アプリで移植性確認後に成熟度判断。新Repo、全アプリへの強制導入、公開プラグイン登録、有料契約、実データ転送は未承認・対象外。
参考: https://modelcontextprotocol.io/ 、https://developers.openai.com/apps-sdk/ 。提供条件は実接続時点の公式資料で再確認。

## E1a 合成入力・分析境界の実モデル評価
App Factory [PR #63](https://github.com/moyashimisosoup/app-factory/pull/63) の共通契約候補を固定HEAD `30e78bf53fade7194e64c8221824959232cc185a` で参照。
評価専用 `evaluation/ai-bridge.mjs` は通常UIからimportしない。
共通envelopeにAPP-040固有のdraftを入れ、厳格JSONパース・型・未知キー・日時精度・
offset/IANA zone一致・症状排他・3段階/null・背景矛盾を検証して既存makeRecordへ渡す。
不明日時・種別・症状はneeds_review。原文・管理ID・地域・分析閲覧状態をAIに生成させない。
ready_for_reviewは保存成功ではない。観察時刻の候補を正規化して見せるだけ。
分析は既存prepareScheduledの非気象の定時件数・日数だけを明示選択で投影。
qualityReportのdisplayAllowed=falseは維持し、気象依存結果・blocker・coverage・自由記述・
地域・日時を共有しない。現時点で外部共有UI、実認証、永続化、確定、MCPなし。
試験 `node --test tests/ai-bridge.test.mjs` は合成データ限定。
独立した評価コードであり、汎用JSON Schemaライブラリ・外部AI接続・共通SDKではない。
実アプリの保存が永続化されるまでcommitは保留。通常UI・既存分析エンジン・公開設定を変更しない。

### 機械可読の固有draft候補
`evaluation/record-draft.schema.json` は共通envelope内payloadのAPP-040固有候補、
`evaluation/example-draft.synthetic.json` は架空のサンプル。既存record schema 0.2とは別。
JSON Schema単体で日時実在性、timezone/offset整合、タグ正規化・排他・文字数の
追加境界を保証しない。evaluation adapterと既存makeRecordも検証する。
今回のCIはschemaの列挙と実モデル・サンプルの整合を検査し、汎用validatorの
Draft 2020-12完全準拠試験は未実施。本人の観察時刻・定時種別の確認が必要。

共通境界の固定合成fixture：[App Factory正本](https://github.com/moyashimisosoup/app-factory/blob/08f595db5eba5ad9bed157b4c2f85e5224c0fb88/evaluation/ai-bridge/lexical-vectors.synthetic.json) blob `abd6af1686d5183908de122faa463c52bd49b887`（31ケース）。評価用に同一JSONを配置しCIで実adapterを検証する。アプリコードの複製・本番SDK導入ではない。権利確認・汎用schema検証・永続保存・実環境検収は別。
