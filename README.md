# Go Travel – Circuits de Madagascar

Site statique, sans étape de build : https://go-travel-circuit.vercel.app

| Fichier | Rôle |
| --- | --- |
| `index.html` | Tout le contenu : circuits, étapes, chiffres, contact |
| `css/style.css` | Le style. Les couleurs des circuits sont en haut du fichier |
| `js/main.js` | La route animée, le menu et la demande par email |
| `originals/` | Photos d'origine (non publiées) |
| `images/` | Versions WebP publiées, générées depuis `originals/` |

## Voir le site en local

```bash
python3 -m http.server 8000
```

## Changer une photo

Remplacer le fichier dans `originals/` (`2-1` = photo d'ouverture du circuit 2, `2-2` = sa première étape, etc.), puis lancer le script, qui a besoin de la bibliothèque Python Pillow :

```bash
python3 scripts/optimize-images.py
```

Si les dimensions de la photo changent, mettre à jour `srcset`, `width` et `height` dans `index.html`.

## Changer le véhicule d'une étape

Sur `<ol class="road" data-v="ccbbpcp">`, une lettre par étape : `c` voiture, `b` bateau, `p` avion, `w` à pied.
