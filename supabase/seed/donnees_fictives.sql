-- =============================================================================
-- Données fictives du prototype
-- =============================================================================
-- Toutes les organisations, personnes et ententes ci-dessous sont inventées
-- (Loi 25). À exécuter une seule fois dans Supabase (SQL Editor), après le
-- script de migration, dans une base encore vide.
--
-- Deux ententes, choisies pour faire jouer toutes les règles :
--   1. « Démo Soudage » : salaires plafonnés selon la taille de l'entreprise,
--      une facture vérifiée, une facture avec une alerte, un registre Conforme,
--      un registre bloqué par une présence à vérifier.
--   2. « Démo Maintenance » : un poste remboursé à 120 %, un poste hors
--      entente, un participant sans preuve d'emploi.
-- =============================================================================

begin;

-- -----------------------------------------------------------------------------
-- Organisations
-- -----------------------------------------------------------------------------
insert into organisations (id, nom, type_organisation, neq, moins_de_100_employes, courriel_responsable)
overriding system value values
  (1, 'Fonderie Boréale',          'entreprise',  '1100000001', true,  'responsable@fonderie-boreale.exemple'),
  (2, 'Aciers du Fleuve',          'entreprise',  '1100000002', false, 'rh@aciers-du-fleuve.exemple'),
  (3, 'Usinage Laurentien',        'entreprise',  '1100000003', true,  'direction@usinage-laurentien.exemple'),
  (4, 'Formations Atelier Plus',   'fournisseur', '2200000001', true,  'facturation@atelier-plus.exemple'),
  (5, 'Centre technique Démo',     'fournisseur', '2200000002', false, 'comptes@centre-demo.exemple'),
  (6, 'Évaluations Démo',          'fournisseur', '2200000003', true,  'info@evaluations-demo.exemple');

-- -----------------------------------------------------------------------------
-- Ententes
-- -----------------------------------------------------------------------------
insert into ententes (id, nom_court, numero_dossier, programme, date_debut, date_fin, statut)
overriding system value values
  (1, 'Démo Soudage',     '9999-00001', 'FDRCMO', '2026-09-01', '2027-06-30', 'en_cours'),
  (2, 'Démo Maintenance', '9999-00002', 'COUD',   '2026-10-01', '2027-09-30', 'en_cours');

-- -----------------------------------------------------------------------------
-- Postes budgétaires
-- -----------------------------------------------------------------------------
insert into postes_budgetaires
  (id, entente_id, nom, cadre, type_poste, role_salaire, taux_remboursement, montant_accorde, taux_unitaire_max)
overriding system value values
  -- Démo Soudage : accordé direct de 34 000 $
  (1, 1, 'Honoraires de formation',               'adaptation',     'Honoraires', null,           1.00, 20000.00, null),
  (2, 1, 'Salaires, entreprises de moins de 100', 'adaptation',     'Salaires',   'moins_de_100', 0.50,  5000.00, 35.00),
  (3, 1, 'Salaires, entreprises de 100 et plus',  'adaptation',     'Salaires',   '100_et_plus',  0.50,  5000.00, 35.00),
  (4, 1, 'Matériel pédagogique',                  'diffusion',      'Matériel',   null,           1.00,  4000.00, null),
  (5, 1, 'Frais d''administration',               'administration', null,         null,           1.00,  5100.00, null),
  (6, 1, 'Taxes',                                 'taxes',          null,         null,           1.00,  1800.00, null),
  -- Démo Maintenance : un poste à 120 % et un poste hors entente
  (7, 2, 'Honoraires des formateurs',             'adaptation',     'Honoraires', null,           1.20, 18000.00, null),
  (8, 2, 'Salaires des participants',             'adaptation',     'Salaires',   'generique',    0.50,  6000.00, 32.00),
  (9, 2, 'Tests psychométriques',                 'hors_entente',   'Évaluation', null,           0.00,     0.00, null),
  (10, 2, 'Taxes',                                'taxes',          null,         null,           1.00,  1350.00, null);

