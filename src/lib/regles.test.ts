/**
 * Tests des règles d'affaires.
 *
 * Chaque « it » décrit une règle avec des chiffres. Pour vérifier qu'un test
 * protège bien sa règle, change un montant attendu et lance « npm test » :
 * le test doit échouer.
 */

import { describe, expect, it } from "vitest";
import { dollars, formaterMontant } from "./argent";
import {
  alertesFacture,
  calculerAvancement,
  calculerMontantAdmissible,
  calculerSalaire,
  calculerSoldePoste,
  calculerTaxes,
  calculerTaxesReclamables,
  choisirPosteSalaire,
  estDepenseVerifiee,
  pointsBloquantsRegistre,
  presencesASalarier,
  versementsAuSeuilAtteint,
  type PresenceAVerifier,
} from "./regles";

describe("Montants", () => {
  it("convertit les dollars en cents entiers", () => {
    expect(dollars(1149.75)).toBe(114975);
    expect(dollars(0.1) + dollars(0.2)).toBe(dollars(0.3));
  });

  it("affiche les montants à la québécoise", () => {
    // Intl met une espace insécable entre les milliers et avant le $.
    expect(formaterMontant(114975).replace(/\s/g, " ")).toBe("1 149,75 $");
  });
});

describe("R1 et R2 : salaire engagé plafonné au taux unitaire maximal", () => {
  it("R1 : 10 h à 40 $ avec un plafond de 35 $ donnent 350 $ engagés, 50 $ non admissibles, 400 $ au coût total", () => {
    expect(calculerSalaire(10, dollars(40), dollars(35))).toEqual({
      engage: dollars(350),
      excedentNonAdmissible: dollars(50),
      coutTotal: dollars(400),
    });
  });

  it("R1 : un taux sous le plafond n'est pas touché", () => {
    expect(calculerSalaire(10, dollars(30), dollars(35)).engage).toBe(dollars(300));
  });

  it("R2 : 10 h à 40 $ sans plafond donnent 400 $ engagés", () => {
    expect(calculerSalaire(10, dollars(40), null)).toEqual({
      engage: dollars(400),
      excedentNonAdmissible: 0,
      coutTotal: dollars(400),
    });
  });

  it("arrondit au cent : 7,5 h à 23,47 $ donnent 176,03 $", () => {
    // 7,5 × 23,47 = 176,025, arrondi vers le haut.
    expect(calculerSalaire(7.5, dollars(23.47), null).engage).toBe(dollars(176.03));
  });

  it("refuse des heures négatives", () => {
    expect(() => calculerSalaire(-1, dollars(30), null)).toThrow();
  });
});

describe("R3 : montant admissible sans plafond à 100 %", () => {
  it("1 000 $ à 120 % donnent 1 200 $ admissibles", () => {
    expect(calculerMontantAdmissible(dollars(1000), 1.2)).toBe(dollars(1200));
  });

  it("1 000 $ à 50 % donnent 500 $", () => {
    expect(calculerMontantAdmissible(dollars(1000), 0.5)).toBe(dollars(500));
  });

  it("un poste hors entente (0 %) ne donne rien", () => {
    expect(calculerMontantAdmissible(dollars(1000), 0)).toBe(0);
  });

  it("refuse un taux négatif", () => {
    expect(() => calculerMontantAdmissible(dollars(1000), -0.1)).toThrow();
  });
});

describe("R4 : poste de salaire selon la taille de l'entreprise", () => {
  const moinsDe100 = { id: 1, roleSalaire: "moins_de_100" as const };
  const centEtPlus = { id: 2, roleSalaire: "100_et_plus" as const };
  const generique = { id: 3, roleSalaire: "generique" as const };
  const honoraires = { id: 4, roleSalaire: null };

  it("une entreprise de moins de 100 employés va au poste « moins de 100 »", () => {
    expect(choisirPosteSalaire(true, [honoraires, centEtPlus, moinsDe100])).toBe(moinsDe100);
  });

  it("une entreprise de 100 employés et plus va au poste « 100 et plus »", () => {
    expect(choisirPosteSalaire(false, [moinsDe100, centEtPlus])).toBe(centEtPlus);
  });

  it("sans poste propre à la taille, on prend le poste générique", () => {
    expect(choisirPosteSalaire(true, [honoraires, centEtPlus, generique])).toBe(generique);
  });

  it("sans aucun poste de salaire, rien n'est choisi (le registre sera bloqué)", () => {
    expect(choisirPosteSalaire(true, [honoraires])).toBeNull();
  });
});

