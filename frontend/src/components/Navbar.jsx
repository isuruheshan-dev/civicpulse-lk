import { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import BrandIcon from './BrandIcon';
import '../styles/civic-brand.css';

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [openPath, setOpenPath] = useState(null);
  const open = openPath === location.pathname;
  const token = localStorage.getItem('token');
  let user = null;
  try { user = JSON.parse(localStorage.getItem('user')); } catch { /* malformed local storage */ }
  const close = () => setOpenPath(null);
  function handleLogout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    close();
    navigate('/login');
  }
  return (
    <header className="civic-header">
      <nav className="civic-nav" aria-label="Main navigation">
        <Link to="/" className="civic-brand" onClick={close} aria-label="CivicPulse LK home">
          <img src="/brand/civic-logo.webp" alt="CiviC" width="128" height="46" />
          <span className="civic-brand-name">CivicPulse <em>LK</em><small>REPORT · TRACK · RESOLVE</small></span>
        </Link>
        <button className="civic-menu-toggle" type="button" aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open} aria-controls="civic-nav-links" onClick={() => setOpenPath(open ? null : location.pathname)}><BrandIcon name={open ? 'close' : 'menu'} /></button>
        <div className={`civic-nav-links${open ? ' is-open' : ''}`} id="civic-nav-links">
          <NavLink end to="/" onClick={close}>Home</NavLink>
          <NavLink to="/issues" onClick={close}>Issues</NavLink>
          {token ? <>
            <NavLink to="/dashboard" onClick={close}>Dashboard</NavLink>
            {['admin','field_officer','finance_officer'].includes(user?.role) && <NavLink to="/finance" onClick={close}>Finance</NavLink>}
            {user?.role === 'admin' && <NavLink to="/admin/moderation" onClick={close}>Moderation</NavLink>}
            <span className="civic-nav-user" title={user?.full_name || user?.name || 'Citizen'}>{user?.full_name || user?.name || 'Citizen'}</span>
            <button type="button" className="civic-btn civic-btn-outline" onClick={handleLogout}><BrandIcon name="logout" size={19}/> Logout</button>
          </> : <>
            <span className="civic-nav-divider" aria-hidden="true" />
            <Link className="civic-btn civic-btn-outline" to="/login" onClick={close}><BrandIcon name="login" size={19}/> Login</Link>
            <Link className="civic-btn civic-btn-primary" to="/register" onClick={close}><BrandIcon name="users" size={19}/> Register</Link>
          </>}
        </div>
      </nav>
    </header>
  );
}
