import { Moon, ScanLine, Sun } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useApp } from '../../context/AppContext'

const links = [['/scan', 'Scan'], ['/dashboard', 'Dashboard'], ['/review', 'Review'], ['/visualizer', 'Visualizer'], ['/history', 'History'], ['/learn', 'Learn'], ['/about', 'About & settings']]

export default function Navbar() {
  const { theme, setTheme } = useApp()
  return (
    <header className="app-header">
      <NavLink to="/" className="brand-mark"><span className="brand-icon"><ScanLine size={18} /></span><span>Code<span className="brand-accent">XRay</span></span></NavLink>
      <nav className="primary-nav" aria-label="Main navigation">
        {links.map(([to, label]) => (
          <NavLink key={to} to={to} className={({ isActive }) => `nav-link${isActive ? ' is-active' : ''}`}>{label}</NavLink>
        ))}
      </nav>
      <button className="theme-toggle" aria-label="Toggle theme" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
        {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
      </button>
    </header>
  )
}
