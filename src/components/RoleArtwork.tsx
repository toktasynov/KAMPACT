import { useId } from 'react'
import { t } from '../language'
import type { Role } from '../types'

export type Audience = Role | 'guest'

const captions = {
  student: ['Атлас кампуса', 'Условная карта инициатив'],
  admin: ['Принятие решений', 'Досье · оценка · решение'],
  business: ['Сеть возможностей', 'Команды · ресурсы · проекты'],
  guest: ['Путь идеи', 'Идея · пилот · результат'],
} satisfies Record<Audience, [string, string]>

/* Small, solid silhouettes for places where the full illustration would lose detail. */
export function RoleMark({ audience, size = 20 }: { audience: Audience; size?: number }) {
  return <svg className="role-mark" width={size} height={size} viewBox="0 0 24 24"
    fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {audience === 'guest' && <><path d="m2.5 13 17-9-5 16-3.8-5.4L7.4 17l.6-4Z"/><path className="mark-ink" d="M8 13 19.5 4l-8.8 10.6"/></>}
    {audience === 'student' && <><path d="m2.5 7 6-2.5 6.5 2 6-2v14l-6 2-6.5-2-6 2Zm6-2.5v14M15 10v10"/><circle className="mark-dot" cx="15" cy="6.2" r="2.8"/></>}
    {audience === 'admin' && <><path d="M3.5 3.5h10v12h-10ZM6 7h5M6 10h3M8.5 15.5v4h7"/><path className="mark-ink" d="m14.5 16.5 2.7 2.7 4.5-5.4"/></>}
    {audience === 'business' && <><path d="m3 14 6-6 5 5 5-6"/><path d="m2 13 3-3 3 3-3 3Zm4-6 3-3 3 3-3 3Zm5 7 3-3 3 3-3 3Z"/><circle className="mark-dot" cx="19" cy="7" r="3"/></>}
  </svg>
}

/* A conceptual campus plan, drawn as a relief print. Pins are illustrative. */
function CampusMap({ hatch }: { hatch: string }) {
  return <>
    <g transform="matrix(1 -.23 .28 .83 -15 34)">
      <path className="print-ghost" d="M12 9h66v33H12zM99 8h66v39H99zM12 58h51v49H12zM116 63h47v45h-47z"/>
      <path className="print-shadow" d="m12 25 5 7h36l3 4h10l-5-7zM107 36l6 7h39l-6-7zM146 12l6 7v24l-6-7zM17 94l5 6h26l-5-6z"/>
      <path className="print-paper" d="M12 14h49v15H49v-4H12zM107 12h39v24h-39zM17 67h26v27H17z"/>
      <path fill={hatch} d="M12 14h16v11H12zM107 12h39v7h-39zM17 67h8v27h-8z"/>
      <path className="print-fine" d="M32 20h21m61 5h24m-24 5h24M30 75v12m5-12v12"/>
      <rect className="print-paper" x="120" y="67" width="34" height="27" rx="5"/>
      <g className="print-fine"><rect x="123" y="70" width="28" height="21" rx="2"/><path d="M137 70v21m-14-15h4v9h-4m28-9h-4v9h4"/><circle cx="137" cy="80.5" r="4"/></g>
      <path className="print-ghost" d="M5 45h77l18 11h69M82 2v42L69 59v55M96 4v37l12 11v60"/>
      <path className="print-trail rail-route" pathLength="1" d="M27 52h46l16-19h8m-24 19 15 13v12h22"/>
      <circle className="print-stop map-pin pin-one" cx="27" cy="52" r="3"/>
      <circle className="print-stop map-pin pin-two" cx="97" cy="33" r="3"/>
      <circle className="print-solid map-pin pin-three" cx="110" cy="77" r="3"/>
      <g className="print-park"><circle cx="59" cy="77" r="4"/><circle cx="57" cy="87" r="4"/><circle cx="153" cy="50" r="3"/></g>
    </g>
    <path className="print-line" d="M117 73V45"/><path className="print-spot print-flag" d="m117 44 20-5-2 5 3 3-21 5z"/>
  </>
}

