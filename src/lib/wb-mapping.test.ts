import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ARTICLE_OVERRIDES,
  extractItemsMultiplier,
  classifyFbsProduct,
  EXCLUDED_WB_SUBJECTS,
  FBS_CLASSIFICATION_SEMANTICS_VERSION,
  findSubjectTypes,
  getWbMappingVersion,
  mapWbOrderToProductKey,
  mapWbOrderToType,
// Node's native TypeScript runner requires the explicit extension.
// @ts-expect-error TS5097 is intentional for this standalone test command.
} from './wb-mapping.ts'

const REVERSE_CONTAINMENT_MAPPING_VERSION = 'c40ed2344d4317a6bfbdc523e3533236bc1aaeddf3c53a550acde1b3a8239dad'

const CURRENT_PRIMARY_MAPPINGS: Array<[string, string]> = [
  ['Плейсматы', 'плейсматы'],
  ['Сувениры религиозные', 'эзотерика'],
  ['Подушки внутренние', 'подушка внутренняя'],
  ['Подушки декоративные', 'подушка декоративная'],
  ['Подушки', 'подушка декоративная'],
  ['Наволочки декоративные', 'наволочка декоративная'],
  ['Наволочки', 'наволочка декоративная'],
  ['Карнавальные маски', 'маски'],
  ['Чехлы для бутылей', 'чехлы для бутылей'],
  ['Чехлы для чемоданов', 'чехлы на чемодан'],
  ['Чехлы на сиденья', 'накидки на сиденье'],
  ['Фартуки кухонные', 'фартуки'],
  ['Флаги', 'флаги'],
  ['Коврики пляжные', 'пляжные коврики'],
  ['Декор для одежды', 'шевроны'],
  ['Мешки для обуви', 'мешки для обуви'],
  ['Коврики для мыши', 'коврики для мыши'],
  ['Колышки и скобы садовые', 'колышки для пляжных ковриков'],
  ['Колышки для палаток', 'колышки для пляжных ковриков'],
  ['Брелоки', 'ремувки'],
  ['Пеналы', 'пеналы'],
  ['Гобелены', 'гобелен'],
  ['Аксессуары для фотосессий', 'аксессуары для фотосессии'],
  ['Аксессуары для фотосессии', 'аксессуары для фотосессии'],
  ['Постеры', 'постеры'],
  ['Фотофоны', 'фотофоны'],
  ['Фотофон', 'фотофоны'],
  ['Коврики для намаза', 'коврики для намаза'],
  ['Сумки пляжные', 'сумки пляжные'],
  ['Сумки хозяйственные', 'сумки хозяйственные (шоппер)'],
  ['Сумки-шопперы', 'сумки хозяйственные (шоппер)'],
  ['Сумки', 'сумки пляжные'],
  ['Скатерти', 'скатерти'],
  ['Салфетки', 'салфетки'],
  ['Дорожки кухонные', 'дорожки'],
  ['Снуды', 'снуды'],
  ['Пледы для животных', 'пледы для животных'],
  ['Пледы', 'плед'],
  ['Мягкие игрушки', 'мягкие игрушки'],
  ['Игрушки антистресс', 'игрушки антистресс'],
  ['Кольца для салфеток', 'кольца для салфеток'],
  ['Ткань', 'ткань'],
  ['Ткани для рукоделия', 'ткань'],
]

test('placemat packs retain one order and encode the physical item multiplier', () => {
  for (const [subject, article, count] of [
    ['Плейсматы', 'Листья_30х40_4шт', 4],
    ['Салфетки', 'Плейсмат_30х40_6_шт', 6],
    ['Подставки под горячее', 'Плэйсмат_набор_из_4', 4],
    ['Салфетки', 'PLACEMAT_набор6', 6],
  ] as const) {
    const key = mapWbOrderToProductKey(subject, article, '')
    assert.equal(key, `плейсматы набор ${count} шт`)
    assert.equal(extractItemsMultiplier(key!), count)
  }
  assert.equal(mapWbOrderToProductKey('Плейсматы', 'Листья_30х40_164шт', ''), 'плейсматы 30х40')
  assert.equal(mapWbOrderToType('Салфетки', 'Салфетка_40х40_6шт', ''), 'салфетки')
  assert.equal(mapWbOrderToType('Картины', 'Плейсмат_6шт', ''), null)
})

