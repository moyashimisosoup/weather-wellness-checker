import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const read = p => readFile(new URL("../"+p, import.meta.url), "utf8");

test("explorer axis and legend stay readable, gesture hint is always visible", async () => {
  const src = await read("src/analysis-explorer.mjs");
  assert.match(src, /\.svg-label\{font-size:11px/);
  assert.match(src, /\.svg-small\{font-size:11px/);
  assert.match(src, /\.legend\{[^}]*font-size:13px;font-weight:600/);
  assert.match(src, /ドラッグで移動・2本指で伸縮・タップで固定/);
  assert.doesNotMatch(src, /font-size:(9|10)px/);
});

test("explorer empty state offers a quiet route back to recording", async () => {
  const [explorer, app] = await Promise.all([read("src/analysis-explorer.mjs"), read("src/app.mjs")]);
  assert.match(explorer, /この期間の記録はまだありません。 <button id=\\"emptyRecord\\"/);
  assert.match(explorer, /wwc-record-request/);
  assert.match(app, /addEventListener\("wwc-record-request",\(\)=>tab\("record"\)\)/);
});

test("AI review shows the confirmation window without pressure", async () => {
  const [html, app] = await Promise.all([read("index.html"), read("src/app.mjs")]);
  assert.match(html, /id="aiExpiry"/);
  assert.match(app, /ゆっくり確認して大丈夫です。あと約/);
  assert.match(app, /\$\("aiExpiry"\)\.textContent=""/);
});

test("recall invitation can be turned off and stays device-local", async () => {
  const [html, recall] = await Promise.all([read("index.html"), read("src/recall-ui.mjs")]);
  assert.match(html, /id="recallInviteToggle" checked/);
  assert.match(html, /オフでも、履歴から自分で期間を選んで振り返れます/);
  assert.match(recall, /invite:p\.invite!==false/);
  assert.match(recall, /offered&&pref\.invite!==false/);
  assert.match(recall, /localStorage\.setItem\(prefKey/);
});

test("enabled save stays in thumb reach on short screens", async () => {
  const css = await read("src/style.css");
  assert.match(css, /#record #save:not\(:disabled\)\{position:sticky;bottom:calc\(76px/);
  assert.match(css, /\.chart-label\{font-size:11px\}/);
});

test("reflection draft import is connected with receipt duplicate prevention", async () => {
  const [html, app, sw] = await Promise.all([read("index.html"), read("src/app.mjs"), read("sw.js")]);
  assert.match(html, /wwc\.reflection-draft/);
  assert.match(app, /prepareReflectionDraft/);
  assert.match(app, /confirmReflectionDraft\(draft,content\(\),\{revision:uiRevision,now:Date\.now\(\),receiptKeys:receipts\.map/);
  assert.match(app, /日々の記録とは別に保存され、日別には複製されません/);
  assert.match(sw, /evaluation\/reflection-draft\.mjs/);
  assert.match(sw, /CACHE_VERSION="20"/);
});

test("analysis first view is explorer plus one detail fold", async () => {
  const html = await read("index.html");
  assert.match(html, /id="analysisMore"><summary>くわしく見る（集計・従来グラフ・見本）<\/summary><details class="panel" id="legacyBodyCharts">/);
  assert.ok(html.indexOf('id="analysisExplorerCard"') < html.indexOf('id="analysisMore"'));
});

test("weather sample labels both panels and the pressure trend", async () => {
  const src = await read("src/analysis-explorer.mjs");
  assert.match(src, /上の段が気圧、下の段が体調/);
  assert.match(src, /気圧（架空見本）/);
  assert.match(src, /体調（架空見本）/);
  assert.match(src, /下がり気味 ↓/);
  assert.match(src, /legendPressure/);
  assert.match(src, /その時間の気圧と体調を並べて見られます/);
});

test("muse linkage shortest path is guided in three steps", async () => {
  const [html, app] = await Promise.all([read("index.html"), read("src/app.mjs")]);
  assert.match(html, /Museに体調を伝える/);
  assert.match(html, /id="aiCopyPrompt"/);
  assert.match(html, /id="aiSampleReflection"/);
  assert.match(app, /Museへの頼み文|気象病チェッカー用の記録案をJSONだけで/);
  assert.match(app, /答えていない症状は推測せず空配列/);
});

test("auto import link opens review without server transfer", async () => {
  const app = await read("src/app.mjs");
  assert.match(app, /#draft=\(\[A-Za-z0-9_-\]\+\)/);
  assert.match(app, /history\.replaceState/);
  assert.match(app, /リンクから記録案を受け取りました/);
  assert.match(app, /initialize\(\)\.then\(importFromLink\)/);
});

test("trend talk copy shares counts only", async () => {
  const [html, app] = await Promise.all([read("index.html"), read("src/app.mjs")]);
  assert.match(html, /Museに傾向を話してもらう/);
  assert.match(app, /因果関係は断定せず、傾向をやさしく話してください/);
  assert.match(app, /overall_automatic_counts/);
});

test("auto apply import is opt-in and keeps duplicate prevention", async () => {
  const [html, app] = await Promise.all([read("index.html"), read("src/app.mjs")]);
  assert.match(html, /id="autoApplyToggle">取り込みリンクを自動で保存する/);
  assert.doesNotMatch(html, /id="autoApplyToggle" checked/);
  assert.match(app, /wwc-auto-apply:/);
  assert.match(app, /autoApplyOn\(\)&&draft&&!aiCompleted/);
});
