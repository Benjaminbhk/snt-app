# Applis SNT · seconde

## `chemins/` : chemins absolus et relatifs

Petite application web pour le **thème 2 « Le Web », activité 1 « Le web & les URL »** de SNT.

1. **L'URL** : décomposer une adresse (protocole, nom de domaine, chemin).
2. **Chemin absolu** : cliquer sur un fichier de l'arborescence et voir le chemin se construire depuis la racine `/`.
3. **Chemin relatif** : choisir un fichier de départ et une cible, voir le chemin (avec `..`) s'animer.
4. **Testeur** : écrire un chemin et suivre où il mène (ou pourquoi il ne mène nulle part).
5. **Exercices** : séries de 10 questions auto-corrigées (les deux premières reprennent les questions 3 et 4 de l'activité).

Suivi : ouverte depuis le site élèves (dans un cadre), l'appli prévient la page qui l'entoure quand une étape du tuto est faite ou qu'une série d'exercices est finie (`postMessage`, fonction `signaler`). Ouverte seule, elle n'envoie rien.

Site statique (HTML, CSS, JavaScript), sans dépendance : il suffit d'ouvrir `chemins/index.html`, ou de le publier avec GitHub Pages.