-- -----------------------------------------------------------------------------
-- Entreprises participantes
-- -----------------------------------------------------------------------------
insert into entreprises_participantes (id, entente_id, organisation_id, statut, participants_prevus)
overriding system value values
  (1, 1, 1, 'active', 2),   -- Fonderie Boréale dans Démo Soudage
  (2, 1, 2, 'active', 2),   -- Aciers du Fleuve dans Démo Soudage
  (3, 2, 2, 'active', 1),   -- Aciers du Fleuve dans Démo Maintenance
  (4, 2, 3, 'active', 2);   -- Usinage Laurentien dans Démo Maintenance

-- -----------------------------------------------------------------------------
-- Participants (noms inventés)
-- -----------------------------------------------------------------------------
insert into participants
  (id, entente_id, entreprise_participante_id, prenom, nom, taux_horaire, preuve_recue_le, statut)
overriding system value values
  (1, 1, 1, 'Camille', 'Fictif',   28.50, '2026-09-10', 'actif'),
  (2, 1, 1, 'Jordan',  'Exemple',  41.00, '2026-09-12', 'actif'),   -- au-dessus du plafond de 35 $
  (3, 1, 2, 'Sacha',   'Démo',     33.00, '2026-09-11', 'actif'),
  (4, 1, 2, 'Noa',     'Essai',    37.25, '2026-09-15', 'actif'),   -- au-dessus du plafond de 35 $
  (5, 2, 3, 'Alexis',  'Modèle',   30.00, '2026-10-05', 'actif'),
  (6, 2, 4, 'Charlie', 'Témoin',   26.75, '2026-10-06', 'actif'),
  (7, 2, 4, 'Maxime',  'Prototype', null, null,         'inscrit'); -- preuve d'emploi pas encore reçue

-- -----------------------------------------------------------------------------
-- Registres de présence
-- -----------------------------------------------------------------------------
insert into registres (id, entente_id, formateur_id, date_debut, date_fin, statut, piece_a_verifier, lien_piece)
overriding system value values
  (1, 1, 4, '2026-10-05', '2026-10-09', 'conforme', false, 'https://exemple.onedrive/demo-soudage/REG-00001.pdf'),
  (2, 1, 4, '2026-11-02', '2026-11-06', 'saisi',    false, 'https://exemple.onedrive/demo-soudage/REG-00002.pdf'),
  (3, 2, 5, '2026-11-09', '2026-11-13', 'recu',     true,  'https://exemple.onedrive/demo-maintenance/REG-00003.pdf');

insert into presences (id, entente_id, registre_id, participant_id, heures, a_verifier, note)
overriding system value values
  -- REG-00001, Conforme : ses salaires sont déjà créés (voir dépenses)
  (1,  1, 1, 1, 35.00, false, null),
  (2,  1, 1, 2, 35.00, false, null),
  (3,  1, 1, 3, 28.00, false, null),
  (4,  1, 1, 4,  0.00, false, 'Absent toute la semaine'),
  -- REG-00002, Saisi : une présence reste à vérifier, donc aucun salaire
  (5,  1, 2, 1, 35.00, false, null),
  (6,  1, 2, 2, 31.50, true,  'Initiales manquantes le jeudi'),
  (7,  1, 2, 3, 35.00, false, null),
  (8,  1, 2, 4, 35.00, false, null),
  -- REG-00003, Reçu : pièce à vérifier et un participant sans preuve d'emploi
  (9,  2, 3, 5, 21.00, false, null),
  (10, 2, 3, 6, 21.00, false, null),
  (11, 2, 3, 7, 14.00, false, null);

-- -----------------------------------------------------------------------------
-- Factures
-- -----------------------------------------------------------------------------
insert into factures
  (id, entente_id, fournisseur_id, numero, date_facture, taxable, montant_total_ttc, lien_piece, statut)
