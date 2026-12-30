# Marée basse

Jeu d'extraction en 3D, à la troisième personne, directement dans le navigateur. La mer s'est retirée : fouille les épaves, évite les machines, puis repars en ballon avant qu'elle remonte. Seul, ou en équipe de 4 avec un code.

## Jouer

Le jeu charge ses fichiers à côté de lui, donc il lui faut un petit serveur local :

```
npm start
```

Puis ouvre http://localhost:8000.

Pour avoir tout le jeu dans un seul fichier à ouvrir d'un double-clic :

```
npm install
npm run fichier
```

Cela crée `Maree-basse.html` (environ 38 Mo).

## Contenu

- 16 maps, de 440 m à 4,4 km de large, avec jusqu'à 300 glaneurs (des bots)
- Des amis parmi les glaneurs : fais-leur signe, deviens leur ami, ils te suivent, se battent avec toi et reviennent aux sorties suivantes
- 19 types de machines, dont quatre géants (le Phare, le Poulpe, le Cachalot, le Léviathan), plus les glaneurs
- 6 personnages avec chacun un talent, des arcs, des armes, un sabre
- Aéroglisseurs à 4 places, largages, roue d'objets
- Jeu en équipe : code, micro, échange d'objets, repères, suivi des alliés

## Touches

| Action | Manette Xbox | Clavier et souris |
|---|---|---|
| Se déplacer, regarder | Sticks | ZQSD ou WASD, souris |
| Viser, tirer | LT, RT | Clic droit, clic gauche |
| Sauter | A | Espace |
| S'accroupir | B | C |
| Rouler | B deux fois | Ctrl |
| Fouiller, monter | X | E |
| Recharger | X | R |
| Changer d'arme, la ranger | Y, Y maintenu | 1 et 2, H |
| Roue d'objets | LB maintenu | Tab maintenu |
| Repère | RB | Clic molette |
| Courir | Clic stick gauche | Maj |
| Changer d'épaule | Clic stick droit | B |
| Faire signe | Croix haut | X |
| Corps à corps | Croix gauche | N |
| Lampe | Croix droite | L |
| Micro | Croix bas maintenue | V |
| Sac, carte | Affichage, Affichage maintenu | I, M |

Le jeu marche aussi au doigt.

## Code

- `js/main.js` : boucle de jeu, départ, ballons, largages
- `js/world.js`, `js/maps.js`, `js/lieux2.js`, `js/lieux3.js` : terrain, cartes et lieux
- `js/enemies.js`, `js/machines.js`, `js/betes.js`, `js/copains.js` : machines, glaneurs et amis
- `js/player.js`, `js/manette.js`, `js/roue.js` : joueur et commandes
- `js/net.js`, `js/micro.js` : jeu en ligne et voix
- `js/ui.js` : menus et affichage
- `m/` : modèles et textures

Le jeu en ligne relie les joueurs directement entre eux avec [PeerJS](https://peerjs.com), dont le serveur public sert seulement à se trouver. Tout le monde doit avoir la même version.

Le rendu utilise [Three.js](https://threejs.org). Three.js et PeerJS sont sous licence MIT.
