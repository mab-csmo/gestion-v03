/**
 * Traduit les refus de la base en messages compréhensibles.
 * Les codes viennent de PostgreSQL : 23505 = doublon, 23503 = lien invalide,
 * 23514 = règle « check » brisée.
 */
export function messageErreurBase(erreur: unknown, messages: Record<string, string> = {}): string {
  const e = erreur as { code?: string; constraint_name?: string; message?: string };
  if (e.constraint_name && messages[e.constraint_name]) return messages[e.constraint_name];
  if (e.code === "23505") return "Cet enregistrement existe déjà.";
  if (e.code === "23503") return "Un lien est invalide : un élément choisi n'appartient pas à la bonne entente ou n'existe plus.";
  if (e.code === "23514") return "Une valeur ne respecte pas les règles de la base.";
  console.error(erreur);
  return "Erreur inattendue pendant l'enregistrement. Rien n'a été enregistré.";
}
