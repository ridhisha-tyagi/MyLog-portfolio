import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import Portfolio from './portfolio/Portfolio.jsx'
import { installPortfolioNetwork } from './portfolio/network.js'

installPortfolioNetwork()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Portfolio />
  </StrictMode>,
)
