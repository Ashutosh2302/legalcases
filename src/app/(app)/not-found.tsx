import Link from "next/link";
import { getT } from "@/lib/lang";
export default async function NotFound() {
  const { t } = await getT();
  return <div className="flex flex-col items-start gap-4 py-10"><h1>{t("This page was not found")}</h1><p className="text-base text-mute">{t("The case may belong to another department, or the address may be wrong.")}</p><Link className="btn btn-main" href="/cases">{t("Go to the case register")}</Link></div>;
}
