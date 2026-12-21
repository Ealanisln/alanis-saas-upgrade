import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import ContactForm from "../ContactForm";

// next-intl is mocked in vitest.setup.ts: t(key) echoes the key, so notes
// render as "fNotePlain" / "fSuccess" / "errSend" / "errVerify".

const { mockSubmitContact, turnstileProps, mockTurnstileReset } = vi.hoisted(
  () => ({
    mockSubmitContact: vi.fn(),
    // Latest props the mocked Turnstile widget rendered with, so tests can
    // drive onSuccess/onExpire and observe the ref wiring
    turnstileProps: { current: null as Record<string, unknown> | null },
    mockTurnstileReset: vi.fn(),
  }),
);

vi.mock("@/app/actions/contact", () => ({
  submitContact: mockSubmitContact,
}));

vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "light" }),
}));

vi.mock("@marsidev/react-turnstile", () => ({
  // React 19 passes ref as a regular prop to function components
  Turnstile: (props: Record<string, unknown>) => {
    turnstileProps.current = props;
    const ref = props.ref as { current: unknown } | undefined;
    if (ref) ref.current = { reset: mockTurnstileReset };
    return <div data-testid="turnstile-widget" />;
  },
}));

// jsdom ships no IntersectionObserver, so by default the form takes its
// "observer unavailable → mount immediately" fallback. Tests that exercise
// the lazy mount install this stub and fire the callback by hand.
interface ObserverStub {
  callback: IntersectionObserverCallback;
  options?: IntersectionObserverInit;
  observe: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
}

function stubIntersectionObserver() {
  const observers: ObserverStub[] = [];
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe = vi.fn();
      disconnect = vi.fn();
      unobserve = vi.fn();
      constructor(
        public callback: IntersectionObserverCallback,
        public options?: IntersectionObserverInit,
      ) {
        observers.push(this as unknown as ObserverStub);
      }
    },
  );
  const fire = (isIntersecting: boolean) =>
    act(() => {
      const observer = observers[observers.length - 1];
      observer.callback(
        [{ isIntersecting } as IntersectionObserverEntry],
        observer as unknown as IntersectionObserver,
      );
    });
  return { observers, fire };
}

async function fillAndSubmit() {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("fName"), "Jane Doe");
  await user.type(screen.getByLabelText("fEmail"), "jane@example.com");
  await user.type(screen.getByLabelText("fMessage"), "Hello there");
  await user.click(screen.getByRole("button", { name: "fSend" }));
  return user;
}

