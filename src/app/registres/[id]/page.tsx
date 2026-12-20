import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { lireRegistreASaisir } from "@/lib/donnees";
import { numeroRegistre } from "@/lib/file-a-verifier";
import { formaterDate } from "@/lib/libelles";
import { FormulaireHeures } from "./formulaire";

const LIBELLES_STATUT_REGISTRE: Record<string, string> = { recu: "Reçu", saisi: "Saisi", conforme: "Conforme" };

/** Saisie des heures d'un registre de présence. */
export default function PageRegistre({ params }: PageProps<"/registres/[id]">) {
  return (
    <main>
      <p>
        <Link href="/a-verifier">← À vérifier</Link>
      </p>
      <Suspense fallback={<p className="discret">Chargement du registre…</p>}>
        <Registre params={params} />
      </Suspense>
    </main>
  );
}

async function Registre({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const numero = Number(id);
  if (!Number.isInteger(numero)) notFound();
  const registre = await lireRegistreASaisir(numero);
  if (!registre) notFound();

  const total = registre.presences.reduce((t, p) => t + p.heures, 0);
  return (
    <>
      <h1>
        {numeroRegistre(registre.id)} · {registre.entente}
      </h1>
      <p className="discret">
        du {formaterDate(registre.dateDebut)} au {formaterDate(registre.dateFin)}
        {registre.formateur && <> · {registre.formateur}</>} · {LIBELLES_STATUT_REGISTRE[registre.statut]} ·{" "}
        {total.toLocaleString("fr-CA")} h au total
        {registre.lienPiece && (
          <>
            {" · "}
            <a href={registre.lienPiece} target="_blank" rel="noreferrer">
              pièce
            </a>
          </>
        )}
      </p>
      {registre.statut === "conforme" && (
        <p className="succes">Registre Conforme : ses dépenses de salaire sont créées, les heures sont verrouillées.</p>
      )}
      {registre.presences.length === 0 ? (
        <p>Aucune présence : l&apos;entente n&apos;a aucun participant inscrit ou actif.</p>
      ) : (
        <FormulaireHeures registre={registre} />
      )}
      <p className="discret">
        Une case vide compte comme 0 h (absence). Le premier enregistrement fait passer le registre de Reçu à Saisi.
      </p>
    </>
  );
}