test('religious souvenirs are eligible without article markers or brand restrictions', () => {
  for (const [article, brand] of [
    ['Ведьма_68х68_ЭзотерикаРелигия_ГАБАРДИН_31143_ЗА', 'Зубахин'],
    ['Лотос_68х68_ЭзотерикаРелигия_ГАБАРДИН_31134_ЗА', 'Другой ИП'],
    ['SKU-001', 'Любой бренд'],
  ]) {
    assert.equal(mapWbOrderToType('Сувениры религиозные', article, brand), 'эзотерика')
    assert.deepEqual(classifyFbsProduct({ subject: 'Сувениры религиозные', article, brand }), {
      kind: 'eligible', productType: 'эзотерика', productDisplayName: 'Эзотерика',
    })
  }
  assert.deepEqual(findSubjectTypes('Сувениры религиозные'), ['эзотерика'])
})

test('esoteric article text does not allow unknown or blacklisted WB categories', () => {
  const article = 'Ведьма_68х68_Эзотерика_ГАБАРДИН_31143_ЗА'
  assert.deepEqual(classifyFbsProduct({ subject: 'Неизвестная категория', article, brand: '' }), {
    kind: 'blocked_unknown_category',
  })
  for (const subject of EXCLUDED_WB_SUBJECTS) {
    assert.deepEqual(classifyFbsProduct({ subject, article, brand: '' }), { kind: 'ignored_blacklist' })
  }
})

test('animal blankets use their specific WB category mapping', () => {
  assert.deepEqual(findSubjectTypes('Пледы для животных'), [
    'пледы для животных',
    'плед для животных',
  ])
  assert.equal(
    mapWbOrderToProductKey('Пледы для животных', 'ПледДляЖивотных_100х70', 'Любой бренд'),
    'пледы для животных 100х70',
  )
})

test('animal blanket mapping wins over the partial regular blanket subject', () => {
  assert.equal(
    mapWbOrderToType('Пледы для животных большие', 'animal_blanket', ''),
    'пледы для животных',
  )
})

test('regular blankets map identically for any entrepreneur brand', () => {
  assert.equal(mapWbOrderToType('Пледы', 'Плед_150х200', 'Бренд Бураго'), 'плед')
  assert.equal(mapWbOrderToType('Пледы', 'Плед_150х200', 'Бренд другого ИП'), 'плед')
  assert.deepEqual(findSubjectTypes('Пледы'), ['плед', 'пледы', 'плед флисовый'])
})

test('seat-cover WB cards map to a separate FBS supply category', () => {
  const article = 'ТаблицаУмножения_дляног_ОКСФОРД_33726_ЗА'

  assert.equal(mapWbOrderToType('Чехлы на сиденья', article, ''), 'накидки на сиденье')
  assert.equal(mapWbOrderToProductKey('Чехлы на сиденья', article, ''), 'накидки на сиденье')
  assert.deepEqual(
    classifyFbsProduct({ subject: 'Чехлы на сиденья', article, brand: '' }),
    {
      kind: 'eligible',
      productType: 'накидки на сиденье',
      productDisplayName: 'Накидки на сиденье',
    },
  )
})

test('Burago photo-session accessory subjects keep their own report category', () => {
  assert.deepEqual(findSubjectTypes('Аксессуары для фотосессий'), ['аксессуары для фотосессии'])
  assert.deepEqual(findSubjectTypes('Аксессуары для фотосессии'), ['аксессуары для фотосессии'])
  assert.equal(
    mapWbOrderToProductKey('Аксессуары для фотосессий', 'Фотофон_150х100', 'Бренд Бураго'),
    'аксессуары для фотосессии 150х100',
  )
})

test('posters and photo backgrounds remain separate report categories', () => {
  assert.equal(mapWbOrderToType('Постеры', 'Постер_60х90', 'Бренд Бураго'), 'постеры')
  assert.equal(mapWbOrderToType('Фотофон', 'Фотофон_100х150', 'Бренд Бураго'), 'фотофоны')
  assert.equal(mapWbOrderToType('Фотофоны', 'Фотофон_100х150', 'Бренд Бураго'), 'фотофоны')
  assert.equal(mapWbOrderToType('Неизвестная категория', 'Фотофон_100х150', 'Бренд Бураго'), null)
})

