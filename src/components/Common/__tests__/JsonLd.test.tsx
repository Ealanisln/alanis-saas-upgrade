import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import BreadcrumbJsonLd from "../BreadcrumbJsonLd";
import JsonLd from "../JsonLd";

function scripts(container: HTMLElement) {
  return [...container.querySelectorAll('script[type="application/ld+json"]')];
}

describe("JsonLd", () => {
  it("emits one ld+json script that parses back to the data", () => {
    const data = { "@type": "Thing", name: "A & B" };
    const { container } = render(<JsonLd data={data} />);

    expect(scripts(container)).toHaveLength(1);
    expect(JSON.parse(scripts(container)[0].textContent ?? "")).toEqual(data);
  });

  it("cannot be closed early by a value containing </script>", () => {
    const data = { name: "</script><script>window.pwned = true</script>" };
    const { container } = render(<JsonLd data={data} />);

    expect(container.querySelectorAll("script")).toHaveLength(1);
    expect(scripts(container)[0].innerHTML).not.toContain("<");
    expect(JSON.parse(scripts(container)[0].textContent ?? "")).toEqual(data);
  });
});

describe("BreadcrumbJsonLd", () => {
  it("emits a BreadcrumbList with the items in order", () => {
    const { container } = render(
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "https://www.alanis.dev" },
          { name: "Blog", url: "https://www.alanis.dev/blog" },
        ]}
      />,
    );

    expect(JSON.parse(scripts(container)[0].textContent ?? "")).toEqual({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Home",
          item: "https://www.alanis.dev",
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "Blog",
          item: "https://www.alanis.dev/blog",
        },
      ],
    });
  });
});
