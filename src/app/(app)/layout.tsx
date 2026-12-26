import { LangToggle, QuickSearch, Sidebar } from "@/components/client";
import { aiFeatures } from "@/lib/ai";
import { requireUser } from "@/lib/auth";
import { DEMO } from "@/lib/db";
import { getT } from "@/lib/lang";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await requireUser();
  const { lang, t } = await getT();
  return (
    <div className="lg:flex">
      <Sidebar name={(lang === "hi" && u.name_hi) || u.name} detail={t(u.designation)} admin={u.role === "admin"} demo={DEMO} ai={aiFeatures()} />
      <div className="min-w-0 flex-1">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-7 px-4 pt-5 pb-12 sm:px-8 lg:px-10 lg:pt-6 print:max-w-none print:p-0!">
          <div className="no-print flex items-center gap-3"><QuickSearch /><div className="ml-auto"><LangToggle /></div></div>
          <main className="flex min-w-0 flex-col gap-7">{children}</main>
        </div>
      </div>
    </div>
  );
}
