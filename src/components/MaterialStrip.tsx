import { useRef, useState } from 'react'
import { Download, Expand, Paperclip, X } from 'lucide-react'
import type { Material } from '../types'
import { t } from '../language'
import { cloud } from '../runtime'

const sources:Record<string,{author:string;file:string;license:string;version:string}>={
  'library':{author:'SimonP',file:'Study_carrel.JPG',license:'by-sa',version:'3.0'},
  'desk':{author:'UTC Library',file:'UTC_Library_IMG_1089_(920554629).jpg',license:'by',version:'2.0'},
  'workroom':{author:'Julia Chandler / Libraries Taskforce',file:'Quiet_study_area_(35372223834).jpg',license:'by',version:'2.0'},
}
function demoPhoto(url:string) {return /^\/demo-materials\/(library|desk|workroom)-820\.jpg$/.exec(url)?.[1]}

export function MaterialStrip({files,localFiles=false}:{files:Material[];localFiles?:boolean}) {
  const [selected,setSelected]=useState<Material|null>(null)
  const [error,setError]=useState('')
  const dialog=useRef<HTMLDialogElement>(null)
  const local=!cloud || localFiles
  const credit=selected && sources[demoPhoto(selected.url) || '']
  const sketch=selected?.url==='/demo-materials/courtyard.svg'
  const example=local && files.some(f=>demoPhoto(f.url) || f.url==='/demo-materials/courtyard.svg')
  if(!files.length)return null
  return <section className="material-strip" aria-label={t('Вложения')}>
    <header><Paperclip size={13}/>{t(example?'Демонстрационные вложения':'Вложения')} <span>· {files.length}</span></header>
    <div className="material-tray">{files.map((file,index)=>{
      const photo=demoPhoto(file.url)
      const preview=local && file.image && (photo || file.url==='/demo-materials/courtyard.svg' || /^data:image\/(jpeg|png|webp);base64,/i.test(file.url) || (localFiles && file.url.startsWith('blob:')))
      return preview ? <button type="button" className="material-tile" key={index} onClick={()=>{setSelected(file);dialog.current?.showModal()}}>
        <span><img loading="lazy" alt="" width="96" height="66" src={photo?file.url.replace('820','220'):file.url}/><Expand size={13}/></span>
        {file.name}</button> : <a key={index} className="material-link" href={file.url} download={file.name} onClick={cloud && !localFiles ? async e=>{
          e.preventDefault();setError('')
          try {await (await import('../cloud/firebase')).downloadMaterial(file.url,file.name)} catch {setError('Не удалось скачать файл.')}
        }:undefined}><Download size={14}/>{file.name}</a>
    })}</div>
    {error && <p role="alert">{t(error)}</p>}
    <dialog ref={dialog} className="material-view" aria-label={selected?.name || t('Вложение')} onClose={()=>setSelected(null)} onCancel={e=>e.stopPropagation()}
      onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close()}}>
      {selected && <div className="material-sheet"><header><strong>{selected.name}</strong><button type="button" aria-label={t('Закрыть')} onClick={()=>dialog.current?.close()}><X size={18}/></button></header>
        <img alt={selected.name} src={selected.url}/>
        {(credit || sketch) && <p>{t(sketch?'Концептуальный эскиз демонстрационной инициативы.':'Демонстрационное фото из открытой коллекции.')} {credit && <><a href={'https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(credit.file)} target="_blank" rel="noreferrer">{credit.author}</a> · <a href={'https://creativecommons.org/licenses/'+credit.license+'/'+credit.version+'/'} target="_blank" rel="noreferrer">CC {credit.license.toUpperCase()} {credit.version}</a></>}</p>}
        <a className="material-download" href={selected.url} download={selected.name}><Download size={14}/>{t('Скачать файл')}</a>
      </div>}
    </dialog>
  </section>
}
