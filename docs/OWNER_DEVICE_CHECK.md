# 所有者実機検収 / 架空データのみ
APP-040 / リポジトリ moyashimisosoup/weather-wellness-checker（Public / ID 1491963600 / main / Pages未設定を確認）。App Factoryの [Pages Actions標準](https://github.com/moyashimisosoup/app-factory/blob/main/docs/PAGES_ACTIONS_DEFAULT.md) に従う。公開には対象Repoを指定した明示承認が必要。既存のGitHub Actions artifact synthetic-evaluation-site はWeb公開ではない。ローカルHTTPまたは承認後のHTTPSで開く。
## 目的
Museで受け取った架空の全体体調入力案と通常アプリの入力を所有者の同一ブラウザに保存する。実際の健康情報は入力しない。新しいAI契約/同期/認証は不要。評価前に既存記録のない環境を確認し、気象通信はOFF。
## 確認手順
1. 記録画面でニワトリ・Gアイコン、3択、症状の操作、文字サイズ・横はみ出しを確認。
2. 設定→端末内保存を有効にする（空の評価環境）。通常入力「普通」のみを選び保存。症状未回答。
3. Museが生成した架空draft 0.2（固定日時・overall=good・symptoms=[]・severity=null）をファイルまたは貼付で取り込む。観察日時・地域・症状未回答を確認、いったん取消し、履歴1件を確認。
4. 同じ案を再度開き、本人確認して保存。履歴2件、AI入力補助表示、再送は件数不変。分析画面で良い1・普通1、症状あり0、全体の定時記録1を確認（通常入力は随時）。気象関連の結果は表示しない。
5. 再読み込みで2件、設定からオフライン用画面を準備した後に通信OFFで再読込・履歴を確認。ホーム画面追加は対応端末で任意。試験後に必要なら架空backupを取得し、明示確認のうえ試作記録を全消去。
6. 連携操作数・面倒さ・画面の印象を報告。JSON手渡しで満足なら同期は保留、自動化が必要ならSYNC/AUTH既存資産を別評価。実機試験結果とCIは区別する。
## 評価公開ゲート
明示承認後、標準テンプレートに従いpages.ymlを追加（配信内容はstage-evaluation.mjsの出力のみ）、CI・対象HEAD確認、承認済み管理経路でSource=workflowを設定し読戻し、Deploy実行、URL/HTTPS/subpath/公開固定日API（実健康情報なし）を確認。未設定の資格情報を生成/拡大しない。現時点で設定・deploy・公開URLの存在は確認していない。
