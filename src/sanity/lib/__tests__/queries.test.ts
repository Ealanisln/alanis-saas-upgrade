import { describe, it, expect } from "vitest";
import {
  postsQuery,
  postQuery,
  postPathsQuery,
  postDetailQuery,
  portfolioPostsQuery,
} from "../queries";

describe("Sanity GROQ Queries", () => {
  describe("postsQuery", () => {
    it("queries post type documents", () => {
      expect(postsQuery).toContain('_type == "post"');
    });

    it("filters for posts with defined slug", () => {
      expect(postsQuery).toContain("defined(slug.current)");
    });

    it("selects required fields", () => {
      expect(postsQuery).toContain("_id");
      expect(postsQuery).toContain("title");
      expect(postsQuery).toContain("slug");
      expect(postsQuery).toContain("mainImage");
    });
  });

  describe("postQuery", () => {
    it("queries post type documents", () => {
      expect(postQuery).toContain('_type == "post"');
    });

    it("filters by slug parameter", () => {
      expect(postQuery).toContain("slug.current == $slug");
    });

    it("returns first matching document", () => {
      expect(postQuery).toContain("[0]");
    });

    it("selects required fields for single post", () => {
      expect(postQuery).toContain("title");
      expect(postQuery).toContain("mainImage");
      expect(postQuery).toContain("body");
    });
  });

  describe("postPathsQuery", () => {
    it("queries post type documents", () => {
      expect(postPathsQuery).toContain('_type == "post"');
    });

    it("filters for posts with defined slug", () => {
      expect(postPathsQuery).toContain("defined(slug.current)");
    });

    it("returns params object with slug for static paths", () => {
      expect(postPathsQuery).toContain('"params"');
      expect(postPathsQuery).toContain('"slug"');
      expect(postPathsQuery).toContain("slug.current");
    });
  });

  describe("postDetailQuery", () => {
    it("selects one post by slug parameter", () => {
      expect(postDetailQuery).toContain('_type == "post"');
      expect(postDetailQuery).toContain("slug.current == $slug");
      expect(postDetailQuery).toContain("[0]");
    });

    it("projects everything generateMetadata needs", () => {
      for (const field of [
        "title",
        "mainImage",
        "smallDescription",
        "publishedAt",
        '"author": author->name',
      ]) {
        expect(postDetailQuery).toContain(field);
      }
    });

    it("projects everything the page body needs on top of the metadata fields", () => {
      for (const field of [
        "_id",
        "_type",
        '"currentSlug": slug.current',
        "body",
      ]) {
        expect(postDetailQuery).toContain(field);
      }
    });
  });

  describe("portfolioPostsQuery", () => {
    it("selects the five most recent posts with a slug", () => {
      expect(portfolioPostsQuery).toContain('_type == "post"');
      expect(portfolioPostsQuery).toContain("defined(slug.current)");
      expect(portfolioPostsQuery).toContain(
        "order(coalesce(publishedAt, _createdAt) desc)[0...5]",
      );
    });

    it("counts words in GROQ instead of shipping the body text", () => {
      expect(portfolioPostsQuery).toContain('"wordCount": math::sum(');
      expect(portfolioPostsQuery).toContain(
        'count(string::split(pt::text(@), " ")[@ != ""])',
      );
      // The only projected keys are scalars and card fields: no body payload
      expect(portfolioPostsQuery).not.toContain('"bodyText"');
      expect(portfolioPostsQuery).not.toMatch(/^\s*body,?\s*$/m);
    });

    it("resolves the localized body with the en / first-entry fallback", () => {
      expect(portfolioPostsQuery).toContain("body[_key == $locale][0].value");
      expect(portfolioPostsQuery).toContain('body[_key == "en"][0].value');
      expect(portfolioPostsQuery).toContain("body[0].value");
    });
  });

  describe("Query syntax validation", () => {
    it("all queries start with GROQ selector", () => {
      expect(postsQuery).toMatch(/^\*\[/);
      expect(postQuery).toMatch(/^\*\[/);
      expect(postPathsQuery).toMatch(/^\*\[/);
      expect(postDetailQuery).toMatch(/^\*\[/);
      expect(portfolioPostsQuery).toMatch(/^\*\[/);
    });

    it("queries have balanced brackets", () => {
      const countBrackets = (str: string, open: string, close: string) => {
        const openCount = (str.match(new RegExp(`\\${open}`, "g")) || [])
          .length;
        const closeCount = (str.match(new RegExp(`\\${close}`, "g")) || [])
          .length;
        return openCount === closeCount;
      };

      expect(countBrackets(postsQuery, "[", "]")).toBe(true);
      expect(countBrackets(postsQuery, "{", "}")).toBe(true);
      expect(countBrackets(postQuery, "[", "]")).toBe(true);
      expect(countBrackets(postQuery, "{", "}")).toBe(true);
      expect(countBrackets(postPathsQuery, "[", "]")).toBe(true);
      expect(countBrackets(postPathsQuery, "{", "}")).toBe(true);
      expect(countBrackets(postDetailQuery, "[", "]")).toBe(true);
      expect(countBrackets(postDetailQuery, "{", "}")).toBe(true);
      expect(countBrackets(portfolioPostsQuery, "[", "]")).toBe(true);
      expect(countBrackets(portfolioPostsQuery, "{", "}")).toBe(true);
      expect(countBrackets(portfolioPostsQuery, "(", ")")).toBe(true);
    });
  });
});
