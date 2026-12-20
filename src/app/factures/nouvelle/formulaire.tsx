"use client";

/**
 * Formulaire d'une nouvelle facture. Il tourne dans le navigateur pour deux
 * raisons : la liste des postes suit l'entente choisie, et le total des
 * lignes est comparé au total imprimé pendant la saisie (règle R7). Le
 * serveur refait tous les contrôles à l'enregistrement.
 */

import { useActionState, useState } from "react";
import { dollars, formaterMontant, lireMontant } from "@/lib/argent";
import type { OptionsSaisie } from "@/lib/donnees";
import { LIBELLES_CADRE } from "@/lib/libelles";
import { alertesFacture, calculerTaxes, type Cadre } from "@/lib/regles";
import { enregistrerFacture, type EtatFormulaire } from "../actions";

interface Ligne {
  cle: number;
  poste: string;
  montant: string;
}

export function FormulaireFacture({ options }: { options: OptionsSaisie }) {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(enregistrerFacture, {});
  const [ententeId, setEntenteId] = useState("");
  const [taxable, setTaxable] = useState(true);
  const [total, setTotal] = useState("");
  const [lignes, setLignes] = useState<Ligne[]>([1, 2, 3].map((cle) => ({ cle, poste: "", montant: "" })));

  const postes = options.postes.filter((p) => String(p.ententeId) === ententeId);
  const changerLigne = (cle: number, champ: "poste" | "montant", valeur: string) =>
    setLignes((ls) => ls.map((l) => (l.cle === cle ? { ...l, [champ]: valeur } : l)));

  // Aperçu de l'alerte R7 pendant la saisie.
  const montantsHT = lignes
    .map((l) => lireMontant(l.montant))
    .filter((m): m is number => m !== null)
    .map(dollars);
  const sommeTTC = montantsHT.reduce((t, ht) => t + ht + calculerTaxes(ht, taxable), 0);
  const totalSaisi = lireMontant(total);
  const ecart =
    totalSaisi !== null && montantsHT.length > 0
      ? alertesFacture({ montantTotalTTC: dollars(totalSaisi), taxable, lignesHT: montantsHT, lienPiece: "x" })
      : [];

  return (
    <form action={action} className="formulaire">
      <div className="champs">
        <label>
          Entente
          <select name="entente_id" required value={ententeId} onChange={(e) => setEntenteId(e.target.value)}>
            <option value="">Choisir…</option>
            {options.ententes.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nom}
              </option>
            ))}
          </select>
        </label>
        <label>
          Fournisseur
          <select name="fournisseur_id" required defaultValue="">
            <option value="">Choisir…</option>
            {options.fournisseurs.map((f) => (
              <option key={f.id} value={f.id}>
                {f.nom}
              </option>
            ))}
          </select>
        </label>
        <label>
          Numéro de facture
          <input name="numero" required />
        </label>
        <label>
          Date de la facture
          <input name="date_facture" type="date" required />
        </label>
        <label>
          Total imprimé, taxes incluses
          <input name="montant_total_ttc" inputMode="decimal" required value={total} onChange={(e) => setTotal(e.target.value)} placeholder="1 149,75" />
        </label>
        <label>
          Lien vers la pièce (OneDrive)
          <input name="lien_piece" type="url" placeholder="https://…" />
        </label>
        <label className="case">
          <input type="checkbox" name="taxable" checked={taxable} onChange={(e) => setTaxable(e.target.checked)} />
          Facture taxable (TPS et TVQ)
        </label>
      </div>

      <h2>Lignes de dépense (montants hors taxes)</h2>
      {!ententeId && <p className="discret">Choisis d&apos;abord l&apos;entente : seuls ses postes seront proposés.</p>}
      <table>
        <thead>
          <tr>
            <th>Poste</th>
            <th>Montant HT</th>
            <th>Description (facultative)</th>
          </tr>
        </thead>
        <tbody>
          {lignes.map((l) => (
            <tr key={l.cle}>
              <td>
                <select name="ligne_poste" value={l.poste} onChange={(e) => changerLigne(l.cle, "poste", e.target.value)} disabled={!ententeId}>
                  <option value="">—</option>
                  {postes.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nom} ({LIBELLES_CADRE[p.cadre as Cadre] ?? p.cadre})
                    </option>
                  ))}
                </select>
              </td>
              <td>
                <input name="ligne_montant" inputMode="decimal" value={l.montant} onChange={(e) => changerLigne(l.cle, "montant", e.target.value)} />
              </td>
              <td>
                <input name="ligne_description" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        <button
          type="button"
          className="secondaire"
          onClick={() => setLignes((ls) => [...ls, { cle: Math.max(...ls.map((x) => x.cle)) + 1, poste: "", montant: "" }])}
        >
          Ajouter une ligne
        </button>
      </p>

      <p>
        Somme des lignes taxes incluses : <strong>{formaterMontant(sommeTTC)}</strong>
        {totalSaisi !== null && <> · total imprimé : {formaterMontant(dollars(totalSaisi))}</>}
      </p>
      {ecart.length > 0 && (
        <ul className="alertes">
          {ecart.map((a) => (
            <li key={a}>{a} La facture pourra être enregistrée, mais pas vérifiée tant que l&apos;écart reste.</li>
          ))}
        </ul>
      )}

      {etat.erreur && <p className="erreur">{etat.erreur}</p>}
      <p>
        <button type="submit" disabled={enCours}>
          {enCours ? "Enregistrement…" : "Enregistrer la facture"}
        </button>
      </p>
    </form>
  );
}
