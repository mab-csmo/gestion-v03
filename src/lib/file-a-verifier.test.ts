/**
 * Tests de la préparation des salaires d'un registre (passage à Conforme).
 */

import { describe, expect, it } from "vitest";
import { numeroRegistre, preparerSalaires, type PresenceDuRegistre } from "./file-a-verifier";

const postes = [
  { id: 2, roleSalaire: "moins_de_100" as const, tauxUnitaireMax: 35 },
  { id: 3, roleSalaire: "100_et_plus" as const, tauxUnitaireMax: 35 },
  { id: 1, roleSalaire: null, tauxUnitaireMax: null },
];

const presence = (modif: Partial<PresenceDuRegistre>): PresenceDuRegistre => ({
  presenceId: 1,
  nomParticipant: "Camille Fictif",
  heures: 35,
  aVerifier: false,
  tauxHoraire: 28.5,
  preuveRecueLe: "2026-09-10",
  moinsDe100Employes: true,
  dejaSalariee: false,
  ...modif,
});

const registre = { id: 2, pieceAVerifier: false, dateFin: "2026-11-06" };

describe("Passage d'un registre à Conforme", () => {
  it("crée une dépense par présence avec des heures, sur le poste de la taille de l'entreprise", () => {
    const resultat = preparerSalaires(
      registre,
      [
        presence({ presenceId: 5 }),
        presence({ presenceId: 7, nomParticipant: "Sacha Démo", moinsDe100Employes: false, tauxHoraire: 33 }),
        presence({ presenceId: 8, heures: 0, tauxHoraire: null, preuveRecueLe: null }), // absent
      ],
      postes,
    );
    expect(resultat).toEqual({
      possible: true,
      depenses: [
        {
          presenceId: 5,
          posteId: 2,
          heures: 35,
          tauxHoraire: 28.5,
          tauxUnitaireMax: 35,
          dateDepense: "2026-11-06",
          description: "Camille Fictif, REG-00002",
        },
        {
          presenceId: 7,
          posteId: 3,
          heures: 35,
          tauxHoraire: 33,
          tauxUnitaireMax: 35,
          dateDepense: "2026-11-06",
          description: "Sacha Démo, REG-00002",
        },
      ],
    });
  });

  it("ne crée rien tant qu'une présence est à vérifier, et dit pourquoi", () => {
    expect(preparerSalaires(registre, [presence({ aVerifier: true })], postes)).toEqual({
      possible: false,
      bloquants: ["Camille Fictif : présence à vérifier."],
    });
  });

  it("ne crée rien si l'entente n'a aucun poste de salaire pour l'entreprise", () => {
    const resultat = preparerSalaires(registre, [presence({})], [postes[2]]);
    expect(resultat.possible).toBe(false);
  });

  it("ne crée pas une deuxième dépense pour une présence déjà salariée", () => {
    const resultat = preparerSalaires(registre, [presence({ dejaSalariee: true })], postes);
    expect(resultat).toEqual({ possible: true, depenses: [] });
  });

  it("numérote les registres sur cinq chiffres", () => {
    expect(numeroRegistre(7)).toBe("REG-00007");
  });
});
