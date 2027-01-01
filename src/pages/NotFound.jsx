// NotFound page — developed by Prince Korankye Akonno
import { Link } from 'react-router-dom';
import { Home, Search, KeyRound, Compass } from 'lucide-react';
import usePageTitle from '../hooks/usePageTitle';
import './NotFound.css';

const NotFound = () => {
  usePageTitle('404 — Page Moved Out | Roomigo');

  return (
    <div className="not-found-page">
      <div className="not-found-scene">
        <span className="nf-float nf-float-1"><KeyRound size={18} /></span>
        <span className="nf-float nf-float-2"><Compass size={20} /></span>

        <div className="nf-house" aria-hidden="true">
          <div className="nf-chimney" />
          <div className="nf-roof" />
          <div className="nf-wall">
            <div className="nf-window">404</div>
            <div className="nf-door" />
          </div>
        </div>

        <h1 className="nf-title">Uh-oh, this page moved out</h1>
        <p className="nf-sub">
          The address you tried doesn&rsquo;t have any vacancies — it may have
          been moved or never existed.
        </p>

        <div className="nf-actions">
          <Link to="/" className="nf-btn nf-btn-primary">
            <Home size={16} /> Back to Home
          </Link>
          <Link to="/search" className="nf-btn">
            <Search size={16} /> Browse Hostels
          </Link>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
