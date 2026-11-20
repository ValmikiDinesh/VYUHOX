import React from 'react';
import PublicLayout from '../components/ui/PublicLayout';
import HomePage from './public/HomePage';

/**
 * Backward-compatible wrapper around HomePage and PublicLayout.
 * Preserves legacy imports from older test harnesses and navigation routers.
 */
export default function LandingPage({
  onEnterApp,
  onSelectPlan,
  onNavigateAuth,
  initialCurrency = 'INR',
  exchangeRate = null,
}) {
  return (
    <PublicLayout
      currency={initialCurrency}
      exchangeRate={exchangeRate}
      onNavigate={(path) => {
        if (typeof window !== 'undefined') {
          window.history.pushState(null, '', path);
          window.dispatchEvent(new PopStateEvent('popstate'));
        }
      }}
      onAuthNavigate={onNavigateAuth}
      activePath="/"
    >
      <HomePage
        currency={initialCurrency}
        exchangeRate={exchangeRate}
        onNavigate={(path) => {
          if (typeof window !== 'undefined') {
            window.history.pushState(null, '', path);
            window.dispatchEvent(new PopStateEvent('popstate'));
          }
        }}
        onAuthNavigate={onNavigateAuth}
      />
    </PublicLayout>
  );
}
