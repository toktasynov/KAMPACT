import type { Initiative } from '../../types'

export const categories = ['Студенческая жизнь', 'Образование', 'Предпринимательство', 'Культура', 'Технологии', 'Экология', 'Пространства', 'Спорт', 'Сообщество', 'Инфраструктура', 'Другое']

export function proposal(item: Initiative) {
  return item.description || item.suggestedSolution || item.problem || ''
}


