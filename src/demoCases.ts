import type { HistoryEntry, Initiative, Material, Pilot } from './types'

// Authored fixtures for the offline demonstration. Dates and decisions are part of the scenario.
const aliya={author:'Алия С.',authorId:'demo-current-student'}
const daniyar={author:'Данияр К.',authorId:'demo-student-b'}
function event(day:string,status:HistoryEntry['status'],note:string,stage?:string):HistoryEntry {
  return {at:day+'T10:00:00Z',status,note,stage,actor:'Ответственный университета',actorId:'demo-admin'}
}
function idea(id:string,number:string,title:string,category:string,location:string,description:string,benefit:string,day:string,author=aliya):Initiative {
  const at=day+'T08:00:00Z'
  return {id:'demo-'+id,number,title,category,location,description,benefit,...author,campus:'north',
    published:true,publishedAt:at,createdAt:at,status:'review',supporters:[],
    solutions:[{...author,id:id+'-plan',kind:'author',createdAt:at,description}],
    history:[{status:'review',at,actor:author.author,actorId:author.authorId,note:'Идея опубликована в кампусе.'}]}
}
function attach(file:string,name:string):Material {return {image:true,url:'/demo-materials/'+file,name}}
function startPilot(item:Initiative,day:string,plan:Pilot) {
  item.queued=true
  item.status='pilot'
  item.pilot={...plan,solutionId:item.solutions[0].id}
  item.registrations=[]
  item.history.push(event(day,'review','Согласованы место, ответственный и критерий испытания.','Согласование'),
    event(day,'pilot','Пилот согласован. '+plan.metric))
}

const yard=idea('courtyard','003','Учебные столы во дворе','Пространства','Внутренний двор',
  'Проверить, удобно ли готовиться к семинарам во дворе в тёплые дни. Начать с двух переносных столов под навесом, оставить проход к входу свободным.',
  'Малые группы смогут заниматься на воздухе между парами.','2026-12-05',daniyar)
yard.materials=[attach('courtyard.svg','Эскиз размещения столов')]

const library=idea('late-library','004','Вечерние часы библиотеки','Образование','Читальный зал',
  'В два вечера перед зачётами оставить часть зала открытой после обычного закрытия. Предложить запись на пробную смену, чтобы заранее подготовить места.',
  'Студенты с вечерними занятиями смогут поработать с книгами после пар.','2026-12-02')
library.materials=[attach('library-820.jpg','Пример места для вечерней работы')]
startPilot(library,'2026-12-08',{owner:'Команда библиотеки',startDate:'2026-12-10',dueDate:'2026-12-11',place:library.location,capacity:8,
  budget:'0',resources:'Читальные места и две согласованные дежурные смены',metric:'Посещения вечерних смен',unit:'посещений',baseline:0,target:8,observation:''})
library.registrations=[daniyar.authorId]
library.history.push({...event('2026-12-09','pilot','Запись на испытание','Участие в испытании'),actor:daniyar.author,actorId:daniyar.authorId})

const water=idea('water','005','Точка наполнения бутылок','Экология','Вход в учебный корпус',
  'На одну неделю поставить у входа диспенсер с поддоном и указателем. Дежурный проверит, помещаются ли высокие бутылки и свободен ли проход.',
  'Воду можно набрать в свою бутылку по дороге на занятия.','2026-11-30',daniyar)
water.partnerNeed='Для пробной точки нужны настольный диспенсер и сменная ёмкость.'
water.offers=[{id:'demo-water-loan',businessId:'demo-company',kind:'Оборудование',state:'Согласовано',description:'Предоставить диспенсер во временное пользование и забрать после испытания.'}]
water.history.push(event('2026-12-01','review',water.partnerNeed,'Запрос партнёрам'),
  {...event('2026-12-02','review','Получено предложение ресурсов.','Партнёрство'),actor:'Представитель бизнеса',actorId:'demo-company'},
  event('2026-12-03','review','Согласована временная передача диспенсера.','Партнёрство'))
startPilot(water,'2026-12-04',{owner:'Координатор кампуса',startDate:'2026-12-07',dueDate:'2026-12-11',place:water.location,
  budget:'0',resources:'Диспенсер партнёра, ёмкость и дежурный',metric:'Дни доступности точки в учебную неделю',unit:'дней',baseline:0,target:5,observation:''})
water.history.push(event('2026-12-07','pilot','Диспенсер установлен у входа. Дежурный открыл журнал наблюдений.','Начало испытания'))

const wifi=idea('seminar-wifi','006','Устойчивый Wi-Fi в семинарской','Технологии','Семинарская аудитория',
  'Перенастроить существующую точку доступа и сравнить загрузку учебного файла с трёх столов у окна. Проверку провести до первого занятия.',
  'Материалы семинара будут доступны с каждого ряда.','2026-11-27')
startPilot(wifi,'2026-12-01',{owner:'ИТ-команда кампуса',startDate:'2026-12-02',dueDate:'2026-12-07',place:wifi.location,
  resources:'Действующая точка доступа и тестовый ноутбук',budget:'0',metric:'Столы с полной загрузкой тестового файла',unit:'из 3',baseline:1,target:3,observation:''})
