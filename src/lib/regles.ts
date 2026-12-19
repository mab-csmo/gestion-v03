/**
 * Règles d'affaires du prototype.
 *
 * Chaque fonction applique une règle du document de conception (sections 4.7,
 * 6.1, 6.2, 6.4, 6.5 et 6.8). Les numéros R1 à R10 renvoient au tableau
 * « Règles d'affaires et cas de test » de la proposition. Les tests sont dans
 * regles.test.ts et se lisent comme une liste de règles.
 *
 * Ces fonctions ne lisent ni n'écrivent dans la base : elles reçoivent des
 * faits (heures, taux, montants) et rendent un résultat. C'est ce qui permet
 * de les tester sans base de données.
 */

import { arrondirAuCent, type Cents } from "./argent";

// ---------------------------------------------------------------------------
// Vocabulaire commun
// ---------------------------------------------------------------------------

/** Sections du rapport financier de la CPMT. */
export type Cadre =
  | "adaptation"
  | "diffusion"
  | "administration"
  | "taxes"
  | "hors_entente";

/** Repère qui permet de trouver le poste de salaire d'une entreprise (R4). */
export type RoleSalaire = "moins_de_100" | "100_et_plus" | "generique";

export type StatutFacture = "recue" | "verifiee" | "payee";

export type StatutVersement =
  | "prevu"
  | "seuil_atteint"
  | "rapport_en_preparation"
  | "rapport_depose"
  | "recu";

/** Postes qui comptent dans l'avancement des dépenses (R9). */
const CADRES_DIRECTS: readonly Cadre[] = ["adaptation", "diffusion"];

/** Postes sur lesquels on ne réclame aucune taxe (R6). */
const CADRES_SANS_TAXES_RECLAMABLES: readonly Cadre[] = [
  "hors_entente",
  "taxes",
  "administration",
];

export const TAUX_TPS = 0.05;
export const TAUX_TVQ = 0.09975;
/** Part des taxes payées que la CPMT rembourse (section 6.5). */
export const PART_TAXES_RECLAMABLE = 0.5;
/** Écart toléré entre le total imprimé et la somme des lignes (section 6.8). */
export const TOLERANCE_ECART_FACTURE: Cents = 5;

// ---------------------------------------------------------------------------
// R1 et R2 : salaire engagé, plafonné au taux unitaire maximal du poste
// ---------------------------------------------------------------------------

export interface SalaireCalcule {
  /** Heures × taux, plafonné au taux unitaire maximal : la part admissible au budget. */
  engage: Cents;
  /** Ce qui dépasse le plafond : non admissible, mais compté dans le coût total. */
  excedentNonAdmissible: Cents;
  /** Heures × taux réel, sans plafond. */
  coutTotal: Cents;
}

/**
 * R1 : salaire engagé = heures × taux horaire réel, plafonné au taux unitaire
 * maximal du poste. R2 : sans plafond (null), le taux réel s'applique en entier.
 */
export function calculerSalaire(
  heures: number,
  tauxHoraire: Cents,
  tauxUnitaireMax: Cents | null,
): SalaireCalcule {
  if (heures < 0) throw new Error("Les heures ne peuvent pas être négatives.");
  if (tauxHoraire < 0) throw new Error("Le taux horaire ne peut pas être négatif.");

  const tauxRetenu =
    tauxUnitaireMax === null ? tauxHoraire : Math.min(tauxHoraire, tauxUnitaireMax);
  const coutTotal = arrondirAuCent(heures * tauxHoraire);
  const engage = arrondirAuCent(heures * tauxRetenu);
  return { engage, excedentNonAdmissible: coutTotal - engage, coutTotal };
}

// ---------------------------------------------------------------------------
// R3 : montant admissible, sans plafond à 100 %
// ---------------------------------------------------------------------------

/**
 * R3 : montant admissible = montant engagé × taux de remboursement du poste.
 * Aucun plafond : certains taux dépassent 100 % par décision de la CPMT.
 */
export function calculerMontantAdmissible(
  engage: Cents,
  tauxRemboursement: number,
): Cents {
  if (tauxRemboursement < 0) {
    throw new Error("Le taux de remboursement ne peut pas être négatif.");
  }
  return arrondirAuCent(engage * tauxRemboursement);
}

