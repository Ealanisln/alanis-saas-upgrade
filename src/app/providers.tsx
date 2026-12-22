"use client";
import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 5 * 60 * 1000,
            retry: 3,
            refetchOnWindowFocus: false,
          },
          mutations: {
            retry: 1,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider
        attribute="class"
        enableSystem={false}
        // color-scheme comes from index.css (`light only` / `dark only`); the
        // inline value next-themes would set drops `only` and overrides it
        enableColorScheme={false}
        defaultTheme="light"
        storageKey="alanis-portfolio-theme"
      >
        {children}
      </ThemeProvider>
    </QueryClientProvider>
  );
}
