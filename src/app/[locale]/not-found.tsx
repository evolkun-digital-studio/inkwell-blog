import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export default async function LocalizedNotFound() {
  const t = await getTranslations("pages");
  return (
    <main className="fixed inset-0 z-[100] grid min-h-dvh place-items-center overflow-y-auto bg-white px-5 py-10 text-center text-black">
      <div>
        <p aria-hidden className="text-[clamp(8rem,30vw,19rem)] leading-[0.76] tracking-[-0.09em] [font-weight:500]">404</p>
        <h1 className="mt-[clamp(2.5rem,8vw,4.5rem)] text-[clamp(1.75rem,4vw,2.75rem)] leading-tight tracking-[-0.04em] [font-weight:500]">{t("notFoundTitle")}</h1>
        <p className="mx-auto mt-3.5 max-w-md text-[17px] leading-7 text-[#666]">{t("notFoundText")}</p>
        <Link href="/" className="mt-8 inline-flex min-h-12 items-center justify-center rounded-full bg-black px-7 text-[15px] text-white transition-colors hover:bg-[#2a2a2a]">{t("backHome")}</Link>
      </div>
    </main>
  );
}
