import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gestion des projets CPMT (prototype)",
  description: "Prototype de gestion des projets de formation financés par la CPMT. Données fictives seulement.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr-CA">
      <body>
        <nav className="navigation">
          <Link href="/">Ententes</Link>
          <Link href="/a-verifier">À vérifier</Link>
          <Link href="/factures/nouvelle">Nouvelle facture</Link>
          <Link href="/registres/nouveau">Nouveau registre</Link>
        </nav>
        {children}
      </body>
    </html>
  );
}
