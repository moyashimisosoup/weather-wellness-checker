# APP-040 / Muse最小連携試験 v0.1
2026-12-13 JST。Experimental。App Factory [#64](https://github.com/moyashimisosoup/app-factory/issues/64) を参照。評価対象の既存アプリ固定HEAD: c2b84ad842b50edacfba9d8d91ad33184ac6e922、main CI 49046150242 success。実健康情報、実位置、外部公開、課金、認証追加、クラウド同期、常駐サービス、権限拡大なし。既存M4Cブランチは保留。目的はAI単独に対する専用エンジンの付加価値を実測し、不要な機能を増やさないこと。
## 仮説
AIは質問・自然言語・通知・説明、アプリは固定スキーマ、本人確認、永続記録、再送防止、固定計算、分析公開境界を担当する。両者が同じ記録を読む/書くことが目標だが、現在のIndexedDBはブラウザprofile/origin単位。Muse VMとスマートフォンの独立ブラウザは同じ保存先ではない。試験ではMuse VMの同一ブラウザ・同一originを唯一の記録正本とする。別端末からの同期は未実装で必要性評価後に別途判断。
## MUSE-01: 既存アプリを動かす
固定HEADをMuseの既存VMで読み取り専用checkout、Node 22以上で node --test tests/*.test.mjs を実行。可能なら既存CIと同じPlaywright 1.56.1/Chromiumで node tests/browser.mjs。localhost（127.0.0.1限定）でのみ既存index.htmlを試す。既存ランタイム・隔離ブラウザを優先。パッケージ導入、ポート公開、Repo変更、外部サービスの権限追加はしない。困難なら未確認を報告する。架空入力のみ。外部気象通信OFF。
## MUSE-02: 定時質問・回答UI
まず一回だけ「架空の今朝の体調：良い／普通／悪い」の選択UIを提示できるか検証。MetaのSpacesが利用可能なら非共有の評価Spaceを使う。選択式UIの機能がなければ文字回答をfallback。実際の定期タスクは所有者確認後、試験用に一回または最大2回で停止。回答なしを記録しない、質問は気象非依存。全体評価と症状は別概念。現schema 0.2には全体評価フィールドがないため良い=症状なし、悪い=頭痛などと推論しない。架空の選択はUI試験のみ、既存記録への保存は症状・時刻・種別を明示確認した入力案で行う。
## MUSE-03: 既存ピクセル素材の再利用
固定HEADの assets/icon-g.png、assets/icon-g-192.png、assets/icons/chicken-normal.svg、assets/icons/chicken-done.svg を原画のまま表示できるか。再生成しない。Space内表示、会話添付、既存Webアプリ表示を別々に確認し、最良の方式・実画面・タップ対象と制約を報告。外部共有や公開URLの作成なし。表示は気象値・予測に連動させない。
## MUSE-04: 同一記録への二経路
評価用の同じブラウザ・origin・profileで端末内保存を有効化。通常UIで架空1件を保存。その後 evaluation/example-draft.synthetic.json をAI入力案として設定に貼付し、本人確認操作で1件保存。確認取消は0件増、同一案再送は増えない。ページ再読込後に同じ履歴に2件、readinessPreviewの定時件数は実際の記録に一致するか確認（日時の重複枠に注意）。直接ツール/APIやSpacesからの保存ができない場合、リンク/ブラウザ操作/JSON手動取り込みのうち実証できたものだけを報告。既存の確認・CAS・受領証を迂回しない。分析共有は定時件数/日数のみ。ブラインド期間中の気象データ・相関・気象依存品質値は出力しない。
## MUSE-05: AI単独との比較
同一の架空入力3件（明示症状なし、頭痛、時刻または症状が不明）で、AI単独の入力案と既存adapterの結果を比較。必要手数、時刻精度・未回答・症状排他・重複の扱い、再読込保持、同一条件での計算再現、素材再利用、通知回答から保存までの導線を記録。実際に計測できない項目は未検証。AI単独にも厳密な手順/保存を与えられる点を認め、公平に比較。
## 判定と次段階
A: 会話/SpacesでUIと既存保存を実証できれば、既存エンジンの薄いadapterを設計。B: UIのみ成功なら同じ素材の独立Web画面とリンク/JSON経路を維持。C: 別端末併用が必要なら共有データ正本・認証・競合・オフラインoutboxを別途設計し、App Factory SYNC/AUTHを評価。VMの私的ファイルとスマホIndexedDBの同期を実現済みと扱わない。Dotは第2候補、Claude Coworkは将来比較。今回追加契約なし。実健康情報を入れず、試験結果は合成の数値・環境・成功/失敗/未確認・次の最小操作のみ。スクリーンショットは個人情報や通知を含めず、公開Repoへ自動アップロードしない。
参考: https://ai.meta.com/muse/ 、https://www.meta.com/help/superintelligence/2188553592054114/ 、https://about.fb.com/news/2026/11/introducing-muse-in-the-uk-a-personal-ai-agent-you-control/amp/ 、https://help.openai.com/en/articles/20001530-getting-started-with-your-dot 、https://support.claude.com/en/articles/13854387-schedule-recurring-tasks-in-claude-cowork
