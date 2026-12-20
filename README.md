# Gestion des projets CPMT (prototype)

Prototype d'application pour gérer les projets de formation du CSMO-M financés par la CPMT : ententes, postes budgétaires, organisations, factures et dépenses, registres et présences. Il sert à évaluer si une application sur mesure pourrait remplacer la base Airtable.

**Données fictives seulement (Loi 25).** Aucun renseignement personnel réel ne doit entrer dans ce dépôt ni dans la base du prototype.

Le document de conception du système Airtable fait foi pour les règles d'affaires. La proposition de schéma et le plan par étapes sont dans le document « Prototype de gestion CPMT : schéma de données et plan ».

## Où se trouve quoi

| Fichier | Contenu |
| --- | --- |
| `src/lib/regles.ts` | Les règles d'affaires R1 à R10 : salaires plafonnés, taux de remboursement, taxes, alertes, avancement des dépenses, soldes |
| `src/lib/regles.test.ts` | Les tests de ces règles, avec des exemples chiffrés |
| `src/lib/argent.ts` | Les montants en cents et leur affichage à la québécoise |
| `supabase/migrations/` | Les scripts SQL qui créent les tables, dans l'ordre de leur date |
| `supabase/seed/donnees_fictives.sql` | Deux ententes fictives pour essayer l'application |
| `supabase/tests/contraintes.sql` | Les tests qui vérifient que la base refuse les incohérences |
| `src/lib/tableau-de-bord.ts` | Le calcul du tableau de bord d'une entente, à partir des règles |
| `src/lib/donnees.ts` et `src/lib/db.ts` | La lecture de la base |
| `src/lib/file-a-verifier.ts` | La préparation des salaires d'un registre au passage à Conforme |
| `src/app/a-verifier/` | La file « À vérifier » et ses boutons Vérifiée et Conforme |
| `src/app/factures/` | L'écran Nouvelle facture, avec ses lignes de dépense |
| `src/app/registres/` | Les écrans Nouveau registre et saisie des heures d'un registre |
| `src/lib/erreurs.ts` | La traduction en français des refus de la base (doublon, mauvaise entente) |
| `src/proxy.ts` | La protection par mot de passe |
| `src/app/` | Les écrans de l'application (Next.js) |
| `.github/workflows/verification.yml` | La vérification automatique lancée sur GitHub |

## Les choix en bref

- **La base garde les faits, le code fait les calculs.** Les montants engagés, admissibles, les soldes et l'avancement sont recalculés à chaque affichage, donc jamais en retard.
- **Les montants sont en cents entiers.** 1 000,00 $ s'écrit 100000 dans le code. Les additions sont ainsi exactes au cent près.
- **Les taux sont des fractions.** 1,2 pour 120 %, 0,5 pour 50 %. Aucun plafond à 100 %.

## Lancer le projet sur son ordinateur

Il faut [Node.js](https://nodejs.org) version 22 ou plus.

```bash
npm install      # une seule fois, installe les dépendances
npm test         # lance les tests des règles d'affaires
npm run dev      # lance l'application sur http://localhost:3000
```

Autres commandes : `npm run typecheck` (vérifie les types), `npm run lint` (vérifie le style), `npm run build` (prépare la version en ligne).

## Créer la base dans Supabase

1. Dans [Supabase](https://supabase.com/dashboard), ouvre le projet du prototype (région Canada Central).
2. Menu de gauche : **SQL Editor**, puis **New query**.
3. Ouvre `supabase/migrations/20261219000000_schema_initial.sql` sur GitHub, clique sur l'icône **Copy raw file** (en haut à droite du code), colle le texte copié dans l'éditeur et clique sur **Run**. C'est le contenu du fichier qu'il faut coller, pas son nom. Le message attendu est « Success. No rows returned ».
4. Menu de gauche : **Table Editor**. Les dix tables y sont, vides.
5. Pour les remplir de données fictives, refais les étapes 2 et 3 avec `supabase/seed/donnees_fictives.sql` : deux ententes inventées (« Démo Soudage » et « Démo Maintenance ») avec leurs postes, entreprises, participants, registres, factures et dépenses.

Un script de migration ne s'exécute qu'une seule fois. Les changements futurs viendront dans de nouveaux fichiers, datés, à exécuter dans l'ordre.

Les tests de contraintes (`supabase/tests/contraintes.sql`) sont lancés automatiquement sur GitHub dans une base vide ; ne les exécute pas dans la base Supabase du prototype.

## Mettre l'application en ligne sur Vercel

L'application lit la base avec deux réglages, appelés variables d'environnement. Ils contiennent des mots de passe : ils ne vont jamais dans le dépôt ni dans un message.

| Variable | Contenu |
| --- | --- |
| `DATABASE_URL` | L'adresse de la base. Dans Supabase : bouton **Connect**, onglet **Connection String**, choisir **Transaction pooler**, puis remplacer `[YOUR-PASSWORD]` par le mot de passe de la base |
| `APP_MOT_DE_PASSE` | Le mot de passe que l'application demandera à l'ouverture. Sans lui, l'application en ligne reste fermée |

1. Sur [vercel.com](https://vercel.com), crée un compte gratuit (forfait Hobby) en te connectant avec GitHub.
2. **Add New**, puis **Project**, puis choisis le dépôt `gestion-v03` (Vercel demandera la permission de le lire).
3. Avant de cliquer sur **Deploy**, ouvre **Environment Variables** et ajoute les deux variables ci-dessus.
4. Clique sur **Deploy**. Après une minute environ, Vercel donne une adresse. À l'ouverture, le navigateur demande un nom d'utilisateur (n'importe lequel) et le mot de passe choisi.

Ensuite, chaque fusion sur `main` met l'application à jour toute seule, et chaque demande de fusion reçoit une adresse d'aperçu.

En local, copie `.env.example` sous le nom `.env.local`, remplis les mêmes valeurs, puis lance `npm run dev`.

## Exercice : voir un test protéger une règle

1. Ouvre `src/lib/regles.test.ts` sur GitHub et clique sur le crayon pour le modifier.
2. Dans le test « R3 : 1 000 $ à 120 % donnent 1 200 $ admissibles », remplace `dollars(1200)` par `dollars(1000)`.
3. Enregistre la modification dans une nouvelle branche et ouvre une demande de fusion.
4. La vérification passe au rouge et indique quel test a échoué et pourquoi. Ferme ensuite la demande de fusion sans la fusionner.

## Conventions

- Noms techniques sans accents dans la base et le code (`postes_budgetaires`, `tauxRemboursement`) ; libellés en français naturel à l'écran.
- Chaque règle d'affaires a au moins un test qui la décrit en français avec des chiffres.
- Pas de tirets cadratins dans les textes.
