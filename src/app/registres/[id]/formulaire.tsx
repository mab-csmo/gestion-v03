"use client";

import { useActionState } from "react";
import type { RegistreASaisir } from "@/lib/donnees";
import { enregistrerHeures, type EtatFormulaire } from "../actions";

export function FormulaireHeures({ registre }: { registre: RegistreASaisir }) {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(enregistrerHeures, {});
  const verrouille = registre.statut === "conforme";

  return (
    <form action={action}>
      <input type="hidden" name="registre_id" value={registre.id} />
      <table>
        <thead>
          <tr>
            <th>Participant</th>
            <th>Entreprise</th>
            <th>Heures</th>
            <th>À vérifier</th>
            <th>Note</th>
          </tr>
        </thead>
        <tbody>
          {registre.presences.map((p) => (
            <tr key={p.id}>
              <td>
                <input type="hidden" name="presence_id" value={p.id} />
                {p.nomParticipant}
              </td>
              <td className="discret">{p.entreprise}</td>
              <td style={{ width: 110 }}>
                <input
                  name={`heures_${p.id}`}
                  inputMode="decimal"
                  defaultValue={p.heures ? String(p.heures).replace(".", ",") : ""}
                  placeholder="0"
                  disabled={verrouille}
                  aria-label={`Heures de ${p.nomParticipant}`}
                />
              </td>
              <td style={{ textAlign: "center" }}>
                <input
                  type="checkbox"
                  name={`a_verifier_${p.id}`}
                  defaultChecked={p.aVerifier}
                  disabled={verrouille}
                  aria-label={`Présence de ${p.nomParticipant} à vérifier`}
                />
              </td>
              <td>
                <input name={`note_${p.id}`} defaultValue={p.note ?? ""} disabled={verrouille} aria-label={`Note pour ${p.nomParticipant}`} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        <label className="case">
          <input type="checkbox" name="piece_a_verifier" defaultChecked={registre.pieceAVerifier} disabled={verrouille} />
          La pièce du registre est à vérifier (doute sur toute une séance, signature manquante…)
        </label>
      </p>
      {etat.erreur && <p className="erreur">{etat.erreur}</p>}
      {etat.succes && <p className="succes">{etat.succes}</p>}
      {!verrouille && (
        <p>
          <button type="submit" disabled={enCours}>
            {enCours ? "Enregistrement…" : "Enregistrer les heures"}
          </button>
        </p>
      )}
    </form>
  );
}
