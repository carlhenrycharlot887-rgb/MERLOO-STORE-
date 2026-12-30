import React from 'react';
import { RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Une erreur inattendue est survenue.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('MERLOO STORE ErrorBoundary:', error);
  }

  render(): React.ReactNode {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-screen bg-[#100F13] text-[#F6F4F8] flex items-center justify-center px-6">
        <div className="max-w-md w-full bg-[#18171D] border border-white/10 p-8 text-center">
          <p className="text-xs tracking-[0.2em] uppercase text-[#B58ABD] mb-3">MERLOO STORE</p>
          <h1 className="font-display text-3xl font-semibold mb-3">Interruption temporaire</h1>
          <p className="text-sm text-[#A39CA9] mb-6 leading-relaxed">
            La page a rencontré un problème technique. Vous pouvez recharger l&apos;application en toute sécurité.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#B58ABD] text-[#100F13] font-semibold text-sm hover:bg-[#C8A2CF] transition-colors cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Recharger la boutique
          </button>
        </div>
      </div>
    );
  }
}