test('pencil cases keep their own report category', () => {
  assert.deepEqual(findSubjectTypes('Пеналы'), ['пеналы'])
  assert.equal(mapWbOrderToType('Пеналы', 'Пенал_20х5', 'Бренд Бураго'), 'пеналы')
  assert.equal(
    mapWbOrderToProductKey('Пеналы школьные', 'Пенал_20х5', 'Бренд Бураго'),
    'пеналы 20х5',
  )
})

test('FBS classification preserves every primary subject mapping that does not require a size', () => {
  for (const [subject, productType] of CURRENT_PRIMARY_MAPPINGS) {
    if (productType.startsWith('подушка ') || productType.startsWith('наволочка ')) continue
    const result = classifyFbsProduct({ subject, article: 'обычный артикул', brand: '' })
    assert.equal(result.kind, 'eligible', subject)
    if (result.kind === 'eligible') assert.equal(result.productType, productType, subject)
  }
})

test('FBS classification separates decorative pillowcases by normalized article size', () => {
  for (const [subject, article, size] of [
    ['Наволочки декоративные', 'ДЮСПО_40х40_НАВОЛОЧКА', '40х40'],
    ['Наволочки', 'ДЮСПО_45x45_НАВОЛОЧКА', '45х45'],
    ['Наволочки декоративные', 'ДЮСПО_150_Н_', '150х50'],
  ] as const) {
    assert.deepEqual(
      classifyFbsProduct({ subject, article, brand: '' }),
      {
        kind: 'eligible',
        productType: `наволочка декоративная ${size}`,
        productDisplayName: `Наволочка декоративная ${size}`,
      },
      article,
    )
  }
})

test('FBS classification also separates sublimation pillowcases by normalized article size', () => {
  assert.deepEqual(
    classifyFbsProduct({
      subject: 'Наволочки декоративные',
      article: 'ДЮСПО_40*40_ПОДСУБЛИМ',
      brand: '',
    }),
    {
      kind: 'eligible',
      productType: 'наволочки под сублимацию 40х40',
      productDisplayName: 'Наволочки под сублимацию 40х40',
    },
  )
  assert.deepEqual(
    classifyFbsProduct({
      subject: 'Наволочки декоративные',
      article: 'ДЮСПО_150_Н_СУБЛИМ',
      brand: '',
    }),
    {
      kind: 'eligible',
      productType: 'наволочки под сублимацию 150х50',
      productDisplayName: 'Наволочки под сублимацию 150х50',
    },
  )
})

test('FBS classification blocks decorative pillowcases with ambiguous or missing sizes', () => {
  assert.deepEqual(
    classifyFbsProduct({
      subject: 'Наволочки декоративные',
      article: 'ДЮСПО_40х40_45х45_НАВОЛОЧКА',
      brand: '',
    }),
    { kind: 'blocked_unknown_size' },
  )
  assert.deepEqual(
    classifyFbsProduct({ subject: 'Наволочки', article: 'ДЮСПО_НАВОЛОЧКА', brand: '' }),
    { kind: 'blocked_unknown_size' },
  )
  assert.deepEqual(
    classifyFbsProduct({
      subject: 'Наволочки декоративные',
      article: 'ДЮСПО_40х40_45х45_СУБЛИМ',
      brand: '',
    }),
    { kind: 'blocked_unknown_size' },
  )
})

test('FBS classification normalizes decorative pillow size separators', () => {
  for (const article of ['ДЮСПО_40х40', 'ДЮСПО_40x40', 'ДЮСПО_40*40']) {
    assert.deepEqual(
      classifyFbsProduct({ subject: 'Подушки декоративные', article, brand: '' }),
      {
        kind: 'eligible',
        productType: 'подушка декоративная 40х40',
        productDisplayName: 'Подушка декоративная 40х40',
      },
      article,
    )
  }
})

