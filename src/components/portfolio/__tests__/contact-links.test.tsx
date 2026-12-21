import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Contact from "../Contact";
import Footer from "../Footer";

// The link targets come from PORTFOLIO_CONTACT; these pin the rendered values so the
// config stays the single source without the visible output drifting.

vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) => key,
}));
vi.mock("../ContactForm", () => ({ default: () => null }));

const expectLink = (name: string, href: string) =>
  expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);

describe("contact and social links", () => {
  it("renders the Contact section links with their handoff labels", async () => {
    render(await Contact());

    expectLink("emmanuel@alanis.dev", "mailto:emmanuel@alanis.dev");
    expectLink(
      "linkedin.com/in/ealanis",
      "https://www.linkedin.com/in/ealanis/",
    );
    expectLink("github.com/Ealanisln", "https://github.com/Ealanisln");
  });

  it("renders the Footer links", async () => {
    render(await Footer());

    expectLink("GitHub", "https://github.com/Ealanisln");
    expectLink("LinkedIn", "https://www.linkedin.com/in/ealanis/");
    expectLink("emmanuel@alanis.dev", "mailto:emmanuel@alanis.dev");
  });
});
