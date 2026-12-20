"use server";

/**
 * Actions de la file « À vérifier ».
 *
 * Chaque action relit l'enregistrement dans une transaction verrouillée et
 * refait les contrôles côté serveur : un bouton désactivé à l'écran ne suffit
 * pas, la règle doit tenir même si deux personnes cliquent en même temps.
 */

import { refresh } from "next/cache";
import { dollars } from "@/lib/argent";
import { sql } from "@/lib/db";
import { lireFacture, lireRegistre } from "@/lib/donnees";
import { preparerSalaires } from "@/lib/file-a-verifier";
import { alertesFacture } from "@/lib/regles";

function lireId(formData: FormData): number {
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id) || id <= 0) throw new Error("Identifiant invalide.");
  return id;
}

/** Facture Reçue → Vérifiée, seulement si elle n'a aucune alerte (R7). */
export async function passerFactureAVerifiee(formData: FormData) {
  const id = lireId(formData);
  await sql().begin(async (tx) => {
    const facture = await lireFacture(tx, id, true);
    if (!facture) throw new Error("Facture introuvable.");
    if (facture.statut !== "recue") throw new Error("Seule une facture Reçue peut passer à Vérifiée.");
    const alertes = alertesFacture({
      montantTotalTTC: dollars(facture.montantTotalTTC),
      taxable: facture.taxable,
      lignesHT: facture.lignesHT.map(dollars),
      lienPiece: facture.lienPiece,
    });
    if (alertes.length > 0) throw new Error(`Facture non vérifiable : ${alertes.join(" ")}`);
    await tx`update factures set statut = 'verifiee' where id = ${id}`;
  });
  refresh();
}

/**
 * Registre → Conforme : crée les dépenses de salaire figées, puis change le
 * statut, le tout dans la même transaction (tout ou rien).
 */
export async function passerRegistreAConforme(formData: FormData) {
  const id = lireId(formData);
  await sql().begin(async (tx) => {
    const registre = await lireRegistre(tx, id, true);
    if (!registre) throw new Error("Registre introuvable.");
    if (registre.statut === "conforme") throw new Error("Ce registre est déjà Conforme.");

    const preparation = preparerSalaires(registre, registre.presences, registre.postes);
    if (!preparation.possible) {
      throw new Error(`Registre bloqué : ${preparation.bloquants.join(" ")}`);
    }

    for (const d of preparation.depenses) {
      await tx`
        insert into depenses (entente_id, poste_id, type, date_depense, description,
                              presence_id, heures, taux_horaire, taux_unitaire_max)
        values (${registre.ententeId}, ${d.posteId}, 'salaire', ${d.dateDepense}, ${d.description},
                ${d.presenceId}, ${d.heures}, ${d.tauxHoraire}, ${d.tauxUnitaireMax})
      `;
    }
    await tx`update registres set statut = 'conforme' where id = ${id}`;
  });
  refresh();
}
