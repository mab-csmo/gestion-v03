/**
 * Test du tableau de bord avec l'entente fictive « Démo Soudage »
 * (mêmes chiffres que supabase/seed/donnees_fictives.sql).
 * Les montants attendus ont été calculés à la main ; le détail est en commentaire.
 */

import { describe, expect, it } from "vitest";
import { dollars } from "./argent";
import { calculerTableauDeBord, type DepenseLue, type PosteLu, type VersementLu } from "./tableau-de-bord";

const postes: PosteLu[] = [
  { id: 1, nom: "Honoraires de formation", cadre: "adaptation", tauxRemboursement: 1, montantAccorde: 20000 },
  { id: 2, nom: "Salaires, moins de 100", cadre: "adaptation", tauxRemboursement: 0.5, montantAccorde: 5000 },
  { id: 3, nom: "Salaires, 100 et plus", cadre: "adaptation", tauxRemboursement: 0.5, montantAccorde: 5000 },
  { id: 4, nom: "Matériel pédagogique", cadre: "diffusion", tauxRemboursement: 1, montantAccorde: 4000 },
  { id: 5, nom: "Frais d'administration", cadre: "administration", tauxRemboursement: 1, montantAccorde: 5100 },
  { id: 6, nom: "Taxes", cadre: "taxes", tauxRemboursement: 1, montantAccorde: 1800 },
];

const ligne = (posteId: number, montantHT: number, statutFacture: "recue" | "verifiee"): DepenseLue => ({
  type: "ligne_facture",
  posteId,
  montantHT,
  factureTaxable: true,
  statutFacture,
});
const salaire = (posteId: number, heures: number, tauxHoraire: number): DepenseLue => ({
  type: "salaire",
  posteId,
  heures,
  tauxHoraire,
  tauxUnitaireMax: 35,
});

const depenses: DepenseLue[] = [
  ligne(1, 8000, "verifiee"),
  ligne(4, 1200, "verifiee"),
  ligne(1, 3000, "recue"), // facture pas encore vérifiée
  salaire(2, 35, 28.5), // 997,50 $
  salaire(2, 35, 41), // plafonné : 35 h × 35 $ = 1 225 $ ; excédent 210 $
  salaire(3, 28, 33), // 924 $
];

const versements: VersementLu[] = [
  { numero: 1, type: "avance", montantPrevu: 20450, seuilAvancement: 0, statut: "recu" },
  { numero: 2, type: "intermediaire", montantPrevu: 16360, seuilAvancement: 0.5, statut: "prevu" },
  { numero: 3, type: "final", montantPrevu: 4090, seuilAvancement: 1, statut: "prevu" },
];

const tableau = calculerTableauDeBord(postes, depenses, versements);
const poste = (id: number) => tableau.postes.find((p) => p.id === id)!;

describe("Tableau de bord de « Démo Soudage »", () => {
  it("honoraires : 11 000 $ engagés, dont 8 000 $ vérifiés ; 45 % restant", () => {
    expect(poste(1)).toMatchObject({
      engage: dollars(11000),
      admissible: dollars(11000),
      admissibleVerifie: dollars(8000),
      solde: dollars(9000),
      pourcentageRestant: 0.45,
    });
  });

  it("salaires de moins de 100 : 2 222,50 $ engagés, remboursés à 50 % : 1 111,25 $", () => {
    expect(poste(2)).toMatchObject({ engage: dollars(2222.5), admissible: dollars(1111.25) });
  });

  it("l'excédent du salaire au-dessus du plafond (210 $) compte dans le coût total seulement", () => {
    expect(tableau.excedentsNonAdmissibles).toBe(dollars(210));
    // 11 000 + 2 222,50 + 924 + 1 200 engagés, plus 210 d'excédent
    expect(tableau.coutTotal).toBe(dollars(15556.5));
  });

  it("taxes réclamables : 50 % des taxes de 8 000 $, 1 200 $ et 3 000 $ HT, soit 913,48 $", () => {
    // 599,00 + 89,85 + 224,63 (chaque ligne arrondie au cent)
    expect(tableau.taxesReclamables).toBe(dollars(913.48));
    expect(poste(6).admissible).toBe(dollars(913.48));
  });

  it("avancement : 10 773,25 $ vérifiés sur 34 000 $ de postes directs, aucun versement dû", () => {
    expect(tableau.avancement).toBeCloseTo(10773.25 / 34000, 10);
    expect(tableau.versements.filter((v) => v.seuilAtteint)).toEqual([]);
  });

  it("le versement 2 devient dû quand la facture de 3 000 $ est vérifiée et que l'avancement passe 50 %", () => {
    const plus = calculerTableauDeBord(
      postes,
      [...depenses.slice(0, 2), ligne(1, 3000, "verifiee"), ligne(1, 4000, "verifiee"), ...depenses.slice(3)],
      versements,
    );
    // (8 000 + 1 200 + 3 000 + 4 000 + 1 111,25 + 462) ÷ 34 000 = 52,2 %
    expect(plus.avancement).toBeGreaterThan(0.5);
    expect(plus.versements.filter((v) => v.seuilAtteint).map((v) => v.numero)).toEqual([2]);
  });

  it("totaux : 40 900 $ accordés et 14 686,73 $ admissibles", () => {
    expect(tableau.totalAccorde).toBe(dollars(40900));
    expect(tableau.totalAdmissible).toBe(dollars(14686.73));
  });

  it("les postes sont rangés par cadre : adaptation, diffusion, administration, taxes", () => {
    expect(tableau.postes.map((p) => p.id)).toEqual([1, 2, 3, 4, 5, 6]);
  });
});