test('FBS classification keeps inner and decorative pillow keys distinct', () => {
  assert.deepEqual(
    classifyFbsProduct({ subject: 'Подушки внутренние', article: 'ДЮСПО_45х45', brand: '' }),
    {
      kind: 'eligible',
      productType: 'подушка внутренняя 45х45',
      productDisplayName: 'Подушка внутренняя 45х45',
    },
  )
  assert.deepEqual(
    classifyFbsProduct({ subject: 'Подушки декоративные', article: 'ДЮСПО_45х45', brand: '' }),
    {
      kind: 'eligible',
      productType: 'подушка декоративная 45х45',
      productDisplayName: 'Подушка декоративная 45х45',
    },
  )
})

test('FBS classification converts pillow short codes and deduplicates equal sizes', () => {
  assert.deepEqual(
    classifyFbsProduct({ subject: 'Подушки внутренние', article: 'ДЮСПО_150_П_', brand: '' }),
    {
      kind: 'eligible',
      productType: 'подушка внутренняя 150х50',
      productDisplayName: 'Подушка внутренняя 150х50',
    },
  )
  assert.deepEqual(
    classifyFbsProduct({ subject: 'Подушки декоративные', article: 'ДЮСПО_40х40_40x40', brand: '' }),
    {
      kind: 'eligible',
      productType: 'подушка декоративная 40х40',
      productDisplayName: 'Подушка декоративная 40х40',
    },
  )
})

test('FBS classification blocks pillows with ambiguous or missing sizes', () => {
  assert.deepEqual(
    classifyFbsProduct({ subject: 'Подушки внутренние', article: 'ДЮСПО_40х40_50х50', brand: '' }),
    { kind: 'blocked_unknown_size' },
  )
  assert.deepEqual(
    classifyFbsProduct({ subject: 'Подушки декоративные', article: 'ДЮСПО', brand: '' }),
    { kind: 'blocked_unknown_size' },
  )
})

test('FBS classification ignores every normalized blacklist subject before category mapping', () => {
  for (const subject of EXCLUDED_WB_SUBJECTS) {
    assert.deepEqual(
      classifyFbsProduct({
        subject: `  ${subject.toLocaleUpperCase('ru-RU')} большие  `,
        article: 'Постер_60х90',
        brand: '',
      }),
      { kind: 'ignored_blacklist' },
      subject,
    )
  }
})

test('FBS classification fails closed for empty and implausibly short subjects', () => {
  assert.deepEqual(
    classifyFbsProduct({ subject: '   ', article: 'ДЮСПО_40х40', brand: '' }),
    { kind: 'blocked_unknown_category' },
  )
  assert.deepEqual(
    classifyFbsProduct({ subject: 'По', article: 'Постер_60х90', brand: '' }),
    { kind: 'blocked_unknown_category' },
  )
  assert.deepEqual(
    classifyFbsProduct({ subject: 'Под', article: 'ДЮСПО_40х40', brand: '' }),
    { kind: 'blocked_unknown_category' },
  )
})

test('FBS classification blocks unknown subjects', () => {
  assert.deepEqual(
    classifyFbsProduct({ subject: 'Совершенно новая категория', article: 'Артикул', brand: '' }),
    { kind: 'blocked_unknown_category' },
  )
})

test('FBS classification falls back to mouse pads for the case-insensitive _коврик_ article token', () => {
  for (const article of ['ДевочкаАниме_коврик_20178_ЗА', 'ДевочкаАниме_КОВРИК_20178_ЗА']) {
    assert.deepEqual(
      classifyFbsProduct({ subject: 'Неизвестный предмет', article, brand: '' }),
      {
        kind: 'eligible',
        productType: 'коврики для мыши',
        productDisplayName: 'Коврики для мыши',
      },
      article,
    )
  }
})

test('FBS mouse-pad article fallback requires the underscore-delimited token', () => {
  for (const article of ['ДевочкаАниме_суперковрик_20178_ЗА', 'ДевочкаАниме_коврики_20178_ЗА']) {
    assert.deepEqual(
      classifyFbsProduct({ subject: 'Неизвестный предмет', article, brand: '' }),
      { kind: 'blocked_unknown_category' },
      article,
    )
  }
})

