# Adaptive Recall R3a / 保存互換の隔離評価

APP-040、R1 main eb8dc74を起点。R2 #32のUIとは独立した純粋モデル試作。実DB・app・SW・Pages allowlist・既存backup v1を変更しない。テストは架空データのみ。

- `evaluation/reflection-storage-contract.mjs` は既存local-storeのpoint/receipt/region validatorとR1 period validatorを再利用。v2 snapshotには明示 `snapshot_version:2` と `content.reflections`、従来の点記録・地域・受領証を分離。時点と期間のID重複、未来の振り返り、余分なキーを拒否。現行のvalidateSnapshotがv2を拒否することを検査。
- 読込レビューは書込みなし。v1→v2は本人確認・一致するexpected revision・新しいrevisionを要求し、旧validatorで正規化した点/地域/受領証を保持して空の期間配列を追加。異常なinactive内容は黙って消さない。v2以降の未知版は拒否。
- 書込の準備は現行snapshot自体の検証・CAS・次の内容の検証を一括化。破損した現行状態を同一revisionでも上書きしない。まだnative IndexedDB transactionに接続しない。
- backup v1は従来のimportを通して期間空配列へ。v2は両記録のセットを検証、2MB制限をexport/import双方に適用。容量超過時は不完全なバックアップを作らずエラー。明示復元は置換であり、自動統合しない。
- 全消去・復元はcache/UI抑制情報の消去要求を返すだけ。実際の削除は未実施。snooze/zone確認状態の永続化・AI期間受領証・旧版の実タブ挙動・SW移行は別工程。
- R3b: 別の評価用DB/loopbackで実IDB readwrite transaction、旧クライアントの読み書き拒否、別タブCAS、失敗時保持、旧→新→再読込、v1/v2バックアップ、削除の原子性を検証。R3c: 通常UI接続・実機検収・更新/rollback経路。旧版の読込失敗が単なる空のメモリモードとして見える問題も明示状態表示で対処が必要。
- R3aの合格は実保存や実健康情報の解禁ではない。外部AI・気象通信・同期は追加しない。

PRのCIで純粋契約を検証し、次に実IDB試験に進む。
## R3b 隔離実装
独立DB `wwc-reflection-evaluation-r3` のnative transactionで、v1→v2明示移行・CAS・保存・全消去・復元の契約を使用する。固定日・架空入力のみの評価室 `evaluation/reflection-trial.html` を追加。通常アプリのDB・SW・shellは変更しない。架空の時点記録を保存→任意の振り返り→概要保存→任意の詳細→再読込・v2バックアップ・復元が可能。自由記述は非対応、架空データ以外の入力を避ける。休止/未確定詳細はページ内メモリで、再読込で消える。旧validator拒否と実IDB競合、Chromium/WebKitでUI検査、独立stage allowlistを検証する。実データの運用、旧版の実DB移行、通常UI統合、実機検収はまだ別ゲート。Pagesへの追加はCI成功と明示判断後。

## 架空評価室の配備候補
R3b CI 49554574198 successを確認。所有者の実試験要望に従い、既存Pagesの明示許可リストに独立5ファイルの評価室を加える候補。通常アプリのDB・shellは不変。入口は evaluation/reflection-trial.html の直接リンクのみ、固定日・架空データ・自由記述なし、noindex（アクセス制御ではない）。再CIとmainへの統合・Pages成功を別確認。通常アプリへの期間記録統合、R4/R5、実健康データ利用は未承認・未完了。
