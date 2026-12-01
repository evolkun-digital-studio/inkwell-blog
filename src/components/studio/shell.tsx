"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity, CalendarDays, ExternalLink, FilePlus2, FileText, FolderTree, Images, Inbox, LayoutGrid, LogOut, PanelRight, MailPlus, MessagesSquare, Notebook, PanelLeft, Search, SearchCheck, Settings2, UserCog, Users, X,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { LogoMark } from "@/components/ui/logo-mark";
import { SITE_NAME } from "@/lib/config";
import { cn } from "@/lib/utils";

type U = { name: string; email: string; role: string };

const NAV = (admin: boolean) => [
  { section: "Content", items: [
    { href: "/admin", label: "Overview", icon: LayoutGrid },
    { href: "/admin/articles", label: "Articles", icon: FileText },
    ...(admin ? [{ href: "/admin/categories", label: "Categories", icon: FolderTree }, { href: "/admin/article-sidebar", label: "Article sidebar", icon: PanelRight }] : []),
    { href: "/admin/pages", label: "Pages", icon: Notebook },
    { href: "/admin/media", label: "Media library", icon: Images },
    { href: "/admin/comments", label: "Comments", icon: MessagesSquare },
    { href: "/admin/messages", label: "Messages", icon: Inbox },
    { href: "/admin/subscribers", label: "Subscribers", icon: MailPlus },
  ] },
  { section: "Publishing", items: [
    { href: "/admin/calendar", label: "Calendar", icon: CalendarDays },
    { href: "/admin/seo", label: "SEO", icon: SearchCheck },
    { href: "/admin/activity", label: "Activity", icon: Activity },
  ] },
  { section: "Workspace", items: [
    ...(admin ? [
      { href: "/admin/team", label: "Team", icon: Users },
      { href: "/admin/settings", label: "Settings", icon: Settings2 },
    ] : []),
    { href: "/admin/account", label: "My account", icon: UserCog },
  ] },
];

const TITLES: Record<string, string> = {
  "/admin": "Overview", "/admin/articles": "Articles", "/admin/media": "Media library", "/admin/calendar": "Calendar",
  "/admin/seo": "SEO", "/admin/activity": "Activity", "/admin/comments": "Comments", "/admin/team": "Team", "/admin/settings": "Settings", "/admin/account": "My account",
  "/admin/categories": "Categories", "/admin/article-sidebar": "Article sidebar", "/admin/pages": "Pages", "/admin/messages": "Messages", "/admin/subscribers": "Subscribers",
};
const titleFor = (path: string) => TITLES[path] ?? (path.startsWith("/admin/pages/") ? "Edit page" : "Admin");

