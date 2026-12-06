import React from 'react';
import { LmsProvider, useLms } from './context/LmsContext';
import { Shell } from './components/Shell';
import { SignInPage } from './pages/SignInPage';
import { StudentViews } from './pages/StudentViews';
import { ParentViews } from './pages/ParentViews';
import { MentorViews } from './pages/MentorViews';
import { AdminViews } from './pages/AdminViews';
import { HqViews } from './pages/HqViews';

class ViewErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidUpdate(prevProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null });
    }
  }
  render() {
    if (this.state.error) {
      return (
        <div className="wrap">
          <div className="card stack">
            <h2>Something went wrong on this page</h2>
            <p className="muted">{this.state.error?.message || 'Unexpected render error.'}</p>
            <div className="inline">
              <button className="btn pri" onClick={() => this.setState({ error: null })}>Try again</button>
              <button className="btn" onClick={this.props.onResetHome}>Go to dashboard</button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function AppInner() {
  const { user, state, loading, role, view, navigate } = useLms();

  if (loading) {
    return (
      <div className="wrap" aria-busy="true" aria-label="Loading Robogenesis LMS" style={{ paddingTop: 36 }}>
        <div className="stack" style={{ gap: 8 }}>
          <span className="sk" style={{ width: 280, height: 30 }} />
          <span className="sk" style={{ width: 420, height: 14 }} />
        </div>
        <div className="grid g4">
          {[1, 2, 3, 4].map(n => (
            <div key={n} className="card stack">
              <span className="sk" style={{ width: 38, height: 38 }} />
              <span className="sk" style={{ width: 90, height: 28 }} />
              <span className="sk" style={{ width: '70%', height: 12 }} />
            </div>
          ))}
        </div>
        <div className="grid g2">
          <div className="card stack">
            <span className="sk" style={{ width: '50%', height: 18 }} />
            <span className="sk" style={{ width: '100%', height: 150 }} />
            <span className="sk" style={{ width: '80%', height: 12 }} />
          </div>
          <div className="card stack">
            <span className="sk" style={{ width: '40%', height: 18 }} />
            {[1, 2, 3, 4, 5].map(n => (
              <span key={n} className="sk" style={{ width: '100%', height: 14 }} />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!user || !state) {
    return <SignInPage />;
  }

  const renderRoleView = () => {
    switch (role) {
      case 'student': return <StudentViews />;
      case 'parent': return <ParentViews />;
      case 'mentor': return <MentorViews />;
      case 'admin': return <AdminViews />;
      case 'hq': return <HqViews />;
      default: return <StudentViews />;
    }
  };

  const homeViewByRole = { student: 'home', parent: 'home', mentor: 'class', admin: 'school', hq: 'overview' };
  const resetKey = `${role}:${view?.[role] || ''}`;

  return (
    <Shell>
      <ViewErrorBoundary resetKey={resetKey} onResetHome={() => navigate(role, homeViewByRole[role] || 'home')}>
        {renderRoleView()}
      </ViewErrorBoundary>
    </Shell>
  );
}

export default function App() {
  return (
    <LmsProvider>
      <AppInner />
    </LmsProvider>
  );
}