// ---------------------------------------------------------------------------
// R4 : poste de salaire selon la taille de l'entreprise
// ---------------------------------------------------------------------------

export interface PosteAvecRole {
  id: number;
  roleSalaire: RoleSalaire | null;
}

/**
 * R4 : une entreprise de moins de 100 employés va au poste « moins de 100 »,
 * les autres au poste « 100 et plus ». À défaut, le poste générique.
 * Rend null si l'entente n'a aucun poste qui convient : le registre est alors
 * bloqué (voir R5).
 */
export function choisirPosteSalaire<P extends PosteAvecRole>(
  moinsDe100Employes: boolean,
  postesDeLEntente: readonly P[],
): P | null {
  const roleVise: RoleSalaire = moinsDe100Employes ? "moins_de_100" : "100_et_plus";
  return (
    postesDeLEntente.find((p) => p.roleSalaire === roleVise) ??
    postesDeLEntente.find((p) => p.roleSalaire === "generique") ??
    null
  );
}

// ---------------------------------------------------------------------------
// R5 : un registre Conforme ne crée ses salaires que si rien ne reste à vérifier
// ---------------------------------------------------------------------------

export interface PresenceAVerifier {
  nomParticipant: string;
  heures: number;
  aVerifier: boolean;
  tauxHoraire: Cents | null;
  preuveRecueLe: string | null;
  /** Le poste de salaire trouvé par R4 pour l'entreprise du participant. */
  posteSalaireTrouve: boolean;
}

/**
 * R5 : rend la liste de ce qui empêche de créer les dépenses de salaire d'un
 * registre. Une liste vide veut dire que tout est en ordre.
 * Seules les présences avec des heures comptent : une présence à 0 h est une
 * absence et ne crée aucune dépense.
 */
export function pointsBloquantsRegistre(
  pieceAVerifier: boolean,
  presences: readonly PresenceAVerifier[],
): string[] {
  const points: string[] = [];
  if (pieceAVerifier) points.push("La pièce du registre est signalée à vérifier.");

  for (const p of presences) {
    if (p.aVerifier) points.push(`${p.nomParticipant} : présence à vérifier.`);
    if (p.heures <= 0) continue;
    if (p.tauxHoraire === null) points.push(`${p.nomParticipant} : taux horaire manquant.`);
    if (p.preuveRecueLe === null) points.push(`${p.nomParticipant} : preuve d'emploi non reçue.`);
    if (!p.posteSalaireTrouve) {
      points.push(`${p.nomParticipant} : aucun poste de salaire dans l'entente pour cette entreprise.`);
    }
  }
  return points;
}

/** R5 : seules les présences avec des heures créent une dépense de salaire. */
export function presencesASalarier<P extends { heures: number }>(presences: readonly P[]): P[] {
  return presences.filter((p) => p.heures > 0);
}

// ---------------------------------------------------------------------------
// R6 : taxes réclamables
// ---------------------------------------------------------------------------

/** Taxes (TPS et TVQ) payées sur une ligne de facture. */
export function calculerTaxes(montantHT: Cents, taxable: boolean): Cents {
  if (!taxable) return 0;
  return arrondirAuCent(montantHT * (TAUX_TPS + TAUX_TVQ));
}

export interface LigneTaxable {
  montantHT: Cents;
  taxable: boolean;
  cadre: Cadre;
}

/**
 * R6 : 50 % des taxes payées sur les lignes de factures des postes admissibles
 * sont réclamables, y compris sur la portion payée par les entreprises.
 * Aucune taxe réclamée sur le hors entente ni sur les postes calculés.
 * Les salaires ne portent pas de taxes et ne passent pas par ici.
 */
export function calculerTaxesReclamables(lignes: readonly LigneTaxable[]): Cents {
  return lignes
    .filter((l) => !CADRES_SANS_TAXES_RECLAMABLES.includes(l.cadre))
    .reduce(
      (total, l) =>
        total + arrondirAuCent(calculerTaxes(l.montantHT, l.taxable) * PART_TAXES_RECLAMABLE),
      0,
    );
}

// ---------------------------------------------------------------------------
// R7 : alerte de facture
// ---------------------------------------------------------------------------

