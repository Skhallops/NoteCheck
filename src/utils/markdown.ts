export type InlineToken =
  | { type: "text"; text: string }
  | { type: "strong"; text: string }
  | { type: "em"; text: string }
  | { type: "code"; text: string }
  | { type: "strike"; text: string }
  | { type: "link"; text: string; href: string };

export interface MarkdownListItem {
  tokens: InlineToken[];
  checked?: boolean;
}

export type MarkdownBlock =
  | { type: "heading"; level: number; tokens: InlineToken[] }
  | { type: "paragraph"; tokens: InlineToken[] }
  | { type: "list"; ordered: boolean; start: number; items: MarkdownListItem[] }
  | { type: "quote"; tokens: InlineToken[] }
  | { type: "code"; text: string }
  | { type: "divider" };

export type MarkdownInlineAction = "bold" | "italic" | "strike" | "code";
export type MarkdownBlockAction = "heading" | "bullet" | "ordered" | "task" | "quote";
export type MarkdownAction = MarkdownInlineAction | MarkdownBlockAction | "link" | "divider" | "codeblock";

export interface MarkdownEdit {
  value: string;
  selectionStart: number;
  selectionEnd: number;
}

const INLINE_MARKERS: Partial<Record<MarkdownAction, string>> = {
  bold: "**",
  italic: "*",
  strike: "~~",
  code: "`",
};

const BLOCK_PREFIXES: Record<MarkdownBlockAction, string> = {
  heading: "## ",
  bullet: "- ",
  ordered: "1. ",
  task: "- [ ] ",
  quote: "> ",
};