overriding system value values
  -- Démo Soudage : 8 000 $ + 1 200 $ HT, taxes 1 377,70 $ ; total juste
  (1, 1, 4, 'AP-2026-101', '2026-10-12', true, 10577.70, 'https://exemple.onedrive/demo-soudage/AP-2026-101.pdf', 'verifiee'),
  -- Démo Soudage : 3 000 $ HT, taxes 449,25 $ ; total imprimé erroné (alerte)
  (2, 1, 4, 'AP-2026-117', '2026-11-09', true,  3459.25, 'https://exemple.onedrive/demo-soudage/AP-2026-117.pdf', 'recue'),
  -- Démo Maintenance : 6 000 $ HT sur le poste à 120 %, payée
  (3, 2, 5, 'CTD-0045',    '2026-11-16', true,  6898.50, 'https://exemple.onedrive/demo-maintenance/CTD-0045.pdf', 'payee'),
  -- Démo Maintenance : tests psychométriques, hors entente
  (4, 2, 6, 'ED-778',      '2026-11-20', true,  1149.75, 'https://exemple.onedrive/demo-maintenance/ED-778.pdf',   'verifiee');

-- -----------------------------------------------------------------------------
-- Dépenses (grand livre)
-- -----------------------------------------------------------------------------
insert into depenses
  (id, entente_id, poste_id, type, date_depense, description, facture_id, montant_ht)
overriding system value values
  (1, 1, 1, 'ligne_facture', '2026-10-12', 'Formation soudage, semaine 1', 1, 8000.00),
  (2, 1, 4, 'ligne_facture', '2026-10-12', 'Cahiers du participant',       1, 1200.00),
  (3, 1, 1, 'ligne_facture', '2026-11-09', 'Formation soudage, semaine 2', 2, 3000.00),
  (4, 2, 7, 'ligne_facture', '2026-11-16', 'Formation maintenance',        3, 6000.00),
  (5, 2, 9, 'ligne_facture', '2026-11-20', 'Tests psychométriques',        4, 1000.00);

-- Salaires de REG-00001, figés au passage à Conforme. Poste choisi selon la
-- taille de l'entreprise (R4) ; la présence à 0 h n'a pas de dépense (R5).
insert into depenses
  (id, entente_id, poste_id, type, date_depense, description, presence_id, heures, taux_horaire, taux_unitaire_max)
overriding system value values
  (6, 1, 2, 'salaire', '2026-10-09', 'Camille Fictif, REG-00001', 1, 35.00, 28.50, 35.00),
  (7, 1, 2, 'salaire', '2026-10-09', 'Jordan Exemple, REG-00001', 2, 35.00, 41.00, 35.00),
  (8, 1, 3, 'salaire', '2026-10-09', 'Sacha Démo, REG-00001',     3, 28.00, 33.00, 35.00);

-- -----------------------------------------------------------------------------
-- Versements de la CPMT (montants inventés, comme s'ils venaient de l'annexe III)
-- -----------------------------------------------------------------------------
insert into versements (id, entente_id, numero, type, montant_prevu, seuil_avancement, statut)
overriding system value values
  (1, 1, 1, 'avance',        20450.00, 0.00, 'recu'),
  (2, 1, 2, 'intermediaire', 16360.00, 0.50, 'prevu'),
  (3, 1, 3, 'final',          4090.00, 1.00, 'prevu'),
  (4, 2, 1, 'avance',        12675.00, 0.00, 'recu'),
  (5, 2, 2, 'intermediaire', 10140.00, 0.50, 'prevu'),
  (6, 2, 3, 'final',          2535.00, 1.00, 'prevu');

-- -----------------------------------------------------------------------------
-- Les numéros automatiques reprennent après ceux saisis ci-dessus
-- -----------------------------------------------------------------------------
select setval(pg_get_serial_sequence('organisations', 'id'),             (select max(id) from organisations));
select setval(pg_get_serial_sequence('ententes', 'id'),                  (select max(id) from ententes));
select setval(pg_get_serial_sequence('postes_budgetaires', 'id'),        (select max(id) from postes_budgetaires));
select setval(pg_get_serial_sequence('entreprises_participantes', 'id'), (select max(id) from entreprises_participantes));
select setval(pg_get_serial_sequence('participants', 'id'),              (select max(id) from participants));
select setval(pg_get_serial_sequence('registres', 'id'),                 (select max(id) from registres));
select setval(pg_get_serial_sequence('presences', 'id'),                 (select max(id) from presences));
select setval(pg_get_serial_sequence('factures', 'id'),                  (select max(id) from factures));
select setval(pg_get_serial_sequence('depenses', 'id'),                  (select max(id) from depenses));
select setval(pg_get_serial_sequence('versements', 'id'),                (select max(id) from versements));

commit;
