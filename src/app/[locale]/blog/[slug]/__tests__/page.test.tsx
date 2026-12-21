import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import BlogPostPage, { generateMetadata } from "../page";

const { getPost } = vi.hoisted(() => ({ getPost: vi.fn() }));

vi.mock("../get-post", () => ({ getPost }));

vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) => key,
}));

vi.mock("@/sanity/lib/client", () => ({
  urlFor: () => {
    const builder = {
      width: () => builder,
      height: () => builder,
      url: () => "/mock-image.jpg",
    };
    return builder;
  },
}));

// The real module pulls in the lazy syntax highlighter; the header under test
// does not need it
vi.mock("@/components/Blog/PortableText", () => ({
  portableTextComponents: {},
}));

const params = Promise.resolve({ slug: "my-post", locale: "en" });

const rawPost = {
  _id: "post-1",
  _type: "post",
  currentSlug: "my-post",
  title: [{ _key: "en", value: "My post" }],
  smallDescription: [{ _key: "en", value: "A short description" }],
  body: [{ _key: "en", value: [] }],
  publishedAt: "2026-06-28T12:00:00Z",
  author: "Emmanuel Alanis",
};

describe("blog post page data loading", () => {
  beforeEach(() => {
    getPost.mockReset();
    getPost.mockResolvedValue(rawPost);
  });

  it("generateMetadata and the page body read through the same loader", async () => {
    const metadata = await generateMetadata({ params });
    render(await BlogPostPage({ params }));

    expect(getPost).toHaveBeenCalledTimes(2);
    expect(getPost).toHaveBeenNthCalledWith(1, "my-post");
    expect(getPost).toHaveBeenNthCalledWith(2, "my-post");
    expect(metadata.title).toBe("My post | Alanis Dev Blog");
    expect(metadata.description).toBe("A short description");
  });

  it("returns not-found metadata when the post does not exist", async () => {
    getPost.mockResolvedValue(null);

    await expect(generateMetadata({ params })).resolves.toMatchObject({
      title: "Post not found",
    });
  });
});
