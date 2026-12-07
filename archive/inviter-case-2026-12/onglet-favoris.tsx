                {/* « Favoris » (28/10) : la même place que « Toutes » et « Par lien », sans bouton de plus ailleurs ; l'état se lit tout de suite (le segment est plein). */}
                {voirFavoris ? (
                  <button type="button" aria-current={f.mode === "tout" && f.favoris && !f.personnes.length ? "true" : undefined} onClick={() => appliquer({ ...FILTRES_VIDES, favoris: true })}>
                    <Trace d={ICONES.coeur} taille={24} plein={f.mode === "tout" && f.favoris && !f.personnes.length} epais={1.8} />
                    Favoris
                  </button>
                ) : null}
