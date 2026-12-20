"use client";

import { useActionState } from "react";
import type { OptionsSaisie } from "@/lib/donnees";
import { creerRegistre, type EtatFormulaire } from "../actions";

export function FormulaireRegistre({ options }: { options: OptionsSaisie }) {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(creerRegistre, {});
  return (
    <form action={action} className="formulaire">
      <div className="champs">
        <label>
          Entente
          <select name="entente_id" required defaultValue="">
            <option value="">Choisir…</option>
            {options.ententes.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nom}
              </option>
            ))}
          </select>
        </label>
        <label>
          Formateur (fournisseur)
          <select name="formateur_id" defaultValue="">
            <option value="">—</option>
            {options.fournisseurs.map((f) => (
              <option key={f.id} value={f.id}>
                {f.nom}
              </option>
            ))}
          </select>
        </label>
        <label>
          Date de début
          <input name="date_debut" type="date" required />
        </label>
        <label>
          Date de fin
          <input name="date_fin" type="date" required />
        </label>
        <label>
          Lien vers la pièce (OneDrive)
          <input name="lien_piece" type="url" placeholder="https://…" />
        </label>
      </div>
      {etat.erreur && <p className="erreur">{etat.erreur}</p>}
      <p>
        <button type="submit" disabled={enCours}>
          {enCours ? "Création…" : "Créer le registre et préparer les présences"}
        </button>
      </p>
    </form>
  );
}
