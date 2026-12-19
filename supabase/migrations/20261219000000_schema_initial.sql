-- =============================================================================
-- Schéma initial du prototype de gestion des projets CPMT
-- =============================================================================
--
-- Comment l'utiliser : dans Supabase, ouvrir « SQL Editor », coller tout ce
-- fichier et cliquer sur « Run ». Le script crée les dix tables ; il ne
-- contient aucune donnée.
--
-- Comment le lire :
--   - « references » crée un lien vers une autre table (comme un champ lié
--     dans Airtable). La base refuse un lien vers un enregistrement inexistant.
--   - « check » est une règle que chaque ligne doit respecter, sinon la base
--     refuse l'enregistrement.
--   - « unique » interdit les doublons.
--   - Les montants sont en numeric(12,2) : des dollars avec exactement deux
--     décimales, sans erreur d'arrondi.
--   - Les taux sont des fractions : 1.20 pour 120 %, 0.50 pour 50 %.
--
-- Aucun calcul n'est stocké ici (engagé, admissible, solde, avancement) :
-- l'application les recalcule à chaque affichage avec src/lib/regles.ts.
-- Exception voulue : les dépenses de salaire figent les heures, le taux
-- horaire et le plafond au moment où le registre passe à Conforme.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- Organisations : entreprises, fournisseurs et partenaires
-- -----------------------------------------------------------------------------
create table organisations (
  id                     bigint generated always as identity primary key,
  nom                    text not null unique,
  type_organisation      text not null
                           check (type_organisation in ('entreprise', 'fournisseur', 'partenaire')),
  neq                    text,
  moins_de_100_employes  boolean not null default false,
  courriel_responsable   text,
  cree_le                timestamptz not null default now()
);
comment on table organisations is 'Entreprises, fournisseurs et partenaires (fusion des tables Organisations et Fournisseurs d''Airtable).';
comment on column organisations.moins_de_100_employes is 'Sert à choisir le poste de salaire (règle R4).';


-- -----------------------------------------------------------------------------
-- Ententes : une entente de subvention avec la CPMT
-- -----------------------------------------------------------------------------
create table ententes (
  id               bigint generated always as identity primary key,
  nom_court        text not null unique,
  numero_dossier   text not null unique,
  programme        text not null
                     check (programme in ('FDRCMO', 'Impulsion-Compétences', 'Productivité-Compétences',
                                          'COUD', 'Évolution-Compétences')),
  date_debut       date not null,
  date_fin         date not null,
  statut           text not null default 'en_cours'
                     check (statut in ('en_cours', 'en_cloture', 'rapport_depose', 'ferme')),
  cree_le          timestamptz not null default now(),
  check (date_fin >= date_debut)
);
comment on column ententes.numero_dossier is 'Numéro de dossier CPMT, par exemple 6888-27555.';


-- -----------------------------------------------------------------------------
-- Postes budgétaires : les lignes du budget d'une entente
-- -----------------------------------------------------------------------------
create table postes_budgetaires (
  id                    bigint generated always as identity primary key,
  entente_id            bigint not null references ententes on delete cascade,
  nom                   text not null,
  cadre                 text not null
                          check (cadre in ('adaptation', 'diffusion', 'administration', 'taxes', 'hors_entente')),
  type_poste            text,
  role_salaire          text
                          check (role_salaire in ('moins_de_100', '100_et_plus', 'generique')),
  taux_remboursement    numeric(6,4) not null check (taux_remboursement >= 0),  -- aucun plafond à 100 %
  montant_accorde       numeric(12,2) not null default 0 check (montant_accorde >= 0),
  taux_unitaire_max     numeric(10,2) check (taux_unitaire_max >= 0),
  cree_le               timestamptz not null default now(),
  unique (entente_id, nom),
  -- Permet aux autres tables d'exiger « un poste de la même entente » (voir depenses).
  unique (id, entente_id)
);
comment on column postes_budgetaires.role_salaire is 'Repère pour trouver le poste de salaire selon la taille de l''entreprise (règle R4). Vide pour les autres postes.';
comment on column postes_budgetaires.montant_accorde is 'Part accordée par la CPMT pour ce poste.';
comment on column postes_budgetaires.taux_unitaire_max is 'Plafond par unité, par exemple le taux horaire maximal des salaires (règle R1). Vide si aucun.';


