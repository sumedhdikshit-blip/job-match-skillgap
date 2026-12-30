import { Component, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/plus-jakarta-sans'
import './index.css'
import App from './App.jsx'

// after a new version goes online, an open page may ask for files that are gone
window.addEventListener('vite:preloadError', () => {
  if (sessionStorage.getItem('reloaded')) return
  sessionStorage.setItem('reloaded', '1')
  window.location.reload()
})

// show a message instead of a blank page if something breaks
class Safety extends Component {
  state = { broken: false }

  static getDerivedStateFromError() {
    return { broken: true }
  }

  render() {
    if (!this.state.broken) return this.props.children
    return (
      <main>
        <div className="card">
          <h2>Something went wrong</h2>
          <p>Reload the page and try again. Your files were not uploaded anywhere.</p>
          <button onClick={() => window.location.reload()}>Reload</button>
        </div>
      </main>
    )
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Safety>
      <App />
    </Safety>
  </StrictMode>,
)