function DecisionPrint({ hatch }: { hatch: string }) {
  return <>
    <path className="print-ghost" d="M22 17v105m145-105v105M15 31h160M15 94h160" strokeDasharray="1 4"/>
    <path className="print-shadow file-back" d="M70 13h51v48H70z"/>
    <path className="print-paper file-mid" d="M65 10h51v47H65z"/>
    <g className="file-front"><path className="print-sheet" d="M60 6h44l7 7v39H60z"/>
    <path fill={hatch} d="M61 7h9v44h-9z"/>
    <path className="print-fine" d="M104 6v8h7M77 20h22m-22 7h17m-17 7h22"/></g>
    <path className="print-line rail-route" pathLength="1" d="M89 57v9m-15 15H42v20m62-20h40v20"/>
    <path className="print-stop" d="m89 65 16 16-16 16-16-16z"/>
    <circle className="print-solid" cx="89" cy="81" r="3.5"/>
    <path className="print-ghost" d="M26 103h32v20H26z"/>
    <path className="print-line" d="m36 111 4-4m-4 4 4 4m-4-4h8q5 0 5 6"/>
    <g className="decision-slip"><path className="print-paper" d="M128 103h32v20h-32z"/>
    <path className="print-tick" pathLength="1" d="m137 113 4 4 9-10"/></g>
  </>
}

function ResourceNetwork({ hatch }: { hatch: string }) {
  return <>
    <path className="print-ghost" d="M30 31 69 16 146 36 165 84 122 112 47 103ZM30 31l17 72 99-67m-77-20 53 96" strokeDasharray="2 4"/>
    <g className="print-line"><path className="rail-route" pathLength="1" d="m30 31 60 39 56-34M90 70l32 42M47 103l43-33 75 14"/><path d="m69 16 21 54" strokeDasharray="3 4"/></g>
    <g className="supply-node"><path className="print-paper" d="m30 19 11 6v13l-11 6-11-6V25z"/>
    <path className="print-fine" d="m19 25 11 6 11-6m-11 6v13"/></g>
    <circle className="print-stop" cx="69" cy="16" r="4"/>
    <circle className="print-stop" cx="165" cy="84" r="4"/>
    <g className="need-node"><circle className="print-paper" cx="146" cy="36" r="10"/>
    <circle className="print-fine" cx="146" cy="36" r="4"/></g>
    <path className="print-paper" d="M37 96h20v14H37z"/><path fill={hatch} d="M38 97h18v12H38z"/>
    <path className="print-paper" d="m122 102 10 10-10 10-10-10z"/>
    <g className="network-hub"><path className="print-shadow" d="m90 49 23 17v14L90 97 67 80V66z"/>
    <path className="print-spot" d="m90 49 23 17-23 17-23-17z"/>
    <path className="print-cut" d="m79 66 11-8 11 8-11 8z"/></g>
  </>
}

function IdeaFlight({ hatch }: { hatch: string }) {
  return <>
    <path className="print-ghost" d="M12 111h164M22 15v102m144-102v102" strokeDasharray="1 5"/>
    <path className="print-trail rail-route" pathLength="1" d="M30 101c22-2 50-15 48-29-3-12-18-9-18 2 0 16 31 12 57-16"/>
    <path className="print-paper" d="m12 100 23-8 14 9-24 9z"/><path fill={hatch} d="m12 100 12-4 13 9-12 5z"/>
    <path className="print-fine" d="m26 100 8-3 6 4"/>
    <path className="print-paper" d="m48 49 25-12-7 20-6-7-7 5 1-7z"/><path className="print-fine" d="m54 48 19-11-13 13"/>
    <g className="print-plane">
    <path className="print-shadow" d="m92 52 79-31-22 61-24-22-16 11 3-15z"/>
    <path className="print-paper" d="m88 47 80-31-23 60-24-22-16 11 3-15z"/>
    <path className="print-sheet" d="m88 47 80-31-60 34z"/>
    <path className="print-spot" d="m108 50 60-34-47 38-16 11z"/>
    <path fill={hatch} d="m121 54 47-38-30 47z"/>
    </g>
  </>
}

const prints = { guest: IdeaFlight, student: CampusMap, admin: DecisionPrint, business: ResourceNetwork }

export function RoleArtwork({ audience }: { audience: Audience }) {
  const hatchId = useId()
  const Print = prints[audience]
  const [title, detail] = captions[audience]
  return <div className="rail-atlas" data-print={audience} aria-hidden="true">
    <figure className="role-print">
      <svg viewBox="0 0 184 132" fill="none" focusable="false" className="role-plate">
        <defs><pattern id={hatchId} width="4" height="4" patternUnits="userSpaceOnUse">
          <path d="M-1 1 1-1M0 4 4 0m-1 5 2-2" className="print-hatch"/>
        </pattern></defs>
        <Print hatch={`url(#${hatchId})`}/>
      </svg>
      <figcaption><strong>{t(title)}</strong><span>{t(detail)}</span></figcaption>
    </figure>
  </div>
}
