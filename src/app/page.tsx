import Link from "next/link";
import { Suspense } from "react";
import { listerEntentes } from "@/lib/donnees";
import { LIBELLES_STATUT_ENTENTE } from "@/lib/libelles";

/** Accueil : une carte par entente, qui ouvre son tableau de bord. */
export default function Accueil() {
  return (
    <main>
      <h1>Gestion des projets CPMT</h1>
      <p className="discret">Prototype. Données fictives seulement.</p>
      {/* Le titre s'affiche tout de suite ; la liste arrive dès que la base a répondu. */}
      <Suspense fallback={<p className="discret">Chargement des ententes…</p>}>
        <ListeDesEntentes />
      </Suspense>
    </main>
  );
}

async function ListeDesEntentes() {
  const ententes = await listerEntentes();
  return ententes.length === 0 ? (
    <p>Aucune entente dans la base. Exécute d&apos;abord le script des données fictives.</p>
  ) : (
    <div className="cartes">
      {ententes.map((e) => (
        <Link key={e.id} href={`/ententes/${e.id}`} className="carte">
          <strong>{e.nomCourt}</strong>
          <span className="discret">
            {e.numeroDossier} · {e.programme} · {LIBELLES_STATUT_ENTENTE[e.statut] ?? e.statut}
          </span>
        </Link>
      ))}
    </div>
  );
}
