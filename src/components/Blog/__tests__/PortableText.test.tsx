import { PortableText } from "@portabletext/react";
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { portableTextComponents } from "../PortableText";

vi.mock("@/sanity/lib/client", () => ({
  urlFor: (source: { asset: { _ref: string } }) => {
    const builder = {
      width: () => builder,
      fit: () => builder,
      auto: () => builder,
      url: () => `https://cdn.sanity.io/images/p/d/${source.asset._ref}`,
    };
    return builder;
  },
}));

// What the post query returns for an image inside the body: a reference to
// the asset, never a resolved `asset.url`
const imageBlock = {
  _type: "image",
  _key: "img1",
  alt: "Deployment pipeline diagram",
  asset: {
    _type: "reference",
    _ref: "image-0a1b2c3d4e5f-1600x900-png",
  },
};

function renderBody(value: unknown[]) {
  return render(
    <PortableText
      value={value as never}
      components={portableTextComponents}
      onMissingComponent={false}
    />,
  );
}

describe("portable text body images", () => {
  it("renders an image block that only carries an asset reference", () => {
    const { container } = renderBody([imageBlock]);

    const img = container.querySelector("img");
    expect(img).not.toBeNull();
    expect(img?.getAttribute("src")).toContain(
      "image-0a1b2c3d4e5f-1600x900-png",
    );
  });

  it("uses the Sanity alt field and the asset's own dimensions", () => {
    const { container } = renderBody([imageBlock]);

    const img = container.querySelector("img");
    expect(img?.getAttribute("alt")).toBe("Deployment pipeline diagram");
    expect(img?.getAttribute("width")).toBe("1600");
    expect(img?.getAttribute("height")).toBe("900");
  });

  it("falls back to an empty alt when the editor left it blank", () => {
    const { container } = renderBody([{ ...imageBlock, alt: undefined }]);

    expect(container.querySelector("img")?.getAttribute("alt")).toBe("");
  });

  it("renders nothing for an image block with no asset", () => {
    const { container } = renderBody([{ _type: "image", _key: "img2" }]);

    expect(container.querySelector("img")).toBeNull();
  });
});
