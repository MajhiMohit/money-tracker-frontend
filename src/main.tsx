import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'

// Open native calendar popup when clicking anywhere inside a date input
document.addEventListener('click', (event) => {
  const target = event.target
  if (target instanceof HTMLInputElement && target.type === 'date' && !target.disabled && !target.readOnly) {
    try {
      target.showPicker?.()
    } catch {
      // ignore if browser blocks showPicker
    }
  }
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
