import Link from "next/link";

export default function NotFound() {
  return (
    <main style={{ boxSizing: "border-box", display: "grid", minHeight: "100vh", placeItems: "center", padding: "32px 20px", background: "#fff", color: "#0a0a0a", fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif", textAlign: "center" }}>
      <div>
        <p aria-hidden style={{ margin: 0, fontSize: "clamp(8rem, 30vw, 19rem)", fontWeight: 500, letterSpacing: "-0.09em", lineHeight: 0.76 }}>404</p>
        <h1 style={{ margin: "clamp(40px, 8vw, 72px) 0 0", fontSize: "clamp(1.75rem, 4vw, 2.75rem)", fontWeight: 500, letterSpacing: "-0.04em" }}>Page not found</h1>
        <p style={{ margin: "14px auto 0", maxWidth: 460, color: "#666", fontSize: 17, lineHeight: 1.6 }}>The page you&apos;re looking for doesn&apos;t exist or may have moved.</p>
        <Link href="/" style={{ display: "inline-flex", minHeight: 48, alignItems: "center", justifyContent: "center", marginTop: 30, borderRadius: 999, background: "#0a0a0a", color: "#fff", padding: "0 28px", fontSize: 15, fontWeight: 500, textDecoration: "none" }}>Back to home</Link>
      </div>
    </main>
  );
}
