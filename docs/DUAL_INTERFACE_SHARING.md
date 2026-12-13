# AI・通常アプリ併用 / 共有方式評価 v0.1
2026-12-13 JST。Experimental。Muse再試験の結果に基づく設計判断案。外部サービス・アカウント・認証・公開・実健康情報の処理を変更しない。
## 到達点
AIは質問・会話・入力案生成、アプリは検証・本人確認・保存・再現可能な計算。通常UIとAI入力案が同一origin/profileのIndexedDBを使用することはCIで検証済み。Muse VMでのNode合成commitは別環境の結果で、スマートフォンの記録に反映された証拠ではない。Museの会話内で既存原画の添付表示は成功との報告。独自操作画面・ワンタップ直接書込は未確認。
## 比較
A: AIからdraft 0.2を手渡しし、所有者ブラウザで確認保存。既存機能で実施可能、DBも契約も不要、実データのAI共有は別判断。欠点: コピー/貼付・確認の操作が必要。これは自動同期ではない。
B: AIとアプリが同一ブラウザを操作する。同じorigin/profileなら単一正本。VMポリシーやスマホとの分離が障害。既存制約を迂回しない。
C: オプションの認証付き共有API/DB、ローカルoutbox。AI・アプリ両方が同一正本にアクセスできる可能性。権限、費用、プライバシー、同意、端末間競合、削除、本人確認、失効、鍵管理の検収が必要。現在は未採用。
D: クラウドファイル共有。単純バックアップ/手動交換には使える可能性があるが、同時更新・削除・復元・漏洩・認証の問題があり単一正本として安易に採用しない。
## 最小実証
固定HEADの架空入力案（evaluation/example-overall-draft.synthetic.jsonのoverallをgood）をMuseから所有者へ手渡し。所有者ブラウザ上で既存アプリを使用できる環境（localhostまたは別承認の評価用HTTPS）で、空の隔離profile/架空データのみ。端末内保存を有効化し通常UIで別日時の架空記録1件を保存。Museの案を貼り付け、時刻・種別・地域・症状未回答を確認して確定、同一案再送で件数増加なし、再読込で2件、通常/AI経路の識別と定時件数を確認。取消時は増加なし。バックアップ/消去で終了。定時質問の追加送信不要。記録の共有は実際のブラウザへの保存成功を確認するまで成功扱いしない。操作数・所要時間・面倒さ・誤解・見た目を記録し、同じ架空ケースをAI単独で扱う場合と比較する。
## 自動同期への進行条件
日常記録の手渡しが実用上の障害で、利用者が自動共有を望む場合のみCを検討。通常版をログイン必須にしない。利用者別の単一正本、AIは最小権限の下書き作成、本人確認と確定、rev/CAS、冪等受領証、同一操作再送、競合・削除墓標、オフライン時の未送信表示、サーバー側の主体検証、共有停止・データ出力/削除、ブラインド境界を検収する。メモ/気象/健康データをログに残さない。外部AIが実健康情報を扱えるか・提供条件・保存/転送への同意・認証・運用費・地域・法的条件は個別評価と別承認。
## 既存資産との関係
App Factory [#64](https://github.com/moyashimisosoup/app-factory/issues/64) および [TECH_ASSETS](https://github.com/moyashimisosoup/app-factory/blob/main/docs/TECH_ASSETS.md) のSYNC/AUTH/DATAを照合。APP-038の [SYNC_DESIGN](https://github.com/moyashimisosoup/time-estimate-checker/blob/ec91159c1a90014c2c3b2776b2dbd48c8c0298cc/docs/SYNC_DESIGN.md) / [LIVE_SYNC_BRIDGE](https://github.com/moyashimisosoup/time-estimate-checker/blob/ec91159c1a90014c2c3b2776b2dbd48c8c0298cc/docs/LIVE_SYNC_BRIDGE.md) / [AUTH候補](https://github.com/moyashimisosoup/time-estimate-checker/blob/ec91159c1a90014c2c3b2776b2dbd48c8c0298cc/docs/SUPABASE_AUTH_ADAPTER.md) を確認。合成評価のCAS/receipt/outbox/主体検証・明示的なローカル移行は再利用候補。ただし記録スキーマ・健康データ保護・削除・共有条件は異なる。無断コード複製なし、共通ライブラリ採用やクラウド事業者選定を意味しない。
次の最小操作: Aの所有者ブラウザ試験。自動同期開発を先行しない。公開評価URLが必要なら別承認、実健康情報は未解禁。
