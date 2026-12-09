import {useState} from 'react'
import {t} from '../language'
import type {Role,View} from '../types'
const steps=[
  ['Студент описывает идею и пользу для кампуса.','feed'],
  ['Сообщество голосует и отмечает интерес к использованию.','feed'],
  ['Университет оценивает предложение и ресурсы.','reviewQueue'],
  ['Партнёр отвечает на открытый запрос.','requests'],
  ['Команда согласует план пилота и критерий проверки.','lab'],
  ['Университет записывает измерение и наблюдение.','lab'],
  ['В досье сохраняется решение и его основание.','library'],
  ['Опыт внедрения можно предложить другому кампусу.','global'],
] as const
export function AboutKampact({go,role,demo}:{go:(v:View)=>void;role:Role|'guest';demo:boolean}) {
  const [index,setIndex]=useState(0)
  const [title,target]=steps[index]
  const allowed=role==='business'?['requests']:role==='admin'?['feed','reviewQueue','lab','library','global']:['feed','library','global']
  return <div className="about-notes"><section className="impact-evidence"><h2>{t('Как работает KAMPACT')}</h2><p>{t('KAMPACT объединяет студентов, университет и партнёров для развития кампуса.')}</p>
    {demo && <details className="guided-demo"><summary>{t('Пройти демомаршрут')}</summary><div><small>{t('Демонстрация')} · {index+1} / {steps.length}</small>
      <h3>{t(title)}</h3>{allowed.includes(target)?<button className="inline-link" onClick={()=>go(target)}>{t('Открыть раздел')} ↗</button>:<p>{t('Для этого шага выберите соответствующий профиль в меню демонстрации.')}</p>}
      <nav><button className="secondary-button" disabled={!index} onClick={()=>setIndex(index-1)}>{t('Назад')}</button><button className="secondary-button" disabled={index===steps.length-1} onClick={()=>setIndex(index+1)}>{t('Далее')}</button></nav>
    </div></details>}</section><section className="impact-evidence"><h2>{t('Изменения продукта')}</h2><ul><li>{t('В досье добавлены сравнение измерений и печать в PDF.')}</li><li>{t('В профиле собраны идеи, поддержка, запись на пилоты и отзывы.')}</li></ul></section></div>
}
