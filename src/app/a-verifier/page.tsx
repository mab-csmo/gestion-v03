import Link from "next/link";
import { Suspense } from "react";
import { dollars, formaterMontant } from "@/lib/argent";
import { lireFileAVerifier } from "@/lib/donnees";
import { numeroRegistre, preparerSalaires } from "@/lib/file-a-verifier";
import { formaterDate } from "@/lib/libelles";
import { alertesFacture, calculerTaxes } from "@/lib/regles";
import { passerFactureAVerifiee, passerRegistreAConforme } from "./actions";

const LIBELLES_STATUT_REGISTRE: Record<string, string> = { recu: "Reçu", saisi: "Saisi", conforme: "Conforme" };

/** File « À vérifier » : ce qui attend une personne, toutes ententes confondues. */
export default function PageAVerifier() {
  return (
    <main>
      <h1>À vérifier</h1>
      <p className="discret">Factures reçues et registres pas encore conformes, toutes ententes confondues.</p>
      <Suspense fallback={<p className="discret">Chargement…</p>}>
        <FileAVerifier />
      </Suspense>
    </main>
  );
}

async function FileAVerifier() {
  const { factures, registres } = await lireFileAVerifier();

  return (
    <>
      <h2>Factures reçues ({factures.length})</h2>
      {factures.length === 0 && <p className="discret">Aucune facture à vérifier.</p>}
      {factures.map((f) => {
        const lignes = f.lignesHT.map(dollars);
        const sommeTTC = lignes.reduce((t, ht) => t + ht + calculerTaxes(ht, f.taxable), 0);
        const alertes = alertesFacture({
          montantTotalTTC: dollars(f.montantTotalTTC),
          taxable: f.taxable,
          lignesHT: lignes,
          lienPiece: f.lienPiece,
        });
        return (
          <section key={f.id} className="element">
            <div className="element-tete">
              <div>
                <strong>
                  {f.fournisseur} · {f.numero}
                </strong>
                <div className="discret">
                  {f.entente} · {formaterDate(f.dateFacture)} · {lignes.length} ligne{lignes.length > 1 ? "s" : ""}
                  {f.lienPiece && (
                    <>
                      {" · "}
                      <a href={f.lienPiece} target="_blank" rel="noreferrer">
                        pièce
                      </a>
                    </>
                  )}
                </div>
              </div>
              <form action={passerFactureAVerifiee}>
                <input type="hidden" name="id" value={f.id} />
                <button type="submit" disabled={alertes.length > 0}>
                  Passer à Vérifiée
                </button>
              </form>
            </div>
            <p>
              Total imprimé {formaterMontant(dollars(f.montantTotalTTC))} · lignes taxes incluses{" "}
              {formaterMontant(sommeTTC)}
            </p>
            {alertes.length > 0 ? (
              <ul className="alertes">
                {alertes.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            ) : (
              <p>
                <span className="etiquette bon">Aucune alerte</span>
              </p>
            )}
          </section>
        );
      })}

      <h2>Registres à rendre conformes ({registres.length})</h2>
      {registres.length === 0 && <p className="discret">Aucun registre en attente.</p>}
      {registres.map((r) => {
        const preparation = preparerSalaires(r, r.presences, r.postes);
        const heures = r.presences.reduce((t, p) => t + p.heures, 0);
        return (
          <section key={r.id} className="element">
            <div className="element-tete">
              <div>
                <strong>
                  <Link href={`/registres/${r.id}`}>
                    {numeroRegistre(r.id)} · {r.entente}
                  </Link>
                </strong>
                <div className="discret">
                  du {formaterDate(r.dateDebut)} au {formaterDate(r.dateFin)} ·{" "}
                  {LIBELLES_STATUT_REGISTRE[r.statut] ?? r.statut} · {r.presences.length} présences ·{" "}
                  {heures.toLocaleString("fr-CA")} h
                  {r.lienPiece && (
                    <>
                      {" · "}
                      <a href={r.lienPiece} target="_blank" rel="noreferrer">
                        pièce
                      </a>
                    </>
                  )}
                </div>
              </div>
              <form action={passerRegistreAConforme}>
                <input type="hidden" name="id" value={r.id} />
                <button type="submit" disabled={!preparation.possible}>
                  Passer à Conforme
                </button>
              </form>
            </div>
            {preparation.possible ? (
              <p>
                <span className="etiquette bon">Prêt</span> {preparation.depenses.length} dépense
                {preparation.depenses.length > 1 ? "s" : ""} de salaire seront créées.
              </p>
            ) : (
              <ul className="alertes">
                {preparation.bloquants.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </>
  );
}