test('FBS mouse-pad article fallback does not override blacklist or known subject mappings', () => {
  const controls: Array<[string, string, ReturnType<typeof classifyFbsProduct>]> = [
    ['Коврики пляжные', 'Пляжный_коврик_20178', {
      kind: 'eligible',
      productType: 'пляжные коврики',
      productDisplayName: 'Пляжные коврики',
    }],
    ['Коврики для намаза', 'Намаз_коврик_20178', {
      kind: 'eligible',
      productType: 'коврики для намаза',
      productDisplayName: 'Коврики для намаза',
    }],
    ['Постеры', 'Постер_коврик_20178', {
      kind: 'eligible',
      productType: 'постеры',
      productDisplayName: 'Постеры',
    }],
    ['Картины', 'Картина_коврик_20178', { kind: 'ignored_blacklist' }],
  ]

  for (const [subject, article, expected] of controls) {
    assert.deepEqual(classifyFbsProduct({ subject, article, brand: '' }), expected, subject)
  }
})

test('FBS classification uses a readable default label and the approved tapestry label', () => {
  assert.deepEqual(
    classifyFbsProduct({ subject: 'Пледы', article: 'Плед_150х200', brand: '' }),
    { kind: 'eligible', productType: 'плед', productDisplayName: 'Плед' },
  )
  assert.deepEqual(
    classifyFbsProduct({ subject: 'Гобелены', article: 'Гобелен_100х150', brand: '' }),
    { kind: 'eligible', productType: 'гобелен', productDisplayName: 'Гобелены' },
  )
})

test('mapping version is a stable SHA-256 digest for unchanged mapping tables', () => {
  const first = getWbMappingVersion()
  assert.match(first, /^[a-f0-9]{64}$/)
  assert.equal(getWbMappingVersion(), first)
})

test('mapping version covers the current classification semantics', () => {
  assert.equal(FBS_CLASSIFICATION_SEMANTICS_VERSION, 'pillowcase-size-v4')
  assert.notEqual(getWbMappingVersion(), REVERSE_CONTAINMENT_MAPPING_VERSION)
})

test('mapping version is sensitive to the actual article override order', () => {
  const before = getWbMappingVersion()
  const first = ARTICLE_OVERRIDES[0]
  const second = ARTICLE_OVERRIDES[1]

  try {
    ARTICLE_OVERRIDES[0] = second
    ARTICLE_OVERRIDES[1] = first
    assert.notEqual(getWbMappingVersion(), before)
    assert.equal(getWbMappingVersion(), getWbMappingVersion())
  } finally {
    ARTICLE_OVERRIDES[0] = first
    ARTICLE_OVERRIDES[1] = second
  }
})

// The article/subject pair is the same rule for every seller and brand.
test('clothing stickers are separate from patches regardless of brand and article case', () => {
  for (const brand of ['', 'Ремувикс', 'Другой бренд']) {
    for (const article of ['наклейки', 'НАКЛЕЙКИ_набор', 'Товар_наклейки_123', 'шеврон_наклейки']) {
      assert.equal(mapWbOrderToType('Декор для одежды', article, brand), 'наклейки')
      assert.equal(mapWbOrderToProductKey('Декор для одежды', article, brand), 'наклейки')
    }
  }
  assert.equal(mapWbOrderToProductKey('Декор для одежды', 'Наклейки_8х5', ''), 'наклейки 8х5')
  assert.equal(mapWbOrderToProductKey('Декор для одежды', 'Шеврон_8х5', ''), 'шевроны 8х5')
  assert.equal(mapWbOrderToType('Декор для одежды', 'обычный артикул', ''), 'шевроны')
  assert.equal(mapWbOrderToType('Декор для одежды', '', ''), 'шевроны')
  assert.equal(mapWbOrderToType('Постеры', 'наклейки', ''), 'постеры')
  assert.equal(mapWbOrderToType('Декор для одежды', 'Шеврон', 'наклейки'), 'шевроны')
})

test('shared FBS classifier exposes stickers under their separate product type', () => {
  assert.deepEqual(classifyFbsProduct({ subject: 'Декор для одежды', article: 'НАКЛЕЙКИ_набор', brand: '' }), {
    kind: 'eligible', productType: 'наклейки', productDisplayName: 'Наклейки',
  })
})
