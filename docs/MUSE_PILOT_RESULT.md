# Muse定時質問の最小評価結果・新版再試験
2026-12-13 JST / Experimental / 合成データのみ。
## 外部実環境の報告（所有者からの報告、ChatGPT側の直接観測ではない）
固定版 c2b84ad842b50edacfba9d8d91ad33184ac6e922 を対象とした定時質問について、送信1回、架空の全体評価「良い」の受領まで実測したとの報告を受領。症状へ推論しない旧draftでは症状未確定でneeds_reviewとなり保存不可。実記録への保存なし。送信は1回で停止。定時質問の最小試験は終了。選択UIの具体的表示、原画表示、実ブラウザ上での保存、AI単独比較の各計測値については、この報告だけでは確認できない。Playwright導入可否・所有者側localhost確認・スマホとVMの記録共有は別判断。
## 開発側の対応
[PR #14](https://github.com/moyashimisosoup/weather-wellness-checker/pull/14) record 0.3 / draft 0.2で独立したoverall (good/normal/bad/null) を追加。旧形式も維持。症状は任意、未回答は空配列、強度null。症状なしとは区別。通常UIとAI入力案の両経路を同じIndexedDBに保存、再読込み・履歴・未回答識別をChromiumで検証。[PR #15](https://github.com/moyashimisosoup/weather-wellness-checker/pull/15) 全体体調の定時枠・内部分析と件数のみのreadiness。main ed59e1ff92d27ffa33e6ac307333f04826a2f463 [CI 49049746115](https://github.com/moyashimisosoup/weather-wellness-checker/actions/runs/49049746115) success。Muse実環境で新版に接続済みという意味ではない。
## 次の最小再試験（追加の定時送信は不要）
既存の架空回答を再利用。最新版の固定HEAD ed59e1ff92d27ffa33e6ac307333f04826a2f463 を別の合成評価環境で使用し、node --test tests/*.test.mjs、tests/muse-followup.test.mjsを確認。evaluation/example-overall-draft.synthetic.json を参考に、架空の固定日時・IANA zone・定時・overall=good・symptoms=[]・severity=null・背景未回答でpreparePreviewを実行。旧draftのneeds_reviewと新版ready_for_reviewを比較する。時刻等が未確定なら架空の値を本人指定するまで保存しない。実ブラウザが利用できる場合のみ同じorigin/profileの通常UIとAI入力案の合成保存を確認（本人確定、再送1件、再読込、症状未回答）。プレビュー成功と永続保存成功は区別する。ブラウザが利用できなければNodeの合成commit結果に限定して報告。パッケージ導入・新規公開・権限拡大・実健康情報保存/転送・追加定時質問は今回の範囲外。
## 設計判断
全体評価を一次入力とし、症状の追加質問は任意。アプリとAIの両方で同一契約を使う。Museの通知自体の再試験よりも、回答→共通入力案→本人確認→実際の永続保存→読戻しの接続を優先。端末間同期はこの成功後、必要性に応じてApp Factory #64、SYNC/AUTHを評価する。外部AI直接接続、分析公開、実利用、Pagesは未承認・未検収。

## 新版Muse再試験結果（2026-12-13 JST、所有者経由のMuse報告）
対象固定HEAD 84ce4ff6451963b0148e66bcfdd8392f4b52bafc。Node 64件全合格。旧draft 0.1のneeds_review（symptoms）、新版draft 0.2のoverall=good・症状未回答のready_for_reviewを実測。prepareLocalDraft→confirmLocalDraftの合成commitで1件、record 0.3、symptomState=unknown、ai_assisted、scheduled。再送duplicate=true、直列化・復元・検証後1件。scheduled_counts 0件/0日、overall_scheduled_counts 1件/1日、双方display_allowed=false。これはMuse側Nodeでの合成確定相当であり、ブラウザ永続保存・本人確認UI実操作を確認したものではない。追加定時質問・実健康情報・新契約・外部公開・権限拡大なし。
素材4点（icon-g.png、icon-g-192.png、chicken-normal.svg、chicken-done.svg）は前回からSHA-256一致と報告、index.html参照確認、会話内原画添付表示成功。Spaces内操作UIは未確認。Muse VMにPlaywrightなし（導入は今回範囲外）、既存ChromiumはVMポリシーで起動不可。VM実ブラウザ検収とスマートフォン間同期は未確認。ChatGPT側で直接観測した結果ではない。
開発側では同じ固定HEADの[main CI](https://github.com/moyashimisosoup/weather-wellness-checker/actions/runs/49050299791)で単体64件・Chromium 3画面幅・手動/AI入力永続保存・再読込・バックアップ復元・CAS・オフライン検査成功を別途確認済み。定時質問とNode試験は終了。次は所有者ブラウザを単一の記録正本にした合成データの手渡し試験を優先し、Muse側ブラウザ追加導入を必須としない。[共有方式の評価](DUAL_INTERFACE_SHARING.md) 参照。
