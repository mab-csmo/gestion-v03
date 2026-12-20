"use server";

/**
 * Enregistrement d'une nouvelle facture et de ses lignes, dans une seule
 * transaction : soit tout est enregistré, soit rien.
 * La base refuse elle-même une ligne sur le poste d'une autre entente.
 */

import { redirect } from "next/navigation";
import { lireMontant } from "@/lib/argent";
import { sql } from "@/lib/db";
import { messageErreurBase } from "@/lib/erreurs";

export interface EtatFormulaire {
  erreur?: string;
}

export async function enregistrerFacture(_etat: EtatFormulaire, formData: FormData): Promise<EtatFormulaire> {
  const texte = (nom: string) => String(formData.get(nom) ?? "").trim();
  const ententeId = Number(texte("entente_id"));
  const fournisseurId = Number(texte("fournisseur_id"));
  const numero = texte("numero");
  const dateFacture = texte("date_facture");
  const taxable = formData.get("taxable") === "on";
  const total = lireMontant(texte("montant_total_ttc"));
  const lienPiece = texte("lien_piece") || null;

  if (!ententeId || !fournisseurId) return { erreur: "Choisis l'entente et le fournisseur." };
  if (!numero) return { erreur: "Inscris le numéro de la facture." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateFacture)) return { erreur: "Inscris la date de la facture." };
  if (total === null || total < 0) return { erreur: "Le total taxes incluses n'est pas un montant valide." };

  const postes = formData.getAll("ligne_poste").map(String);
  const montants = formData.getAll("ligne_montant").map(String);
  const descriptions = formData.getAll("ligne_description").map(String);
  const lignes: { posteId: number; montantHT: number; description: string | null }[] = [];
  for (let i = 0; i < postes.length; i++) {
    const vide = !postes[i] && !montants[i]?.trim();
    if (vide) continue;
    const montantHT = lireMontant(montants[i]);
    if (!postes[i] || montantHT === null) {
      return { erreur: `Ligne ${i + 1} incomplète : choisis un poste et inscris un montant HT valide.` };
    }
    lignes.push({ posteId: Number(postes[i]), montantHT, description: descriptions[i]?.trim() || null });
  }
  if (lignes.length === 0) return { erreur: "Ajoute au moins une ligne de dépense." };

  try {
    await sql().begin(async (tx) => {
      const [facture] = await tx<{ id: number }[]>`
        insert into factures (entente_id, fournisseur_id, numero, date_facture, taxable, montant_total_ttc, lien_piece)
        values (${ententeId}, ${fournisseurId}, ${numero}, ${dateFacture}, ${taxable}, ${total}, ${lienPiece})
        returning id::int as "id"
      `;
      for (const l of lignes) {
        await tx`
          insert into depenses (entente_id, poste_id, type, date_depense, description, facture_id, montant_ht)
          values (${ententeId}, ${l.posteId}, 'ligne_facture', ${dateFacture}, ${l.description}, ${facture.id}, ${l.montantHT})
        `;
      }
    });
  } catch (erreur) {
    return {
      erreur: messageErreurBase(erreur, {
        factures_fournisseur_id_numero_key: `Ce fournisseur a déjà une facture numéro ${numero}.`,
        depenses_poste_id_entente_id_fkey: "Une ligne vise un poste d'une autre entente.",
      }),
    };
  }
  redirect("/a-verifier");
}