-- -----------------------------------------------------------------------------
-- Entreprises participantes : une entreprise dans une entente
-- -----------------------------------------------------------------------------
create table entreprises_participantes (
  id                   bigint generated always as identity primary key,
  entente_id           bigint not null references ententes on delete cascade,
  organisation_id      bigint not null references organisations,
  statut               text not null default 'engagee'
                         check (statut in ('engagee', 'active', 'retiree')),
  participants_prevus  integer not null default 0 check (participants_prevus >= 0),
  cree_le              timestamptz not null default now(),
  unique (entente_id, organisation_id),
  unique (id, entente_id)
);


-- -----------------------------------------------------------------------------
-- Participants : une personne d'une entreprise participante
-- -----------------------------------------------------------------------------
create table participants (
  id                          bigint generated always as identity primary key,
  entente_id                  bigint not null,
  entreprise_participante_id  bigint not null,
  prenom                      text not null,
  nom                         text not null,
  taux_horaire                numeric(8,2) check (taux_horaire >= 0),
  preuve_recue_le             date,
  statut                      text not null default 'inscrit'
                                check (statut in ('inscrit', 'actif', 'abandon', 'termine')),
  cree_le                     timestamptz not null default now(),
  -- Le participant appartient à une entreprise de la même entente.
  foreign key (entreprise_participante_id, entente_id)
    references entreprises_participantes (id, entente_id) on delete cascade,
  unique (id, entente_id)
);
comment on column participants.taux_horaire is 'Taux horaire de base attesté par l''employeur. Vide tant que la preuve n''est pas reçue.';
comment on column participants.preuve_recue_le is 'Date de réception de l''attestation. La pièce elle-même n''est jamais gardée ici (Loi 25).';


-- -----------------------------------------------------------------------------
-- Registres de présence
-- -----------------------------------------------------------------------------
create table registres (
  id                bigint generated always as identity primary key,
  entente_id        bigint not null references ententes on delete cascade,
  formateur_id      bigint references organisations,
  date_debut        date not null,
  date_fin          date not null,
  statut            text not null default 'recu'
                      check (statut in ('recu', 'saisi', 'conforme')),
  piece_a_verifier  boolean not null default false,
  lien_piece        text,
  cree_le           timestamptz not null default now(),
  check (date_fin >= date_debut),
  unique (id, entente_id)
);
comment on column registres.id is 'Affiché REG-00001 à l''écran.';


-- -----------------------------------------------------------------------------
-- Présences : les heures d'un participant dans un registre
-- -----------------------------------------------------------------------------
create table presences (
  id              bigint generated always as identity primary key,
  entente_id      bigint not null,
  registre_id     bigint not null,
  participant_id  bigint not null,
  heures          numeric(6,2) not null default 0 check (heures >= 0),
  a_verifier      boolean not null default false,
  note            text,
  cree_le         timestamptz not null default now(),
  unique (registre_id, participant_id),
  -- Le registre et le participant sont de la même entente que la présence.
  foreign key (registre_id, entente_id) references registres (id, entente_id) on delete cascade,
  foreign key (participant_id, entente_id) references participants (id, entente_id),
  unique (id, entente_id)
);
comment on column presences.heures is '0 compte comme une absence et ne crée aucune dépense.';


-- -----------------------------------------------------------------------------
-- Factures des fournisseurs
-- -----------------------------------------------------------------------------
create table factures (
  id                 bigint generated always as identity primary key,
  entente_id         bigint not null references ententes on delete cascade,
  fournisseur_id     bigint not null references organisations,
  numero             text not null,
  date_facture       date not null,
  taxable            boolean not null default true,
  montant_total_ttc  numeric(12,2) not null check (montant_total_ttc >= 0),
  lien_piece         text,
  statut             text not null default 'recue'
                       check (statut in ('recue', 'verifiee', 'payee')),
  cree_le            timestamptz not null default now(),
  unique (fournisseur_id, numero),
  unique (id, entente_id)
);
comment on column factures.montant_total_ttc is 'Total imprimé sur la facture, taxes incluses (comparé aux lignes par la règle R7).';


