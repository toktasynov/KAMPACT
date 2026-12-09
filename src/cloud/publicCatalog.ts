import type { Initiative, Status } from '../types'
import { database } from './firebase'
import { collection, getDocs, onSnapshot, type QuerySnapshot } from 'firebase/firestore'

export interface PublicIdea {
  publicCampus?:string; id:string; number:string; title:string; category:string; description:string; createdAt:string
  publishedAt:string; votes:number; queued:boolean; status:Exclude<Status,'declined'|'submitted'>; result?:string
}
// Editorial extract of the existing synthetic project. No private dossier is shipped here.
const concepts=[
 ['power','E01','Станции аренды пауэрбанков','Инфраструктура','Организовать выдачу переносных аккумуляторов рядом с учебными аудиториями.','Студент сможет зарядить телефон между занятиями.','Тестовые аккумуляторы, шкаф для хранения и ответственный за выдачу.','Начать с одной точки и измерить спрос и долю возвратов за неделю.'],
 ['library','E02','Продление работы библиотеки в период экзаменов','Образование','Проверить востребованность вечерних часов библиотеки в экзаменационные недели.','Больше времени для подготовки в тихом месте.','Согласованный график сотрудников, освещение и контроль доступа.','Открыть читальный зал на два дополнительных вечера и сравнить посещаемость.'],
 ['spaces','E03','Зоны индивидуальной и групповой работы','Пространства','Разделить доступное помещение на тихую зону и пространство для небольших команд.','Студенты смогут выбирать условия под индивидуальные и групповые задачи.','Переставляемая мебель, указатели и согласование с кампусом.','Проверить временную планировку и собрать добровольные отзывы.']
]
export function asPublicItem(row:PublicIdea):Initiative {
  return {publicCopy:true,id:row.id,number:row.number,title:row.title,category:row.category,description:row.description,
    status:row.status,publicVotes:row.votes,queued:row.queued,publishedAt:row.publishedAt,createdAt:row.createdAt,decisionNote:row.result,campus:row.publicCampus || 'public',location:'',author:'',
    published:true,history:[],solutions:[],supporters:[]}
}
export const examples:Initiative[]=concepts.map(([id,number,title,category,description,benefit,resources,pilot],index)=>({
 ...asPublicItem({id:'sample-'+id,number,title,category,description,status:'review',votes:0,queued:false,createdAt:'',publishedAt:''}),
 benefit,resources,samplePilot:pilot,sampleCampus:index===2?'south':'demo-defense'
}))
function readRows(docs:QuerySnapshot){
  return [...examples,...docs.docs.map(d=>asPublicItem({...d.data(),id:d.id} as PublicIdea))]
}
export async function watchPublicIdeas(update:(items:Initiative[])=>void,failed:()=>void){
  const {db}=await database()
  return onSnapshot(collection(db,'publicIdeas'),snapshot=>update(readRows(snapshot)),failed)
}
export async function loadPublicIdeas(){
  const {db}=await database()
  const docs=await getDocs(collection(db,'publicIdeas'))
  return readRows(docs)
}
