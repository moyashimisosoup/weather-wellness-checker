# 公開評価版の準備状況 / 2026-12-13 JST
対象コード: main `f7f861ff7f774f9beb6e87ec4dd37da7b79dea30`。PR #11とmain CI 49034544459 success。正式な健康記録サービスではなく架空データ開発評価版。
## 保存・検証済み
- M0/M1: APP-040、G素材35種、記録・履歴・準備表示、単体・320/390/1280px Chromium操作。
- M2: 8都市任意設定、記録別地域、同意後気象取得、公開札幌固定日実API [CI](https://github.com/moyashimisosoup/weather-wellness-checker/actions/runs/48973741707) HTTP200・単位・CORS header・24h。実本番origin/実機は別。
- M3: [PR #11](https://github.com/moyashimisosoup/weather-wellness-checker/pull/11) [CI](https://github.com/moyashimisosoup/weather-wellness-checker/actions/runs/49034456781) 単体52件・既存browser全検査。時刻照合、背景未知/なし/あり、定時重複、症状観察cluster、層別共通支持、固定30+30日、週単位感度。表示・共有解禁なし、統計妥当性未検収。
- M4A: [PR #9](https://github.com/moyashimisosoup/weather-wellness-checker/pull/9) [CI](https://github.com/moyashimisosoup/weather-wellness-checker/actions/runs/49033358891) 合成入力案確認/取消/再送/保存/復元、別タブCAS拒否。IndexedDBは任意で暗号化なし、記録+受領証transaction。気象キャッシュと通信同意は再起動で消える。実健康データを入れない。
- M4B: [PR #10](https://github.com/moyashimisosoup/weather-wellness-checker/pull/10) [CI](https://github.com/moyashimisosoup/weather-wellness-checker/actions/runs/49034135873) オフライン再読み込み・保存、G派生PNG、静的shell限定キャッシュ。実端末インストール・更新未検収。通知未実装。
- AI Bridge: [共通提案 #64への還元](https://github.com/moyashimisosoup/app-factory/issues/64#issuecomment-7661148445)。既存APP-040評価adapterを利用。Factory #63の共通候補の恒久導入・再配布はライセンス決定後、外部AIに実データ送信なし。
## 評価公開の条件
Pagesは所有者の明示承認後、App FactoryのGitHub Actions方式で行う。評価用の架空データ限定警告を残し、実データ利用を解禁しない。公開時は静的配信用ファイルだけを配置し、評価用fixture・テスト・設計書を配信に含めない（実行時importされるevaluation/ai-bridge.mjsのみ例外）。公開URL、HTTPS、正しいsubpath、ブラウザからの実API公開固定日、キャッシュ更新、端末内データ保持と消去を確認。iOS Safari/ホーム画面とAndroid Chromeの実機検収は所有者協力が必要。
## 実利用・分析解禁・直接AI連携の別ゲート
データ保護・プライバシー説明、ライセンス、バックアップ/復旧・記録の消失リスク、気象API利用条件・キャッシュ永続化、地域拡張、定時通知の実現性、分析結果の妥当性・本人閲覧状態・不確実性・誤解を避けるUI、十分なテストを別検収。解析の結果だけで診断や治療を提案しない。固定閾値と品質条件は医学的妥当性を保証しない。AI直接接続・クラウド同期・課金・プラグイン公開は別承認。現在のAI機能は本人がJSONを貼り付ける方式、共有は定時件数/日数のみ。
## 次の1操作
架空データ限定評価版のPages公開承認を得た後、公式配信手順に従い公開・URLと実機確認を区別して進める。並行して分析UIの合成見本・安全性評価を進め、実データ解禁は別判断。

## 2026-12-13 追加検収（PR #18以降）
main 246ac5523f296c42c1c979000c8d91d1c758b9ad の [CI 49053670828](https://github.com/moyashimisosoup/weather-wellness-checker/actions/runs/49053670828) success。66単体、通常・AI同一IndexedDB、ファイル手渡し、オフライン、配信用許可リスト。Muse定時質問/新版Node確定は所有者報告による成功、VM実ブラウザ・スマートフォン同期は未確認。[実機検収手順](OWNER_DEVICE_CHECK.md) を追加。評価物だけを模擬プロジェクトsubpathで検査するCIを追加（成功確認はCI結果参照）。公開承認前はPages設定や配信workflowの有効化を行わない。

## 2026-12-14 公開UI検査と定時記録の改善
PR #27 の CI 49195812903、main 2570b1b の CI 49235999540、Pages 49235999596 は成功。公開済みは架空データ評価版（cache12）。実機検収は未了。
次版は日常の記録で「随時 / 定時」を明示して選び、定時のみ選択日時の午前・午後の記録件数を提示。既存の分析分類と同じ記録時のローカル日付・12時境界を使用し、表示件数は品質判定済みサンプル数ではない。自動分類・自動上書きなし。編集対象自身は件数から除く。随時を既定とし、追加通信・記録形式変更なし。CI・公開は別確認。実健康情報試用の許可、端末のバックアップ・プライバシー検収は別ゲート。
