/**
 * Calcul du tableau de bord d'une entente.
 *
 * Reçoit les lignes brutes lues dans la base (postes, dépenses, versements) et
 * applique les règles de regles.ts pour produire ce que l'écran affiche.
 * Aucune lecture de la base ici : c'est ce qui permet de tester le calcul
 * avec des chiffres connus (voir tableau-de-bord.test.ts).
 */

import { dollars, type Cents } from "./argent";
import {
  calculerAvancement,
  calculerMontantAdmissible,
  calculerSalaire,
  calculerSoldePoste,
  calculerTaxesReclamables,
  estDepenseVerifiee,
  versementsAuSeuilAtteint,
  type Cadre,
  type StatutFacture,
  type StatutVersement,
} from "./regles";

// ---------------------------------------------------------------------------
// Ce qu'on lit dans la base (montants en dollars, comme dans PostgreSQL)
// ---------------------------------------------------------------------------

export interface PosteLu {
  id: number;
  nom: string;
  cadre: Cadre;
  tauxRemboursement: number;
  montantAccorde: number;
}

export type DepenseLue =
  | {
      type: "ligne_facture";
      posteId: number;
      montantHT: number;
      factureTaxable: boolean;
      statutFacture: StatutFacture;
    }
  | {
      type: "salaire";
      posteId: number;
      heures: number;
      tauxHoraire: number;
      tauxUnitaireMax: number | null;
    };

export interface VersementLu {
  numero: number;
  type: "avance" | "intermediaire" | "final";
  montantPrevu: number;
  seuilAvancement: number;
  statut: StatutVersement;
}

// ---------------------------------------------------------------------------
// Ce que l'écran affiche (montants en cents)
// ---------------------------------------------------------------------------

export interface LignePoste {
  id: number;
  nom: string;
  cadre: Cadre;
  tauxRemboursement: number;
  accorde: Cents;
  /** Montant engagé : lignes de facture HT et salaires plafonnés (R1). */
  engage: Cents;
  /** Montant admissible de tout ce qui est engagé (R3). */
  admissible: Cents;
  /** Montant admissible des dépenses vérifiées seulement (R8). */
  admissibleVerifie: Cents;
  solde: Cents;
  pourcentageRestant: number | null;
  /** Le poste n'est pas encore calculé par le prototype (frais d'administration). */
  nonCalcule: boolean;
}

export interface VersementAffiche extends VersementLu {
  montantPrevuCents: Cents;
  /** Le seuil est atteint et le versement attend encore son rapport (R9). */
  seuilAtteint: boolean;
}

export interface TableauDeBord {
  postes: LignePoste[];
  totalAccorde: Cents;
  totalAdmissible: Cents;
  /** Tout ce que le projet coûte, hors taxes : engagé, excédents de salaire non admissibles et hors entente. */
  coutTotal: Cents;
  excedentsNonAdmissibles: Cents;
  taxesReclamables: Cents;
  /** Fraction (0,52 pour 52 %) ou null si aucun montant direct n'est accordé. */
  avancement: number | null;
  versements: VersementAffiche[];
}

const ORDRE_DES_CADRES: readonly Cadre[] = [
  "adaptation",
  "diffusion",
  "administration",
  "taxes",
  "hors_entente",
];

export function calculerTableauDeBord(
  postesLus: readonly PosteLu[],
  depensesLues: readonly DepenseLue[],
  versementsLus: readonly VersementLu[],
): TableauDeBord {
  const parPoste = new Map(
    postesLus.map((p) => [p.id, { engage: 0, admissible: 0, admissibleVerifie: 0 }]),
  );
  const tauxDuPoste = new Map(postesLus.map((p) => [p.id, p.tauxRemboursement]));
  const cadreDuPoste = new Map(postesLus.map((p) => [p.id, p.cadre]));

  let excedentsNonAdmissibles = 0;
  const lignesTaxables = [];

  for (const d of depensesLues) {
    const cumul = parPoste.get(d.posteId);
    if (!cumul) continue; // dépense d'un autre poste : impossible grâce aux contraintes de la base
    const taux = tauxDuPoste.get(d.posteId) ?? 0;

    let engage: Cents;
    if (d.type === "salaire") {
      const salaire = calculerSalaire(
        d.heures,
        dollars(d.tauxHoraire),
        d.tauxUnitaireMax === null ? null : dollars(d.tauxUnitaireMax),
      );
      engage = salaire.engage;
      excedentsNonAdmissibles += salaire.excedentNonAdmissible;
    } else {
      engage = dollars(d.montantHT);
      lignesTaxables.push({
        montantHT: engage,
        taxable: d.factureTaxable,
        cadre: cadreDuPoste.get(d.posteId) ?? "hors_entente",
      });
    }

    const admissible = calculerMontantAdmissible(engage, taux);
    const verifiee = estDepenseVerifiee(
      d.type === "salaire" ? { type: "salaire" } : { type: "ligne_facture", statutFacture: d.statutFacture },
    );
    cumul.engage += engage;
    cumul.admissible += admissible;
    if (verifiee) cumul.admissibleVerifie += admissible;
  }

  // R6 : le poste Taxes reçoit les taxes réclamables de toutes les lignes engagées.
  const taxesReclamables = calculerTaxesReclamables(lignesTaxables);

  const postes: LignePoste[] = postesLus.map((p) => {
    const cumul = parPoste.get(p.id)!;
    if (p.cadre === "taxes") {
      cumul.engage = taxesReclamables;
      cumul.admissible = taxesReclamables;
    }
    const accorde = dollars(p.montantAccorde);
    const { solde, pourcentageRestant } = calculerSoldePoste(accorde, cumul.admissible);
    return {
      id: p.id,
      nom: p.nom,
      cadre: p.cadre,
      tauxRemboursement: p.tauxRemboursement,
      accorde,
      engage: cumul.engage,
      admissible: cumul.admissible,
      admissibleVerifie: cumul.admissibleVerifie,
      solde,
      pourcentageRestant,
      nonCalcule: p.cadre === "administration",
    };
  });
  postes.sort(
    (a, b) => ORDRE_DES_CADRES.indexOf(a.cadre) - ORDRE_DES_CADRES.indexOf(b.cadre) || a.id - b.id,
  );

  const avancement = calculerAvancement(
    postes.map((p) => ({ cadre: p.cadre, montantAccorde: p.accorde, admissibleVerifie: p.admissibleVerifie })),
  );
  const dus = new Set(versementsAuSeuilAtteint(avancement, versementsLus).map((v) => v.numero));

  const sommeDe = (f: (p: LignePoste) => Cents) => postes.reduce((t, p) => t + f(p), 0);
  const engageHorsTaxes = sommeDe((p) => (p.cadre === "taxes" ? 0 : p.engage));

  return {
    postes,
    totalAccorde: sommeDe((p) => p.accorde),
    totalAdmissible: sommeDe((p) => p.admissible),
    coutTotal: engageHorsTaxes + excedentsNonAdmissibles,
    excedentsNonAdmissibles,
    taxesReclamables,
    avancement,
    versements: [...versementsLus]
      .sort((a, b) => a.numero - b.numero)
      .map((v) => ({ ...v, montantPrevuCents: dollars(v.montantPrevu), seuilAtteint: dus.has(v.numero) })),
  };
}
