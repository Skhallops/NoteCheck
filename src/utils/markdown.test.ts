import { describe, expect, it } from "vitest";
import { applyMarkdownAction, markdownToPlainText, parseMarkdown } from "./markdown";

describe("parseMarkdown", () => {
  it("parses headings, paragraphs, and inline styles", () => {
    const blocks = parseMarkdown("# Title\n\nA **bold** and *italic* line with `code`.\n\n## Next");
    expect(blocks).toHaveLength(3);
    expect(blocks[0]).toMatchObject({ type: "heading", level: 1 });
    expect(blocks[1]).toMatchObject({
      type: "paragraph",
      tokens: [
        { type: "text", text: "A " },
        { type: "strong", text: "bold" },
        { type: "text", text: " and " },
        { type: "em", text: "italic" },
        { type: "text", text: " line with " },
        { type: "code", text: "code" },
        { type: "text", text: "." },
      ],
    });
    expect(blocks[2]).toMatchObject({ type: "heading", level: 2 });
  });

  it("parses lists and checklist states", () => {
    const blocks = parseMarkdown("- one\n- [x] done\n- [ ] open\n\n1. first\n2. second");
    expect(blocks[0]).toMatchObject({ type: "list", ordered: false });
    expect(blocks[0].type === "list" && blocks[0].items).toHaveLength(3);
    expect(blocks[0].type === "list" && blocks[0].items[1].checked).toBe(true);
    expect(blocks[0].type === "list" && blocks[0].items[2].checked).toBe(false);
    expect(blocks[1]).toMatchObject({ type: "list", ordered: true, start: 1 });
  });

  it("parses quotes, fenced code, links, and dividers", () => {
    const blocks = parseMarkdown(
      "> Keep it simple\n\n```ts\nconst x = 1;\n```\n\n[Open](https://example.com)\n\n---",
    );
    expect(blocks[0]).toMatchObject({ type: "quote" });
    expect(blocks[1]).toMatchObject({ type: "code", text: "const x = 1;" });
    expect(blocks[2].type === "paragraph" && blocks[2].tokens[0]).toMatchObject({
      type: "link",
      href: "https://example.com",
    });
    expect(blocks[3]).toMatchObject({ type: "divider" });
  });

  it("keeps unsafe or incomplete links as text", () => {
    const blocks = parseMarkdown("[bad](javascript:alert(1)) and [missing]");
    expect(blocks[0].type === "paragraph" && blocks[0].tokens.every((t) => t.type !== "link")).toBe(true);
  });

  it("does not treat multiplication stars as emphasis", () => {
    const blocks = parseMarkdown("2 * 3 * 4");
    expect(blocks[0].type === "paragraph" && blocks[0].tokens).toEqual([{ type: "text", text: "2 * 3 * 4" }]);
  });
});

describe("markdownToPlainText", () => {
  it("strips Markdown syntax for previews", () => {
    expect(markdownToPlainText("# Plan\n\n**Ship** the *update* with `tests`.")).toBe(
      "Plan Ship the update with tests.",
    );
    expect(markdownToPlainText("- [x] One\n- Two")).toBe("One, Two");
  });

  it("truncates long previews", () => {
    const text = markdownToPlainText("word ".repeat(30), 20);
    expect(text).toHaveLength(20);
    expect(text.endsWith("…")).toBe(true);
  });
});

describe("applyMarkdownAction", () => {
  it("wraps and unwraps an inline selection", () => {
    const wrapped = applyMarkdownAction("hello world", 6, 11, "bold");
    expect(wrapped.value).toBe("hello **world**");
    expect(wrapped.selectionStart).toBe(8);
    expect(wrapped.selectionEnd).toBe(13);

    const unwrapped = applyMarkdownAction(wrapped.value, wrapped.selectionStart, wrapped.selectionEnd, "bold");
    expect(unwrapped.value).toBe("hello world");
  });

  it("inserts empty markers with the cursor in the middle", () => {
    const edit = applyMarkdownAction("hello", 5, 5, "italic");
    expect(edit.value).toBe("hello**");
    expect(edit.selectionStart).toBe(6);
    expect(edit.selectionEnd).toBe(6);
  });

  it("prefixes each selected line and toggles prefixes off", () => {
    const bullets = applyMarkdownAction("one\ntwo", 0, 7, "bullet");
    expect(bullets.value).toBe("- one\n- two");
    const removed = applyMarkdownAction(bullets.value, bullets.selectionStart, bullets.selectionEnd, "bullet");
    expect(removed.value).toBe("one\ntwo");
  });

  it("numbers ordered lines and adds task markers", () => {
    expect(applyMarkdownAction("one\ntwo", 0, 7, "ordered").value).toBe("1. one\n2. two");
    expect(applyMarkdownAction("one", 0, 3, "task").value).toBe("- [ ] one");
  });

  it("adds and removes a heading on the active line", () => {
    const heading = applyMarkdownAction("Title\nBody", 2, 2, "heading");
    expect(heading.value).toBe("## Title\nBody");
    expect(applyMarkdownAction(heading.value, heading.selectionStart, heading.selectionEnd, "heading").value).toBe(
      "Title\nBody",
    );
  });

  it("only formats the selected lines", () => {
    const edit = applyMarkdownAction("before\none\ntwo\nafter", 7, 9, "quote");
    expect(edit.value).toBe("before\n> one\ntwo\nafter");
  });

  it("inserts a Markdown link and selects the URL placeholder", () => {
    const edit = applyMarkdownAction("Read docs", 5, 9, "link");
    expect(edit.value).toBe("Read [docs](https://)");
    expect(edit.selectionStart).toBe(12);
    expect(edit.selectionEnd).toBe(20);
    expect(edit.value.slice(edit.selectionStart, edit.selectionEnd)).toBe("https://");

    const empty = applyMarkdownAction("", 0, 0, "link");
    expect(empty.value).toBe("[text](https://)");
    expect(empty.value.slice(empty.selectionStart, empty.selectionEnd)).toBe("text");
  });

  it("adds a divider on its own line without deleting a selection", () => {
    const edit = applyMarkdownAction("above\nbelow", 6, 11, "divider");
    expect(edit.value).toBe("above\n\n---\n\nbelow");
    expect(edit.value).toContain("below");
    expect(applyMarkdownAction("", 0, 0, "divider").value).toBe("---\n");
  });

  it("wraps a selection in a fenced code block", () => {
    const edit = applyMarkdownAction("const a = 1;", 0, 12, "codeblock");
    expect(edit.value).toBe("```\nconst a = 1;\n```\n");
    expect(edit.value.slice(edit.selectionStart, edit.selectionEnd)).toBe("const a = 1;");
  });

  it("inserts an empty code block with the cursor inside", () => {
    const edit = applyMarkdownAction("Intro", 5, 5, "codeblock");
    expect(edit.value).toBe("Intro\n```\n\n```\n");
    expect(edit.selectionStart).toBe(10);
    expect(edit.selectionStart).toBe(edit.selectionEnd);
  });
});
