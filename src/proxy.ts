/**
 * Protection par mot de passe.
 *
 * Avant d'afficher une page, le navigateur doit fournir le mot de passe défini
 * dans la variable d'environnement APP_MOT_DE_PASSE (le nom d'utilisateur est
 * libre). C'est l'authentification « Basic » du navigateur : une petite
 * fenêtre de connexion s'ouvre à la première visite.
 *
 * Sans APP_MOT_DE_PASSE, l'application en ligne refuse tout le monde : on ne
 * veut jamais d'une base ouverte par oubli. En local (npm run dev), la
 * protection est désactivée si la variable est vide.
 */

import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

function memeTexte(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export function proxy(request: NextRequest) {
  const motDePasse = process.env.APP_MOT_DE_PASSE;

  if (!motDePasse) {
    if (process.env.NODE_ENV === "development") return NextResponse.next();
    return new NextResponse("APP_MOT_DE_PASSE n'est pas défini : l'application reste fermée.", { status: 503 });
  }

  const entete = request.headers.get("authorization") ?? "";
  if (entete.startsWith("Basic ")) {
    const decode = Buffer.from(entete.slice(6), "base64").toString("utf8");
    const fourni = decode.slice(decode.indexOf(":") + 1);
    if (memeTexte(fourni, motDePasse)) return NextResponse.next();
  }

  return new NextResponse("Mot de passe requis.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Prototype CPMT", charset="UTF-8"' },
  });
}

export const config = {
  // Tout protéger, sauf les fichiers techniques de Next et l'icône.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
