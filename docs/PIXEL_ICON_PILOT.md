# PIXEL icon pilot / APP-040

Pixel Puppet APP-039 main `327c737ec1d21744eb18541e1c07abaeaa0916f1` のE25a画像依頼契約とCLIを固定評価。App Factory TECH_ASSETS のExperimental。既存ニワトリG・天気・ロゴ素材を維持し、候補A（正面で丸い）・B（横向き）と記録受領版、晴曇雨雪霧雷を別原画として制作する。24px鶏・16px天気、9色以内・透過。AI画像提案に相当する自作整数画素を実Pixel APIで request → proposal → prepare → verifyResult → compile → PNG の順に評価し、ハッシュ不一致を拒否。人の承認やデザイン採用を模擬したとは主張しない。素材と依頼/提案/返却/asset JSON、原画比較HTMLはCIの隔離成果物のみ。アップストリームを固定checkout、コードのコピー・配布・外部AIなし。権利は評価段階、正式採用・ライセンス・公開・PWAキャッシュ変更は後段。

鶏は体調の良否や気象に連動させず、記録受領のみの変化に限定。天気は分析画面の既存分類に対応、記録時は非表示。実サイズで可読性を比較し、採用時に既存表示の意味、代替テキスト、キャッシュ、reduced motion、旧素材への復帰を検収する。候補の見た目とCIは別評価。
