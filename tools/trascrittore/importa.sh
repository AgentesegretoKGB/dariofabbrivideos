#!/bin/bash
# Invia al sito le trascrizioni già fatte sul Mac che non sono arrivate su GitHub.
# Si lancia incollando nel Terminale:
#   bash -c "$(curl -fsSL https://raw.githubusercontent.com/AgentesegretoKGB/dariofabbrivideos/main/tools/trascrittore/importa.sh)"
if [ -x /opt/homebrew/bin/brew ]; then eval "$(/opt/homebrew/bin/brew shellenv)"; elif [ -x /usr/local/bin/brew ]; then eval "$(/usr/local/bin/brew shellenv)"; fi
CLONE="$HOME/Trascrittore/dariofabbrivideos"
cd "$CLONE" || { echo "Non trovo la copia del sito in $CLONE: ripeti l'installazione."; exit 1; }
printf "\033[1;31mInvio al sito delle trascrizioni fatte sul Mac\033[0m\n\n"
git rebase --abort >/dev/null 2>&1; git merge --abort >/dev/null 2>&1; git cherry-pick --abort >/dev/null 2>&1
git fetch --quiet origin main || { echo "Non riesco a collegarmi a GitHub: controlla la connessione e riprova."; exit 1; }
git checkout --quiet origin/main -- tools/trascrittore
node tools/trascrittore/trascrivi.mjs --importa
