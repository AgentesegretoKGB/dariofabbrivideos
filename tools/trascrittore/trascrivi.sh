#!/bin/bash
# Lanciato da «Trascrivi video» sulla Scrivania.
# Tutto è dentro una funzione: bash la legge per intero prima di eseguirla, così l'aggiornamento
# del programma (che può riscrivere questo stesso file) non disturba l'esecuzione.
principale() {
  cd "$(dirname "$0")/../.." || exit 1
  clear
  printf "\033[1;31mTRASCRITTORE — Campacavallo\033[0m\n\n"
  echo "Aggiorno il programma…"
  git rebase --abort >/dev/null 2>&1; git merge --abort >/dev/null 2>&1
  if git fetch --quiet origin main; then
    git checkout --quiet origin/main -- tools/trascrittore 2>/dev/null
  else
    echo "(non sono riuscito ad aggiornare: continuo con la versione che ho)"
  fi
  brew upgrade --quiet yt-dlp >/dev/null 2>&1 || true

  echo
  echo "Incolla il link di un video da trascrivere,"
  echo "oppure premi Invio per trascrivere TUTTI i video che non hanno ancora la trascrizione."
  read -r -p "> " LINK

  # Il Mac non va in stop finché lavora (caffeinate), anche se lo schermo si spegne
  caffeinate -i node tools/trascrittore/trascrivi.mjs ${LINK:+"$LINK"}
  echo
  read -r -p "Finito. Premi Invio per chiudere questa finestra."
}
principale "$@"
exit
