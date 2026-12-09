const systemTheme = window.matchMedia('(prefers-color-scheme: dark)')
function applyTheme() {
  let preference
  try { preference = localStorage.getItem('kampact.appearance') } catch { /* use system */ }
  document.documentElement.dataset.theme = ['light','dark'].includes(preference) ? preference : systemTheme.matches ? 'dark' : 'light'
}
applyTheme()
systemTheme.addEventListener('change', applyTheme)
window.addEventListener('storage', applyTheme)

if (location.pathname.endsWith('/registration-terms.html')) {
  const translations = {
    en: [
      'Registration in the KAMPACT open campus',
      'For registration, KAMPACT stores your email address in Firebase Authentication. Your first name, last name and the university you specify are stored in a Firestore profile. The Firestore database is in Warsaw.',
      'Your email is used to verify your address and recover access. Other campus participants see your first name and the first letter of your last name on materials you publish. The university in your profile is self-reported.',
      'For account questions or data deletion, contact '
    ],
    kk: [
      'KAMPACT ашық кампусына тіркелу',
      'Тіркелу үшін KAMPACT электрондық пошта мекенжайыңызды Firebase Authentication жүйесінде сақтайды. Атыңыз, тегіңіз және өзіңіз көрсеткен университет Firestore жүйесіндегі сауалнамада сақталады. Firestore дерекқоры Варшавада орналасқан.',
      'Электрондық пошта мекенжайыңызды растау және аккаунтқа кіруді қалпына келтіру үшін пайдаланылады. Кампус қатысушылары сіз жариялаған материалдардан атыңыз бен тегіңіздің бірінші әрпін көреді. Профильде университет өз мәліметіңіз бойынша көрсетіледі.',
      'Аккаунт немесе деректерді жою туралы сұрақтар бойынша мына мекенжайға жазыңыз: '
    ]
  }
  let language
  try { language = localStorage.getItem('kampact.language') } catch { /* use document language */ }
  const copy = translations[language]
  if (Array.isArray(copy)) {
    document.documentElement.lang = language
    document.title = copy[0]
    document.querySelector('h1').textContent = copy[0]
    const paragraphs = document.querySelectorAll('main p')
    paragraphs[0].textContent = copy[1]
    paragraphs[1].textContent = copy[2]
    paragraphs[2].firstChild.textContent = copy[3]
  }
}
