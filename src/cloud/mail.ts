import { sendEmailVerification, type Auth,type User } from 'firebase/auth'

import {language} from '../language'
import {publicSite} from '../publicSite'
export const mailSettings = { url: publicSite + '#auth/login' }
const delay = 60_000

export function retryAt(uid:string) {
  return Number(sessionStorage.getItem('kampact.mail.' + uid)) || 0
}
export async function verification(user:User,auth:Auth) {
  if (retryAt(user.uid) > Date.now()) throw Object.assign(new Error(), {code:'auth/too-many-requests'})
  // Reserve before awaiting the network so a double tap cannot send twice.
  sessionStorage.setItem('kampact.mail.' + user.uid, String(Date.now() + delay))
  auth.languageCode=language()
  await sendEmailVerification(user, mailSettings)
}
