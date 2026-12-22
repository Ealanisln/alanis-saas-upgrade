// src/components/Blog/CodeBlock.tsx
"use client";

import React from "react";
import type { SyntaxHighlighterProps } from "react-syntax-highlighter";
// One theme file (a plain style object), not the styles index: it is the only
// part of the highlighter that ships with the page instead of loading later
import atomDark from "react-syntax-highlighter/dist/esm/styles/prism/atom-dark";

interface CodeBlockValue {
  language?: string;
  code: string;
  filename?: string;
}

interface CodeBlockProps {
  value: CodeBlockValue;
}

type Highlighter = React.ComponentType<SyntaxHighlighterProps>;

// Statics PrismAsyncLight has at runtime but its type declarations leave out
interface AsyncHighlighterStatics {
  preload: () => Promise<void>;
  loadLanguage: (language: string) => Promise<unknown>;
  isSupportedLanguage: (language: string) => boolean;
}

const PRE_STYLE = atomDark['pre[class*="language-"]'];
// The highlighter adds white-space: pre on top of the theme's code style
const CODE_STYLE: React.CSSProperties = {
  whiteSpace: "pre",
  ...atomDark['code[class*="language-"]'],
};
const LINE_NUMBER_COLOR = atomDark.comment?.color;

/**
 * Loads the highlighter, its tokenizer and the grammar for `language` before
 * resolving, so the first highlighted paint is the final one. Mounting
 * PrismAsyncLight earlier would show its own interim markup (a floated
 * line-number column), which has a different width than the final gutter.
 */
async function loadHighlighter(language: string): Promise<Highlighter> {
  // PrismAsyncLight loads each language grammar on demand instead of bundling
  // all of them
  const { default: PrismAsyncLight } =
    await import("react-syntax-highlighter/dist/esm/prism-async-light");
  const statics = PrismAsyncLight as unknown as AsyncHighlighterStatics;
  await statics.preload();
  if (language !== "text" && statics.isSupportedLanguage(language)) {
    // An unknown or failed grammar still renders, as plain text
    await statics.loadLanguage(language).catch(() => undefined);
  }
  return PrismAsyncLight;
}

/**
 * The block as it is server-rendered and shown until the highlighter loads:
 * the full source in <pre><code>, in the same box, font and line-number gutter
 * the highlighter produces, so swapping one for the other moves nothing.
 *
 * Line numbers are painted from `data-line` through ::before rather than
 * written as text, so a crawler or reader that takes the text of the block
 * gets the code alone.
 */
function PlainCode({ language, code }: { language: string; code: string }) {
  const lines = code.split("\n");
  const lineNumberStyle: React.CSSProperties = {
    display: "inline-block",
    // Same rule as the highlighter: one em per digit of the largest number
    minWidth: `${String(lines.length).length}.25em`,
    paddingRight: "1em",
    textAlign: "right",
    userSelect: "none",
    color: LINE_NUMBER_COLOR,
  };

  return (
    <pre className="!my-0" style={PRE_STYLE}>
      <code className={`language-${language}`} style={CODE_STYLE}>
        {lines.map((line, index) => (
          <React.Fragment key={index}>
            <span
              aria-hidden="true"
              data-line={index + 1}
              className="comment linenumber before:content-[attr(data-line)]"
              style={lineNumberStyle}
            />
            {index < lines.length - 1 ? `${line}\n` : line}
          </React.Fragment>
        ))}
      </code>
    </pre>
  );
}

function HighlightedCode({
  language,
  code,
}: {
  language: string;
  code: string;
}) {
  const [SyntaxHighlighter, setSyntaxHighlighter] =
    React.useState<Highlighter | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    loadHighlighter(language)
      .then((loaded) => {
        if (!cancelled) setSyntaxHighlighter(() => loaded);
      })
      // Highlighting is an enhancement: on failure the plain block stays
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [language]);

  if (!SyntaxHighlighter) return <PlainCode language={language} code={code} />;

  return (
    <SyntaxHighlighter
      language={language}
      style={atomDark}
      className="!my-0"
      showLineNumbers
    >
      {code}
    </SyntaxHighlighter>
  );
}

const CodeBlock = ({ value }: CodeBlockProps) => {
  const { language, code, filename } = value;

  return (
    <div className="my-6">
      {filename && (
        <div className="rounded-t-lg bg-gray-800 px-4 py-2 font-mono text-sm text-gray-200">
          {filename}
        </div>
      )}
      <div
        className={`overflow-hidden rounded-lg ${filename ? "rounded-t-none" : ""}`}
      >
        <HighlightedCode language={language || "text"} code={code} />
      </div>
    </div>
  );
};

export default CodeBlock;
