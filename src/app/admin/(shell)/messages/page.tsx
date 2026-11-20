import { MessagesInbox } from "@/components/studio/messages-inbox";
import { studioMessages } from "@/lib/studio-queries";

export const metadata = { title: "Messages" };

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const filter = (await searchParams).filter === "unread" ? "unread" : "all";
  const { list, unread, total } = await studioMessages(filter);
  return (
    <div>
      <h2 className="text-[40px] leading-tight">Messages</h2>
      <p className="mt-1 text-[17px] text-ink-soft">Contact form submissions. Opening a message marks it as read.</p>
      <MessagesInbox key={filter} filter={filter} counts={{ unread, total }}
        initial={list.map((m) => ({ id: m.id, name: m.name, email: m.email, subject: m.subject, message: m.message, locale: m.locale, read: m.read, createdAt: m.createdAt.toISOString() }))} />
    </div>
  );
}
