import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api';

const ringStyle = (percent) => ({
  background: `conic-gradient(#8b5cf6, #fb7c3c ${percent}%, rgba(255,255,255,0.12) ${percent}%)`,
});

function Dashboard() {
    const navigate = useNavigate();
  const location = useLocation();
  const justSubmitted = Boolean(location.state && location.state.justSubmitted);
  const [user, setUser] = useState(null);
  const [onboarding, setOnboarding] = useState(null);

  const clearLogin = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  };

  useEffect(() => {
    const token = localStorage.getItem('token');

    apiRequest('/auth/me', { token })
      .then((data) => {
        setUser(data.user);
        if (data.user.role !== 'ADMIN') {
          apiRequest('/onboarding', { token })
            .then((result) => setOnboarding(result))
            .catch(() => setOnboarding(null));
        }
      })
      .catch(() => {
        // The token is missing, invalid or expired
        clearLogin();
        navigate('/login');
      });
  }, [navigate]);

  const handleLogout = () => {
    clearLogin();
    navigate('/login');
  };

  if (!user) {
    return (
      <div className="container">
        <p>Loading...</p>
      </div>
    );
  }

  const isAdmin = user.role === 'ADMIN';
  const steps = onboarding ? onboarding.steps : [];
  const total = onboarding ? onboarding.totalCount : 0;
  const done = onboarding ? onboarding.completedCount : 0;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  const currentStep = steps.find((s) => s.status !== 'COMPLETED');
  const firstName = user.name.split(' ')[0];
  const statusText = user.onboardingStatus.replace(/_/g, ' ');

  return (
    <div className="dash">
      <aside className="dash-sidebar">
        <div className="dash-brand">
          <div className="dash-logo">M</div>
          <span>MyVidyon</span>
        </div>

        <div className="dash-menu-label">MENU</div>
        <button className="dash-nav active">Overview</button>
        {!isAdmin && (
          <button className="dash-nav" onClick={() => navigate('/onboarding')}>
            Onboarding
          </button>
        )}

        <div className="dash-spacer" />

        {!isAdmin && (
          <div className="dash-mini">
            <div className="ring" style={ringStyle(percent)}>
              <div className="ring-inner">{percent}%</div>
            </div>
            <div>
              <strong>Setup progress</strong>
              <small>
                {done} of {total} steps
              </small>
            </div>
          </div>
        )}

        <button className="dash-nav" onClick={handleLogout}>
          Logout
        </button>
      </aside>

      <main className="dash-main">
        <div className="dash-header">
          <div>
            <h2>Welcome back, {firstName}</h2>
            <p>Here is your onboarding at a glance.</p>
          </div>
          {!isAdmin && (
            <button
              className="dash-primary"
              onClick={() => navigate('/onboarding')}
            >
              {user.onboardingStatus === 'NOT_STARTED'
                ? 'Start onboarding'
                : 'Continue onboarding'}
            </button>
          )}
        </div>

                {justSubmitted && user.onboardingStatus === 'SUBMITTED' && (
          <div className="dash-banner">
            <div className="dash-banner-icon">✓</div>
            <div>
              <strong>Application submitted!</strong>
              <p>
                All your steps are completed and your documents are verified.
                Here is your summary.
              </p>
            </div>
          </div>
        )}

        <div className="dash-stats">
          <div className="dash-card">
            <div className="stat-label">Steps completed</div>
            <div className="stat-value">
              {done} / {total}
            </div>
          </div>
          <div className="dash-card">
            <div className="stat-label">Progress</div>
            <div className="stat-value">{percent}%</div>
          </div>
          <div className="dash-card">
            <div className="stat-label">Application status</div>
            <div className="stat-value" style={{ fontSize: '18px' }}>
              {statusText}
            </div>
          </div>
          <div className="dash-card">
            <div className="stat-label">Account</div>
            <div className="stat-value" style={{ fontSize: '18px' }}>
              {user.role}
            </div>
            <div className="stat-label">{user.email}</div>
          </div>
        </div>

        {!isAdmin && steps.length > 0 && (
          <div className="dash-card">
            <div className="dash-journey-head">
              <div className="ring big" style={ringStyle(percent)}>
                <div className="ring-inner">{percent}%</div>
              </div>
              <div>
                <h3>Your onboarding journey</h3>
                <p>
                  {done} of {total} steps complete
                </p>
              </div>
            </div>

            {steps.map((step) => {
              const isDone = step.status === 'COMPLETED';
              const isCurrent = currentStep && currentStep.key === step.key;
              const pill = isDone ? 'done' : isCurrent ? 'current' : 'locked';
              const label = isDone ? 'Done' : isCurrent ? 'Current' : 'Locked';

              return (
                <div key={step.key} className="dash-step">
                  <div className="dash-step-title">{step.title}</div>
                  <span className={`dash-pill ${pill}`}>{label}</span>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

export default Dashboard;