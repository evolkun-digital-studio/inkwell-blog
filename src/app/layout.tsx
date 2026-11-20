// Root layout is a pass-through; <html> is rendered by app/[locale]/layout.tsx (next-intl pattern).
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return children;
}
