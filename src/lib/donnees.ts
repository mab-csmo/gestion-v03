/**
 * Lectures dans la base pour les écrans.
 *
 * Chaque fonction lit des faits bruts ; les calculs se font ensuite dans
 * tableau-de-bord.ts avec les règles de regles.ts.
 * PostgreSQL renvoie les montants numeric sous forme de texte : on les
 * convertit en nombres avec « ::float8 ».
 */

import { connection } from "next/server";
import type postgres from "postgres";
import { sql } from "./db";
import type { PosteDeSalaire, PresenceDuRegistre } from "./file-a-verifier";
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

// ---------------------------------------------------------------------------
// File « À vérifier »
// ---------------------------------------------------------------------------

/** Une connexion ou une transaction : les mêmes lectures servent à l'écran et aux actions. */
type Requeteur = postgres.Sql | postgres.TransactionSql;

export interface FactureAVerifier {
  id: number;
  ententeId: number;
  entente: string;
  fournisseur: string;
  numero: string;
  dateFacture: string;
  taxable: boolean;
  montantTotalTTC: number;
  lienPiece: string | null;
  statut: string;
  lignesHT: number[];
}

export async function lireFacture(db: Requeteur, id: number, verrouiller = false): Promise<FactureAVerifier | null> {
  const verrou = verrouiller ? db`for update of f` : db``;
  const [facture] = await db<FactureAVerifier[]>`
    select f.id::int as "id", e.id::int as "ententeId", e.nom_court as "entente", o.nom as "fournisseur",
           f.numero, f.date_facture::text as "dateFacture", f.taxable,
           f.montant_total_ttc::float8 as "montantTotalTTC", f.lien_piece as "lienPiece", f.statut,
           coalesce((select array_agg(d.montant_ht::float8 order by d.id) from depenses d where d.facture_id = f.id),
                    '{}') as "lignesHT"
    from factures f
    join ententes e on e.id = f.entente_id
    join organisations o on o.id = f.fournisseur_id
    where f.id = ${id}
    ${verrou}
  `;
  return facture ?? null;
}

export interface RegistreAVerifier {
  id: number;
  ententeId: number;
  entente: string;
  dateDebut: string;
  dateFin: string;
  statut: string;
  pieceAVerifier: boolean;
  lienPiece: string | null;
  presences: PresenceDuRegistre[];
  postes: PosteDeSalaire[];
}

export async function lireRegistre(db: Requeteur, id: number, verrouiller = false): Promise<RegistreAVerifier | null> {
  const verrou = verrouiller ? db`for update of r` : db``;
  const [registre] = await db<Omit<RegistreAVerifier, "presences" | "postes">[]>`
    select r.id::int as "id", e.id::int as "ententeId", e.nom_court as "entente",
           r.date_debut::text as "dateDebut", r.date_fin::text as "dateFin", r.statut,
           r.piece_a_verifier as "pieceAVerifier", r.lien_piece as "lienPiece"
    from registres r join ententes e on e.id = r.entente_id
    where r.id = ${id}
    ${verrou}
  `;
  if (!registre) return null;

  const presences = await db<RegistreAVerifier["presences"]>`
    select p.id::int as "presenceId", pa.prenom || ' ' || pa.nom as "nomParticipant",
           p.heures::float8 as "heures", p.a_verifier as "aVerifier",
           pa.taux_horaire::float8 as "tauxHoraire", pa.preuve_recue_le::text as "preuveRecueLe",
           o.moins_de_100_employes as "moinsDe100Employes",
           exists (select 1 from depenses d where d.presence_id = p.id) as "dejaSalariee"
    from presences p
    join participants pa on pa.id = p.participant_id
    join entreprises_participantes ep on ep.id = pa.entreprise_participante_id
    join organisations o on o.id = ep.organisation_id
    where p.registre_id = ${id}
    order by pa.nom, pa.prenom
  `;
  const postes = await db<RegistreAVerifier["postes"]>`
    select id::int as "id", role_salaire as "roleSalaire", taux_unitaire_max::float8 as "tauxUnitaireMax"
    from postes_budgetaires
    where entente_id = ${registre.ententeId} and role_salaire is not null
  `;
  return { ...registre, presences: [...presences], postes: [...postes] };
}