describe("ContactForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the fields and the idle note", () => {
    render(<ContactForm />);
    expect(screen.getByLabelText("fName")).toBeInTheDocument();
    expect(screen.getByLabelText("fEmail")).toBeInTheDocument();
    expect(screen.getByLabelText("fMessage")).toBeInTheDocument();
    // No site key in the test env, so the honest no-Turnstile note renders
    expect(screen.getByText("fNotePlain")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "fSend" })).toBeEnabled();
  });

  it("hides the Turnstile widget when no site key is configured", () => {
    render(<ContactForm />);
    expect(screen.queryByTestId("turnstile-widget")).not.toBeInTheDocument();
  });

  it("never watches the viewport or mounts the widget without a site key", async () => {
    const { observers } = stubIntersectionObserver();
    mockSubmitContact.mockResolvedValue({ ok: true });
    render(<ContactForm />);

    await fillAndSubmit();

    expect(observers).toHaveLength(0);
    expect(screen.queryByTestId("turnstile-widget")).not.toBeInTheDocument();
    expect(await screen.findByText("fSuccess")).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it("submits through the server action, resets the form, and shows success", async () => {
    mockSubmitContact.mockResolvedValue({ ok: true });
    render(<ContactForm />);

    await fillAndSubmit();

    expect(mockSubmitContact).toHaveBeenCalledWith({
      name: "Jane Doe",
      email: "jane@example.com",
      message: "Hello there",
      locale: "en",
      turnstileToken: undefined,
    });
    expect(await screen.findByText("fSuccess")).toBeInTheDocument();
    expect(screen.getByLabelText("fName")).toHaveValue("");
    expect(screen.getByLabelText("fEmail")).toHaveValue("");
    expect(screen.getByLabelText("fMessage")).toHaveValue("");
  });

  it("shows the sending label and disables the button while in flight", async () => {
    let resolveSubmit: (value: { ok: true }) => void = () => {};
    mockSubmitContact.mockReturnValue(
      new Promise((resolve) => {
        resolveSubmit = resolve;
      }),
    );
    render(<ContactForm />);

    await fillAndSubmit();

    const button = screen.getByRole("button", { name: "fSending" });
    expect(button).toBeDisabled();

    resolveSubmit({ ok: true });
    expect(await screen.findByText("fSuccess")).toBeInTheDocument();
  });

  it("shows the send error and keeps the input when the action reports a failure", async () => {
    mockSubmitContact.mockResolvedValue({ ok: false, code: "send" });
    render(<ContactForm />);

    await fillAndSubmit();

    expect(await screen.findByText("errSend")).toBeInTheDocument();
    // A failed submission must not wipe what the visitor typed
    expect(screen.getByLabelText("fMessage")).toHaveValue("Hello there");
  });

  it("shows the verification error when the action reports a Turnstile failure", async () => {
    mockSubmitContact.mockResolvedValue({ ok: false, code: "verification" });
    render(<ContactForm />);

    await fillAndSubmit();

    expect(await screen.findByText("errVerify")).toBeInTheDocument();
  });

  it("shows the send error when the server action throws", async () => {
    mockSubmitContact.mockRejectedValue(new Error("network"));
    render(<ContactForm />);

    await fillAndSubmit();

    expect(await screen.findByText("errSend")).toBeInTheDocument();
  });

  it("ignores a second submit while one is in flight", async () => {
    let resolveSubmit: (value: { ok: true }) => void = () => {};
    mockSubmitContact.mockReturnValue(
      new Promise((resolve) => {
        resolveSubmit = resolve;
      }),
    );
    render(<ContactForm />);

    await fillAndSubmit();
    // Enter-key submits bypass the disabled button, so hit the form directly
    fireEvent.submit(
      screen.getByRole("button", { name: "fSending" }).closest("form")!,
    );

    expect(mockSubmitContact).toHaveBeenCalledTimes(1);
    resolveSubmit({ ok: true });
    expect(await screen.findByText("fSuccess")).toBeInTheDocument();
  });

  it("recovers from an error state on a successful retry", async () => {
    mockSubmitContact.mockResolvedValueOnce({ ok: false, code: "send" });
    mockSubmitContact.mockResolvedValueOnce({ ok: true });
    render(<ContactForm />);

    const user = await fillAndSubmit();
    expect(await screen.findByText("errSend")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "fSend" }));
    expect(await screen.findByText("fSuccess")).toBeInTheDocument();
  });
});

