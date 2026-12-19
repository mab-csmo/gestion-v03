import { dollars, formaterMontant } from "@/lib/argent";
import { calculerMontantAdmissible, calculerSalaire } from "@/lib/regles";

/**
 * Page d'accueil provisoire. Le tableau de bord d'une entente et la file
 * « À vérifier » viendront aux étapes 5 et 6 du plan.
 * L'exemple ci-dessous montre que les règles d'affaires sont branchées.
 */
export default function Accueil() {
  const salaire = calculerSalaire(10, dollars(40), dollars(35));
  const admissible = calculerMontantAdmissible(salaire.engage, 1.2);

  return (
    <main style={{ maxWidth: 720, margin: "48px auto", padding: "0 24px", lineHeight: 1.5 }}>
      <h1>Gestion des projets CPMT</h1>
      <p>Prototype en construction. Données fictives seulement.</p>
      <h2>Exemple de calcul</h2>
      <p>10 heures à 40 $ de l&apos;heure, sur un poste plafonné à 35 $ et remboursé à 120 % :</p>
      <ul>
        <li>Salaire engagé : {formaterMontant(salaire.engage)}</li>
        <li>Excédent non admissible : {formaterMontant(salaire.excedentNonAdmissible)}</li>
        <li>Montant admissible : {formaterMontant(admissible)}</li>
      </ul>
    </main>
  );
}
