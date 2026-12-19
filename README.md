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

## Exercice : voir un test protéger une règle

1. Ouvre `src/lib/regles.test.ts` sur GitHub et clique sur le crayon pour le modifier.
2. Dans le test « R3 : 1 000 $ à 120 % donnent 1 200 $ admissibles », remplace `dollars(1200)` par `dollars(1000)`.
3. Enregistre la modification dans une nouvelle branche et ouvre une demande de fusion.
4. La vérification passe au rouge et indique quel test a échoué et pourquoi. Ferme ensuite la demande de fusion sans la fusionner.

## Conventions

- Noms techniques sans accents dans la base et le code (`postes_budgetaires`, `tauxRemboursement`) ; libellés en français naturel à l'écran.
- Chaque règle d'affaires a au moins un test qui la décrit en français avec des chiffres.
- Pas de tirets cadratins dans les textes.
