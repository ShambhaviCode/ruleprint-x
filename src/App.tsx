import { Landing } from './pages/Landing';
import { Architecture } from './pages/lab/Architecture';
import { AttackLab } from './pages/lab/AttackLab';
import { AuditLog } from './pages/lab/AuditLog';
import { Failures } from './pages/lab/Failures';
import { LabShell } from './pages/lab/LabShell';
import { Overview } from './pages/lab/Overview';
import { Regression } from './pages/lab/Regression';
import { Rulebook } from './pages/lab/Rulebook';
import { useRoute } from './router';
import { LabProvider } from './state/store';

export default function App() {
  const route = useRoute();
  if (route[0] !== 'lab') return <Landing />;
  const page = route[1] ?? 'overview';
  const arg = route[2];
  const body =
    page === 'attack' ? (
      <AttackLab selected={arg} />
    ) : page === 'failures' ? (
      <Failures selected={arg} />
    ) : page === 'regression' ? (
      <Regression />
    ) : page === 'rulebook' ? (
      <Rulebook />
    ) : page === 'architecture' ? (
      <Architecture />
    ) : page === 'audit' ? (
      <AuditLog />
    ) : (
      <Overview />
    );
  return (
    <LabProvider>
      <LabShell page={page}>{body}</LabShell>
    </LabProvider>
  );
}