describe("ContactForm with Turnstile configured", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    turnstileProps.current = null;
    // The site key is read into a module-level const, so re-import the
    // component after stubbing the env
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "test-site-key");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  async function renderConfigured() {
    const { default: ConfiguredForm } = await import("../ContactForm");
    render(<ConfiguredForm />);
  }

  // No IntersectionObserver in jsdom: these three run on the immediate-mount
  // fallback, which must behave exactly like the pre-lazy form
  it("renders the widget and the Turnstile note", async () => {
    await renderConfigured();

    expect(screen.getByTestId("turnstile-widget")).toBeInTheDocument();
    expect(screen.getByText("fNote")).toBeInTheDocument();
  });

  it("blocks submission without a token and never calls the action", async () => {
    await renderConfigured();

    await fillAndSubmit();

    expect(await screen.findByText("errVerify")).toBeInTheDocument();
    expect(mockSubmitContact).not.toHaveBeenCalled();
  });

  it("passes the solved token to the action and resets the widget after", async () => {
    mockSubmitContact.mockResolvedValue({ ok: true });
    await renderConfigured();

    act(() => {
      (turnstileProps.current?.onSuccess as (t: string) => void)("tok-42");
    });
    await fillAndSubmit();

    expect(mockSubmitContact).toHaveBeenCalledWith(
      expect.objectContaining({ turnstileToken: "tok-42" }),
    );
    expect(await screen.findByText("fSuccess")).toBeInTheDocument();
    // Tokens are single-use — the widget must reissue after a submission
    expect(mockTurnstileReset).toHaveBeenCalled();
  });

  describe("lazy widget mount", () => {
    it("defers the widget until the form nears the viewport", async () => {
      const { observers } = stubIntersectionObserver();
      await renderConfigured();

      expect(screen.queryByTestId("turnstile-widget")).not.toBeInTheDocument();
      // The note is static copy — it does not wait for the widget
      expect(screen.getByText("fNote")).toBeInTheDocument();
      expect(observers).toHaveLength(1);
      expect(observers[0].options?.rootMargin).toBe("600px 0px");
      expect(observers[0].observe).toHaveBeenCalledWith(
        screen.getByLabelText("fName").closest("form"),
      );
    });

    it("stays unmounted while the form is still far from the viewport", async () => {
      const { fire } = stubIntersectionObserver();
      await renderConfigured();

      fire(false);

      expect(screen.queryByTestId("turnstile-widget")).not.toBeInTheDocument();
    });

    it("mounts once the form nears the viewport and stops observing", async () => {
      const { observers, fire } = stubIntersectionObserver();
      await renderConfigured();

      // Also the #contact deep-link path: observe() reports the initial
      // intersection, so a form that starts in view mounts right away
      fire(true);

      expect(screen.getByTestId("turnstile-widget")).toBeInTheDocument();
      expect(observers[0].disconnect).toHaveBeenCalled();
      // Mounted for good: no second observer that could unmount it and
      // throw away a solved token
      expect(observers).toHaveLength(1);
    });

    it("mounts as soon as a field is focused, before the observer fires", async () => {
      stubIntersectionObserver();
      await renderConfigured();

      act(() => screen.getByLabelText("fEmail").focus());

      expect(screen.getByTestId("turnstile-widget")).toBeInTheDocument();
    });

    it("fails closed on a submit before the widget mounted, then lets the visitor solve and retry", async () => {
      stubIntersectionObserver();
      mockSubmitContact.mockResolvedValue({ ok: true });
      await renderConfigured();

      // Submit without ever focusing a field or scrolling the form into range
      fireEvent.submit(screen.getByLabelText("fName").closest("form")!);

      expect(await screen.findByText("errVerify")).toBeInTheDocument();
      expect(mockSubmitContact).not.toHaveBeenCalled();
      // The blocked attempt itself brings the challenge up
      expect(screen.getByTestId("turnstile-widget")).toBeInTheDocument();

      act(() => {
        (turnstileProps.current?.onSuccess as (t: string) => void)("tok-late");
      });
      await fillAndSubmit();

      expect(mockSubmitContact).toHaveBeenCalledTimes(1);
      expect(mockSubmitContact).toHaveBeenCalledWith(
        expect.objectContaining({ turnstileToken: "tok-late" }),
      );
      expect(await screen.findByText("fSuccess")).toBeInTheDocument();
    });

    it("submits normally after a lazy mount once the challenge is solved", async () => {
      const { fire } = stubIntersectionObserver();
      mockSubmitContact.mockResolvedValue({ ok: true });
      await renderConfigured();

      fire(true);
      act(() => {
        (turnstileProps.current?.onSuccess as (t: string) => void)("tok-lazy");
      });
      await fillAndSubmit();

      expect(mockSubmitContact).toHaveBeenCalledWith(
        expect.objectContaining({ turnstileToken: "tok-lazy" }),
      );
      expect(mockTurnstileReset).toHaveBeenCalled();
    });
  });
});
