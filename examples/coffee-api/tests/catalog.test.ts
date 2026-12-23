import test from 'node:test'
import assert from 'node:assert/strict'
import { searchCoffees } from '../src/catalog.ts'
import type { Coffee } from '../src/types.ts'

function coffee(
  sku: string,
  name: string,
  origin: string,
  notes: string[],
  roast: Coffee['roast'],
  priceCents: number,
): Coffee {
  return { sku, name, origin, notes, roast, priceCents, weightGrams: 250 }
}

const coffees: Coffee[] = [
  coffee('A', 'Café Éthiopien', 'Addis-Abeba', ['Floral', 'Citron'], 'light', 1200),
  coffee('B', 'Expresso Noir', 'Brésil', ['Chocolat', 'Cacao'], 'dark', 800),
  coffee('C', 'Colombie Douce', 'Colombie', ['Miel', 'Noisette'], 'medium', 1000),
  coffee('D', 'Rôti Forestier', 'France', ['Boisé', 'Épicé'], 'dark', 1000),
  coffee('E', 'Lait de noisette', 'Belgique', ['Vanille'], 'light', 1500),
]

function skus(items: Coffee[]): string[] {
  return items.map((item) => item.sku)
}

test('recherche insensible à la casse et aux accents dans le nom', () => {
  assert.deepEqual(skus(searchCoffees(coffees, { text: 'cafe ethiopien' }).items), ['A'])
  assert.deepEqual(skus(searchCoffees(coffees, { text: 'CAFÉ ÉTHIOPIEN' }).items), ['A'])
  assert.deepEqual(skus(searchCoffees(coffees, { text: 'expresso noir' }).items), ['B'])
})

test('recherche dans l’origine et chaque note', () => {
  assert.deepEqual(skus(searchCoffees(coffees, { text: 'bresil' }).items), ['B'])
  assert.deepEqual(skus(searchCoffees(coffees, { text: 'BOISE' }).items), ['D'])
  assert.deepEqual(skus(searchCoffees(coffees, { text: 'citron' }).items), ['A'])
  assert.deepEqual(skus(searchCoffees(coffees, { text: 'cacao' }).items), ['B'])
  assert.deepEqual(searchCoffees(coffees, { text: 'introuvable' }).items, [])
})

test('filtre par roast et maxPrice inclusif', () => {
  assert.deepEqual(skus(searchCoffees(coffees, { roast: 'dark' }).items), ['B', 'D'])
  assert.deepEqual(skus(searchCoffees(coffees, { maxPrice: 1000 }).items), ['B', 'C', 'D'])
  assert.deepEqual(
    skus(searchCoffees(coffees, { roast: 'dark', maxPrice: 1000 }).items),
    ['B', 'D'],
  )
  assert.deepEqual(
    skus(searchCoffees(coffees, { roast: 'light', maxPrice: 1000 }).items),
    [],
  )
})

test('trip par prix croissant stable et ordre d’entrée conservé à prix égal', () => {
  const result = searchCoffees(coffees, { sort: 'price-asc' })
  assert.deepEqual(skus(result.items), ['B', 'C', 'D', 'A', 'E'])
  assert.deepEqual(skus(coffees), ['A', 'B', 'C', 'D', 'E'])
})

test('trip par prix décroissant stable à prix égal', () => {
  const result = searchCoffees(coffees, { sort: 'price-desc' })
  assert.deepEqual(skus(result.items), ['E', 'A', 'C', 'D', 'B'])
})

test('trip français par nom', () => {
  const result = searchCoffees(coffees, { sort: 'name' })
  assert.deepEqual(
    result.items.map((item) => item.name),
    ['Café Éthiopien', 'Colombie Douce', 'Expresso Noir', 'Lait de noisette', 'Rôti Forestier'],
  )
})

test('sans tri, conserve l’ordre d’entrée après filtrage', () => {
  const result = searchCoffees(coffees, { roast: 'dark' })
  assert.deepEqual(skus(result.items), ['B', 'D'])
})

test('pagination par défaut : twelve éléments et pages au moins égal à un', () => {
  const many = Array.from({ length: 25 }, (_, index) =>
    coffee(String(index), `Café ${index}`, 'Origine', ['Note'], 'medium', 100),
  )
  const first = searchCoffees(many, {})
  assert.equal(first.items.length, 12)
  assert.equal(first.total, 25)
  assert.equal(first.page, 1)
  assert.equal(first.pages, 3)
  assert.deepEqual(skus(first.items), many.slice(0, 12).map((item) => item.sku))

  const second = searchCoffees(many, { page: 2 })
  assert.deepEqual(skus(second.items), many.slice(12, 24).map((item) => item.sku))
  assert.equal(second.page, 2)

  const empty = searchCoffees([], {})
  assert.deepEqual(empty, { items: [], total: 0, page: 1, pages: 1 })
})

test('perPage borné entre 1 et 50', () => {
  const many = Array.from({ length: 60 }, (_, index) =>
    coffee(String(index), `Café ${index}`, 'Origine', ['Note'], 'medium', 100),
  )
  assert.equal(searchCoffees(many, { perPage: 0 }).items.length, 1)
  assert.equal(searchCoffees(many, { perPage: -4 }).items.length, 1)
  assert.equal(searchCoffees(many, { perPage: 1 }).items.length, 1)
  assert.equal(searchCoffees(many, { perPage: 50 }).items.length, 50)
  assert.equal(searchCoffees(many, { perPage: 500 }).items.length, 50)
  assert.equal(searchCoffees(many, { perPage: 500 }).pages, 2)
})

test('page minimal à un et page au-delà de la fin vide', () => {
  assert.equal(searchCoffees(coffees, { page: 0 }).page, 1)
  assert.equal(searchCoffees(coffees, { page: -2 }).page, 1)

  const beyond = searchCoffees(coffees, { page: 99, perPage: 2 })
  assert.deepEqual(beyond.items, [])
  assert.equal(beyond.total, 5)
  assert.equal(beyond.page, 99)
  assert.equal(beyond.pages, 3)

  const filteredBeyond = searchCoffees(coffees, { text: 'dark', page: 4, perPage: 1 })
  assert.deepEqual(filteredBeyond.items, [])
  assert.equal(filteredBeyond.total, 0)
  assert.equal(filteredBeyond.pages, 1)
})

test('total et pages portent sur les résultats filtrés', () => {
  const result = searchCoffees(coffees, { maxPrice: 1000, perPage: 2, page: 2 })
  assert.equal(result.total, 3)
  assert.equal(result.pages, 2)
  assert.equal(result.page, 2)
  assert.deepEqual(skus(result.items), ['D'])
})
