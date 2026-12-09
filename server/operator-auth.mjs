import { createRequire } from 'node:module'
import { join } from 'node:path'
import { OAuth2Client, GoogleAuth } from 'google-auth-library'
import { Firestore } from '@google-cloud/firestore'
import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
export function connectOperator(config) {
  const require=createRequire(import.meta.url),cli=require(join(process.env.KAMPACT_FIREBASE_CLI_LIB,'auth.js'))
  const session=cli.getGlobalDefaultAccount()
  if(!session)throw Error('Войдите через Firebase CLI.')
  const oauth=new OAuth2Client()
  oauth.refreshHandler=async()=>{
    const token=(await cli.getAccessToken(session.tokens.refresh_token,[])).access_token
    if(process.env.KAMPACT_QA_OPERATOR==='1')return {access_token:token,expiry_date:Date.now()+120000}
    const email='kampact-runtime@'+config.projectId+'.iam.gserviceaccount.com'
    const r=await fetch('https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/'+email+':generateAccessToken',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({scope:['https://www.googleapis.com/auth/cloud-platform'],lifetime:'3600s'})})
    if(!r.ok)throw Error('Не удалось получить полномочия обработчика: '+r.status)
    const data=await r.json()
    return {access_token:data.accessToken,expiry_date:Date.parse(data.expireTime)}
  }
  const credential={
    async getAccessToken(){
      const {token}=await oauth.getAccessToken()
      const remaining=Math.floor((oauth.credentials.expiry_date-Date.now())/1000)
      return {access_token:token,expires_in:Math.max(1,remaining)}
    }
  }
  const app=initializeApp({projectId:config.projectId,credential})
  const db=new Firestore({projectId:config.projectId,auth:new GoogleAuth({authClient:oauth,projectId:config.projectId}),ignoreUndefinedProperties:true})
  return {config,db,auth:getAuth(app)}
}