export interface FacturePourAlerte {
  montantTotalTTC: Cents;
  taxable: boolean;
  lignesHT: readonly Cents[];
  lienPiece: string | null;
}

/**
 * R7 : rend la liste des incohérences d'une facture ; vide si tout est en ordre.
 * Une facture avec une alerte ne peut pas passer à Vérifiée.
 */
export function alertesFacture(f: FacturePourAlerte): string[] {
  const alertes: string[] = [];
  if (!f.lienPiece) alertes.push("Aucune pièce jointe.");
  if (f.lignesHT.length === 0) {
    alertes.push("Aucune ligne de dépense.");
    return alertes;
  }
  const sommeTTC = f.lignesHT.reduce(
    (total, ht) => total + ht + calculerTaxes(ht, f.taxable),
    0,
  );
  const ecart = Math.abs(f.montantTotalTTC - sommeTTC);
  if (ecart > TOLERANCE_ECART_FACTURE) {
    alertes.push(
      `Le total imprimé diffère de la somme des lignes taxes incluses de ${(ecart / 100)
        .toFixed(2)
        .replace(".", ",")} $.`,
    );
  }
  return alertes;
}

// ---------------------------------------------------------------------------
// R8 : dépense vérifiée
// ---------------------------------------------------------------------------

export type DepensePourVerification =
  | { type: "salaire" }
  | { type: "ligne_facture"; statutFacture: StatutFacture };

/**
 * R8 : un salaire est toujours vérifié (il n'existe qu'après le passage du
 * registre à Conforme). Une ligne de facture l'est si la facture est Vérifiée
 * ou Payée.
 */
export function estDepenseVerifiee(d: DepensePourVerification): boolean {
  if (d.type === "salaire") return true;
  return d.statutFacture === "verifiee" || d.statutFacture === "payee";
}

// ---------------------------------------------------------------------------
// R9 : avancement des dépenses et versements de la CPMT
// ---------------------------------------------------------------------------

export interface PostePourAvancement {
  cadre: Cadre;
  montantAccorde: Cents;
  /** Somme des montants admissibles des dépenses vérifiées du poste (R3 et R8). */
  admissibleVerifie: Cents;
}

/**
 * R9 : avancement = admissible vérifié ÷ montant accordé, sur les postes
 * directs seulement (ni administration, ni taxes, ni hors entente).
 * Rend une fraction (0,52 pour 52 %), ou null si rien n'est accordé.
 */
export function calculerAvancement(postes: readonly PostePourAvancement[]): number | null {
  const directs = postes.filter((p) => CADRES_DIRECTS.includes(p.cadre));
  const accorde = directs.reduce((t, p) => t + p.montantAccorde, 0);
  if (accorde === 0) return null;
  const admissible = directs.reduce((t, p) => t + p.admissibleVerifie, 0);
  return admissible / accorde;
}

export interface VersementPourSeuil {
  numero: number;
  seuilAvancement: number;
  statut: StatutVersement;
}

/**
 * R9 : rend les versements encore Prévus dont le seuil est atteint
 * (versement 2 à 50 %, versement 3 à 100 %). L'avance (seuil 0) est reçue à
 * la signature et n'est jamais rendue ici.
 */
export function versementsAuSeuilAtteint<V extends VersementPourSeuil>(
  avancement: number | null,
  versements: readonly V[],
): V[] {
  if (avancement === null) return [];
  return versements.filter(
    (v) => v.statut === "prevu" && v.seuilAvancement > 0 && avancement >= v.seuilAvancement,
  );
}

// ---------------------------------------------------------------------------
// R10 : solde d'un poste
// ---------------------------------------------------------------------------

export interface SoldePoste {
  solde: Cents;
  /** (accordé − admissible) ÷ accordé ; négatif en cas de dépassement ; null si rien n'est accordé. */
  pourcentageRestant: number | null;
}

/** R10 : un dépassement de 5 % s'affiche −5 %, comme dans les rapports de la CPMT. */
export function calculerSoldePoste(montantAccorde: Cents, admissible: Cents): SoldePoste {
  const solde = montantAccorde - admissible;
  return {
    solde,
    pourcentageRestant: montantAccorde === 0 ? null : solde / montantAccorde,
  };
}
