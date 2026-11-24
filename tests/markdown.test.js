import test from "node:test";
import assert from "node:assert/strict";
import { renderMarkdown } from "../web/js/markdown.js";

test("escapes model-supplied HTML", () => {
  const html = renderMarkdown('<img src=x onerror="alert(1)"> <script>alert(1)</script>');
  assert.doesNotMatch(html, /<img/i);
  assert.doesNotMatch(html, /<script/i);
  assert.match(html, /&lt;script&gt;/);
});

test("renders safe links and rejects script URLs", () => {
  const html = renderMarkdown("[docs](https://example.com/a?b=1) [bad](javascript:alert(1))");
  assert.match(html, /href="https:\/\/example.com\/a\?b=1"/);
  assert.doesNotMatch(html, /href="javascript:/i);
  assert.match(html, /\[bad\]\(javascript:alert\(1\)\)/);
});

test("renders code blocks without executing markup", () => {
  const html = renderMarkdown("```html\n<b>hello</b>\n```");
  assert.match(html, /data-copy/);
  assert.match(html, /&lt;b&gt;hello&lt;\/b&gt;/);
  assert.doesNotMatch(html, /<b>hello<\/b>/);
});

test("renders GitHub-style tables with alignment and safe cells", () => {
  const html = renderMarkdown("| 任务 | 进度 | 预计完成 |\n| :--- | :---: | ---: |\n| N=4 | **77.8%** | 约 9 分钟 |\n| N=8 | <script>x</script> | 约 17 分钟 |");
  assert.match(html, /<div class="table-scroll"><table>/);
  assert.match(html, /<th class="align-left">任务<\/th>/);
  assert.match(html, /<th class="align-center">进度<\/th>/);
  assert.match(html, /<td class="align-right">约 17 分钟<\/td>/);
  assert.match(html, /<strong>77.8%<\/strong>/);
  assert.doesNotMatch(html, /<script>/);
});

test("hides blocks that expose host-local absolute paths", () => {
  const html = renderMarkdown("训练结果正常。\n\n当前训练入口在 [pipeline](/home/ding/project/run.sh)。\n\n- 已完成：80 个模型\n- 日志在 `/mnt/data/train.log`\n\n最终指标正常。");
  assert.match(html, /训练结果正常/);
  assert.match(html, /已完成：80 个模型/);
  assert.match(html, /最终指标正常/);
  assert.doesNotMatch(html, /run\.sh|\/home\/ding|\/mnt\/data/);
});

test("renders host-local videos and images instead of exposing paths", () => {
  const html = renderMarkdown("[观看视频](/home/ding/run/video.mp4)\n\n[查看最终帧](/home/ding/run/final.png)");
  assert.match(html, /class="chat-media chat-video"/);
  assert.match(html, /data-local-media-kind="video"/);
  assert.match(html, /data-local-media-path="\/home\/ding\/run\/video\.mp4"/);
  assert.match(html, /class="chat-media chat-image"/);
  assert.match(html, /data-local-media-kind="image"/);
  assert.doesNotMatch(html, />\/home\/ding\/run/);
});
