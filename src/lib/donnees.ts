/**
 * Lectures dans la base pour les écrans.
 *
 * Chaque fonction lit des faits bruts ; les calculs se font ensuite dans
 * tableau-de-bord.ts avec les règles de regles.ts.
 * PostgreSQL renvoie les montants numeric sous forme de texte : on les
 * convertit en nombres avec « ::float8 ».
 */

import { connection } from "next/server";
import { sql } from "./db";
import type { DepenseLue, PosteLu, VersementLu } from "./tableau-de-bord";

export interface EntenteResume {
  id: number;
  nomCourt: string;
  numeroDossier: string;
  programme: string;
  statut: string;
  dateDebut: string;
  dateFin: string;
}

export async function listerEntentes(): Promise<EntenteResume[]> {
  await connection(); // lit la base à chaque visite, jamais une copie figée au moment de la construction
  return sql()<EntenteResume[]>`
    select id::int as "id", nom_court as "nomCourt", numero_dossier as "numeroDossier",
           programme, statut, date_debut::text as "dateDebut", date_fin::text as "dateFin"
    from ententes
    order by nom_court
  `;
}

export interface DonneesEntente {
  entente: EntenteResume;
  postes: PosteLu[];
  depenses: DepenseLue[];
  versements: VersementLu[];
}

export async function lireEntente(id: number): Promise<DonneesEntente | null> {
  await connection();
  const db = sql();

  const [entente] = await db<EntenteResume[]>`
    select id::int as "id", nom_court as "nomCourt", numero_dossier as "numeroDossier",
           programme, statut, date_debut::text as "dateDebut", date_fin::text as "dateFin"
    from ententes where id = ${id}
  `;
  if (!entente) return null;

  const [postes, depenses, versements] = await Promise.all([
    db<PosteLu[]>`
      select id::int as "id", nom, cadre,
             taux_remboursement::float8 as "tauxRemboursement",
             montant_accorde::float8 as "montantAccorde"
      from postes_budgetaires where entente_id = ${id}
    `,
    db<DepenseLue[]>`
      select d.type, d.poste_id::int as "posteId",
             d.montant_ht::float8 as "montantHT", f.taxable as "factureTaxable", f.statut as "statutFacture",
             d.heures::float8 as "heures", d.taux_horaire::float8 as "tauxHoraire",
             d.taux_unitaire_max::float8 as "tauxUnitaireMax"
      from depenses d left join factures f on f.id = d.facture_id
      where d.entente_id = ${id}
    `,
    db<VersementLu[]>`
      select numero::int as "numero", type, montant_prevu::float8 as "montantPrevu",
             seuil_avancement::float8 as "seuilAvancement", statut
      from versements where entente_id = ${id}
    `,
  ]);

  return { entente, postes: [...postes], depenses: [...depenses], versements: [...versements] };
}
