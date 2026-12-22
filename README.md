# Go Travel – Circuits de Madagascar

Site statique, sans étape de build : https://go-travel-circuit.vercel.app

| Fichier | Rôle |
| --- | --- |
| `index.html` | Tout le contenu : circuits, étapes, chiffres, contact |
| `css/style.css` | Le style. Les couleurs des circuits sont en haut du fichier |
| `js/main.js` | La route animée, le menu et la demande par email |
| `originals/` | Photos d'origine (non publiées) |
| `retouches/` | Photos agrandies et corrigées (netteté, lumière), non publiées |
| `images/` | Versions WebP publiées, générées depuis `retouches/` puis `originals/` |

## Voir le site en local

```bash
python3 -m http.server 8000
```

## Changer une photo

1. Mettre la nouvelle photo dans `originals/` sous le même nom (par exemple `2-4.jpg`). Idéalement 2400 px de large ou plus.
2. Supprimer la version du même nom dans `retouches/`, sinon elle reste prioritaire.
3. Régler si besoin la position du sujet dans `FOCUS`, en haut de `scripts/optimize-images.py`.
4. Lancer le script, qui a besoin de la bibliothèque Python Pillow :

```bash
python3 scripts/optimize-images.py 2-4
```

`index.html` indique quelle photo illustre quelle étape (`images/2-4-…webp`). En dessous de 2400 px de large, retirer du `srcset` les tailles qui n'ont pas été générées.

## Changer le véhicule d'une étape

Sur `<ol class="road" data-v="ccbbpcp">`, une lettre par étape : `c` voiture, `b` bateau, `p` avion, `w` à pied.