export async function lireFileAVerifier(): Promise<{ factures: FactureAVerifier[]; registres: RegistreAVerifier[] }> {
  await connection();
  const db = sql();
  const idsFactures = await db<{ id: number }[]>`
    select id::int as "id" from factures where statut = 'recue' order by date_facture, id
  `;
  const idsRegistres = await db<{ id: number }[]>`
    select id::int as "id" from registres where statut <> 'conforme' order by date_fin, id
  `;
  const factures = await Promise.all(idsFactures.map((f) => lireFacture(db, f.id)));
  const registres = await Promise.all(idsRegistres.map((r) => lireRegistre(db, r.id)));
  return {
    factures: factures.filter((f) => f !== null),
    registres: registres.filter((r) => r !== null),
  };
}

// ---------------------------------------------------------------------------
// Listes pour les formulaires de saisie
// ---------------------------------------------------------------------------

export interface Choix {
  id: number;
  nom: string;
}

export interface PosteChoix extends Choix {
  ententeId: number;
  cadre: string;
}

export interface OptionsSaisie {
  ententes: Choix[];
  fournisseurs: Choix[];
  postes: PosteChoix[];
}

export async function lireOptionsSaisie(): Promise<OptionsSaisie> {
  await connection();
  const db = sql();
  const [ententes, fournisseurs, postes] = await Promise.all([
    db<Choix[]>`select id::int as "id", nom_court as "nom" from ententes where statut <> 'ferme' order by nom_court`,
    db<Choix[]>`select id::int as "id", nom from organisations where type_organisation = 'fournisseur' order by nom`,
    db<PosteChoix[]>`
      select id::int as "id", nom, entente_id::int as "ententeId", cadre
      from postes_budgetaires
      where role_salaire is null and cadre not in ('taxes', 'administration')
      order by entente_id, nom
    `,
  ]);
  return { ententes: [...ententes], fournisseurs: [...fournisseurs], postes: [...postes] };
}

export interface PresenceASaisir {
  id: number;
  nomParticipant: string;
  entreprise: string;
  heures: number;
  aVerifier: boolean;
  note: string | null;
}

export interface RegistreASaisir {
  id: number;
  entente: string;
  formateur: string | null;
  dateDebut: string;
  dateFin: string;
  statut: string;
  pieceAVerifier: boolean;
  lienPiece: string | null;
  presences: PresenceASaisir[];
}

export async function lireRegistreASaisir(id: number): Promise<RegistreASaisir | null> {
  await connection();
  const db = sql();
  const [registre] = await db<Omit<RegistreASaisir, "presences">[]>`
    select r.id::int as "id", e.nom_court as "entente", o.nom as "formateur",
           r.date_debut::text as "dateDebut", r.date_fin::text as "dateFin", r.statut,
           r.piece_a_verifier as "pieceAVerifier", r.lien_piece as "lienPiece"
    from registres r
    join ententes e on e.id = r.entente_id
    left join organisations o on o.id = r.formateur_id
    where r.id = ${id}
  `;
  if (!registre) return null;
  const presences = await db<PresenceASaisir[]>`
    select p.id::int as "id", pa.prenom || ' ' || pa.nom as "nomParticipant", o.nom as "entreprise",
           p.heures::float8 as "heures", p.a_verifier as "aVerifier", p.note
    from presences p
    join participants pa on pa.id = p.participant_id
    join entreprises_participantes ep on ep.id = pa.entreprise_participante_id
    join organisations o on o.id = ep.organisation_id
    where p.registre_id = ${id}
    order by o.nom, pa.nom, pa.prenom
  `;
  return { ...registre, presences: [...presences] };
}
