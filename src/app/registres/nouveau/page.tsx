import { Suspense } from "react";
import { lireOptionsSaisie } from "@/lib/donnees";
import { FormulaireRegistre } from "./formulaire";

/** Création d'un registre de présence. */
export default function PageNouveauRegistre() {
  return (
    <main>
      <h1>Nouveau registre</h1>
      <p className="discret">
        Une présence vide est préparée pour chaque participant inscrit ou actif des entreprises non retirées de
        l&apos;entente. Il ne reste qu&apos;à saisir les heures.
      </p>
      <Suspense fallback={<p className="discret">Chargement…</p>}>
        <Formulaire />
      </Suspense>
    </main>
  );
}

async function Formulaire() {
  const options = await lireOptionsSaisie();
  return <FormulaireRegistre options={options} />;
}
