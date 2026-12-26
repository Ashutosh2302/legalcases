"use client";
import { useT } from "@/components/client";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const { t } = useT();
  return <div className="flex flex-col items-start gap-4 py-10"><h1>{t("This page could not be loaded")}</h1><p className="text-base text-mute">{t("Nothing was lost. Try again.")}</p><button className="btn btn-main" onClick={reset}>{t("Try again")}</button></div>;
}
