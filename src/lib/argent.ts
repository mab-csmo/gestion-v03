/**
 * Montants d'argent.
 *
 * Tous les montants du programme sont des nombres entiers de cents
 * (1 000,00 $ = 100000). Raison : avec des nombres à virgule, 0,1 + 0,2
 * ne donne pas exactement 0,3 ; en cents entiers, les additions sont exactes.
 */

/** Un montant en cents (nombre entier). */
export type Cents = number;

/** Convertit des dollars en cents : dollars(1149.75) donne 114975. */
export function dollars(montant: number): Cents {
  return arrondirAuCent(montant * 100);
}

/**
 * Arrondit un montant en cents au cent le plus proche (0,5 cent vers le haut).
 * Le petit ajustement corrige les erreurs de calcul des nombres à virgule,
 * par exemple 7487,4999999 qui devrait valoir 7487,5.
 */
export function arrondirAuCent(montant: number): Cents {
  const nettoye = Math.round(montant * 1e6) / 1e6;
  return Math.sign(nettoye) * Math.round(Math.abs(nettoye));
}

const formatQuebecois = new Intl.NumberFormat("fr-CA", {
  style: "currency",
  currency: "CAD",
});

/** Affiche un montant à la québécoise : formaterMontant(114975) donne « 1 149,75 $ ». */
export function formaterMontant(montant: Cents): string {
  return formatQuebecois.format(montant / 100);
}

/**
 * Lit un montant tapé dans un formulaire, à la québécoise ou non :
 * « 1 149,75 », « 1149.75 » et « 1 149,75 $ » donnent tous 1149.75 (en dollars).
 * Rend null si le texte n'est pas un montant.
 */
export function lireMontant(texte: string | null | undefined): number | null {
  if (texte === null || texte === undefined) return null;
  const nettoye = texte.replace(/[\s\u00a0\u202f$]/g, "").replace(",", ".");
  if (!/^-?\d+(\.\d{1,2})?$/.test(nettoye)) return null;
  return Number(nettoye);
}

/** Lit un nombre d'heures tapé dans un formulaire : « 7,5 » ou « 7.5 » donnent 7.5. */
export function lireHeures(texte: string | null | undefined): number | null {
  if (texte === null || texte === undefined || texte.trim() === "") return null;
  const nettoye = texte.replace(/[\s\u00a0\u202f]/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(nettoye)) return null;
  return Number(nettoye);
}
