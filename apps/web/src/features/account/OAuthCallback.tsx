import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { refreshSession } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Splash } from '@/components/layout/Guards';

/** Google OAuth lands here after the API set the refresh cookie; we exchange it for an access token. */
export default function OAuthCallback() {
  const nav = useNavigate();
  useEffect(() => {
    void refreshSession().then((token) => {
      const user = useAuth.getState().user;
      if (!token || !user) nav('/login?error=google', { replace: true });
      else nav(user.onboardingCompleted ? '/app' : '/onboarding', { replace: true });
    });
  }, [nav]);
  return <Splash />;
}
