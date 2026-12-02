import { Routes, Route, Link } from 'react-router-dom';
import Register from './pages/Register';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Onboarding from './pages/Onboarding';
import ProtectedRoute from './components/ProtectedRoute';

function Home() {
  return (
    <div className="home">
      <nav className="home-nav">
        <div className="home-brand">
          <div className="dash-logo">M</div>
          <span>MyVidyon</span>
        </div>
        <div className="home-nav-links">
          <Link to="/login" className="home-link">
            Login
          </Link>
          <Link to="/register" className="home-btn small">
            Register
          </Link>
        </div>
      </nav>

      <section className="home-hero">
        <span className="home-badge">Intelligent Onboarding Platform</span>
        <h1>
          Join your institution
          <br />
          <span className="home-gradient">step by step</span>
        </h1>
        <p>
          Create your account, finish each step, upload your documents and
          submit your application. We guide you the whole way.
        </p>
        <div className="home-actions">
          <Link to="/register" className="home-btn">
            Get started
          </Link>
          <Link to="/login" className="home-btn ghost">
            I already have an account
          </Link>
        </div>
      </section>

      <section className="home-features">
        <div className="home-feature">
          <div className="home-icon">1</div>
          <h3>Guided steps</h3>
          <p>See your progress and what to do next, one step at a time.</p>
        </div>
        <div className="home-feature">
          <div className="home-icon">2</div>
          <h3>Document checks</h3>
          <p>
            Each file is checked on the server, and you see a clear reason if
            something is wrong.
          </p>
        </div>
        <div className="home-feature">
          <div className="home-icon">3</div>
          <h3>Built-in assistant</h3>
          <p>Ask questions about your steps and documents and get quick answers.</p>
        </div>
      </section>
    </div>
  );
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/register" element={<Register />} />
      <Route path="/login" element={<Login />} />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/onboarding"
        element={
          <ProtectedRoute>
            <Onboarding />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}

export default App;