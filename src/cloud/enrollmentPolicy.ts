import { doc,getDoc } from 'firebase/firestore'
import { database,firebase } from './firebase'
export type EnrollmentPolicy={mode:'invitation'}|{mode:'students'|'testers'|'mailbox';inboxDigest?:string;openCampus?:string;campuses:Record<string,string>;termsVersion:string;termsPath:string}
const invitation:EnrollmentPolicy={mode:'invitation'}
export async function enrollmentPolicy():Promise<EnrollmentPolicy>{
  const {app}=await firebase(),project=app.options.projectId
  if(!project || project!==(import.meta.env.VITE_KAMPACT_STUDENT_ENROLLMENT_PROJECT || (import.meta.env.MODE==='spark'?'kampact-campus-2026':'')))return invitation
  const {db}=await database(),data=(await getDoc(doc(db,'enrollmentPolicy','current'))).data()
  if(!data || !['students','testers','mailbox'].includes(data.mode) || (data.mode==='mailbox' && !/^[a-f0-9]{64}$/.test(data.inboxDigest)) || data.project!==project || typeof data.termsVersion!=='string' || !data.termsVersion.trim() ||
     (data.mode==='students' && !/^\/[a-zA-Z0-9/_-]+\.html$/.test(data.termsPath)) || !data.campuses || !Object.keys(data.campuses).length ||
     !Object.entries(data.campuses).every(([k,v])=>/^[a-z0-9-]{1,60}$/.test(k)&&typeof v==='string'))return invitation
  return {mode:data.mode,inboxDigest:data.inboxDigest,openCampus:data.mode==='students' && data.openCampus==='demo-defense' ? data.openCampus : undefined,campuses:data.campuses,termsVersion:data.termsVersion,termsPath:data.termsPath}
}
