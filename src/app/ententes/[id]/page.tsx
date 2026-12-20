import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { formaterMontant } from "@/lib/argent";
import { lireEntente } from "@/lib/donnees";
import {
  formaterDate,
  formaterPourcentage,
  LIBELLES_CADRE,
  LIBELLES_STATUT_ENTENTE,
  LIBELLES_STATUT_VERSEMENT,
  LIBELLES_TYPE_VERSEMENT,
} from "@/lib/libelles";
import type { Cadre } from "@/lib/regles";
import { calculerTableauDeBord, type LignePoste } from "@/lib/tableau-de-bord";

/** Tableau de bord d'une entente : budget par poste, avancement et versements. */
export default function PageEntente({ params }: PageProps<"/ententes/[id]">) {
  return (
    <main>
      <p>
        <Link href="/">← Toutes les ententes</Link>
      </p>
      {/* Le lien de retour s'affiche tout de suite ; le tableau arrive dès que la base a répondu. */}
      <Suspense fallback={<p className="discret">Chargement du tableau de bord…</p>}>
        <TableauDeBordEntente params={params} />
      </Suspense>
    </main>
  );
}

async function TableauDeBordEntente({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const numero = Number(id);
  if (!Number.isInteger(numero)) notFound();

  const donnees = await lireEntente(numero);
  if (!donnees) notFound();

  const { entente } = donnees;
  const tableau = calculerTableauDeBord(donnees.postes, donnees.depenses, donnees.versements);

  // Regroupe les postes par cadre, dans l'ordre déjà trié par le calcul.
  const cadres: { cadre: Cadre; postes: LignePoste[] }[] = [];
  for (const p of tableau.postes) {
    const dernier = cadres.at(-1);
    if (dernier?.cadre === p.cadre) dernier.postes.push(p);
    else cadres.push({ cadre: p.cadre, postes: [p] });
  }

  const largeurBarre = Math.min(Math.max(tableau.avancement ?? 0, 0), 1) * 100;

  return (
    <>
      <h1>{entente.nomCourt}</h1>
      <p className="discret">
        Dossier {entente.numeroDossier} · {entente.programme} ·{" "}
        {LIBELLES_STATUT_ENTENTE[entente.statut] ?? entente.statut} · du {formaterDate(entente.dateDebut)} au{" "}
        {formaterDate(entente.dateFin)}
      </p>

      <div className="chiffres">
        <div className="chiffre">
          <span>Montant accordé</span>
          <strong>{formaterMontant(tableau.totalAccorde)}</strong>
        </div>
        <div className="chiffre">
          <span>Montant admissible</span>
          <strong>{formaterMontant(tableau.totalAdmissible)}</strong>
        </div>
        <div className="chiffre">
          <span>Coût total du projet (HT)</span>
          <strong>{formaterMontant(tableau.coutTotal)}</strong>
        </div>
        <div className="chiffre">
          <span>Taxes réclamables</span>
          <strong>{formaterMontant(tableau.taxesReclamables)}</strong>
        </div>
      </div>
      {tableau.excedentsNonAdmissibles > 0 && (
        <p className="discret">
          Le coût total comprend {formaterMontant(tableau.excedentsNonAdmissibles)} de salaires au-dessus du taux
          maximal, non admissibles.
        </p>
      )}

      <h2>Avancement des dépenses : {formaterPourcentage(tableau.avancement)}</h2>
      <p className="discret">
        Dépenses admissibles vérifiées sur le montant accordé des postes d&apos;adaptation et de diffusion.
      </p>
      <div
        className="barre"
        role="img"
        aria-label={`Avancement des dépenses : ${formaterPourcentage(tableau.avancement)}`}
      >
        <div className="barre-remplie" style={{ width: `${largeurBarre}%` }} />
        {tableau.versements
          .filter((v) => v.seuilAvancement > 0)
          .map((v) => (
            <div key={v.numero} className="repere" style={{ left: `calc(${v.seuilAvancement * 100}% - 1px)` }}>
              <span className={v.seuilAvancement >= 1 ? "a-droite" : undefined}>
                Versement {v.numero} ({formaterPourcentage(v.seuilAvancement)})
              </span>
            </div>
          ))}
      </div>

      <h2>Versements de la CPMT</h2>
      <table>
        <thead>
          <tr>
            <th>Versement</th>
            <th>Montant prévu</th>
            <th>Seuil</th>
            <th>Statut</th>
          </tr>
        </thead>
        <tbody>
          {tableau.versements.map((v) => (
            <tr key={v.numero}>
              <td>
                {v.numero}. {LIBELLES_TYPE_VERSEMENT[v.type] ?? v.type}
              </td>
              <td>{formaterMontant(v.montantPrevuCents)}</td>
              <td>{v.seuilAvancement > 0 ? formaterPourcentage(v.seuilAvancement) : "À la signature"}</td>
              <td>
                {v.seuilAtteint ? (
                  <span className="etiquette alerte">Seuil atteint : rapport d&apos;étape à préparer</span>
                ) : (
                  <span className={`etiquette${v.statut === "recu" ? " bon" : ""}`}>
                    {LIBELLES_STATUT_VERSEMENT[v.statut]}
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Budget par poste</h2>
      <table>
        <thead>
          <tr>
            <th>Poste</th>
            <th>Taux</th>
            <th>Accordé</th>
            <th>Engagé</th>
            <th>Admissible</th>
            <th>dont vérifié</th>
            <th>Solde</th>
            <th>Restant</th>
          </tr>
        </thead>
        <tbody>
          {cadres.map(({ cadre, postes }) => [
            <tr key={cadre} className="cadre">
              <td colSpan={8}>{LIBELLES_CADRE[cadre]}</td>
            </tr>,
            ...postes.map((p) => (
              <tr key={p.id}>
                <td>
                  {p.nom}
                  {p.nonCalcule && <div className="discret">Calcul à venir</div>}
                </td>
                <td>{formaterPourcentage(p.tauxRemboursement)}</td>
                <td>{formaterMontant(p.accorde)}</td>
                <td>{formaterMontant(p.engage)}</td>
                <td>{formaterMontant(p.admissible)}</td>
                <td>{formaterMontant(p.admissibleVerifie)}</td>
                <td className={p.solde < 0 ? "negatif" : undefined}>{formaterMontant(p.solde)}</td>
                <td className={(p.pourcentageRestant ?? 0) < 0 ? "negatif" : undefined}>
                  {formaterPourcentage(p.pourcentageRestant)}
                </td>
              </tr>
            )),
          ])}
        </tbody>
        <tfoot>
          <tr>
            <td>Total</td>
            <td />
            <td>{formaterMontant(tableau.totalAccorde)}</td>
            <td />
            <td>{formaterMontant(tableau.totalAdmissible)}</td>
            <td />
            <td>{formaterMontant(tableau.totalAccorde - tableau.totalAdmissible)}</td>
            <td />
          </tr>
        </tfoot>
      </table>
    </>
  );
}