describe("R5 : un registre Conforme ne crée ses salaires que si rien ne reste à vérifier", () => {
  const enOrdre: PresenceAVerifier = {
    nomParticipant: "Alex Tremblay",
    heures: 7,
    aVerifier: false,
    tauxHoraire: dollars(28),
    preuveRecueLe: "2026-11-02",
    posteSalaireTrouve: true,
  };

  it("tout est en ordre : aucun point bloquant", () => {
    expect(pointsBloquantsRegistre(false, [enOrdre])).toEqual([]);
  });

  it("une présence cochée à vérifier bloque le registre", () => {
    expect(pointsBloquantsRegistre(false, [{ ...enOrdre, aVerifier: true }])).toEqual([
      "Alex Tremblay : présence à vérifier.",
    ]);
  });

  it("une pièce signalée bloque le registre", () => {
    expect(pointsBloquantsRegistre(true, [enOrdre])).toHaveLength(1);
  });

  it("un participant avec des heures sans taux ni preuve bloque le registre", () => {
    const points = pointsBloquantsRegistre(false, [
      { ...enOrdre, tauxHoraire: null, preuveRecueLe: null },
    ]);
    expect(points).toEqual([
      "Alex Tremblay : taux horaire manquant.",
      "Alex Tremblay : preuve d'emploi non reçue.",
    ]);
  });

  it("un participant absent (0 h) sans taux ne bloque rien", () => {
    expect(
      pointsBloquantsRegistre(false, [{ ...enOrdre, heures: 0, tauxHoraire: null, preuveRecueLe: null }]),
    ).toEqual([]);
  });

  it("une entreprise sans poste de salaire dans l'entente bloque le registre", () => {
    expect(pointsBloquantsRegistre(false, [{ ...enOrdre, posteSalaireTrouve: false }])).toHaveLength(1);
  });

  it("une dépense par présence avec des heures, aucune pour 0 h, une pour 0,5 h", () => {
    const presences = [
      { id: 1, heures: 7 },
      { id: 2, heures: 0 },
      { id: 3, heures: 0.5 },
    ];
    expect(presencesASalarier(presences).map((p) => p.id)).toEqual([1, 3]);
  });
});

describe("R6 : taxes réclamables à 50 %", () => {
  it("une ligne taxable de 1 000 $ HT porte 149,75 $ de taxes", () => {
    expect(calculerTaxes(dollars(1000), true)).toBe(dollars(149.75));
  });

  it("une ligne de 1 000 $ HT sur un poste admissible donne 74,88 $ réclamables", () => {
    expect(
      calculerTaxesReclamables([{ montantHT: dollars(1000), taxable: true, cadre: "adaptation" }]),
    ).toBe(dollars(74.88));
  });

  it("la même ligne sur un poste hors entente ne donne rien", () => {
    expect(
      calculerTaxesReclamables([{ montantHT: dollars(1000), taxable: true, cadre: "hors_entente" }]),
    ).toBe(0);
  });

  it("une facture non taxable ne donne rien", () => {
    expect(
      calculerTaxesReclamables([{ montantHT: dollars(1000), taxable: false, cadre: "diffusion" }]),
    ).toBe(0);
  });
});