-- -----------------------------------------------------------------------------
-- Dépenses : le grand livre, une ligne par dépense
-- -----------------------------------------------------------------------------
create table depenses (
  id                 bigint generated always as identity primary key,
  entente_id         bigint not null,
  poste_id           bigint not null,
  type               text not null check (type in ('ligne_facture', 'salaire')),
  date_depense       date not null,
  description        text,

  -- Ligne de facture
  facture_id         bigint,
  montant_ht         numeric(12,2),

  -- Salaire : valeurs figées au passage du registre à Conforme
  presence_id        bigint unique,
  heures             numeric(6,2) check (heures > 0),
  taux_horaire       numeric(8,2) check (taux_horaire >= 0),
  taux_unitaire_max  numeric(10,2) check (taux_unitaire_max >= 0),

  cree_le            timestamptz not null default now(),

  -- Le poste, la facture et la présence sont de la même entente que la dépense.
  -- C'est le contrôle « poste d'une autre entente » de l'automatisation 9.
  foreign key (poste_id, entente_id) references postes_budgetaires (id, entente_id),
  foreign key (facture_id, entente_id) references factures (id, entente_id) on delete cascade,
  foreign key (presence_id, entente_id) references presences (id, entente_id),

  -- Chaque type a ses champs obligatoires, et seulement ceux-là.
  check (
    (type = 'ligne_facture'
       and facture_id is not null and montant_ht is not null
       and presence_id is null and heures is null and taux_horaire is null and taux_unitaire_max is null)
    or
    (type = 'salaire'
       and presence_id is not null and heures is not null and taux_horaire is not null
       and facture_id is null and montant_ht is null)
  )
);
comment on table depenses is 'Grand livre : une ligne par dépense, ligne de facture ou salaire, toujours liée à un poste.';
comment on column depenses.id is 'Affiché DEP-00001 à l''écran.';
comment on column depenses.date_depense is 'Date de la facture, ou date de fin du registre pour un salaire.';


-- -----------------------------------------------------------------------------
-- Versements de la CPMT : avance, intermédiaire, final
-- -----------------------------------------------------------------------------
create table versements (
  id                bigint generated always as identity primary key,
  entente_id        bigint not null references ententes on delete cascade,
  numero            smallint not null check (numero in (1, 2, 3)),
  type              text not null check (type in ('avance', 'intermediaire', 'final')),
  montant_prevu     numeric(12,2) not null check (montant_prevu >= 0),
  seuil_avancement  numeric(4,2) not null check (seuil_avancement between 0 and 1),
  statut            text not null default 'prevu'
                      check (statut in ('prevu', 'seuil_atteint', 'rapport_en_preparation',
                                        'rapport_depose', 'recu')),
  cree_le           timestamptz not null default now(),
  unique (entente_id, numero)
);
comment on column versements.montant_prevu is 'Montant prévu à l''annexe III de l''entente, saisi tel quel.';
comment on column versements.seuil_avancement is 'Avancement des dépenses qui rend le versement dû : 0, 0.50 ou 1.00 (règle R9).';


-- -----------------------------------------------------------------------------
-- Index pour accélérer les recherches par lien
-- -----------------------------------------------------------------------------
create index on postes_budgetaires (entente_id);
create index on entreprises_participantes (organisation_id);
create index on participants (entreprise_participante_id);
create index on registres (entente_id);
create index on presences (participant_id);
create index on factures (entente_id);
create index on depenses (entente_id);
create index on depenses (poste_id);
create index on depenses (facture_id);


-- -----------------------------------------------------------------------------
-- Sécurité : Row Level Security
-- -----------------------------------------------------------------------------
-- Activée sur toutes les tables, sans aucune règle d'accès : personne ne peut
-- lire ni écrire avec la clé publique de Supabase. L'application passe par la
-- clé serveur, qui n'est jamais envoyée au navigateur. Des règles plus fines
-- (par exemple, une entreprise ne voit que ses participants) viendront avec
-- les portails.
alter table organisations             enable row level security;
alter table ententes                  enable row level security;
alter table postes_budgetaires        enable row level security;
alter table entreprises_participantes enable row level security;
alter table participants              enable row level security;
alter table registres                 enable row level security;
alter table presences                 enable row level security;
alter table factures                  enable row level security;
alter table depenses                  enable row level security;
alter table versements                enable row level security;
