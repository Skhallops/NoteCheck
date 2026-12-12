/** Reading stats for the Markdown editor. */
export interface TextStats {
  words: number;
  characters: number;
}

export function textStats(text: string): TextStats {
  const trimmed = text.trim();
  return {
    words: trimmed ? trimmed.split(/\s+/).length : 0,
    characters: Array.from(text).length,
  };
}
