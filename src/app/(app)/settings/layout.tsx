import { SettingsNav } from "@/components/settings/settings-nav";
import { Suspense } from "react";

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-6 py-7 md:flex-row lg:px-8">
      <div className="w-full shrink-0 md:w-52"><h1 className="mb-5 px-2.5 text-xl font-semibold tracking-tight">Settings</h1><Suspense><SettingsNav /></Suspense></div>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
