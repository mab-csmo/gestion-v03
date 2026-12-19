import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gestion des projets CPMT (prototype)",
  description: "Prototype de gestion des projets de formation financés par la CPMT. Données fictives seulement.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr-CA">
      <body>{children}</body>
    </html>
  );
}
