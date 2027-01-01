import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "EditalCheck", template: "%s · EditalCheck" },
  description: "Triagem de editais do PNCP com exigências citadas na página de origem.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <header className="border-b border-line bg-surface">
          <div className="mx-auto flex h-14 max-w-[1560px] items-center gap-6 px-4 sm:px-6">
            <Link href="/" className="text-lg font-semibold tracking-tight">
              Edital<span className="marker px-1">Check</span>
            </Link>
            <nav aria-label="Principal" className="flex gap-1 text-sm font-medium">
              <Link className="rounded px-3 py-2 hover:bg-sunken" href="/">
                Editais
              </Link>
              <Link className="rounded px-3 py-2 hover:bg-sunken" href="/benchmark">
                Benchmark
              </Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1560px] flex-1 px-4 py-6 sm:px-6">{children}</main>
        <footer className="mx-auto w-full max-w-[1560px] px-4 pb-6 text-sm text-muted sm:px-6">
          Apoio à triagem. O EditalCheck não declara nenhuma empresa habilitada nem envia propostas.
        </footer>
      </body>
    </html>
  );
}
