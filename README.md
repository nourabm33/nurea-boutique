# Nuréa Boutique

Vitrine statique en français pour une sélection Chogan. Le panier est conservé dans le navigateur. Les clients envoient le récapitulatif à Nuréa sur WhatsApp et obtiennent la confirmation du prix final, du stock et de la livraison. Aucun paiement ne transite par le site.

## Aperçu local

Ouvrir `site/index.html` dans un navigateur, ou servir le dossier avec `python -m http.server 8765 --directory site` depuis la racine du dépôt. Le projet se lance sans installation ni compilation.

## Catalogue

- `site/catalogue.js` contient les produits, références, variantes, prix indicatifs et liens vers les dix catalogues fournis. Les prix de novembre 2026 et des catalogues 2025 sont des repères. Chogan ou la conseillère confirme le total, le stock et la livraison.
- `site/recherche-parfums.js` associe les noms et marques de la liste de la boutique aux références Olfazeta. Les fiches indiquent l’inspiration olfactive et l’origine Olfazeta. Le code de la ligne du panier correspond au format sélectionné.
- Les articles hors sélection peuvent être ajoutés au panier par code catalogue. Le prix apparaît comme « à confirmer » lorsque le code ne permet pas de retrouver un prix dans la sélection.
- Les filtres femme, homme, mixte et enfant distinguent les parfums. La sélection du catalogue d’accessoires permet de retrouver les étuis nécessaires aux recharges Olfazeta de 15 ml.
- Les visuels de flacons identifiés comme indicatifs représentent une gamme. Le visuel éditorial de l’accueil a été généré à partir d’une nature morte de parfumerie, flacon ambré, roses et satin bordeaux. Les couvertures et photos de gammes viennent des catalogues et listes fournis. Les polices Instrument Serif et DM Sans sont auto-hébergées sous licence OFL.

## Lien Chogan

`site/boutique.config.js` accepte `choganShop` pour un lien de boutique ou un lien de commande réutilisable fourni par Chogan. Le champ `choganProducts` accepte les liens produits exacts, associés à leurs SKU. Le bouton Chogan apparaît lorsque le lien est renseigné. Il ouvre le parcours Chogan, où le client ajoute ou confirme les articles. La voie WhatsApp transmet déjà le panier complet. Un lien Smart Order créé pour une commande particulière doit être envoyé à ce client et peut contenir un panier déjà préparé par la conseillère.

Le répertoire de travail détaillé, qui comprend les anciennes références des documents fournis, est livré séparément.

## Hébergement gratuit et domaine

1. Dans Cloudflare, ouvrir **Workers & Pages**, choisir **Pages**, puis **Import an existing Git repository**. Connecter seulement le dépôt `nourabm33/nurea-boutique`.
2. Sélectionner la branche de production `main`, la configuration **None** et le dossier de sortie `site`. Laisser la commande de compilation vide. Une fois la PR fusionnée et le projet Cloudflare connecté, Cloudflare déploie la branche `main` et affiche son adresse `pages.dev`.
3. Après l’achat du domaine, ajouter `www.votredomaine.tld` dans **Custom domains** du projet Cloudflare. Chez GoDaddy, créer un CNAME `www` vers l’adresse `pages.dev`. Pour utiliser le domaine nu, ajouter le domaine comme zone Cloudflare et pointer ses serveurs de noms vers Cloudflare depuis GoDaddy.

[Guide de connexion du dépôt](https://developers.cloudflare.com/pages/get-started/git-integration/) · [Domaine personnalisé](https://developers.cloudflare.com/pages/configuration/custom-domains/)
