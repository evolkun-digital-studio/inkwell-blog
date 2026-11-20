"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCheck, Inbox, Mail, MailOpen, Reply, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { LocalTime } from "./bits";
import { Card } from "./shell";

export type MessageRow = { id: string; name: string; email: string; subject: string; message: string; locale: string; read: boolean; createdAt: string };

const SUBJECT: Record<string, string> = { general: "General question", correction: "Correction", story: "Story idea", partnership: "Partnership", other: "Something else" };

async function call(method: string, body: unknown) {
  const r = await fetch("/api/admin/messages", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return r.ok;
}

export function MessagesInbox({ initial, filter, counts }: { initial: MessageRow[]; filter: "all" | "unread"; counts: { unread: number; total: number } }) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [openId, setOpenId] = useState<string | null>(null);

  const setRead = async (id: string, read: boolean) => {
    setRows((l) => l.map((m) => (m.id === id ? { ...m, read } : m)));
    await call("PATCH", { id, read });
    router.refresh(); // updates the unread badge in the sidebar
  };
  const open = (m: MessageRow) => {
    setOpenId((v) => (v === m.id ? null : m.id));
    if (!m.read) setRead(m.id, true);
  };
  const remove = async (id: string) => {
    if (!window.confirm("Delete this message? This can't be undone.")) return;
    setRows((l) => l.filter((m) => m.id !== id));
    await call("DELETE", { id });
    router.refresh();
  };
  const markAll = async () => { setRows((l) => l.map((m) => ({ ...m, read: true }))); await call("PATCH", { all: true, read: true }); router.refresh(); };
  const mailto = (m: MessageRow) => `mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(`Re: ${SUBJECT[m.subject] ?? m.subject}`)}&body=${encodeURIComponent(`\n\n— On ${new Date(m.createdAt).toLocaleString("en-GB")}, ${m.name} wrote:\n> ${m.message.replace(/\n/g, "\n> ")}`)}`;

  return (
    <div className="mt-8">
      <div className="flex flex-wrap items-center gap-2">
        {([["all", `All (${counts.total})`], ["unread", `Unread (${counts.unread})`]] as const).map(([k, l]) => (
          <Link key={k} href={k === "all" ? "/admin/messages" : "/admin/messages?filter=unread"} aria-current={filter === k ? "page" : undefined}
            className={cn("rounded-full px-3.5 py-1.5 text-sm", filter === k ? "bg-green text-cream" : "bg-white text-ink-soft hover:text-ink")}>{l}</Link>
        ))}
        {counts.unread > 0 && <button onClick={markAll} className="ml-auto flex items-center gap-2 rounded-full border border-line bg-white px-4 py-1.5 text-sm hover:border-green"><CheckCheck size={16} /> Mark all as read</button>}
      </div>

      {rows.length === 0 ? (
        <Card className="mt-6 flex flex-col items-center p-16 text-center text-ink-soft">
          <Inbox size={34} strokeWidth={1.3} />
          <p className="mt-3">{filter === "unread" ? "No unread messages." : "No messages yet. Submissions from the contact form appear here."}</p>
        </Card>
      ) : (
        <Card className="mt-6 overflow-hidden">
          <ul>
            {rows.map((m) => (
              <li key={m.id} className={cn("border-b border-line last:border-0", !m.read && "bg-green-tint/40")}>
                <button onClick={() => open(m)} aria-expanded={openId === m.id} className="flex w-full items-start gap-3 px-5 py-4 text-left">
                  <span className={cn("mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full", m.read ? "bg-transparent" : "bg-amber")} aria-label={m.read ? undefined : "Unread"} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline gap-x-2">
                      <span className={cn("text-[16px]", !m.read && "text-black")}>{m.name}</span>
                      <span className="text-[13px] text-ink-soft">{m.email}</span>
                    </span>
                    <span className="mt-0.5 block text-[14px] text-ink-soft">
                      <span className="rounded-full bg-cream-2 px-2 py-0.5 text-[12px] text-ink">{SUBJECT[m.subject] ?? m.subject}</span>
                      <span className="ml-2 uppercase">{m.locale}</span>
                    </span>
                    <span className={cn("mt-1.5 block text-[15px] text-ink-soft", openId !== m.id && "line-clamp-1")}>{openId === m.id ? null : m.message}</span>
                  </span>
                  <span className="shrink-0 text-[13px] text-ink-soft"><LocalTime date={m.createdAt} withTime /></span>
                </button>
                {openId === m.id && (
                  <div className="px-5 pb-5 pl-[42px]">
                    <p className="whitespace-pre-line rounded-xl border border-line bg-white p-4 text-[15px] leading-7 [overflow-wrap:anywhere]">{m.message}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <a href={mailto(m)} className="flex items-center gap-2 rounded-full bg-green px-4 py-2 text-sm text-cream hover:bg-green-dark"><Reply size={15} /> Reply by email</a>
                      <button onClick={() => setRead(m.id, !m.read)} className="flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2 text-sm">
                        {m.read ? <><Mail size={15} /> Mark unread</> : <><MailOpen size={15} /> Mark read</>}
                      </button>
                      <button onClick={() => remove(m.id)} className="flex items-center gap-2 rounded-full px-4 py-2 text-sm text-[#B42318] hover:bg-[#FDECEC]"><Trash2 size={15} /> Delete</button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
