"use server";

/**
 * Création d'un registre et saisie de ses heures.
 */

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { lireHeures } from "@/lib/argent";
import { sql } from "@/lib/db";
import { messageErreurBase } from "@/lib/erreurs";

export interface EtatFormulaire {
  erreur?: string;
  succes?: string;
}

/**
 * Crée le registre et prépare une présence vide pour chaque participant
 * inscrit ou actif d'une entreprise non retirée (comme l'automatisation 0).
 */
export async function creerRegistre(_etat: EtatFormulaire, formData: FormData): Promise<EtatFormulaire> {
  const texte = (nom: string) => String(formData.get(nom) ?? "").trim();
  const ententeId = Number(texte("entente_id"));
  const formateurId = Number(texte("formateur_id")) || null;
  const dateDebut = texte("date_debut");
  const dateFin = texte("date_fin");
  const lienPiece = texte("lien_piece") || null;

  if (!ententeId) return { erreur: "Choisis l'entente." };
  if (!dateDebut || !dateFin) return { erreur: "Inscris les dates de début et de fin." };
  if (dateFin < dateDebut) return { erreur: "La date de fin précède la date de début." };

  let id: number;
  try {
    id = await sql().begin(async (tx) => {
      const [registre] = await tx<{ id: number }[]>`
        insert into registres (entente_id, formateur_id, date_debut, date_fin, lien_piece)
        values (${ententeId}, ${formateurId}, ${dateDebut}, ${dateFin}, ${lienPiece})
        returning id::int as "id"
      `;
      await tx`
        insert into presences (entente_id, registre_id, participant_id)
        select ${ententeId}, ${registre.id}, pa.id
        from participants pa
        join entreprises_participantes ep on ep.id = pa.entreprise_participante_id
        where pa.entente_id = ${ententeId}
          and pa.statut in ('inscrit', 'actif')
          and ep.statut <> 'retiree'
      `;
      return registre.id;
    });
  } catch (erreur) {
    return { erreur: messageErreurBase(erreur) };
  }
  redirect(`/registres/${id}`);
}

/**
 * Enregistre les heures, les cases « à vérifier » et les notes. Un registre
 * Conforme est verrouillé : ses salaires sont déjà créés et figés.
 */
export async function enregistrerHeures(_etat: EtatFormulaire, formData: FormData): Promise<EtatFormulaire> {
  const registreId = Number(formData.get("registre_id"));
  const ids = formData.getAll("presence_id").map(Number);
  const pieceAVerifier = formData.get("piece_a_verifier") === "on";

  const modifications: { id: number; heures: number; aVerifier: boolean; note: string | null }[] = [];
  for (const id of ids) {
    const saisi = String(formData.get(`heures_${id}`) ?? "");
    const heures = saisi.trim() === "" ? 0 : lireHeures(saisi);
    if (heures === null) return { erreur: `Heures invalides : « ${saisi} ». Inscris un nombre comme 7 ou 7,5.` };
    modifications.push({
      id,
      heures,
      aVerifier: formData.get(`a_verifier_${id}`) === "on",
      note: String(formData.get(`note_${id}`) ?? "").trim() || null,
    });
  }

  try {
    await sql().begin(async (tx) => {
      const [registre] = await tx<{ statut: string }[]>`
        select statut from registres where id = ${registreId} for update
      `;
      if (!registre) throw new Error("Registre introuvable.");
      if (registre.statut === "conforme") throw new Error("verrouille");
      for (const m of modifications) {
        await tx`
          update presences set heures = ${m.heures}, a_verifier = ${m.aVerifier}, note = ${m.note}
          where id = ${m.id} and registre_id = ${registreId}
        `;
      }
      await tx`
        update registres
        set piece_a_verifier = ${pieceAVerifier},
            statut = case when statut = 'recu' then 'saisi' else statut end
        where id = ${registreId}
      `;
    });
  } catch (erreur) {
    if ((erreur as Error).message === "verrouille") {
      return { erreur: "Ce registre est Conforme : ses heures ne peuvent plus être modifiées." };
    }
    return { erreur: messageErreurBase(erreur) };
  }
  refresh();
  return { succes: "Heures enregistrées." };
}
