import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { queryClient } from '@/lib/query';
import { AppShell } from '@/components/layout/AppShell';
import { GuestOnly, RequireAdmin, RequireAuth, RequireOnboarded, SessionBootstrap, Splash } from '@/components/layout/Guards';
import { Toaster } from '@/components/ui/Toast';

const LandingPage = lazy(() => import('@/features/landing/LandingPage'));
const NotFound = lazy(() => import('@/features/landing/NotFound'));
const LoginPage = lazy(() => import('@/features/account/LoginPage'));
const RegisterPage = lazy(() => import('@/features/account/RegisterPage'));
const ForgotPage = lazy(() => import('@/features/account/ForgotPage'));
const ResetPage = lazy(() => import('@/features/account/ResetPage'));
const VerifyEmailPage = lazy(() => import('@/features/account/VerifyEmailPage'));
const OAuthCallback = lazy(() => import('@/features/account/OAuthCallback'));
const OnboardingPage = lazy(() => import('@/features/account/OnboardingPage'));
const SettingsPage = lazy(() => import('@/features/account/SettingsPage'));
const AdminPage = lazy(() => import('@/features/account/AdminPage'));
const DashboardPage = lazy(() => import('@/features/dashboard/DashboardPage'));
const PlansPage = lazy(() => import('@/features/training/PlansPage'));
const LoggerPage = lazy(() => import('@/features/training/LoggerPage'));
const HistoryPage = lazy(() => import('@/features/training/HistoryPage'));
const ProgressPage = lazy(() => import('@/features/training/ProgressPage'));
const NutritionPage = lazy(() => import('@/features/training/NutritionPage'));
const FeedPage = lazy(() => import('@/features/social/FeedPage'));
const PostPage = lazy(() => import('@/features/social/PostPage'));
const ExplorePage = lazy(() => import('@/features/social/ExplorePage'));
const TagPage = lazy(() => import('@/features/social/TagPage'));
const ProfilePage = lazy(() => import('@/features/social/ProfilePage'));
const NotificationsPage = lazy(() => import('@/features/social/NotificationsPage'));
const ChallengesPage = lazy(() => import('@/features/community/ChallengesPage'));
const CoachPage = lazy(() => import('@/features/community/CoachPage'));
const ClubsPage = lazy(() => import('@/features/community/ClubsPage'));
const ClubPage = lazy(() => import('@/features/community/ClubPage'));
const BuddiesPage = lazy(() => import('@/features/community/BuddiesPage'));

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <BrowserRouter>
          <SessionBootstrap>
            <Suspense fallback={<Splash />}>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<GuestOnly><LoginPage /></GuestOnly>} />
                <Route path="/register" element={<GuestOnly><RegisterPage /></GuestOnly>} />
                <Route path="/forgot-password" element={<ForgotPage />} />
                <Route path="/reset-password" element={<ResetPage />} />
                <Route path="/verify-email" element={<VerifyEmailPage />} />
                <Route path="/auth/callback" element={<OAuthCallback />} />
                <Route path="/onboarding" element={<RequireAuth><OnboardingPage /></RequireAuth>} />
                <Route path="/app" element={<RequireAuth><RequireOnboarded><AppShell /></RequireOnboarded></RequireAuth>}>
                  <Route index element={<DashboardPage />} />
                  <Route path="plans" element={<PlansPage />} />
                  <Route path="log" element={<LoggerPage />} />
                  <Route path="history" element={<HistoryPage />} />
                  <Route path="progress" element={<ProgressPage />} />
                  <Route path="nutrition" element={<NutritionPage />} />
                  <Route path="feed" element={<FeedPage />} />
                  <Route path="p/:id" element={<PostPage />} />
                  <Route path="explore" element={<ExplorePage />} />
                  <Route path="explore/tags/:tag" element={<TagPage />} />
                  <Route path="u/:username" element={<ProfilePage />} />
                  <Route path="notifications" element={<NotificationsPage />} />
                  <Route path="challenges" element={<ChallengesPage />} />
                  <Route path="coach" element={<CoachPage />} />
                  <Route path="clubs" element={<ClubsPage />} />
                  <Route path="clubs/:slug" element={<ClubPage />} />
                  <Route path="buddies" element={<BuddiesPage />} />
                  <Route path="settings" element={<SettingsPage />} />
                  <Route path="admin" element={<RequireAdmin><AdminPage /></RequireAdmin>} />
                  <Route path="*" element={<NotFound inApp />} />
                </Route>
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </SessionBootstrap>
          <Toaster />
        </BrowserRouter>
      </MotionConfig>
    </QueryClientProvider>
  );
}
