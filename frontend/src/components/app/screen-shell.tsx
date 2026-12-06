import type { ReactNode } from "react";
import type { Locale } from "@/lib/i18n";
import { GlassFooter } from "@/components/layout/glass-footer";
import { TopBar } from "./top-bar";

type ScreenShellProps = { locale: Locale; title?: string; children: ReactNode };

// Same frame for every screen: top bar, one centred column, large text.
export function ScreenShell({ locale, title, children }: ScreenShellProps) {
  return (
    <div className="bg-hero flex min-h-dvh min-w-0 flex-col overflow-x-clip">
      <TopBar locale={locale} title={title} />
      <main className="mx-auto flex w-full min-w-0 max-w-[90rem] flex-1 flex-col items-center px-4 pt-3 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-5 sm:pt-4 md:px-8 xl:px-10">
        {children}
      </main>
      <GlassFooter locale={locale} />
    </div>
  );
}