wifi.status='decision'
Object.assign(wifi.pilot!,{result:3,observation:'В демонстрационном замере файл загрузился со всех трёх столов. Проверка при полной аудитории ещё предстоит.'})
wifi.history.push(event('2026-12-08','decision',wifi.pilot!.observation))

const sockets=idea('desk-power','007','Розетки у рабочих столов','Инфраструктура','Читальный зал',
  'Проверить два варианта размещения доступных розеток у рабочих столов. Приложены примеры компоновки. Техническая служба сначала оценит возможность установки.',
  'Можно будет работать с ноутбуком, не протягивая кабель через проход.','2026-12-04')
sockets.materials=[attach('desk-820.jpg','Пример розетки у стола'),attach('workroom-820.jpg','Пример расстановки рабочих мест')]

const signs=idea('wayfinding','008','Указатели к учебным аудиториям','Инфраструктура','Галерея первого этажа',
  'Разместить у развилки коридора стрелки с диапазонами номеров аудиторий. Использовать сменные вставки в существующих держателях.',
  'Новичок увидит направление до поворота и сможет быстрее найти аудиторию.','2026-11-26',daniyar)
signs.status='implemented'
signs.decisionNote='В демонстрационном кампусе согласованы постоянные указатели в двух существующих держателях. Пилот не требовался.'
signs.implementation={owner:'Служба кампуса',resources:'Имеющиеся рамки и печать сменных вставок',cost:'0'}
signs.history.push(event('2026-12-02','review','Проверены номера аудиторий и расположение рамок.','Оценка'),
  event('2026-12-07','implemented',signs.decisionNote,'Прямое внедрение'))

const lounge=idea('window-seats','009','Скамья в проходной галерее','Пространства','Галерея первого этажа',
  'Поставить короткую скамью у окна между учебными блоками. Перед размещением проверить ширину прохода при открытых дверях.',
  'Ожидать следующую пару можно будет сидя.','2026-11-29')
lounge.status='declined'
lounge.published=false
lounge.decisionNote='В выбранном месте скамья сужает доступный проход. Для повторного предложения подойдёт ниша за пределами основного маршрута.'
lounge.history.push(event('2026-12-04','declined',lounge.decisionNote))

// Upgrade only untouched copies of these two earlier offline examples.
const earlierCases=[structuredClone(yard),structuredClone(lounge)]
startPilot(yard,'2026-12-06',{owner:'Команда кампуса',startDate:'2026-12-06',dueDate:'2026-12-07',place:yard.location,
  budget:'0',resources:'Два складных стола и навес',metric:'Время подготовки двух учебных мест',unit:'мин',baseline:12,target:8,observation:''})
yard.supporters=[aliya.authorId]
yard.interested=[aliya.authorId,daniyar.authorId]
yard.registrations=[aliya.authorId]
yard.evaluations={[aliya.authorId]:'Столы удобно переносить вдвоём. Для занятий нужен сухой настил.'}
Object.assign(yard.pilot!,{result:6,attendance:2,spent:0,decision:'implement',observation:'В пробной расстановке два места подготовили за шесть минут. Использование в дождь не проверяли.'})
yard.status='scaled'
yard.decisionNote='Сохранить расстановку для сухой погоды. Перед занятием проверить настил и свободный проход.'
yard.history.push(event('2026-12-07','decision',yard.pilot!.observation),event('2026-12-08','implemented',yard.decisionNote),
  event('2026-12-09','scaled','Для другого двора сначала проверить покрытие и ширину прохода.'))
const refusal=lounge.history.pop()!
startPilot(lounge,'2026-12-02',{owner:'Служба кампуса',startDate:'2026-12-02',dueDate:'2026-12-03',place:lounge.location,
  budget:'0',resources:'Рулетка и разметочная лента',metric:'Свободная ширина прохода',unit:'см',baseline:180,target:150,observation:''})
Object.assign(lounge.pilot!,{result:110,spent:0,decision:'close',observation:'Проверили контур скамьи разметочной лентой. В узком месте осталось 110 см. Мебель не устанавливали.'})
lounge.status='declined'
lounge.history.push(event('2026-12-03','decision',lounge.pilot!.observation),refusal)

export function upgradeImpactExample(record:Initiative):Initiative {
  const earlier=earlierCases.find(i=>i.id===record.id)
  if(!earlier)return record
  // Only numbering and the inherited campus threshold are assigned by the repository.
  const normalize=(value:Initiative)=>JSON.stringify({...value,number:undefined,threshold:undefined},(_,v)=>
    v && typeof v==='object' && !Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v)
  const replacement=earlier.id===yard.id?yard:lounge
  return normalize(earlier)===normalize(record)?{...structuredClone(replacement),number:record.number,threshold:record.threshold}:record
}

export const campusDemoCases=[yard,library,water,wifi,sockets,signs,lounge]
