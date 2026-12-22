import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchStats } from '../api/incidents';
import Icon from '../components/Icon';
import { SeverityBadge, StatusBadge } from '../components/Badges';
import { extractErrorMessage, formatDateTime, formatDurationMs } from '../utils/format';

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchStats();
      setStats(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load dashboard statistics'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-9 w-64 animate-pulse rounded-xl bg-[#1B1C1F]" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl bg-[#1B1C1F] p-5"
            />
          ))}
        </div>
        <div className="h-52 animate-pulse rounded-2xl bg-[#1B1C1F]" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl bg-[#F28B82]/12 p-6">
        <div className="flex items-center gap-2.5 text-[#F28B82]">
          <Icon name="error" size={22} />
          <h2 className="text-base font-semibold">Unable to load dashboard</h2>
        </div>
        <p className="mt-1.5 text-sm text-[#E8EAED]/80">{error}</p>
        <button
          type="button"
          onClick={loadStats}
          className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#F28B82] px-4 py-1.5 text-sm font-medium text-[#131314] hover:bg-[#F6AEA9]"
        >
          <Icon name="refresh" size={16} />
          Retry
        </button>
      </div>
    );
  }

  const maxSeverityTotal = Math.max(1, ...(stats.bySeverity || []).map((row) => row.total));

  const kpiCards = [
    {
      label: 'Open',
      value: stats.openCount,
      to: '/incidents?status=OPEN',
      icon: 'radio_button_checked',
      iconBg: 'bg-[#FDD663]/16 text-[#FDD663]',
      cardBg: 'bg-gradient-to-br from-[#FDD663]/14 via-[#201E1B] to-[#1B1C1F] hover:from-[#FDD663]/20',
      valueColor: 'text-[#FDE293]',
    },
    {
      label: 'Investigating',
      value: stats.investigatingCount,
      to: '/incidents?status=INVESTIGATING',
      icon: 'troubleshoot',
      iconBg: 'bg-[#8AB4F8]/16 text-[#8AB4F8]',
      cardBg: 'bg-gradient-to-br from-[#8AB4F8]/14 via-[#1B1F26] to-[#1B1C1F] hover:from-[#8AB4F8]/20',
      valueColor: 'text-[#AECBFA]',
    },
    {
      label: 'Unresolved SEV1',
      value: stats.unresolvedSev1Count,
      to: '/incidents?severity=SEV1',
      icon: 'emergency_home',
      iconBg: 'bg-[#F28B82]/20 text-[#F28B82]',
      cardBg:
        stats.unresolvedSev1Count > 0
          ? 'bg-gradient-to-br from-[#F28B82]/22 via-[#271B1C] to-[#1B1C1F] hover:from-[#F28B82]/28'
          : 'bg-gradient-to-br from-[#F28B82]/12 via-[#211B1C] to-[#1B1C1F] hover:from-[#F28B82]/18',
      valueColor: stats.unresolvedSev1Count > 0 ? 'text-[#F28B82]' : 'text-[#F6AEA9]',
    },
    {
      label: 'Resolved',
      value: stats.resolvedCount,
      to: '/incidents?status=RESOLVED',
      icon: 'check_circle',
      iconBg: 'bg-[#81C995]/16 text-[#81C995]',
      cardBg: 'bg-gradient-to-br from-[#81C995]/14 via-[#1B221E] to-[#1B1C1F] hover:from-[#81C995]/20',
      valueColor: 'text-[#A8DAB5]',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#E8EAED]">
            Operations Dashboard
          </h1>
          <p className="mt-0.5 text-sm text-[#9AA0A6]">
            Live production incident telemetry across your engineering services
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadStats}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#24262A] px-3.5 py-2 text-xs font-medium text-[#E8EAED] transition hover:bg-[#282A2F]"
          >
            <Icon name="refresh" size={16} />
            Refresh
          </button>
          <Link
            to="/incidents/new"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#8AB4F8] px-4 py-2 text-xs font-medium text-[#131314] transition hover:bg-[#AECBFA]"
          >
            <Icon name="add" size={16} weight={500} />
            Report Incident
          </Link>
        </div>
      </div>

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {kpiCards.map((card) => (
          <Link
            key={card.label}
            to={card.to}
            className={`group rounded-2xl p-5 transition-all ${card.cardBg}`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#BDC1C6]">{card.label}</span>
              <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${card.iconBg}`}>
                <Icon name={card.icon} size={18} filled />
              </span>
            </div>
            <p className={`mt-3 text-3xl font-semibold tabular-nums ${card.valueColor}`}>
              {card.value}
            </p>
          </Link>
        ))}

        {/* Avg Resolution Time */}
        <div className="rounded-2xl bg-gradient-to-br from-[#C58AF9]/14 via-[#201C25] to-[#1B1C1F] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#BDC1C6]">Avg Resolution</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#C58AF9]/16 text-[#C58AF9]">
              <Icon name="avg_pace" size={18} />
            </span>
          </div>
          <p className="mt-3 text-3xl font-semibold tabular-nums text-[#D7AEFB]">
            {formatDurationMs(stats.avgResolutionTimeMs)}
          </p>
        </div>
      </div>

      {/* Unresolved SEV1 Section */}
      <section className="rounded-2xl bg-[#1B1C1F] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F28B82]/14 text-[#F28B82]">
              <Icon name="emergency_home" size={20} filled />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#E8EAED]">Unresolved SEV1 Incidents</h2>
              <p className="text-xs text-[#9AA0A6]">
                Critical incidents currently in OPEN or INVESTIGATING state
              </p>
            </div>
          </div>
          <Link
            to="/incidents?severity=SEV1"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#8AB4F8] hover:underline"
          >
            View all SEV1
            <Icon name="arrow_forward" size={15} />
          </Link>
        </div>

        {stats.unresolvedSev1Incidents.length === 0 ? (
          <div className="mt-5 flex items-center justify-center gap-2.5 rounded-xl bg-[#81C995]/10 px-4 py-6 text-sm text-[#81C995]">
            <Icon name="check_circle" size={20} filled />
            <span>All clear — no unresolved SEV1 incidents right now.</span>
          </div>
        ) : (
          <div className="mt-4">
            {stats.unresolvedSev1Incidents.map((inc, idx) => (
              <div key={inc._id}>
                {idx > 0 && <div className="h-[1.5px] w-full bg-[#303134]" />}
                <Link
                  to={`/incidents/${inc._id}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl px-3 py-3.5 transition hover:bg-[#202124]"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <SeverityBadge severity={inc.severity} />
                      <StatusBadge status={inc.status} />
                      <span className="truncate text-sm font-medium text-[#E8EAED]">{inc.title}</span>
                    </div>
                    <p className="flex flex-wrap items-center gap-3 text-xs text-[#9AA0A6]">
                      <span className="inline-flex items-center gap-1">
                        <Icon name="dns" size={14} />
                        {inc.service}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Icon name="person" size={14} />
                        {inc.assignee ? inc.assignee.name : 'Unassigned'}
                      </span>
                    </p>
                  </div>
                  <span className="font-mono text-xs text-[#9AA0A6]">
                    {formatDateTime(inc.createdAt)}
                  </span>
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Breakdowns */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Severity Breakdown */}
        <section className="rounded-2xl bg-[#1B1C1F] p-6">
          <div className="flex items-center gap-2">
            <Icon name="bar_chart" size={20} className="text-[#8AB4F8]" />
            <h2 className="text-base font-semibold text-[#E8EAED]">Breakdown by Severity</h2>
          </div>

          <div className="mt-5 space-y-4">
            {stats.bySeverity.map((row) => (
              <div key={row.severity}>
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2.5">
                    <SeverityBadge severity={row.severity} />
                    <span className="text-xs text-[#9AA0A6]">
                      {row.open} open · {row.investigating} investigating · {row.resolved} resolved
                    </span>
                  </div>
                  <span className="font-mono text-sm font-semibold tabular-nums text-[#E8EAED]">
                    {row.total}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#282A2F]">
                  <div
                    className={`h-full rounded-full transition-[width] duration-300 ${
                      row.severity === 'SEV1'
                        ? 'bg-[#F28B82]'
                        : row.severity === 'SEV2'
                        ? 'bg-[#FDD663]'
                        : 'bg-[#8AB4F8]'
                    }`}
                    style={{ width: `${Math.round((row.total / maxSeverityTotal) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Service Breakdown */}
        <section className="rounded-2xl bg-[#1B1C1F] p-6">
          <div className="flex items-center gap-2">
            <Icon name="dns" size={20} className="text-[#8AB4F8]" />
            <h2 className="text-base font-semibold text-[#E8EAED]">Breakdown by Service</h2>
          </div>

          {stats.byService.length === 0 ? (
            <div className="mt-5 rounded-xl bg-[#24262A]/70 p-6 text-center text-sm text-[#9AA0A6]">
              No incidents recorded yet.
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#303134] text-[11px] uppercase tracking-wider text-[#9AA0A6]">
                    <th className="py-2.5 pr-3 font-medium">Service</th>
                    <th className="px-2 py-2.5 text-right font-medium">Open</th>
                    <th className="px-2 py-2.5 text-right font-medium">Investigating</th>
                    <th className="px-2 py-2.5 text-right font-medium">Resolved</th>
                    <th className="py-2.5 pl-2 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y-[1.5px] divide-[#303134]">
                  {stats.byService.map((row) => (
                    <tr key={row.service} className="transition hover:bg-[#202124]">
                      <td className="py-2.5 pr-3 font-medium text-[#E8EAED]">
                        <Link
                          to={`/incidents?service=${encodeURIComponent(row.service)}`}
                          className="text-[#8AB4F8] hover:underline"
                        >
                          {row.service}
                        </Link>
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono text-xs tabular-nums text-[#9AA0A6]">
                        {row.open}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono text-xs tabular-nums text-[#9AA0A6]">
                        {row.investigating}
                      </td>
                      <td className="px-2 py-2.5 text-right font-mono text-xs tabular-nums text-[#9AA0A6]">
                        {row.resolved}
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono text-xs font-semibold tabular-nums text-[#E8EAED]">
                        {row.total}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
