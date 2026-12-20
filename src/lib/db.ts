/**
 * Connexion à la base PostgreSQL (Supabase en ligne, ou une base locale).
 *
 * L'adresse de la base vient de la variable d'environnement DATABASE_URL,
 * jamais du code : elle contient un mot de passe. En local, on la met dans
 * le fichier .env.local (ignoré par Git) ; sur Vercel, dans les réglages du
 * projet (Environment Variables).
 *
 * Ce fichier n'est utilisé que du côté serveur : l'adresse n'est jamais
 * envoyée au navigateur.
 */

import postgres from "postgres";

function creerConnexion() {
  const adresse = process.env.DATABASE_URL;
  if (!adresse) {
    throw new Error(
      "DATABASE_URL est vide. Ajoute l'adresse de la base dans .env.local (en local) ou dans les variables d'environnement de Vercel.",
    );
  }
  return postgres(adresse, {
    // Le « transaction pooler » de Supabase, recommandé pour Vercel, ne gère pas les requêtes préparées.
    prepare: false,
    max: 5,
  });
}

// En développement, Next recharge les fichiers à chaque modification : on garde
// une seule connexion pour ne pas en ouvrir une nouvelle à chaque fois.
const global = globalThis as unknown as { connexionSql?: ReturnType<typeof postgres> };

export function sql() {
  global.connexionSql ??= creerConnexion();
  return global.connexionSql;
}
