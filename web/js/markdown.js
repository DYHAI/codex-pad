// A deliberately small, dependency-free Markdown renderer. It escapes all
// input first, so model output cannot inject HTML into the iPad UI.

const escapeHtml = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

function safeUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol === "http:" || url.protocol === "https:") return url.href;
  } catch {
    return null;
  }
  return null;
}

const imageExtensions = new Set(["png", "jpg", "jpeg", "gif", "webp", "svg"]);
const videoExtensions = new Set(["mp4", "m4v", "mov", "webm"]);

function localMediaTarget(value) {
  let target = String(value || "").trim();
  if (target.startsWith("<") && target.endsWith(">")) target = target.slice(1, -1);
  if (target.startsWith("file://")) {
    try {
      target = new URL(target).pathname;
    } catch {
      return null;
    }
  }
  if (!target.startsWith("/")) return null;
  const clean = target.replace(/[?#].*$/, "");
  const extension = clean.split(".").pop()?.toLowerCase() || "";
  const kind = imageExtensions.has(extension) ? "image" : videoExtensions.has(extension) ? "video" : null;
  return kind ? { path: clean, kind } : null;
}

function renderLocalMedia(label, target) {
  const media = localMediaTarget(target);
  if (!media) return null;
  const caption = label ? `<figcaption>${escapeHtml(label)}</figcaption>` : "";
  if (media.kind === "video") {
    return `<figure class="chat-media chat-video"><video controls playsinline preload="metadata" data-local-media-path="${escapeHtml(media.path)}" data-local-media-kind="video"></video>${caption}</figure>`;
  }
  return `<figure class="chat-media chat-image"><img alt="${escapeHtml(label || "图片")}" data-local-media-path="${escapeHtml(media.path)}" data-local-media-kind="image" />${caption}</figure>`;
}

function renderInline(text) {
  const slots = [];
  const hold = (html) => {
    slots.push(html);
    return `\u0000${slots.length - 1}\u0000`;
  };

  let value = String(text);

  value = value.replace(/`([^`\n]+)`/g, (_, code) => hold(`<code>${escapeHtml(code)}</code>`));

  value = value.replace(/!\[([^\]]*)\]\(([^)\n]+)\)/g, (whole, label, target) => {
    const local = renderLocalMedia(label, target);
    if (local) return hold(local);
    const safe = safeUrl(target.trim().replace(/^<|>$/g, ""));
    if (!safe) return whole;
    return hold(`<figure class="chat-media chat-image"><img src="${escapeHtml(safe)}" alt="${escapeHtml(label || "图片")}" />${label ? `<figcaption>${escapeHtml(label)}</figcaption>` : ""}</figure>`);
  });

  value = value.replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, (whole, label, href) => {
    const local = renderLocalMedia(label, href);
    if (local) return hold(local);
    const url = safeUrl(href);
    if (!url) return whole;
    return hold(`<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`);
  });

  value = value.replace(/(^|[\s(])((?:https?:\/\/)[^\s<)]+)/g, (whole, prefix, href) => {
    const url = safeUrl(href);
    if (!url) return whole;
    return `${prefix}${hold(`<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(href)}</a>`)}`;
  });

  value = escapeHtml(value);
  value = value.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  value = value.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
  value = value.replace(/~~([^~]+)~~/g, "<del>$1</del>");

  return value.replace(/\u0000(\d+)\u0000/g, (_, index) => slots[Number(index)] || "");
}

function containsInternalPath(text) {
  const withoutMedia = String(text).replace(
    /!?\[[^\]]*\]\(<?(?:file:\/\/\/|\/(?:Users|home|mnt|opt|private|srv|tmp|var)\/)[^)]*\.(?:png|jpe?g|gif|webp|svg|mp4|m4v|mov|webm)>?\)/gi,
    "",
  );
  return /(?:^|[\s(<`"'])(?:file:\/\/\/|\/(?:Users|home|mnt|opt|private|srv|tmp|var)\/)/m.test(withoutMedia);
}

function renderCodeBlock(language, code) {
  const label = language ? escapeHtml(language) : "code";
  return `<div class="code-block"><div class="code-head"><span>${label}</span><button class="copy-btn" data-copy>复制</button></div><pre><code>${escapeHtml(code)}</code></pre></div>`;
}

function isBlockStart(line) {
  return (
    /^```/.test(line) ||
    /^#{1,4}\s+/.test(line) ||
    /^>\s?/.test(line) ||
    /^[-*+]\s+/.test(line) ||
    /^\d+\.\s+/.test(line) ||
    /^-{3,}\s*$/.test(line)
  );
}

function splitTableRow(line) {
  let value = String(line).trim();
  if (value.startsWith("|")) value = value.slice(1);
  if (value.endsWith("|")) value = value.slice(0, -1);
  return value
    .replaceAll("\\|", "\u0001")
    .split("|")
    .map((cell) => cell.trim().replaceAll("\u0001", "|"));
}

function tableAlignment(cell) {
  const value = cell.trim();
  if (/^:-+:$/.test(value)) return "center";
  if (/^-+:$/.test(value)) return "right";
  return "left";
}

function isTableDelimiter(line) {
  if (!line.includes("|")) return false;
  const cells = splitTableRow(line);
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell.trim()));
}

function renderTable(headerLine, delimiterLine, rowLines) {
  const headers = splitTableRow(headerLine);
  const delimiters = splitTableRow(delimiterLine);
  if (headers.length !== delimiters.length) return "";
  const columns = headers.length;
  const alignments = delimiters.map(tableAlignment);
  const pad = (cells) => Array.from({ length: columns }, (_, index) => cells[index] || "");
  const cells = (tag, values) => values.map((value, index) => (
    `<${tag} class="align-${alignments[index]}">${renderInline(value)}</${tag}>`
  )).join("");
  const head = `<thead><tr>${cells("th", headers)}</tr></thead>`;
  const bodyRows = rowLines.map((line) => `<tr>${cells("td", pad(splitTableRow(line)))}</tr>`).join("");
  return `<div class="table-scroll"><table>${head}<tbody>${bodyRows}</tbody></table></div>`;
}

export function renderMarkdown(source) {
  const lines = String(source ?? "").replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];

    if (!line.trim()) {
      index += 1;
      continue;
    }

    if (line.trimStart().startsWith("```")) {
      const language = line.trim().slice(3).trim();
      const body = [];
      index += 1;
      while (index < lines.length && !lines[index].trimStart().startsWith("```")) {
        body.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1;
      out.push(renderCodeBlock(language, body.join("\n")));
      continue;
    }

    if (
      line.includes("|") &&
      index + 1 < lines.length &&
      isTableDelimiter(lines[index + 1])
    ) {
      const header = line;
      const delimiter = lines[index + 1];
      const rows = [];
      index += 2;
      while (index < lines.length && lines[index].trim() && lines[index].includes("|")) {
        rows.push(lines[index]);
        index += 1;
      }
      out.push(renderTable(header, delimiter, rows));
      continue;
    }

    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    if (heading) {
      const level = heading[1].length;
      if (!containsInternalPath(heading[2])) {
        out.push(`<h${level}>${renderInline(heading[2])}</h${level}>`);
      }
      index += 1;
      continue;
    }

    if (/^-{3,}\s*$/.test(line)) {
      out.push("<hr />");
      index += 1;
      continue;
    }

    if (/^>\s?/.test(line)) {
      const body = [];
      while (index < lines.length && /^>\s?/.test(lines[index])) {
        body.push(lines[index].replace(/^>\s?/, ""));
        index += 1;
      }
      out.push(`<blockquote>${renderMarkdown(body.join("\n"))}</blockquote>`);
      continue;
    }

    const unordered = /^[-*+]\s+/.test(line);
    const ordered = /^\d+\.\s+/.test(line);
    if (unordered || ordered) {
      const tag = ordered ? "ol" : "ul";
      const items = [];
      while (index < lines.length) {
        const current = lines[index];
        const match = ordered ? /^\d+\.\s+(.*)$/.exec(current) : /^[-*+]\s+(.*)$/.exec(current);
        if (!match) break;
        if (!containsInternalPath(match[1])) {
          items.push(`<li>${renderInline(match[1])}</li>`);
        }
        index += 1;
      }
      if (items.length) out.push(`<${tag}>${items.join("")}</${tag}>`);
      continue;
    }

    const paragraph = [line];
    index += 1;
    while (index < lines.length && lines[index].trim() && !isBlockStart(lines[index])) {
      paragraph.push(lines[index]);
      index += 1;
    }
    const paragraphText = paragraph.join("\n");
    if (!containsInternalPath(paragraphText)) {
      const standaloneMedia = /^!?\[([^\]]*)\]\(([^)\n]+)\)$/.exec(paragraphText.trim());
      const media = standaloneMedia ? renderLocalMedia(standaloneMedia[1], standaloneMedia[2]) : null;
      if (media) out.push(media);
      else out.push(`<p>${renderInline(paragraphText).replaceAll("\n", "<br />")}</p>`);
    }
  }

  return out.join("");
}

export function escapeText(value) {
  return escapeHtml(value);
}
