-- =============================================================================
-- Tests des contraintes de la base
-- =============================================================================
-- Vérifie que la base refuse les incohérences d'elle-même. Chaque test essaie
-- une saisie interdite et échoue si la base l'accepte.
--
-- Lancé automatiquement sur GitHub (voir .github/workflows/verification.yml)
-- dans une base vide. Tout se passe dans une transaction annulée à la fin :
-- rien n'est conservé. À ne pas lancer dans la base Supabase du prototype.
-- =============================================================================

\set ON_ERROR_STOP on
\pset tuples_only on
begin;

-- Une procédure d'aide : exécute une commande et vérifie qu'elle est refusée.
create function pg_temp.doit_refuser(nom_du_test text, commande text) returns void
language plpgsql as $$
begin
  begin
    execute commande;
  -- Seul un refus de contrainte compte (classe 23 de PostgreSQL) ; une autre
  -- erreur, par exemple une faute de frappe dans le test, fait échouer le test.
  exception when integrity_constraint_violation then
    raise notice 'OK, refusé comme prévu : %', nom_du_test;
    return;
  end;
  raise exception 'ÉCHEC, la base a accepté : %', nom_du_test;
end;
$$;

-- -----------------------------------------------------------------------------
-- Données minimales : deux ententes fictives
-- -----------------------------------------------------------------------------
insert into organisations (id, nom, type_organisation, moins_de_100_employes) overriding system value values
  (1, 'Fonderie Exemple', 'entreprise', true),
  (2, 'Formation Exemple', 'fournisseur', false);

insert into ententes (id, nom_court, numero_dossier, programme, date_debut, date_fin) overriding system value values
  (1, 'Entente A', '0000-00001', 'FDRCMO', '2026-09-01', '2027-08-31'),
  (2, 'Entente B', '0000-00002', 'COUD', '2026-09-01', '2027-08-31');

insert into postes_budgetaires (id, entente_id, nom, cadre, taux_remboursement, montant_accorde) overriding system value values
  (1, 1, 'Honoraires', 'adaptation', 1.20, 10000),
  (2, 2, 'Honoraires', 'adaptation', 0.50, 5000);

insert into entreprises_participantes (id, entente_id, organisation_id) overriding system value values
  (1, 1, 1);

insert into participants (id, entente_id, entreprise_participante_id, prenom, nom) overriding system value values
  (1, 1, 1, 'Alex', 'Exemple');

insert into registres (id, entente_id, date_debut, date_fin) overriding system value values
  (1, 1, '2026-10-01', '2026-10-05'),
  (2, 2, '2026-10-01', '2026-10-05');

insert into presences (id, entente_id, registre_id, participant_id, heures) overriding system value values
  (1, 1, 1, 1, 7);

insert into factures (id, entente_id, fournisseur_id, numero, date_facture, montant_total_ttc) overriding system value values
  (1, 1, 2, 'F-001', '2026-10-10', 1149.75);

-- Les numéros automatiques reprennent après ceux saisis ci-dessus.
select setval(pg_get_serial_sequence(t, 'id'), 1000)
  from unnest(array['organisations', 'ententes', 'postes_budgetaires', 'entreprises_participantes',
                    'participants', 'registres', 'presences', 'factures']) as t;

-- Saisies valides : elles doivent passer.
insert into depenses (entente_id, poste_id, type, date_depense, facture_id, montant_ht)
  values (1, 1, 'ligne_facture', '2026-10-10', 1, 1000);
insert into depenses (entente_id, poste_id, type, date_depense, presence_id, heures, taux_horaire, taux_unitaire_max)
  values (1, 1, 'salaire', '2026-10-05', 1, 7, 28, 35);
insert into postes_budgetaires (entente_id, nom, cadre, taux_remboursement)
  values (1, 'Poste à 150 %', 'adaptation', 1.50);

-- -----------------------------------------------------------------------------
-- Refus attendus
-- -----------------------------------------------------------------------------
select pg_temp.doit_refuser('ligne de facture sur le poste d''une autre entente',
  $$insert into depenses (entente_id, poste_id, type, date_depense, facture_id, montant_ht)
    values (1, 2, 'ligne_facture', '2026-10-10', 1, 100)$$);

select pg_temp.doit_refuser('dépense rattachée à la facture d''une autre entente',
  $$insert into depenses (entente_id, poste_id, type, date_depense, facture_id, montant_ht)
    values (2, 2, 'ligne_facture', '2026-10-10', 1, 100)$$);

select pg_temp.doit_refuser('ligne de facture sans montant',
  $$insert into depenses (entente_id, poste_id, type, date_depense, facture_id)
    values (1, 1, 'ligne_facture', '2026-10-10', 1)$$);

select pg_temp.doit_refuser('salaire sans taux horaire',
  $$insert into depenses (entente_id, poste_id, type, date_depense, presence_id, heures)
    values (1, 1, 'salaire', '2026-10-05', 1, 7)$$);

select pg_temp.doit_refuser('deux dépenses de salaire pour la même présence',
  $$insert into depenses (entente_id, poste_id, type, date_depense, presence_id, heures, taux_horaire)
    values (1, 1, 'salaire', '2026-10-05', 1, 7, 28)$$);

select pg_temp.doit_refuser('présence d''un participant dans le registre d''une autre entente',
  $$insert into presences (entente_id, registre_id, participant_id, heures) values (2, 2, 1, 3)$$);

select pg_temp.doit_refuser('deux présences du même participant dans le même registre',
  $$insert into presences (entente_id, registre_id, participant_id, heures) values (1, 1, 1, 3)$$);

select pg_temp.doit_refuser('heures négatives',
  $$update presences set heures = -1 where id = 1$$);

select pg_temp.doit_refuser('taux de remboursement négatif',
  $$insert into postes_budgetaires (entente_id, nom, cadre, taux_remboursement)
    values (1, 'Poste négatif', 'adaptation', -0.10)$$);

select pg_temp.doit_refuser('cadre budgétaire inconnu',
  $$insert into postes_budgetaires (entente_id, nom, cadre, taux_remboursement)
    values (1, 'Poste inconnu', 'divers', 1)$$);

select pg_temp.doit_refuser('deux factures du même numéro chez le même fournisseur',
  $$insert into factures (entente_id, fournisseur_id, numero, date_facture, montant_total_ttc)
    values (1, 2, 'F-001', '2026-10-11', 10)$$);

select pg_temp.doit_refuser('entente qui finit avant de commencer',
  $$insert into ententes (nom_court, numero_dossier, programme, date_debut, date_fin)
    values ('Entente C', '0000-00003', 'COUD', '2027-01-01', '2026-01-01')$$);

select pg_temp.doit_refuser('même entreprise deux fois dans une entente',
  $$insert into entreprises_participantes (entente_id, organisation_id) values (1, 1)$$);

select pg_temp.doit_refuser('quatrième versement',
  $$insert into versements (entente_id, numero, type, montant_prevu, seuil_avancement)
    values (1, 4, 'final', 100, 1)$$);

\echo 'Tous les tests de contraintes ont réussi.'
rollback;
