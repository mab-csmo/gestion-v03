import { Suspense } from "react";
import { lireOptionsSaisie } from "@/lib/donnees";
import { FormulaireFacture } from "./formulaire";

/** Saisie d'une facture de fournisseur et de sa ventilation par poste. */
export default function PageNouvelleFacture() {
  return (
    <main>
      <h1>Nouvelle facture</h1>
      <p className="discret">
        Une fois enregistrée, la facture apparaît dans la file « À vérifier », au statut Reçue.
      </p>
      <Suspense fallback={<p className="discret">Chargement…</p>}>
        <Formulaire />
      </Suspense>
    </main>
  );
}

async function Formulaire() {
  const options = await lireOptionsSaisie();
  return <FormulaireFacture options={options} />;
}
