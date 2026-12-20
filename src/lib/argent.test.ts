import { describe, expect, it } from "vitest";
import { lireHeures, lireMontant } from "./argent";

describe("Lecture des montants tapés dans un formulaire", () => {
  it("accepte la virgule, les espaces et le signe $", () => {
    expect(lireMontant("1 149,75")).toBe(1149.75);
    expect(lireMontant("1149.75")).toBe(1149.75);
    expect(lireMontant("1 149,75 $")).toBe(1149.75);
    expect(lireMontant("3000")).toBe(3000);
  });

  it("refuse ce qui n'est pas un montant", () => {
    expect(lireMontant("")).toBeNull();
    expect(lireMontant("abc")).toBeNull();
    expect(lireMontant("12,345")).toBeNull(); // trois décimales
    expect(lireMontant(null)).toBeNull();
  });
});

describe("Lecture des heures", () => {
  it("accepte 7,5 et 7.5 ; une case vide donne null", () => {
    expect(lireHeures("7,5")).toBe(7.5);
    expect(lireHeures("7.5")).toBe(7.5);
    expect(lireHeures("0")).toBe(0);
    expect(lireHeures("")).toBeNull();
  });

  it("refuse les heures négatives ou le texte", () => {
    expect(lireHeures("-1")).toBeNull();
    expect(lireHeures("sept")).toBeNull();
  });
});
