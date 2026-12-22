import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { fetchEngineers, fetchIncidents } from '../api/incidents';
import { useAuth } from '../context/AuthContext';
import Icon from '../components/Icon';
import { SeverityBadge, StatusBadge } from '../components/Badges';
import { extractErrorMessage, formatDateTime } from '../utils/format';

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function IncidentListPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryString = searchParams.toString();

  const [status, setStatus] = useState(searchParams.get('status') || '');
  const [severity, setSeverity] = useState(searchParams.get('severity') || '');
  const [service, setService] = useState(searchParams.get('service') || '');
  const [assignee, setAssignee] = useState(searchParams.get('assignee') || '');
  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  const [appliedSearch, setAppliedSearch] = useState(searchParams.get('search') || '');
  const [page, setPage] = useState(Number(searchParams.get('page')) || 1);

  // Sync local filter state when navigating via sidebar quick-filter links
  useEffect(() => {
    const params = new URLSearchParams(queryString);
    setStatus(params.get('status') || '');
    setSeverity(params.get('severity') || '');
    setService(params.get('service') || '');
    setAssignee(params.get('assignee') || '');
    const nextSearch = params.get('search') || '';
    setSearchInput(nextSearch);
    setAppliedSearch(nextSearch);
    setPage(Number(params.get('page')) || 1);
  }, [queryString]);

  const [incidents, setIncidents] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [engineers, setEngineers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user?.role === 'admin') {
      fetchEngineers()
        .then(setEngineers)
        .catch(() => {});
    }
  }, [user?.role]);

  const loadIncidents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchIncidents({
        status,
        severity,
        service: service.trim(),
        assignee,
        search: appliedSearch.trim(),
        page,
        limit: 10,
      });
      setIncidents(data.incidents);
      setPagination(data.pagination);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load incidents'));
    } finally {
      setLoading(false);
    }
  }, [status, severity, service, assignee, appliedSearch, page]);

  useEffect(() => {
    loadIncidents();
  }, [loadIncidents]);

  useEffect(() => {
    const next = {};
    if (status) next.status = status;
    if (severity) next.severity = severity;
    if (service.trim()) next.service = service.trim();
    if (assignee) next.assignee = assignee;
    if (appliedSearch.trim()) next.search = appliedSearch.trim();
    if (page > 1) next.page = String(page);
    setSearchParams(next, { replace: true });
  }, [status, severity, service, assignee, appliedSearch, page, setSearchParams]);

  function handleSearchSubmit(e) {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput);
  }

  function resetFilters() {
    setStatus('');
    setSeverity('');
    setService('');
    setAssignee('');
    setSearchInput('');
    setAppliedSearch('');
    setPage(1);
  }

  const hasFilters = Boolean(status || severity || service || assignee || appliedSearch);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#E8EAED]">Incidents</h1>
          <p className="mt-0.5 text-sm text-[#9AA0A6]">
            Search, filter, and triage production incidents
          </p>
        </div>
        <Link
          to="/incidents/new"
          className="inline-flex items-center gap-1.5 rounded-full bg-[#8AB4F8] px-4 py-2 text-xs font-medium text-[#131314] transition hover:bg-[#AECBFA]"
        >
          <Icon name="add" size={16} weight={500} />
          Report Incident
        </Link>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="space-y-3 rounded-2xl bg-[#1B1C1F] p-4">
        <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Icon
              name="search"
              size={18}
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#9AA0A6]"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by title, description, or service..."
              className="block w-full rounded-full bg-[#24262A] py-2 pr-4 pl-10 text-sm text-[#E8EAED] placeholder:text-[#70757A] focus:border-[#8AB4F8] focus-visible:ring-2 focus-visible:ring-[#8AB4F8] focus-visible:outline-none"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#282A2F] px-4 py-2 text-sm font-medium text-[#E8EAED] transition hover:bg-[#35373D]"
          >
            <Icon name="search" size={16} />
            Search
          </button>
          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 rounded-full border border-[#3C4043] px-3.5 py-2 text-xs font-medium text-[#9AA0A6] transition hover:bg-[#282A2F] hover:text-[#E8EAED]"
            >
              <Icon name="filter_alt_off" size={15} />
              Clear
            </button>
          )}
        </form>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-xl bg-[#24262A] px-3 py-2 text-sm text-[#E8EAED] focus:border-[#8AB4F8] focus-visible:ring-2 focus-visible:ring-[#8AB4F8] focus-visible:outline-none"
          >
            <option value="">All statuses</option>
            <option value="OPEN">OPEN</option>
            <option value="INVESTIGATING">INVESTIGATING</option>
            <option value="RESOLVED">RESOLVED</option>
          </select>

          <select
            aria-label="Filter by severity"
            value={severity}
            onChange={(e) => {
              setSeverity(e.target.value);
              setPage(1);
            }}
            className="rounded-xl bg-[#24262A] px-3 py-2 text-sm text-[#E8EAED] focus:border-[#8AB4F8] focus-visible:ring-2 focus-visible:ring-[#8AB4F8] focus-visible:outline-none"
          >
            <option value="">All severities</option>
            <option value="SEV1">SEV1 (Critical)</option>
            <option value="SEV2">SEV2 (Major)</option>
            <option value="SEV3">SEV3 (Minor)</option>
          </select>

          <input
            type="text"
            aria-label="Filter by service"
            value={service}
            onChange={(e) => {
              setService(e.target.value);
              setPage(1);
            }}
            placeholder="Exact service name..."
            className="rounded-xl bg-[#24262A] px-3 py-2 text-sm text-[#E8EAED] placeholder:text-[#70757A] focus:border-[#8AB4F8] focus-visible:ring-2 focus-visible:ring-[#8AB4F8] focus-visible:outline-none"
          />

          <select
            aria-label="Filter by assignee"
            value={assignee}
            onChange={(e) => {
              setAssignee(e.target.value);
              setPage(1);
            }}
            className="rounded-xl bg-[#24262A] px-3 py-2 text-sm text-[#E8EAED] focus:border-[#8AB4F8] focus-visible:ring-2 focus-visible:ring-[#8AB4F8] focus-visible:outline-none"
          >
            <option value="">All assignees</option>
            <option value="me">Assigned to me</option>
            <option value="unassigned">Unassigned</option>
            {user?.role === 'admin' &&
              engineers.map((eng) => (
                <option key={eng._id} value={eng._id}>
                  {eng.name} ({eng.email})
                </option>
              ))}
          </select>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl bg-[#F28B82]/12 px-4 py-3 text-sm text-[#F28B82]"
        >
          <span className="inline-flex items-center gap-2">
            <Icon name="error" size={18} />
            {error}
          </span>
          <button
            type="button"
            onClick={loadIncidents}
            className="inline-flex items-center gap-1 rounded-full bg-[#F28B82] px-3 py-1 text-xs font-medium text-[#131314]"
          >
            <Icon name="refresh" size={14} />
            Retry
          </button>
        </div>
      )}

      {/* Table / States */}
      {loading ? (
        <div className="space-y-2 rounded-2xl bg-[#1B1C1F] p-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-12 animate-pulse rounded-xl bg-[#202124]" />
          ))}
        </div>
      ) : incidents.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl bg-[#1B1C1F] px-6 py-12 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#202124] text-[#9AA0A6]">
            <Icon name="inbox" size={24} />
          </div>
          <h2 className="mt-3 text-base font-semibold text-[#E8EAED]">No incidents found</h2>
          <p className="mt-1 text-sm text-[#9AA0A6]">
            {hasFilters
              ? 'No incidents match your active filters.'
              : 'Report your first production incident to get started.'}
          </p>
          <div className="mt-5 flex items-center gap-2.5">
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-full border border-[#3C4043] px-4 py-2 text-xs font-medium text-[#E8EAED] hover:bg-[#282A2F]"
              >
                Reset filters
              </button>
            )}
            <Link
              to="/incidents/new"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#8AB4F8] px-4 py-2 text-xs font-medium text-[#131314] hover:bg-[#AECBFA]"
            >
              <Icon name="add" size={16} />
              Report Incident
            </Link>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl bg-[#1B1C1F]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#303134] bg-[#202124]/80 text-[11px] uppercase tracking-wider text-[#9AA0A6]">
                <tr>
                  <th className="px-4 py-3 font-medium">Incident</th>
                  <th className="px-4 py-3 font-medium">Severity</th>
                  <th className="px-4 py-3 font-medium">Service</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Assignee</th>
                  <th className="px-4 py-3 font-medium">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y-[1.5px] divide-[#303134]">
                {incidents.map((inc) => (
                  <tr key={inc._id} className="transition-colors hover:bg-[#202124]">
                    <td className="px-4 py-3.5 font-medium text-[#E8EAED]">
                      <Link
                        to={`/incidents/${inc._id}`}
                        className="hover:text-[#8AB4F8] hover:underline"
                      >
                        {inc.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3.5">
                      <SeverityBadge severity={inc.severity} />
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#282A2F] px-2.5 py-1 text-xs font-medium text-[#BDC1C6]">
                        <Icon name="dns" size={13} className="text-[#9AA0A6]" />
                        {inc.service}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={inc.status} />
                    </td>
                    <td className="px-4 py-3.5">
                      {inc.assignee ? (
                        <span className="inline-flex items-center gap-2 text-xs text-[#E8EAED]">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#282A2F] border border-[#3C4043] text-[10px] font-semibold text-[#8AB4F8]">
                            {getInitials(inc.assignee.name)}
                          </span>
                          {inc.assignee.name}
                        </span>
                      ) : (
                        <span className="text-xs text-[#70757A]">Unassigned</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-[#9AA0A6]">
                      {formatDateTime(inc.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#303134] bg-[#202124]/60 px-4 py-3 text-xs text-[#9AA0A6]">
            <span>
              Page <strong className="text-[#E8EAED]">{pagination.page}</strong> of{' '}
              <strong className="text-[#E8EAED]">{pagination.totalPages}</strong> ·{' '}
              <span className="tabular-nums">{pagination.total}</span> total incidents
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-full border border-[#3C4043] bg-[#1B1C1F] px-3 py-1.5 text-xs font-medium text-[#E8EAED] transition hover:bg-[#282A2F] disabled:opacity-40"
              >
                <Icon name="chevron_left" size={16} />
                Previous
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 rounded-full border border-[#3C4043] bg-[#1B1C1F] px-3 py-1.5 text-xs font-medium text-[#E8EAED] transition hover:bg-[#282A2F] disabled:opacity-40"
              >
                Next
                <Icon name="chevron_right" size={16} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
