import React from 'react'
import ReactDOM from 'react-dom/client'
import './mono.css'
import './initiative-pieces.css'
import './mono-workspace.css'
import './mono-interactions.css'
import './role-artwork.css'
import './product-polish.css'
import './campus-atlas.css'
import './impact-system.css'
import App from './App'
import {language} from './language'
document.documentElement.lang=language()
if(import.meta.env.MODE==='spark' && 'serviceWorker' in navigator)window.addEventListener('load',()=>{void navigator.serviceWorker.register('/sw.js').catch(()=>{})})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
