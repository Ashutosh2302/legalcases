import { LangToggle, Live, QuickSearch, Sidebar } from "@/components/client";
import { LandMap } from "@/components/land-map";
import { aiFeatures } from "@/lib/ai";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/lang";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await requireUser();
  const { lang, t } = await getT();
  return (
    <div className="lg:flex">
      <Live />
      <Sidebar name={(lang === "hi" && u.name_hi) || u.name} detail={t(u.designation)} admin={u.role === "admin"} ai={aiFeatures()} />
      <div className="relative isolate min-w-0 flex-1 overflow-x-clip">
        <div aria-hidden="true" className="no-print pointer-events-none absolute inset-x-0 top-0 -z-10 h-[26.875rem] overflow-hidden bg-[linear-gradient(180deg,#e3eeeb_0%,#fafaf9_100%)]"><LandMap blocks={false} className="map-corner absolute -top-28 -right-40 w-[56.25rem] max-w-none opacity-80" /></div>
        <div className="mx-auto flex max-w-[90rem] flex-col gap-7 px-4 pt-5 pb-12 sm:px-8 lg:px-10 lg:pt-6 print:max-w-none print:p-0!">
          <div className="no-print flex items-center gap-3"><QuickSearch /><div className="ml-auto"><LangToggle /></div></div>
          <main className="rise flex min-w-0 flex-col gap-7">{children}</main>
        </div>
      </div>
    </div>
  );
}
