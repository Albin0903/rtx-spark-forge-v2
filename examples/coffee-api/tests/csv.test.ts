import test from 'node:test'
import assert from 'node:assert/strict'
import { parseCsv, toCsv } from '../src/csv.ts'
import { ShopError } from '../src/types.ts'

test('parse les champs simples, les champs vides et le séparateur par défaut', () => {
  assert.deepEqual(parseCsv('a;b;c'), [['a', 'b', 'c']])
  assert.deepEqual(parseCsv('a;;c;'), [['a', '', 'c', '']])
  assert.deepEqual(parseCsv(';a'), [['', 'a']])
  assert.deepEqual(parseCsv(''), [])
})

test('accepte les séparateurs personnalisés et retire le BOM initial', () => {
  assert.deepEqual(parseCsv('a,b\r\n1,2\r\n', ','), [['a', 'b'], ['1', '2']])
  assert.deepEqual(parseCsv('\uFEFFa;b\n'), [['a', 'b']])
})

test('gère les guillemets, les guillemets échappés et les sauts de ligne dans un champ', () => {
  assert.deepEqual(parseCsv('"a;b";"c""d"'), [['a;b', 'c"d']])
  assert.deepEqual(parseCsv('"first\nsecond";x\r\n"third\r\nfourth";y'), [
    ['first\nsecond', 'x'],
    ['third\r\nfourth', 'y'],
  ])
  assert.deepEqual(parseCsv('"";"a"'), [['', 'a']])
})

test('ignore la ligne vide finale et conserve les lignes réelles', () => {
  assert.deepEqual(parseCsv('a;b\r\n'), [['a', 'b']])
  assert.deepEqual(parseCsv('a;b\n\n'), [['a', 'b'], ['']])
  assert.deepEqual(parseCsv('a;b\r\n\r\n'), [['a', 'b'], ['']])
})

test('signale un guillemet jamais refermé avec ShopError bad_csv', () => {
  assert.throws(
    () => parseCsv('a;"never closed'),
    (error: unknown) => {
      assert.ok(error instanceof ShopError)
      assert.equal(error.code, 'bad_csv')
      return true
    },
  )
  assert.throws(() => parseCsv('"a""b'), (error: unknown) => {
    assert.ok(error instanceof ShopError)
    assert.equal(error.code, 'bad_csv')
    return true
  })
})

test('toCsv ne met des guillemets que lorsque c’est nécessaire', () => {
  const rows: (string | number)[][] = [
    ['simple', 'a;b', 'c"d', 'e\nf', 'g\rh', 12, -3],
    ['fin', 0],
  ]
  assert.equal(
    toCsv(rows),
    'simple;"a;b";"c""d";"e\nf";"g\rh";12;-3\r\nfin;0\r\n',
  )
  assert.equal(toCsv([]), '')
})

test('toCsv utilise le séparateur fourni et échappe les guillemets', () => {
  assert.equal(toCsv([['a,b', 'x"y', 'z']], ','), '"a,b","x""y",z\r\n')
})

test('protège les cellules texte dangereuses sans modifier les nombres', () => {
  assert.equal(
    toCsv([['=1+1', '+2', '-3', '@cmd', 'normal'], [1, -2, 0]]),
    "'=1+1;'+2;'-3;'@cmd;normal\r\n1;-2;0\r\n",
  )
})

test('la protection des formules est suivie de l’échappement CSV si besoin', () => {
  assert.equal(toCsv([['=a;b', '+x,y']], ','), "'=a;b,\"'+x,y\"\r\n")
})
