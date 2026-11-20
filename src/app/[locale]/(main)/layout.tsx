import { setRequestLocale } from "next-intl/server";
import { Shell } from "@/components/layout/shell";
import { Footer } from "@/components/layout/footer";

export const dynamic = "force-dynamic";

export default async function MainLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <Shell footer={<Footer />}>{children}</Shell>;
}
