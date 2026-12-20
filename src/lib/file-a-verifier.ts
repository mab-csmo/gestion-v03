/**
 * Préparation des salaires d'un registre (ce que fait l'automatisation 1
 * d'Airtable), en fonction pure : elle reçoit le registre, ses présences et
 * les postes de l'entente, et rend soit les points qui bloquent, soit les
 * dépenses de salaire à créer. L'écriture dans la base se fait ailleurs
 * (src/app/a-verifier/actions.ts), dans une seule transaction.
 */

import { dollars } from "./argent";
import {
  choisirPosteSalaire,
  pointsBloquantsRegistre,
  presencesASalarier,
  type RoleSalaire,
} from "./regles";

export interface PresenceDuRegistre {
  presenceId: number;
  nomParticipant: string;
  heures: number;
  aVerifier: boolean;
  /** En dollars, comme dans la base. */
  tauxHoraire: number | null;
  preuveRecueLe: string | null;
  moinsDe100Employes: boolean;
  /** Une dépense de salaire existe déjà pour cette présence. */
  dejaSalariee: boolean;
}

export interface PosteDeSalaire {
  id: number;
  roleSalaire: RoleSalaire | null;
  /** En dollars, comme dans la base. */
  tauxUnitaireMax: number | null;
}

export interface DepenseDeSalaireACreer {
  presenceId: number;
  posteId: number;
  heures: number;
  tauxHoraire: number;
  tauxUnitaireMax: number | null;
  dateDepense: string;
  description: string;
}

export type PreparationSalaires =
  | { possible: false; bloquants: string[] }
  | { possible: true; depenses: DepenseDeSalaireACreer[] };

/** « REG-00007 » pour le registre 7. */
export function numeroRegistre(id: number): string {
  return `REG-${String(id).padStart(5, "0")}`;
}

export function preparerSalaires(
  registre: { id: number; pieceAVerifier: boolean; dateFin: string },
  presences: readonly PresenceDuRegistre[],
  postesDeLEntente: readonly PosteDeSalaire[],
): PreparationSalaires {
  const posteDe = (p: PresenceDuRegistre) => choisirPosteSalaire(p.moinsDe100Employes, postesDeLEntente);

  // R5 : tout doit être en ordre avant de créer une seule dépense.
  const bloquants = pointsBloquantsRegistre(
    registre.pieceAVerifier,
    presences.map((p) => ({
      nomParticipant: p.nomParticipant,
      heures: p.heures,
      aVerifier: p.aVerifier,
      tauxHoraire: p.tauxHoraire === null ? null : dollars(p.tauxHoraire),
      preuveRecueLe: p.preuveRecueLe,
      posteSalaireTrouve: posteDe(p) !== null,
    })),
  );
  if (bloquants.length > 0) return { possible: false, bloquants };

  // Une dépense par présence avec des heures (R5), sur le poste de sa taille (R4),
  // avec le taux et le plafond figés. Une présence déjà salariée est sautée.
  const depenses = presencesASalarier(presences)
    .filter((p) => !p.dejaSalariee)
    .map((p) => {
      const poste = posteDe(p)!;
      return {
        presenceId: p.presenceId,
        posteId: poste.id,
        heures: p.heures,
        tauxHoraire: p.tauxHoraire!,
        tauxUnitaireMax: poste.tauxUnitaireMax,
        dateDepense: registre.dateFin, // section 6.6 : date de fin du registre pour un salaire
        description: `${p.nomParticipant}, ${numeroRegistre(registre.id)}`,
      };
    });
  return { possible: true, depenses };
}
