import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Language, TRANSLATIONS } from '../i18n/translations';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

function getSavedLanguage(): Language {
  try {
    const saved = window.localStorage.getItem('irb_portal_language_v1');
    if (saved === 'zh-TW') return 'zh-TW';
  } catch {
    // Ignore storage read errors
  }
  return 'en';
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      const copy = TRANSLATIONS[getSavedLanguage()].errorBoundary;
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-red-50 text-red-600">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="mt-4 text-lg font-bold text-slate-900">
              {copy.title}
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
              {copy.body}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              {copy.reload}
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
