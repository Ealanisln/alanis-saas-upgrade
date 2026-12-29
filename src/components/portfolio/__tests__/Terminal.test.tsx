import { render, screen, act } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Terminal from "../Terminal";

// next-intl is mocked in vitest.setup.ts: t(key) echoes the key, so output
// lines render as "term1" etc. — the typed commands themselves are literals.

// jsdom ships its own matchMedia since 31.1, so no test may rely on it being
// absent or on its default answer: every test installs one of the two stubs
// below, and afterEach restores the original through vi.unstubAllGlobals().
function stubReducedMotion(initial: boolean) {
  let matches = initial;
  const listeners = new Set<() => void>();
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      media: query,
      get matches() {
        return query === "(prefers-reduced-motion: reduce)" && matches;
      },
      addEventListener: (_type: string, cb: () => void) => listeners.add(cb),
      removeEventListener: (_type: string, cb: () => void) =>
        listeners.delete(cb),
    })),
  );
  return {
    set(next: boolean) {
      matches = next;
      listeners.forEach((cb) => cb());
    },
    listenerCount: () => listeners.size,
  };
}

// Environments without matchMedia; the component treats that as "motion
// allowed" and must not call the missing function.
function removeMatchMedia() {
  vi.stubGlobal("matchMedia", undefined);
}

function expectFinishedScript(container: HTMLElement) {
  expect(screen.getByText(/whoami/)).toBeInTheDocument();
  expect(screen.getByText(/cat stack\.txt/)).toBeInTheDocument();
  expect(screen.getByText(/\.\/status --production/)).toBeInTheDocument();
  expect(screen.getByText("term1")).toBeInTheDocument();
  expect(screen.getByText("term2a")).toBeInTheDocument();
  expect(screen.getByText("term2b")).toBeInTheDocument();
  expect(screen.getByText("term3")).toBeInTheDocument();
  // Trailing prompt cursor (its blink is switched off in CSS for
  // reduced-motion visitors)
  expect(container.querySelector(".animate-blink")).not.toBeNull();
}

describe("Terminal", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // Default for every test: matchMedia exists and motion is allowed
    stubReducedMotion(false);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("renders the window chrome before typing starts", () => {
    render(<Terminal />);
    expect(screen.getByText("termUser")).toBeInTheDocument();
    expect(screen.queryByText(/whoami/)).not.toBeInTheDocument();
  });

  it("types the first command after the initial delay", () => {
    render(<Terminal />);
    act(() => {
      // 0ms reset + 600ms start + 6 chars × 52ms
      vi.advanceTimersByTime(600 + 6 * 52 + 100);
    });
    expect(screen.getByText(/whoami/)).toBeInTheDocument();
  });

  it("replays the whole script to the done state with a blinking cursor", () => {
    const { container } = render(<Terminal />);
    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    // All three commands typed
    expect(screen.getByText(/whoami/)).toBeInTheDocument();
    expect(screen.getByText(/cat stack\.txt/)).toBeInTheDocument();
    expect(screen.getByText(/\.\/status --production/)).toBeInTheDocument();
    // All output lines shown (mocked translations echo their keys)
    expect(screen.getByText("term1")).toBeInTheDocument();
    expect(screen.getByText("term2a")).toBeInTheDocument();
    expect(screen.getByText("term2b")).toBeInTheDocument();
    expect(screen.getByText("term3")).toBeInTheDocument();
    // Done state: blinking cursor on the trailing prompt
    expect(container.querySelector(".animate-blink")).not.toBeNull();
  });

  it("leaves no pending timers after unmount", () => {
    const { unmount } = render(<Terminal />);
    act(() => {
      vi.advanceTimersByTime(700); // mid-typing
    });
    unmount();
    expect(vi.getTimerCount()).toBe(0);
    // Nothing left to fire → no post-unmount setState
    act(() => {
      vi.runAllTimers();
    });
  });

  describe("without matchMedia", () => {
    beforeEach(() => {
      removeMatchMedia();
    });

    it("runs in an environment where matchMedia is really absent", () => {
      expect(typeof window.matchMedia).not.toBe("function");
    });

    it("replays the script as if motion were allowed", () => {
      const { container } = render(<Terminal />);
      // Pre-typing frame first: the finished script is not shown at once
      expect(screen.getByText("termUser")).toBeInTheDocument();
      expect(screen.queryByText(/whoami/)).not.toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(30_000);
      });
      expectFinishedScript(container);
    });

    it("unmounts without pending timers", () => {
      const { unmount } = render(<Terminal />);
      act(() => {
        vi.advanceTimersByTime(700); // mid-typing
      });
      unmount();
      expect(vi.getTimerCount()).toBe(0);
    });
  });

  describe("with prefers-reduced-motion: reduce", () => {
    it("renders the finished script immediately, with no typing timers", () => {
      stubReducedMotion(true);
      const { container } = render(<Terminal />);

      // No timer was advanced: the whole script is there on first paint
      expectFinishedScript(container);
      expect(vi.getTimerCount()).toBe(0);
    });

    it("never shows a partially typed command", () => {
      stubReducedMotion(true);
      render(<Terminal />);
      act(() => {
        vi.advanceTimersByTime(700);
      });
      expect(screen.getByText(/whoami/)).toHaveTextContent("$ whoami");
    });

    it("server-renders the same markup as for motion-tolerant visitors and hydrates cleanly", () => {
      const baseline = renderToString(<Terminal />);

      stubReducedMotion(true);
      // The server cannot know the preference, so the HTML must not depend
      // on it — otherwise hydration would mismatch
      const html = renderToString(<Terminal />);
      expect(html).toBe(baseline);
      expect(html).not.toContain("whoami");

      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      const container = document.createElement("div");
      document.body.appendChild(container);
      container.innerHTML = html;
      const onRecoverableError = vi.fn();
      let root: ReturnType<typeof hydrateRoot>;
      act(() => {
        root = hydrateRoot(container, <Terminal />, { onRecoverableError });
      });

      expect(onRecoverableError).not.toHaveBeenCalled();
      expect(errorSpy).not.toHaveBeenCalled();
      expectFinishedScript(container);

      act(() => root.unmount());
      container.remove();
      errorSpy.mockRestore();
    });

    it("stops a running replay when the preference turns on, and replays when it turns off", () => {
      const media = stubReducedMotion(false);
      const { container, unmount } = render(<Terminal />);
      act(() => {
        vi.advanceTimersByTime(700); // mid-typing
      });
      expect(screen.queryByText("term1")).not.toBeInTheDocument();

      act(() => media.set(true));
      expectFinishedScript(container);
      expect(vi.getTimerCount()).toBe(0);

      act(() => media.set(false));
      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(screen.queryByText("term1")).not.toBeInTheDocument();
      act(() => {
        vi.advanceTimersByTime(30_000);
      });
      expectFinishedScript(container);

      unmount();
      expect(media.listenerCount()).toBe(0);
    });
  });
});
