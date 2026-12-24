# Sorter

Jeu de tri néon sur étagères : sélectionne les objets de la première rangée pour les envoyer vers le haut et remplir des palettes de 3 éléments identiques, sans saturer la défausse.

## Règles

- Les choix sont présentés sur des plateformes/étagères empilées.
- La **première rangée** (devant) est visible et sélectionnable.
- La **rangée en dessous** est visible en transparence et non sélectionnable jusqu'à ce qu'elle soit révélée.
- Un objet sélectionné part vers le haut :
  - dans la **palette** de sa couleur, si elle est affichée,
  - sinon dans un des **5 blocs de défausse**.
- Une palette complète (3 identiques) rapporte des points. Elle est remplacée par une autre couleur, qui récupère ses objets dans la défausse.
- La partie est perdue si la défausse est pleine et qu'aucun objet de la première rangée ne trouve sa place.
- Chaque niveau a au moins une solution et devient plus difficile jusqu'au sixième.

## Contrôles

- **Clic** : sélectionner un objet de la première rangée
- **P** : pause / reprendre
- **R** : recommencer
