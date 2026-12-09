import { repository as local, type InitiativeRepository } from './storage'
export const cloud = import.meta.env.MODE==='cloud' || (import.meta.env.MODE==='spark' && (/^\/account\/?$/.test(location.pathname) || location.hash.startsWith('#auth/') || new URLSearchParams(location.search).has('oobCode')))
const client=()=>import('./cloud/firebase')
export const repository:InitiativeRepository=cloud ? {
  async list(p){return (await client()).remote.list(p)},
  async threshold(p){return (await client()).remote.threshold(p)},
  async global(p){return (await client()).remote.global(p)},
  async execute(p,c){return (await client()).remote.execute(p,c)},
} : local
