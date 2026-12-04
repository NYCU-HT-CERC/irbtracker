import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileText,
} from 'lucide-react';
import { SummaryFilter } from '../types/irb';
import { useLanguage } from '../i18n/LanguageContext';

export interface SummaryCounts {
  approved: number;
  expiring60: number;
  expiring30: number;
  underReview: number;
  preparation: number;
}

interface SummaryCardsProps {
  counts: SummaryCounts;
  activeFilter: SummaryFilter;
  onSelectFilter: (filter: SummaryFilter) => void;
}

export function SummaryCards({
  counts,
  activeFilter,
  onSelectFilter,
}: SummaryCardsProps) {
  const { t } = useLanguage();

  const cards: Array<{
    key: SummaryFilter;
    label: string;
    count: number;
    icon: typeof CheckCircle2;
    iconBg: string;
    iconColor: string;
    activeRing: string;
  }> = [
    {
      key: 'Approved / Active',
      label: t.summary.activeApproved,
      count: counts.approved,
      icon: CheckCircle2,
      iconBg: 'bg-emerald-50',
      iconColor: 'text-emerald-600',
      activeRing: 'border-emerald-500 ring-2 ring-emerald-500/15',
    },
    {
      key: 'expiring60',
      label: t.summary.expiring60,
      count: counts.expiring60,
      icon: CalendarClock,
      iconBg: 'bg-amber-50',
      iconColor: 'text-amber-600',
      activeRing: 'border-amber-500 ring-2 ring-amber-500/15',
    },
    {
      key: 'expiring30',
      label: t.summary.expiring30,
      count: counts.expiring30,
      icon: AlertTriangle,
      iconBg: 'bg-red-50',
      iconColor: 'text-red-600',
      activeRing: 'border-red-500 ring-2 ring-red-500/15',
    },
    {
      key: 'Under Review',
      label: t.summary.underReview,
      count: counts.underReview,
      icon: Clock,
      iconBg: 'bg-blue-50',
      iconColor: 'text-blue-600',
      activeRing: 'border-blue-500 ring-2 ring-blue-500/15',
    },
    {
      key: 'Preparation',
      label: t.summary.inPreparation,
      count: counts.preparation,
      icon: FileText,
      iconBg: 'bg-slate-100',
      iconColor: 'text-slate-600',
      activeRing: 'border-slate-500 ring-2 ring-slate-500/15',
    },
  ];

  return (
    <section
      aria-label={t.summary.ariaLabel}
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
    >
      {cards.map((card) => {
        const Icon = card.icon;
        const isActive = activeFilter === card.key;
        return (
          <button
            key={card.key}
            type="button"
            onClick={() => onSelectFilter(isActive ? 'all' : card.key)}
            aria-pressed={isActive}
            className={`group flex items-center gap-4 rounded-xl border bg-white p-4 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
              isActive
                ? card.activeRing
                : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
            }`}
          >
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${card.iconBg} ${card.iconColor}`}
            >
              <Icon className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-slate-500">
                {card.label}
              </p>
              <p className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums-mono">
                {card.count}
              </p>
            </div>
          </button>
        );
      })}
    </section>
  );
}
