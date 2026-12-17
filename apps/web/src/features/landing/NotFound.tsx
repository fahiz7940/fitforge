import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function NotFound({ inApp }: { inApp?: boolean }) {
  return (
    <div className={inApp ? 'py-16' : 'flex min-h-dvh items-center justify-center bg-bg px-4'}>
      <div className="mx-auto max-w-md text-center">
        <p className="num text-7xl font-bold text-gradient">404</p>
        <h1 className="mt-4 text-2xl font-bold">This page skipped leg day</h1>
        <p className="mt-2 text-muted">We couldn’t find what you were looking for.</p>
        <Link to={inApp ? '/app' : '/'} className="mt-6 inline-block">
          <Button leftIcon={<Compass className="h-4 w-4" />}>{inApp ? 'Back to dashboard' : 'Go home'}</Button>
        </Link>
      </div>
    </div>
  );
}
