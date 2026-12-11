SiteShield — modulo TizenBrew (blocco popup + ads dentro il sito)
=================================================================

Cosa fa
-------
TizenBrew apre il sito e inietta questo userscript nella pagina (document_start).
Da lì blocca, senza bisogno di API di sistema:

  1. window.open(...) verso domini in lista o senza clic reale  -> null
  2. fetch / XMLHttpRequest / sendBeacon verso quei domini      -> rifiutati
  3. src/href/data di script/iframe/img/link/embed/object       -> assegnazione annullata (il file non parte)
  4. setAttribute per gli stessi attributi
  5. MutationObserver per ciò che è già nel DOM
  6. pattern di URL (/ads/, /adserver/, /popunder/, /prebid/, /vast/, /interstitial/…),
     con esclusione dei file video/audio
  7. CSS cosmetico per i contenitori pubblicitari più comuni

Lista domini: 93 reti (doubleclick, googlesyndication, taboola, outbrain, criteo,
adsterra, propellerads, popads, exoclick, adnxs, rubicon, teads, mgid, …).

Verifiche fatte (iniezione document_start su pagina https reale, in WebKit)
---------------------------------------------------------------------------
  jQuery (controllo)            -> loaded, typeof function      (nessun falso positivo)
  securepubads/…/gpt.js         -> non parte, googletag=undefined
  cdn.taboola.com               -> non parte, _taboola=undefined
  stesso dominio /ads/loader.js -> non parte
  fetch verso doubleclick       -> BLOCCATO
  window.open('popads.net')     -> BLOCCATO (null)

Installazione (una volta)
-------------------------
TizenBrew scarica i moduli da jsdelivr, e accetta due forme: "npm/<pacchetto>" o
"gh/<utente>/<repo>". Qui si usa GitHub, così non serve account npm.

1. repo pubblico su GitHub (una volta):
     gh repo create sc-shield --public --source . --push
2. sul monitor: TizenBrew -> Module Manager (tasto GREEN) -> Add module -> tipo GH
     gabriferrari93/sc-shield
3. compare in home come SiteShield -> avvii -> il sito si apre col filtro attivo.

Cambiare sito
-------------
  ./set-url.sh https://indirizzo/
(alza la versione, committa, pusha: la cache di jsdelivr si invalida con la versione nuova)

Note
----
- jsdelivr serve il branch di default senza tag: dopo un push può servire una decina
  di minuti, oppure rimuovi/riaggiungi il modulo in TizenBrew.
- Non blocca gli annunci serviti dallo stesso dominio con path innocui, né gli script
  scritti nell'HTML iniziale prima dell'iniezione.
