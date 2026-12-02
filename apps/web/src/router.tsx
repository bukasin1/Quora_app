import { createBrowserRouter } from 'react-router';
import { Layout } from '@/components/layout/Layout';
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage';
import { LoginPage } from '@/features/auth/LoginPage';
import { RegisterPage } from '@/features/auth/RegisterPage';
import { RedirectIfAuthenticated, RequireAuth } from '@/features/auth/RequireAuth';
import { ResetPasswordPage } from '@/features/auth/ResetPasswordPage';
import { VerifyEmailPage } from '@/features/auth/VerifyEmailPage';
import { AskPage } from '@/features/questions/AskPage';
import { FeedPage } from '@/features/questions/FeedPage';
import { QuestionPage } from '@/features/questions/QuestionPage';
import { ProfilePage } from '@/features/users/ProfilePage';
import { SettingsPage } from '@/features/users/SettingsPage';
import { NotFoundPage } from '@/pages/NotFoundPage';

export const router = createBrowserRouter([
  {
    element: <RedirectIfAuthenticated />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
    ],
  },
  { path: '/verify-email', element: <VerifyEmailPage /> },
  { path: '/reset-password', element: <ResetPasswordPage /> },
  {
    element: <Layout />,
    children: [
      { path: '/', element: <FeedPage /> },
      { path: '/c/:slug', element: <FeedPage /> },
      { path: '/questions/:id', element: <QuestionPage /> },
      { path: '/u/:username', element: <ProfilePage /> },
      {
        element: <RequireAuth />,
        children: [
          { path: '/ask', element: <AskPage /> },
          { path: '/questions/:id/edit', element: <AskPage /> },
          { path: '/settings', element: <SettingsPage /> },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]);
