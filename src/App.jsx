// Developed by: Prince Korankye Akonno
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { BookingProvider } from './context/BookingContext';
import { PropertyProvider } from './context/PropertyContext';
import { FavoritesProvider } from './context/FavoritesContext';
import { NotificationsProvider } from './context/NotificationsContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ScrollToTop from './components/ScrollToTop';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import Search from './pages/Search';
import PropertyDetails from './pages/PropertyDetails';
import Login from './pages/Login';
import Register from './pages/Register';
import AuthCallback from './pages/AuthCallback';
import Dashboard from './pages/Dashboard';
import Admin from './pages/Admin';
import Manager from './pages/Manager';
import Payment from './pages/Payment';
import PaystackCheckout from './pages/PaystackCheckout';
import Receipt from './pages/Receipt';
import NotFound from './pages/NotFound';
import './App.css';

function App() {
  return (
    <AuthProvider>
      <BookingProvider>
        <PropertyProvider>
          <FavoritesProvider>
            <NotificationsProvider>
              <Router>
                <ScrollToTop />
                <div className="app">
                  <Navbar />
                  <main className="main-content">
                    <Routes>
                      <Route path="/" element={<Home />} />
                      <Route path="/search" element={<Search />} />
                      <Route path="/property/:id" element={<PropertyDetails />} />
                      <Route path="/login" element={<Login />} />
                      <Route path="/register" element={<Register />} />
                      <Route path="/auth/callback" element={<AuthCallback />} />
                      <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
                      <Route path="/admin" element={<ProtectedRoute roles={['admin']}><Admin /></ProtectedRoute>} />
                      <Route path="/manager" element={<ProtectedRoute roles={['manager', 'admin']}><Manager /></ProtectedRoute>} />
                      <Route path="/pay/:enquiryId" element={<ProtectedRoute><Payment /></ProtectedRoute>} />
                      <Route path="/paystack/:enquiryId" element={<ProtectedRoute><PaystackCheckout /></ProtectedRoute>} />
                      <Route path="/receipt/:enquiryId" element={<ProtectedRoute><Receipt /></ProtectedRoute>} />
                      <Route path="*" element={<NotFound />} />
                    </Routes>
                  </main>
                  <Footer />
                </div>
              </Router>
            </NotificationsProvider>
          </FavoritesProvider>
        </PropertyProvider>
      </BookingProvider>
    </AuthProvider>
  );
}

export default App;