describe("R7 : alerte de facture", () => {
  const facture = {
    montantTotalTTC: dollars(1149.75),
    taxable: true,
    lignesHT: [dollars(1000)],
    lienPiece: "https://exemple.onedrive/facture-001.pdf",
  };

  it("lignes de 1 000 $ HT et total imprimé de 1 149,75 $ : aucune alerte", () => {
    expect(alertesFacture(facture)).toEqual([]);
  });

  it("un écart de 5 cents est toléré (arrondi des taxes)", () => {
    expect(alertesFacture({ ...facture, montantTotalTTC: dollars(1149.8) })).toEqual([]);
  });

  it("total imprimé de 1 150,00 $ : alerte pour un écart de 0,25 $", () => {
    expect(alertesFacture({ ...facture, montantTotalTTC: dollars(1150) })).toEqual([
      "Le total imprimé diffère de la somme des lignes taxes incluses de 0,25 $.",
    ]);
  });

  it("une facture sans ligne ou sans pièce est signalée", () => {
    expect(alertesFacture({ ...facture, lignesHT: [], lienPiece: null })).toEqual([
      "Aucune pièce jointe.",
      "Aucune ligne de dépense.",
    ]);
  });
});

describe("R8 : dépense vérifiée", () => {
  it("un salaire est toujours vérifié", () => {
    expect(estDepenseVerifiee({ type: "salaire" })).toBe(true);
  });

  it("la ligne d'une facture Reçue n'est pas vérifiée", () => {
    expect(estDepenseVerifiee({ type: "ligne_facture", statutFacture: "recue" })).toBe(false);
  });

  it("la ligne d'une facture Vérifiée ou Payée est vérifiée", () => {
    expect(estDepenseVerifiee({ type: "ligne_facture", statutFacture: "verifiee" })).toBe(true);
    expect(estDepenseVerifiee({ type: "ligne_facture", statutFacture: "payee" })).toBe(true);
  });
});

describe("R9 : avancement des dépenses et versements", () => {
  const versements = [
    { numero: 1, seuilAvancement: 0, statut: "recu" as const },
    { numero: 2, seuilAvancement: 0.5, statut: "prevu" as const },
    { numero: 3, seuilAvancement: 1, statut: "prevu" as const },
  ];

  it("accordé 100 000 $ et admissible vérifié 52 000 $ : 52 %, seuil du versement 2 atteint", () => {
    const avancement = calculerAvancement([
      { cadre: "adaptation", montantAccorde: dollars(100000), admissibleVerifie: dollars(52000) },
    ]);
    expect(avancement).toBe(0.52);
    expect(versementsAuSeuilAtteint(avancement, versements).map((v) => v.numero)).toEqual([2]);
  });

  it("administration, taxes et hors entente ne comptent pas dans l'avancement", () => {
    expect(
      calculerAvancement([
        { cadre: "diffusion", montantAccorde: dollars(10000), admissibleVerifie: dollars(2500) },
        { cadre: "administration", montantAccorde: dollars(1500), admissibleVerifie: dollars(1500) },
        { cadre: "taxes", montantAccorde: dollars(700), admissibleVerifie: dollars(700) },
        { cadre: "hors_entente", montantAccorde: 0, admissibleVerifie: 0 },
      ]),
    ).toBe(0.25);
  });

  it("à 49 %, aucun versement n'est dû", () => {
    expect(versementsAuSeuilAtteint(0.49, versements)).toEqual([]);
  });

  it("un versement déjà passé à Seuil atteint n'est pas rendu une deuxième fois", () => {
    const dejaSignale = [{ numero: 2, seuilAvancement: 0.5, statut: "seuil_atteint" as const }];
    expect(versementsAuSeuilAtteint(0.6, dejaSignale)).toEqual([]);
  });

  it("une entente sans montant accordé n'a pas d'avancement", () => {
    expect(calculerAvancement([])).toBeNull();
  });
});

describe("R10 : solde d'un poste", () => {
  it("accordé 10 000 $ et admissible 10 500 $ : −5 %", () => {
    expect(calculerSoldePoste(dollars(10000), dollars(10500))).toEqual({
      solde: dollars(-500),
      pourcentageRestant: -0.05,
    });
  });

  it("accordé 10 000 $ et admissible 2 500 $ : 75 % restant", () => {
    expect(calculerSoldePoste(dollars(10000), dollars(2500)).pourcentageRestant).toBe(0.75);
  });
});
