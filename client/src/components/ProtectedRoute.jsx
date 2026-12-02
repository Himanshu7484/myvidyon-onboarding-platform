import { Navigate } from 'react-router-dom';
import AssistantWidget from './AssistantWidget';

function ProtectedRoute({ children }) {
  const token = localStorage.getItem('token');

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  return (
    <>
      {children}
      <AssistantWidget token={token} />
    </>
  );
}

export default ProtectedRoute;