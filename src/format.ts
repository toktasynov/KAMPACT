function locale(){try{return typeof document==='undefined'?'ru':document.documentElement.lang || 'ru'}catch{return 'ru'}}
const number = () => new Intl.NumberFormat(locale(), { maximumFractionDigits: 2 })
const moneyPattern = /^(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[.,]\d{1,2})?(?:\s*₸)?$/u

export function isBudget(value: string) {
  if (!moneyPattern.test(value.trim())) return false
  const amount = Number(value.replace(/[\s₸]/gu, '').replace(',', '.'))
  return Number.isFinite(amount) && amount <= Number.MAX_SAFE_INTEGER / 100
}

export function formatBudget(value: string) {
  if (!isBudget(value)) return value
  return number().format(Number(value.replace(/[\s₸]/gu, '').replace(',', '.'))) + ' ₸'
}

export function dateLabel(value?: string, compact = false) {
  const noDate=locale()==='kk'?'Күні көрсетілмеген':locale()==='en'?'Date not specified':'Дата не указана'
  if (!value) return noDate
  const date = new Date(value.length === 10 ? value + 'T12:00:00' : value)
  if (!Number.isFinite(date.getTime())) return noDate
  const formatted = new Intl.DateTimeFormat(locale(), {day:'numeric',month:'short',year:compact ? undefined : 'numeric'}).format(date)
  if (locale()==='kk' && /M\d{2}/.test(formatted)) {
    return [String(date.getDate()).padStart(2,'0'),String(date.getMonth()+1).padStart(2,'0'),...(compact ? [] : [date.getFullYear()])].join('.')
  }
  return formatted
}

export function voteCount(count: number) {
  if(locale()==='en')return number().format(count)+(count===1?' vote':' votes')
  if(locale()==='kk')return number().format(count)+' дауыс'
  const last = count % 10
  const teen = count % 100 >= 11 && count % 100 <= 14
  const word = !teen && last === 1 ? 'голос' : !teen && last >= 2 && last <= 4 ? 'голоса' : 'голосов'
  return number().format(count) + ' ' + word
}
