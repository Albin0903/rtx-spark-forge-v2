# API de la boutique « Brûlerie Nord »

Node 26, TypeScript exécuté directement par Node (types effacés à l'exécution), aucune dépendance.
- Modules ES. Tout import local porte l'extension : `import { formatEuro } from './money.ts'`. Types : `import type { Coffee } from './types.ts'`.
- Interdits, car Node ne les efface pas : `enum`, `namespace`, propriétés de constructeur (`constructor(private x)`), décorateurs.
- Tous les montants sont des **entiers en centimes**. Aucune fonction ne modifie ses arguments. Le temps vient toujours d'un paramètre (`now`, en millisecondes), jamais de `Date.now()` dans un module métier.
- Une erreur métier est `throw new ShopError(code, message)` de `./types.ts`.
- `src/types.ts` existe déjà : ne pas le modifier.
- Chaque tâche écrit `src/<module>.ts` et `tests/<module>.test.ts` (`node:test` + `node:assert/strict`), lance **seulement son propre test** : `node --test tests/<module>.test.ts`, et corrige jusqu'à ce qu'il passe.

## Modules (exports exacts)

`src/money.ts`
- `formatEuro(cents: number): string` : `123450` → `1 234,50 €` (espace ordinaire pour les milliers et avant €, signe `-` devant si négatif).
- `parseEuro(text: string): number` : accepte `12,5`, `12.50 €`, `1 234,50 €` ; sinon ShopError `bad_amount` (vide, lettres, plus de 2 décimales).
- `vatIncluded(totalCents: number, rate: number): number` : TVA contenue dans un prix TTC, arrondie au centime (`rate` 0.055 = 5,5 %).
- `splitCents(totalCents: number, weights: number[]): number[]` : partage au prorata, somme exacte ; méthode du plus grand reste, égalité départagée par le plus petit indice. Poids tous nuls → tout sur le premier.

`src/catalog.ts`
- `searchCoffees(coffees: Coffee[], query: CatalogQuery): CatalogPage` : `text` cherche dans nom, origine et notes, sans casse **ni accents** ; `roast` et `maxPrice` (inclus) filtrent ; `sort` : `price-asc`, `price-desc`, `name` (ordre français, `localeCompare` 'fr'), défaut = ordre d'entrée ; à prix égal, l'ordre d'entrée est gardé. `page` commence à 1 (défaut 1), `perPage` défaut 12, borné à 1–50. Une page au-delà de la fin donne `items: []`. `total` et `pages` portent sur les résultats filtrés (`pages` vaut au moins 1).

`src/inventory.ts`
- `class Inventory { constructor(stock: Record<string, number>) ; available(sku: string, now: number): number ; reserve(id: string, lines: OrderLine[], now: number, ttlMs?: number): void ; release(id: string): void ; commit(id: string, now: number): void }`
- `reserve` est tout ou rien : s'il manque un article, ShopError `out_of_stock` et rien n'est réservé. Deux lignes du même `sku` s'additionnent. Même `id` déjà actif → `duplicate_reservation`. `ttlMs` défaut 900000 ; une réservation est expirée quand `now >= début + ttl` et ne compte alors plus.
- `commit` retire définitivement du stock ; réservation inconnue ou expirée → `reservation_not_found`. `release` d'un id inconnu ne fait rien. `available` d'un sku inconnu = 0.

`src/cart.ts`
- `addLine(cart: OrderLine[], sku: string, qty: number): OrderLine[]` : fusionne le même sku, quantité entière ≥ 1 sinon `bad_quantity`, plafonne à 20 par sku.
- `setQty(cart, sku, qty): OrderLine[]` : 0 retire la ligne ; sku absent du panier → `not_in_cart` ; mêmes règles de quantité.
- `subtotal(cart: OrderLine[], coffees: Coffee[]): number` : sku inconnu → `unknown_sku`.

`src/promo.ts`
- `applyPromos(subtotalCents: number, codes: string[], promos: Promo[], now: number): PromoResult` : codes comparés sans casse et sans espaces autour, un même code ne compte qu'une fois. Refusés, avec leur raison dans `rejected` (code tel que saisi) : `unknown`, `expired` (`now >= expiresAt`), `min_total` (sous-total sous `minTotal`), `not_stackable`. Un code `stackable: false` ne s'applique que s'il est le premier accepté, et ensuite tout autre code est refusé (`not_stackable`) ; il est aussi refusé si un autre est déjà accepté. Remises `percent` : sur le sous-total d'origine, arrondies au centime. `fixed` : centimes. `free_shipping` : pose `freeShipping: true`. La remise totale ne dépasse jamais le sous-total.

`src/shipping.ts`
- `shippingCost(country: string, weightGrams: number, subtotalCents: number): number` : France `FR` : jusqu'à 500 g 490, jusqu'à 2000 g 690, au-delà 990 ; offert dès 4500 centimes de sous-total. `BE`, `LU`, `DE`, `CH`, `ES`, `IT` : jusqu'à 2000 g 990, au-delà 1490 ; offert dès 9000, **sauf `CH`**, jamais offert et majoré de 500. Bornes incluses. Pays en minuscules accepté. Autre pays → `country_not_served`. Poids ≤ 0 → `bad_weight`.

`src/orders.ts`
- `nextStatus(status: OrderStatus, event: OrderEvent): OrderStatus` : `pending` –pay→ `paid` –prepare→ `preparing` –ship→ `shipped` –deliver→ `delivered` ; `cancel` possible depuis `pending`, `paid`, `preparing` → `cancelled` ; `refund` depuis `delivered` ou `shipped` → `refunded`. Sinon ShopError `bad_transition`.
- `createOrder(id: string, lines: OrderLine[], totalCents: number, now: number): Order` : `lines` vide → `empty_order` ; statut `pending`, `history: [{ status: 'pending', at: now }]`.
- `advance(order: Order, event: OrderEvent, now: number): Order` : nouvel objet, historique complété.

`src/subscriptions.ts`
- `nextDeliveries(start: string, every: 'week' | 'two-weeks' | 'month', count: number): string[]` : dates ISO `AAAA-MM-JJ`, la première est `start`. Mensuel : même jour que `start` à chaque fois, ramené au dernier jour du mois s'il n'existe pas (`2027-01-31` → `2027-02-28` → `2027-03-31`). Calcul en UTC. Date invalide (y compris `2027-02-30`) → `bad_date` ; `count` hors 1–52 → `bad_count`.
- `skipDelivery(dates: string[], date: string): string[]` : retire cette date ; absente → `not_scheduled`.

`src/csv.ts`
- `parseCsv(text: string, separator?: string): string[][]` (RFC 4180) : séparateur défaut `;`, guillemets, `""` échappé, retours à la ligne dans un champ, fins de ligne `\n` ou `\r\n`, dernière ligne vide ignorée, BOM initial retiré ; guillemet jamais refermé → `bad_csv`.
- `toCsv(rows: (string | number)[][], separator?: string): string` : guillemets seulement si nécessaire (séparateur, guillemet, retour à la ligne), lignes finies par `\r\n`. Une cellule **texte** qui commence par `=`, `+`, `-` ou `@` est précédée d'une apostrophe (protection des tableurs) ; un nombre n'est pas touché.

`src/router.ts`
- `class Router { add(method: string, pattern: string, handler: Handler): this ; async handle(req: ApiRequest): Promise<ApiResponse> }` : motifs `/coffees/:sku`, paramètres décodés (`decodeURIComponent`) dans `req.params`. Une route fixe passe avant une route à paramètre, quel que soit l'ordre d'ajout. Barre finale ignorée. Chemin inconnu → `{ status: 404, body: { error: 'not_found' } }` ; chemin connu, autre méthode → 405 `method_not_allowed`. ShopError levée par le handler → 400 `{ error: code, message }`, sauf code `not_found` → 404. Autre erreur → 500 `{ error: 'internal' }` sans détail. Encodage invalide du chemin → 400 `bad_path`.

`src/store.ts`
- `class JsonStore<T> { constructor(path: string, initial: T) ; load(): Promise<T> ; save(value: T): Promise<void> ; update(change: (value: T) => T): Promise<T> }` : `load` rend une copie de `initial` si le fichier n'existe pas ; fichier illisible → `corrupt_store`. `save` crée le dossier, écrit un fichier temporaire puis `rename`. Des `update` lancés en même temps s'exécutent l'un après l'autre (aucune modification perdue) ; un `update` qui échoue ne bloque pas les suivants.

`src/api.ts`
- `createApi(deps: { coffees: Coffee[]; promos: Promo[]; stock: Record<string, number>; now: () => number }): Router`
- `GET /coffees` (requête : `text`, `roast`, `maxPrice`, `sort`, `page`, `perPage` en texte dans `req.query`) → 200 CatalogPage. `GET /coffees/:sku` → 200 avec `{ ...coffee, available }`, sinon 404 `not_found`.
- `POST /quote` corps `{ lines, country, codes? }` → 200 `Quote` (poids = somme de `weightGrams × qty` ; livraison calculée sur le sous-total **après remise**, 0 si `freeShipping` ; `vat` = TVA à 5,5 % contenue dans `total`). Lignes absentes ou vides → 400 `empty_order` ; quantités invalides → 400 `bad_quantity`.
- `POST /orders` même corps → 201 `Order` avec `totalCents` = total du devis ; réserve le stock sous l'identifiant de commande `CMD-0001`, `CMD-0002`… (une commande refusée ne consomme pas de numéro). `GET /orders/:id`. `POST /orders/:id/events` corps `{ event }` → 200 commande avancée ; `pay` valide (`commit`) le stock, `cancel` depuis `pending` le libère. Commande inconnue → 404 `not_found`.
