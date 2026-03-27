import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import App from './App.jsx'
import NewsDetail from './pages/NewsDetail.jsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<App />} />
        <Route path="/admin" element={<App adminDefault={true} />} />
        <Route path="/noticia/:slug" element={<NewsDetail />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>,
)