const LINK_PATTERN = /^\[([^\]\n]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/;

function isWhitespace(char: string | undefined) {
  return !char || /\s/.test(char);
}

function parseInline(raw: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let text = "";
  let i = 0;

  const flush = () => {
    if (text) {
      tokens.push({ type: "text", text });
      text = "";
    }
  };

  while (i < raw.length) {
    const char = raw[i];

    if (char === "\\" && i + 1 < raw.length && /[\\`*_[\]()~#>-]/.test(raw[i + 1])) {
      text += raw[i + 1];
      i += 2;
      continue;
    }

    if (char === "[") {
      const link = LINK_PATTERN.exec(raw.slice(i));
      if (link) {
        flush();
        tokens.push({ type: "link", text: link[1], href: link[2] });
        i += link[0].length;
        continue;
      }
    }

    if (char === "`") {
      const end = raw.indexOf("`", i + 1);
      if (end > i + 1) {
        flush();
        tokens.push({ type: "code", text: raw.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }

    if (char === "*" && raw[i + 1] === "*") {
      const end = raw.indexOf("**", i + 2);
      if (end > i + 2 && !isWhitespace(raw[i + 2]) && !isWhitespace(raw[end - 1])) {
        flush();
        tokens.push({ type: "strong", text: raw.slice(i + 2, end) });
        i = end + 2;
        continue;
      }
    }

    if (char === "~" && raw[i + 1] === "~") {
      const end = raw.indexOf("~~", i + 2);
      if (end > i + 2 && !isWhitespace(raw[i + 2]) && !isWhitespace(raw[end - 1])) {
        flush();
        tokens.push({ type: "strike", text: raw.slice(i + 2, end) });
        i = end + 2;
        continue;
      }
    }

    if (char === "*") {
      const end = raw.indexOf("*", i + 1);
      if (end > i + 1 && !isWhitespace(raw[i + 1]) && !isWhitespace(raw[end - 1])) {
        flush();
        tokens.push({ type: "em", text: raw.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }

    text += char;
    i += 1;
  }

  flush();
  return tokens;
}

const FENCE = /^```\s*([\w-]*)\s*$/;
const HEADING = /^(#{1,6})\s+(.+)$/;
const TASK = /^[-*+]\s+\[([ xX])\]\s+(.*)$/;
const BULLET = /^[-*+]\s+(.*)$/;
const ORDERED = /^(\d{1,3})[.)]\s+(.*)$/;
const QUOTE = /^>\s?(.*)$/;
const DIVIDER = /^(?:---+|\*\*\*+|___+)$/;

function isListLine(line: string) {
  const trimmed = line.trim();
  return TASK.test(trimmed) || ORDERED.test(trimmed) || BULLET.test(trimmed);
}

function isBlockStart(line: string) {
  const trimmed = line.trim();
  return (
    FENCE.test(trimmed) ||
    HEADING.test(trimmed) ||
    QUOTE.test(trimmed) ||
    DIVIDER.test(trimmed) ||
    isListLine(trimmed)
  );
}

export function parseMarkdown(markdown: string): MarkdownBlock[] {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (FENCE.test(trimmed)) {
      const code: string[] = [];
      i += 1;
      while (i < lines.length && !FENCE.test(lines[i].trim())) {
        code.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: "code", text: code.join("\n") });
      continue;
    }

    if (DIVIDER.test(trimmed)) {
      blocks.push({ type: "divider" });
      i += 1;
      continue;
    }

    const heading = HEADING.exec(trimmed);
    if (heading) {
      blocks.push({ type: "heading", level: heading[1].length, tokens: parseInline(heading[2]) });
      i += 1;
      continue;
    }

    if (QUOTE.test(trimmed)) {
      const quote: string[] = [];
      while (i < lines.length) {
        const match = QUOTE.exec(lines[i].trim());
        if (!match) break;
        quote.push(match[1]);
        i += 1;
      }
      blocks.push({ type: "quote", tokens: parseInline(quote.join("\n")) });
      continue;
    }

    if (isListLine(trimmed)) {
      const ordered = ORDERED.test(trimmed) && !TASK.test(trimmed);
      const startMatch = ORDERED.exec(trimmed);
      const start = ordered && startMatch ? Math.max(1, Number(startMatch[1])) : 1;
      const items: MarkdownListItem[] = [];

      while (i < lines.length && isListLine(lines[i].trim())) {
        const itemLine = lines[i].trim();
        const task = TASK.exec(itemLine);
        if (task) {
          items.push({ tokens: parseInline(task[2]), checked: task[1].toLowerCase() === "x" });
        } else {
          const orderedMatch = ORDERED.exec(itemLine);
          if (orderedMatch) {
            items.push({ tokens: parseInline(orderedMatch[2]) });
          } else {
            const bulletMatch = BULLET.exec(itemLine);
            if (bulletMatch) items.push({ tokens: parseInline(bulletMatch[1]) });
          }
        }
        i += 1;
      }

      blocks.push({ type: "list", ordered, start, items });
      continue;
    }

    const paragraph: string[] = [];
    while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i])) {
      paragraph.push(lines[i].trimEnd());
      i += 1;
    }

    if (paragraph.length === 0) {
      paragraph.push(lines[i]);
      i += 1;
    }

    blocks.push({ type: "paragraph", tokens: parseInline(paragraph.join("\n")) });
  }

  return blocks;
}

function inlineToPlainText(tokens: InlineToken[]): string {
  return tokens.map((token) => token.text).join("");
}

function blockToPlainText(block: MarkdownBlock): string {
  switch (block.type) {
    case "heading":
    case "paragraph":
    case "quote":
      return inlineToPlainText(block.tokens);
    case "list":
      return block.items.map((item) => inlineToPlainText(item.tokens)).join(", ");
    case "code":
      return block.text;
    case "divider":
      return "";
    default:
      return "";
  }
}

/** Readable one-line-ish plain text, used for card previews and compact surfaces. */
export function markdownToPlainText(markdown: string, maxLength?: number): string {
  const text = parseMarkdown(markdown)
    .map(blockToPlainText)
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();

  if (!maxLength || text.length <= maxLength) return text;
  return `${text.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}

function hasBlockPrefix(line: string, action: MarkdownBlockAction) {
  if (action === "ordered") return /^\d{1,3}[.)]\s+/.test(line.trim());
  if (action === "task") return /^[-*+]\s+\[[ xX]\]\s+/.test(line.trim());
  if (action === "bullet") return /^[-*+]\s+/.test(line.trim());
  if (action === "heading") return /^#{1,6}\s+/.test(line.trim());
  if (action === "quote") return /^>\s?/.test(line.trim());
  return false;
}

function stripBlockPrefix(line: string, action: MarkdownBlockAction) {
  if (action === "ordered") return line.replace(/^\d{1,3}[.)]\s+/, "");
  if (action === "task") return line.replace(/^[-*+]\s+\[[ xX]\]\s+/, "");
  if (action === "bullet") return line.replace(/^[-*+]\s+/, "");
  if (action === "heading") return line.replace(/^#{1,6}\s+/, "");
  if (action === "quote") return line.replace(/^>\s?/, "");
  return line;
}

/**
 * Applies a Markdown formatting action to a textarea value and returns the
 * next value plus the selection to restore. Pure so it can be unit-tested.
 */
export function applyMarkdownAction(
  value: string,
  start: number,
  end: number,
  action: MarkdownAction,
): MarkdownEdit {
  const selectionStart = Math.max(0, Math.min(start, value.length));
  const selectionEnd = Math.max(selectionStart, Math.min(end, value.length));
  const inlineMarker = INLINE_MARKERS[action];

  if (inlineMarker) {
    if (selectionEnd > selectionStart) {
      const selected = value.slice(selectionStart, selectionEnd);
      const before = value.slice(Math.max(0, selectionStart - inlineMarker.length), selectionStart);
      const after = value.slice(selectionEnd, selectionEnd + inlineMarker.length);

      // The selection is the inner text of an existing pair (e.g. after wrapping).
      if (before === inlineMarker && after === inlineMarker) {
        return {
          value:
            value.slice(0, selectionStart - inlineMarker.length) +
            selected +
            value.slice(selectionEnd + inlineMarker.length),
          selectionStart: selectionStart - inlineMarker.length,
          selectionEnd: selectionEnd - inlineMarker.length,
        };
      }

      const wrapped =
        selected.length >= inlineMarker.length * 2 &&
        selected.startsWith(inlineMarker) &&
        selected.endsWith(inlineMarker);

      if (wrapped) {
        const inner = selected.slice(inlineMarker.length, selected.length - inlineMarker.length);
        return {
          value: value.slice(0, selectionStart) + inner + value.slice(selectionEnd),
          selectionStart,
          selectionEnd: selectionStart + inner.length,
        };
      }

      return {
        value: value.slice(0, selectionStart) + inlineMarker + selected + inlineMarker + value.slice(selectionEnd),
        selectionStart: selectionStart + inlineMarker.length,
        selectionEnd: selectionEnd + inlineMarker.length,
      };
    }

    return {
      value: value.slice(0, selectionStart) + inlineMarker + inlineMarker + value.slice(selectionEnd),
      selectionStart: selectionStart + inlineMarker.length,
      selectionEnd: selectionStart + inlineMarker.length,
    };
  }

  if (action === "link") {
    if (selectionEnd > selectionStart) {
      const label = value.slice(selectionStart, selectionEnd);
      const insert = `[${label}](https://)`;
      const urlStart = selectionStart + label.length + 3;
      return {
        value: value.slice(0, selectionStart) + insert + value.slice(selectionEnd),
        selectionStart: urlStart,
        selectionEnd: urlStart + 8,
      };
    }
    const insert = "[text](https://)";
    return {
      value: value.slice(0, selectionStart) + insert + value.slice(selectionEnd),
      selectionStart: selectionStart + 1,
      selectionEnd: selectionStart + 5,
    };
  }

  if (action === "divider") {
    const before = value.slice(0, selectionStart);
    const after = value.slice(selectionStart);
    const pre = before.length === 0 ? "" : before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
    const post = after.length === 0 ? "\n" : after.startsWith("\n") ? "\n" : "\n\n";
    const insert = `${pre}---${post}`;
    const cursor = before.length + insert.length;
    return {
      value: before + insert + after,
      selectionStart: cursor,
      selectionEnd: cursor,
    };
  }

  if (action === "codeblock") {
    const before = value.slice(0, selectionStart);
    const selected = value.slice(selectionStart, selectionEnd);
    const after = value.slice(selectionEnd);
    const pre = before.length === 0 || before.endsWith("\n") ? "" : "\n";
    const post = after.length === 0 ? "\n" : after.startsWith("\n") ? "" : "\n";
    const insert = `${pre}\`\`\`\n${selected}\n\`\`\`${post}`;
    const contentStart = selectionStart + pre.length + 4;
    return {
      value: before + insert + after,
      selectionStart: contentStart,
      selectionEnd: contentStart + selected.length,
    };
  }

  const blockAction = action as MarkdownBlockAction;
  const lineStart = value.lastIndexOf("\n", Math.max(0, selectionStart - 1)) + 1;
  const nextNewline = value.indexOf("\n", selectionEnd);
  const lineEnd = nextNewline === -1 ? value.length : nextNewline;
  const block = value.slice(lineStart, lineEnd);
  const lines = block.split("\n");
  const contentLines = lines.filter((line) => line.trim().length > 0);
  const removePrefixes = contentLines.length > 0 && contentLines.every((line) => hasBlockPrefix(line, blockAction));

  let counter = 0;
  const nextLines = lines.map((line) => {
    if (!line.trim()) return line;
    if (removePrefixes) return stripBlockPrefix(line, blockAction);
    if (blockAction === "ordered") {
      counter += 1;
      return `${counter}. ${line}`;
    }
    return `${BLOCK_PREFIXES[blockAction]}${line}`;
  });

  const nextBlock = nextLines.join("\n");
  return {
    value: value.slice(0, lineStart) + nextBlock + value.slice(lineEnd),
    selectionStart: lineStart,
    selectionEnd: lineStart + nextBlock.length,
  };
}
