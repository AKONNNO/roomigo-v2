// NotFound page — developed by Prince Korankye Akonno
import { Link } from 'react-router-dom';
import { Home, Search, Compass } from 'lucide-react';
import usePageTitle from '../hooks/usePageTitle';
import './NotFound.css';

const NotFound = () => {
  usePageTitle('Page Not Found — Roomigo');

  return (
    <div className="not-found-page">
      <div className="not-found-card">
        <div className="not-found-icon"><Compass size={44} /></div>
        <h1>404</h1>
        <h2>Page not found</h2>
        <p>The page you are looking for does not exist or has been moved.</p>
        <div className="not-found-actions">
          <Link to="/" className="not-found-btn primary"><Home size={16} /> Back to Home</Link>
          <Link to="/search" className="not-found-btn"><Search size={16} /> Browse Hostels</Link>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
