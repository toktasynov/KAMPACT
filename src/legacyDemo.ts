import type { Initiative } from './types'

// Historical seed signatures are used only to recognize untouched examples in old browsers.
const originals = [
  ['cinema', 'Студенческий киноклуб', 'Культура', 'Выбирать фильмы вместе, устраивать показы после пар и обсуждать их с гостями.', 'Повод познакомиться с людьми с других факультетов через кино.'],
  ['studio', 'Лаборатория звука', 'Технологии', 'Собрать открытую мастерскую синтезаторов, полевых записей и звукового дизайна.', 'Можно попробовать работу со звуком и найти команду для первого трека.'],
  ['garden', 'Сад на подоконнике', 'Экология', 'Выращивать пряные травы вместе и обмениваться рассадой в кампусе.', 'Студенты смогут научиться ухаживать за растениями и обменяться опытом.'],
]

function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, v) => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v)
}

export function isUntouchedDemo(item: Initiative): boolean {
  const south = item.id === 'south-garden'
  const index = south ? 2 : originals.findIndex(([key]) => item.id === 'demo-' + key)
  if (index < 0) return false
  const [key, title, category, description, benefit] = originals[index]
  const at = '2026-12-07T' + (13 - index) + ':00:00.000Z'
  const expected: Partial<Initiative> = {
    id: item.id, title, category, description, benefit, location: '', author: 'Данияр К.', authorId: 'demo-student-b',
    createdAt: at, status: 'review', published: true, members: ['demo-student-b'], supporters: [], cover: '/covers/' + key + '.jpg',
    solutions: [{ id: key + '-proposal', kind: 'author', author: 'Данияр К.', description, createdAt: at }],
    history: [{ status: 'submitted', at, note: 'Предложена идея.' }, { status: 'review', at, note: 'Идея открыта для совместного развития.' }],
  }
  if (south) Object.assign(expected, {
    title: 'Сад в библиотеке', authorId: 'south-student', author: 'Студент Юга', status: 'scaled', members: [], solutions: [],
    pilot: { owner: 'Демо-команда библиотеки', dueDate: '2026-12-01', resources: 'Подоконник и контейнеры', budget: '12 000 ₸ (демо)',
      metric: 'Число растений через четыре недели', unit: 'растений', baseline: 0, target: 6, result: 5,
      observation: 'Демонстрационный вывод: нужен график полива на выходных.', decision: 'implement' },
    history: [{ status: 'scaled', at: '2026-12-07T09:00:00.000Z', note: 'Демонстрационный кейс для обмена опытом.' }],
  })
  const { number, campus = 'north', threshold, ...content } = item
  return Boolean(number) && campus === (south ? 'south' : 'north') && canonical(content) === canonical(expected)
}
