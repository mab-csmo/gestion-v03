/**
 * Libellés en français naturel pour les codes techniques de la base.
 * La base stocke « en_cours » ; l'écran affiche « En cours ».
 */

import type { Cadre, StatutVersement } from "./regles";

export const LIBELLES_CADRE: Record<Cadre, string> = {
  adaptation: "Adaptation",
  diffusion: "Diffusion",
  administration: "Administration du projet",
  taxes: "Taxes",
  hors_entente: "Hors entente",
};

export const LIBELLES_STATUT_ENTENTE: Record<string, string> = {
  en_cours: "En cours",
  en_cloture: "En clôture",
  rapport_depose: "Rapport déposé",
  ferme: "Fermé",
};

export const LIBELLES_TYPE_VERSEMENT: Record<string, string> = {
  avance: "Avance",
  intermediaire: "Intermédiaire",
  final: "Final",
};

export const LIBELLES_STATUT_VERSEMENT: Record<StatutVersement, string> = {
  prevu: "Prévu",
  seuil_atteint: "Seuil atteint",
  rapport_en_preparation: "Rapport en préparation",
  rapport_depose: "Rapport déposé",
  recu: "Reçu",
};

const formatPourcentage = new Intl.NumberFormat("fr-CA", {
  style: "percent",
  maximumFractionDigits: 1,
});

/** formaterPourcentage(0.5225) donne « 52,3 % ». */
export function formaterPourcentage(fraction: number | null): string {
  return fraction === null ? "s. o." : formatPourcentage.format(fraction);
}

const formatDate = new Intl.DateTimeFormat("fr-CA", { dateStyle: "long", timeZone: "UTC" });

/** formaterDate("2026-09-01") donne « 1 septembre 2026 ». */
export function formaterDate(iso: string): string {
  return formatDate.format(new Date(`${iso}T00:00:00Z`));
}
