# APP-040 アイコン素材
35種（既存G PNG 1、UI透過SVG 31、にわとり透過SVG 3）。生成したデザインシートを参考に16×16整数グリッドで描き直した独立素材。にわとりは24×24。採用済みG原画 assets/icon-g.png は変更しない。原画と完全一致する切り出しではない。正式配布向けアイコンは後工程。

通常は img で表示。単色・選択時は SVG を CSS mask として使用し、背景と色を CSS で変える。元絵の複数色を残す場合は img。にわとりは操作結果のみ、実気象・症状に連動させない。ラベル併記、44px以上の操作領域。PNGへの書き出しは必要時に整数倍で行う。

[プレビュー](preview.html)（ローカルまたは開発サーバーで開く）。

|ID|用途|素材|
|---|---|---|
|app-g|アプリ|![アプリ](../icon-g.png)|
|record|記録・編集|![記録・編集](record.svg)|
|history|履歴|![履歴](history.svg)|
|analysis|分析|![分析](analysis.svg)|
|settings|設定|![設定](settings.svg)|
|symptom-none|症状なし|![症状なし](symptom-none.svg)|
|symptom-headache|頭痛|![頭痛](symptom-headache.svg)|
|symptom-dizzy|めまい|![めまい](symptom-dizzy.svg)|
|symptom-nausea|吐き気|![吐き気](symptom-nausea.svg)|
|symptom-malaise|だるさ・疲労|![だるさ・疲労](symptom-malaise.svg)|
|symptom-sleepy|眠気|![眠気](symptom-sleepy.svg)|
|symptom-ear|耳の違和感|![耳の違和感](symptom-ear.svg)|
|symptom-neck|肩・首の痛み|![肩・首の痛み](symptom-neck.svg)|
|factor-sleep|睡眠不足|![睡眠不足](factor-sleep.svg)|
|factor-cold|風邪気味|![風邪気味](factor-cold.svg)|
|factor-stress|ストレス|![ストレス](factor-stress.svg)|
|calendar|日付|![日付](calendar.svg)|
|clock|時刻|![時刻](clock.svg)|
|add|追加|![追加](add.svg)|
|check|選択済み|![選択済み](check.svg)|
|chevron-right|詳細|![詳細](chevron-right.svg)|
|chevron-down|展開|![展開](chevron-down.svg)|
|trash|削除|![削除](trash.svg)|
|close|閉じる|![閉じる](close.svg)|
|location|地域設定|![地域設定](location.svg)|
|bell|通知|![通知](bell.svg)|
|download|書き出し|![書き出し](download.svg)|
|upload|復元|![復元](upload.svg)|
|eye-off|気象情報非表示|![気象情報非表示](eye-off.svg)|
|pressure|気圧分析|![気圧分析](pressure.svg)|
|info|補足説明|![補足説明](info.svg)|
|memo|メモ|![メモ](memo.svg)|
|chicken-normal|にわとり・通常|![にわとり・通常](chicken-normal.svg)|
|chicken-rest|にわとり・休憩|![にわとり・休憩](chicken-rest.svg)|
|chicken-done|にわとり・記録完了|![にわとり・記録完了](chicken-done.svg)|
