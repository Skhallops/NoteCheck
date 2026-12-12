import { useMemo } from "react";
import { parseMarkdown, type InlineToken, type MarkdownBlock } from "../utils/markdown";

function Inline({ tokens }: { tokens: InlineToken[] }) {
  return (
    <>
      {tokens.map((token, index) => {
        switch (token.type) {
          case "strong":
            return <strong key={index}>{token.text}</strong>;
          case "em":
            return <em key={index}>{token.text}</em>;
          case "code":
            return <code key={index}>{token.text}</code>;
          case "strike":
            return <del key={index}>{token.text}</del>;
          case "link":
            return (
              <a key={index} href={token.href} target="_blank" rel="noopener noreferrer">
                {token.text}
              </a>
            );
          default:
            return <span key={index}>{token.text}</span>;
        }
      })}
    </>
  );
}

function Block({ block }: { block: MarkdownBlock }) {
  switch (block.type) {
    case "heading": {
      if (block.level <= 1) return <h2><Inline tokens={block.tokens} /></h2>;
      if (block.level === 2) return <h3><Inline tokens={block.tokens} /></h3>;
      return <h4><Inline tokens={block.tokens} /></h4>;
    }
    case "paragraph":
      return <p><Inline tokens={block.tokens} /></p>;
    case "quote":
      return (
        <blockquote>
          <Inline tokens={block.tokens} />
        </blockquote>
      );
    case "code":
      return (
        <pre>
          <code>{block.text}</code>
        </pre>
      );
    case "divider":
      return <hr />;
    case "list": {
      const ListTag = block.ordered ? "ol" : "ul";
      return (
        <ListTag start={block.ordered && block.start !== 1 ? block.start : undefined}>
          {block.items.map((item, index) => (
            <li key={index} className={typeof item.checked === "boolean" ? "md-task-item" : undefined}>
              {typeof item.checked === "boolean" && (
                <input type="checkbox" checked={item.checked} readOnly tabIndex={-1} aria-hidden="true" />
              )}
              <span><Inline tokens={item.tokens} /></span>
            </li>
          ))}
        </ListTag>
      );
    }
    default:
      return null;
  }
}

export default function MarkdownView({ content }: { content: string }) {
  const blocks = useMemo(() => parseMarkdown(content), [content]);
  return <div className="markdown-view">{blocks.map((block, index) => <Block key={index} block={block} />)}</div>;
}
