        {/* Au téléphone, un bouton rond à hauteur du titre : une bulle de conversation, la pastille des non-lus (`data-nonlus` de la coquille). */}
        <Link href={cheminSection(token, 'atelier')} prefetch={false} aria-label="Parler à l’atelier" className="ec-bouton ec-bouton--discret ec-bouton--petit ec-tdb-parler">
          <span className="ec-tdb-parler-mot">Parler à l’atelier</span>
          <svg className="ec-tdb-parler-icone" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 6.5A3.5 3.5 0 0 1 7.5 3h9A3.5 3.5 0 0 1 20 6.5v6a3.5 3.5 0 0 1-3.5 3.5h-5l-4 4v-4A3.5 3.5 0 0 1 4 12.5z" />
          </svg>
          <span className="ec-tdb-parler-point" aria-hidden="true" />
        </Link>
