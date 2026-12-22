import { renderToString } from "react-dom/server";
import PrismLight from "react-syntax-highlighter/dist/esm/prism-light";
import atomDark from "react-syntax-highlighter/dist/esm/styles/prism/atom-dark";
import { describe, expect, it } from "vitest";
import CodeBlock from "../CodeBlock";

const code = [
  "const total = items",
  "  .filter((item) => item.price < 10 && item.tags.length > 0)",
  "",
  '  .map((item) => `<li class="item">${item.name}</li>`);',
].join("\n");

function serverRender(value: Parameters<typeof CodeBlock>[0]["value"]) {
  const container = document.createElement("div");
  container.innerHTML = renderToString(<CodeBlock value={value} />);
  return container;
}

/**
 * Reduces a rendered <pre> to what decides its geometry: the box styles and
 * the sequence of line-number boxes and text. The server block paints its
 * numbers through CSS (data-line + ::before) and the highlighter writes them
 * as text, so both are read into the same `number` slot.
 */
function describeLayout(pre: Element) {
  const codeElement = pre.querySelector("code") as HTMLElement;
  const parts: string[] = [];
  let text = "";
  const flushText = () => {
    if (text) parts.push(`text:${text}`);
    text = "";
  };
  codeElement.childNodes.forEach((node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      text += node.textContent ?? "";
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const element = node as HTMLElement;
    if (element.classList.contains("linenumber")) {
      flushText();
      const number = element.dataset.line ?? element.textContent;
      parts.push(`number:${number}|${element.style.cssText}`);
      return;
    }
    text += element.textContent ?? "";
  });
  flushText();
  return {
    preClass: pre.getAttribute("class"),
    preStyle: (pre as HTMLElement).style.cssText,
    codeStyle: codeElement.style.cssText,
    parts,
  };
}

describe("CodeBlock server render", () => {
  it("puts the code text inside <pre><code> without JavaScript", () => {
    const container = serverRender({ language: "typescript", code });

    const codeElement = container.querySelector("pre > code");
    expect(codeElement).not.toBeNull();
    // Exactly the source: no skeleton, and no line-number digits mixed in
    expect(codeElement?.textContent).toBe(code);
  });

  it("numbers every line through CSS so the numbers stay out of the text", () => {
    const container = serverRender({ language: "typescript", code });

    const numbers = [...container.querySelectorAll("pre > code .linenumber")];
    expect(numbers.map((el) => (el as HTMLElement).dataset.line)).toEqual([
      "1",
      "2",
      "3",
      "4",
    ]);
    numbers.forEach((el) => expect(el.textContent).toBe(""));
  });

  it("renders the filename bar above the code", () => {
    const container = serverRender({ code, filename: "cart.ts" });

    expect(container.textContent).toContain("cart.ts");
    expect(container.querySelector("pre > code")?.textContent).toBe(code);
  });

  it.each([
    ["a single line", "pnpm build"],
    ["several lines with a blank one", code],
    ["a trailing newline", "first\nsecond\n"],
    [
      "more than nine lines",
      Array.from({ length: 12 }, (_, i) => `line ${i}`).join("\n"),
    ],
  ])(
    "has the same box and line layout as the highlighter for %s",
    (_label, source) => {
      const plain = serverRender({ language: "text", code: source });

      const highlighted = document.createElement("div");
      highlighted.innerHTML = renderToString(
        <PrismLight
          language="text"
          style={atomDark}
          className="!my-0"
          showLineNumbers
        >
          {source}
        </PrismLight>,
      );

      expect(describeLayout(plain.querySelector("pre")!)).toEqual(
        describeLayout(highlighted.querySelector("pre")!),
      );
    },
  );
});
