import {connectOperator} from './operator-auth.mjs'
import { initializeApp, applicationDefault } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'

export function configuration(env) {
  const emulator = env.KAMPACT_EMULATOR === '1'
  if (emulator) {
    if (env.KAMPACT_PROJECT && env.KAMPACT_PROJECT !== 'demo-kampact') throw Error('Проверьте идентификатор эмулятора.')
    for (const [key,value] of Object.entries({FIREBASE_AUTH_EMULATOR_HOST:'127.0.0.1:9099',FIRESTORE_EMULATOR_HOST:'127.0.0.1:8080'})) {
      if (env[key] && env[key] !== value) throw Error('Для эмулятора разрешён только локальный адрес.')
      env[key] = value
    }
    return {projectId:'demo-kampact',apiKey:'demo-kampact-key',authDomain:'localhost',emulator:true}
  }
  if (env.FIRESTORE_EMULATOR_HOST || env.FIREBASE_AUTH_EMULATOR_HOST || env.FIREBASE_AUTH_EMULATOR_HUB ||
      !env.KAMPACT_PROJECT || env.KAMPACT_PROJECT.startsWith('demo-') || !env.KAMPACT_WEB_API_KEY || !env.KAMPACT_AUTH_DOMAIN)
    throw Error('Задайте параметры реального Firebase или явно включите KAMPACT_EMULATOR=1.')
  return {projectId:env.KAMPACT_PROJECT,apiKey:env.KAMPACT_WEB_API_KEY,authDomain:env.KAMPACT_AUTH_DOMAIN,emulator:false}
}
export function connect() {
  const config = configuration(process.env)
  if(!config.emulator && process.env.KAMPACT_FIREBASE_CLI_LIB)return connectOperator(config)
  const app = initializeApp({projectId:config.projectId,...(config.emulator ? {} : {credential:applicationDefault()})})
  const db = getFirestore(app)
  db.settings({ignoreUndefinedProperties:true})
  return {config,db,auth:getAuth(app)}
}
