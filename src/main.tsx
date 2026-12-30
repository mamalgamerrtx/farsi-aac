import '@fontsource-variable/vazirmatn'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { fontReady } from './components/FitText'
import { keepAppFiles, newestFirst } from './lib/appFiles'
import { tidyAfterStop } from './lib/bringBack'
import { keepNewestVoices, keepVoices } from './lib/voices'
import './styles.css'

void Promise.all([fontReady(), newestFirst()]).then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  void keepVoices()
  void tidyAfterStop()
  void keepAppFiles(() => void keepNewestVoices())
})
