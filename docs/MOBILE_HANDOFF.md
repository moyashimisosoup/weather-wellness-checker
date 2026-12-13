# 手渡し連携・配信前評価
通常記録画面から折りたたみ式のAI入力入口、JSONファイル選択または貼付を追加。端末内保存は明示選択、同一origin/profile。ファイル64KB上限、読込時に旧プレビュー無効、非同期競合拒否、本人確認前は保存しない。地域は本人選択、観察時刻は記録zoneの表示とUTCを併記。取消・再送・既存通常入力の維持をブラウザ検査。外部AIへの自動通信なし。実健康データは不可。Museの会話内添付表示と実際のブラウザ記録共有は別。
配信前に scripts/stage-evaluation.mjs NEW_OUTPUT_DIR で静的shellの許可リストのみ抽出。CI artifact synthetic-evaluation-site は合成評価用で、Pages公開設定や配信を行わない。CI成果物は7日保持。取得後は既存のローカルHTTP環境から配信可能（file://ではES modules等が動作しない）。所有者端末への導入・iOS/Android検収は未確認。Pagesは既存規則に従い対象Repo明示承認後。自動同期は未実装。