export function StudioShell({ user, unread = 0, children }: { user: U; unread?: number; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const [mobile, setMobile] = useState(false);
  const [q, setQ] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const admin = user.role === "admin";

  const [menuPath, setMenuPath] = useState(pathname);
  if (menuPath !== pathname) { setMenuPath(pathname); setMobile(false); }
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); searchRef.current?.focus(); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);

  const signOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/admin/login");
    router.refresh(); // drop cached admin pages
  };

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-[64px] items-center gap-2.5 px-6">
        <LogoMark size={28} className="text-green" />
        <span className="text-[19px] leading-none tracking-[-0.03em]">{SITE_NAME}</span>
        <span className="rounded-full bg-green-tint px-2 py-0.5 text-[11px] uppercase tracking-[0.18em] text-green">Admin</span>
        <button onClick={() => setMobile(false)} className="ml-auto text-ink-soft lg:hidden" aria-label="Close"><X size={20} /></button>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 pb-6" aria-label="Admin">
        {NAV(admin).map((g) => (
          <div key={g.section} className="mt-4">
            <p className="px-3 pb-1.5 text-[13px] text-ink-soft">{g.section}</p>
            {g.items.map(({ href, label, icon: Icon }) => {
              const active = href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
              return (
                <Link key={href} href={href} aria-current={active ? "page" : undefined}
                  className={cn("flex items-center gap-3 rounded-lg px-3 py-2 text-[15px] text-ink hover:bg-green-tint/60", active && "bg-green-tint text-green")}>
                  <Icon size={19} strokeWidth={1.5} /> <span className="flex-1">{label}</span>
                  {href === "/admin/messages" && unread > 0 && (
                    <span className="min-w-6 rounded-full bg-amber px-1.5 text-center text-[12px] leading-5 text-[#2F3A2C]" aria-label={`${unread} unread`}>{unread > 99 ? "99+" : unread}</span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
        <a href="/" target="_blank" className="mt-6 flex items-center gap-3 rounded-lg px-3 py-2 text-[15px] text-ink-soft hover:bg-black/[0.04]">
          <ExternalLink size={19} strokeWidth={1.5} /> View website
        </a>
      </nav>
      <div className="border-t border-black/5 px-4 py-4">
        <div className="flex items-center gap-3 px-1">
          <Avatar name={user.name} size={36} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm">{user.email}</p>
            <p className="text-xs text-ink-soft">{user.role === "admin" ? "Administrator" : "Sub-admin"}</p>
          </div>
        </div>
        <button onClick={signOut} className="mt-3 flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2 text-[15px] text-ink-soft hover:bg-black/[0.04] hover:text-ink">
          <LogOut size={18} strokeWidth={1.5} /> Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      <aside className={cn("fixed inset-y-0 left-0 z-30 hidden w-[280px] border-r border-line bg-[#fff] lg:block", !open && "lg:hidden")}>{sidebar}</aside>
      {mobile && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/30" onClick={() => setMobile(false)} />
          <aside className="absolute inset-y-0 left-0 w-[280px] bg-[#fff] shadow-xl">{sidebar}</aside>
        </div>
      )}
      <div className={cn(open && "lg:pl-[280px]")}>
        <header className="sticky top-0 z-20 flex h-[64px] items-center gap-3 border-b border-line bg-[#fff] px-4 backdrop-blur sm:px-6">
          <button onClick={() => (window.matchMedia("(min-width:1024px)").matches ? setOpen((v) => !v) : setMobile(true))} aria-label="Toggle sidebar" className="rounded-md p-1.5 text-ink-soft hover:bg-black/5">
            <PanelLeft size={20} strokeWidth={1.5} />
          </button>
          <h1 className="font-sans text-[17px]">{titleFor(pathname)}</h1>
          <form onSubmit={(e) => { e.preventDefault(); router.push(`/admin/articles?q=${encodeURIComponent(q)}`); }}
            className="ml-auto hidden h-10 w-[400px] max-w-[40vw] items-center gap-2 rounded-xl bg-black/[0.05] px-3 md:flex">
            <Search size={17} className="text-ink-soft" />
            <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="admin-field-unstyled w-full bg-transparent text-[15px] outline-none placeholder:text-ink-soft" />
            <kbd className="rounded bg-black/[0.06] px-1.5 py-0.5 text-[11px] text-ink-soft">⌘K</kbd>
          </form>
          <Link href="/admin/articles/new" className="ml-auto flex items-center gap-2 rounded-full bg-green px-4 py-2 text-[15px] text-cream hover:bg-green-dark md:ml-0">
            <FilePlus2 size={17} /> <span className="hidden sm:inline">New article</span>
          </Link>
        </header>
        <main className="mx-auto max-w-[1300px] px-4 py-8 sm:px-8 lg:py-12">{children}</main>
      </div>
    </div>
  );
}

/** White rounded card used across admin pages. */
export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("rounded-2xl border border-black/[0.06] bg-white", className)}>{children}</div>;
}

export function StatusPill({ status, deleted }: { status: string; deleted?: boolean }) {
  const s = deleted ? "deleted" : status;
  const style: Record<string, string> = {
    published: "bg-[#E8F5EC] text-[#167A3A]", draft: "bg-black/[0.05] text-ink-soft", scheduled: "bg-[#E6ECDD] text-[#4E6B44]",
    unpublished: "bg-[#FFF4E5] text-[#B45309]", deleted: "bg-[#FDECEC] text-[#C2272D]",
  };
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] capitalize", style[s] ?? style.draft)}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" /> {s}
    </span>
  );
}
