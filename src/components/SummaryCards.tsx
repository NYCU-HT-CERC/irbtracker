import {
  AlertOctagon,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileText,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

export interface SummaryCounts {
  approved: number;
  expiring60: number;
  expiring30: number;
  overdue: number;
  underReview: number;
  preparation: number;
}

interface SummaryCardsProps {
  counts: SummaryCounts;
}

export function SummaryCards({ counts }: SummaryCardsProps) {
  const { t } = useLanguage();

  const cards: Array<{
    key: string;
    label: string;
    count: number;
    icon: typeof CheckCircle2;
    iconBg: string;
    iconColor: string;
  }> = [
    {
      key: 'Approved / Active',
      label: t.summary.activeApproved,
      count: counts.approved,
      icon: CheckCircle2,
      iconBg: 'bg-emerald-50',
      iconColor: 'text-emerald-600',
    },
    {
      key: 'expiring60',
      label: t.summary.expiring60,
      count: counts.expiring60,
      icon: CalendarClock,
      iconBg: 'bg-amber-50',
      iconColor: 'text-amber-600',
    },
    {
      key: 'expiring30',
      label: t.summary.expiring30,
      count: counts.expiring30,
      icon: AlertTriangle,
      iconBg: 'bg-orange-50',
      iconColor: 'text-orange-600',
    },
    {
      key: 'overdue',
      label: t.summary.overdue,
      count: counts.overdue,
      icon: AlertOctagon,
      iconBg: 'bg-red-50',
      iconColor: 'text-red-600',
    },
    {
      key: 'Under Review',
      label: t.summary.underReview,
      count: counts.underReview,
      icon: Clock,
      iconBg: 'bg-blue-50',
      iconColor: 'text-blue-600',
    },
    {
      key: 'Preparation',
      label: t.summary.inPreparation,
      count: counts.preparation,
      icon: FileText,
      iconBg: 'bg-slate-100',
      iconColor: 'text-slate-600',
    },
  ];

  return (
    <section
      aria-label={t.summary.ariaLabel}
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6"
    >
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.key}
            className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 text-left"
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
          </div>
        );
      })}
    </section>
  );
}
