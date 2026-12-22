import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  addIncidentComment,
  assignIncident,
  fetchEngineers,
  fetchIncidentById,
  fetchIncidentUpdates,
  updateIncidentStatus,
} from '../api/incidents';
import { useAuth } from '../context/AuthContext';
import Icon from '../components/Icon';
import { SeverityBadge, StatusBadge } from '../components/Badges';
import IncidentTimeline from '../components/IncidentTimeline';
import { extractErrorMessage, formatDateTime } from '../utils/format';

export default function IncidentDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();

  const [incident, setIncident] = useState(null);
  const [updates, setUpdates] = useState([]);
  const [engineers, setEngineers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');

  // Mutation states
  const [selectedAssigneeId, setSelectedAssigneeId] = useState('');
  const [rootCause, setRootCause] = useState('');
  const [fix, setFix] = useState('');
  const [reopenReason, setReopenReason] = useState('');
  const [commentMessage, setCommentMessage] = useState('');

  const [actionError, setActionError] = useState('');
  const [conflictMessage, setConflictMessage] = useState('');
  const [busyAction, setBusyAction] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setPageError('');
    setConflictMessage('');
    try {
      const requests = [fetchIncidentById(id), fetchIncidentUpdates(id)];
      if (user?.role === 'admin') {
        requests.push(fetchEngineers());
      }
      const [incData, timelineData, engList] = await Promise.all(requests);
      setIncident(incData);
      setUpdates(timelineData);
      setSelectedAssigneeId(incData.assignee?._id || '');
      if (Array.isArray(engList)) {
        setEngineers(engList);
      }
    } catch (err) {
      setPageError(extractErrorMessage(err, 'Failed to load incident details'));
    } finally {
      setLoading(false);
    }
  }, [id, user?.role]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  function handleMutationError(err, fallback) {
    if (err?.response?.status === 409) {
      setConflictMessage(
        err.response?.data?.message ||
          'This incident was updated by someone else. Refresh to load the latest version.'
      );
      setActionError('');
    } else {
      setActionError(extractErrorMessage(err, fallback));
    }
  }

  async function refreshAfterMutation(updatedIncident) {
    setIncident(updatedIncident);
    setSelectedAssigneeId(updatedIncident.assignee?._id || '');
    setActionError('');
    setConflictMessage('');
    try {
      const latestTimeline = await fetchIncidentUpdates(id);
      setUpdates(latestTimeline);
    } catch {
      // Keep existing timeline if secondary fetch fails
    }
  }

  async function handleAssign(e) {
    e.preventDefault();
    if (!selectedAssigneeId) {
      setActionError('Please select an engineer to assign.');
      return;
    }
    setBusyAction('assign');
    setActionError('');
    try {
      const updated = await assignIncident(id, {
        assigneeId: selectedAssigneeId,
        version: incident.version,
      });
      await refreshAfterMutation(updated);
    } catch (err) {
      handleMutationError(err, 'Failed to assign incident');
    } finally {
      setBusyAction('');
    }
  }

  async function handleStartInvestigation() {
    setBusyAction('investigate');
    setActionError('');
    try {
      const updated = await updateIncidentStatus(id, {
        status: 'INVESTIGATING',
        version: incident.version,
      });
      await refreshAfterMutation(updated);
    } catch (err) {
      handleMutationError(err, 'Failed to start investigation');
    } finally {
      setBusyAction('');
    }
  }

  async function handleResolve(e) {
    e.preventDefault();
    setBusyAction('resolve');
    setActionError('');
    try {
      const updated = await updateIncidentStatus(id, {
        status: 'RESOLVED',
        version: incident.version,
        rootCause,
        fix,
      });
      setRootCause('');
      setFix('');
      await refreshAfterMutation(updated);
    } catch (err) {
      handleMutationError(err, 'Failed to resolve incident');
    } finally {
      setBusyAction('');
    }
  }

  async function handleReopen(e) {
    e.preventDefault();
    setBusyAction('reopen');
    setActionError('');
    try {
      const updated = await updateIncidentStatus(id, {
        status: 'INVESTIGATING',
        version: incident.version,
        reason: reopenReason,
      });
      setReopenReason('');
      await refreshAfterMutation(updated);
    } catch (err) {
      handleMutationError(err, 'Failed to reopen incident');
    } finally {
      setBusyAction('');
    }
  }

  async function handleAddComment(e) {
    e.preventDefault();
    if (!commentMessage.trim()) return;
    setBusyAction('comment');
    setActionError('');
    try {
      const created = await addIncidentComment(id, commentMessage);
      setUpdates((prev) => [...prev, created]);
      setCommentMessage('');
    } catch (err) {
      setActionError(extractErrorMessage(err, 'Failed to post comment'));
    } finally {
      setBusyAction('');
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-44 animate-pulse rounded-2xl bg-[#1B1C1F]" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="h-40 animate-pulse rounded-2xl bg-[#1B1C1F]" />
          <div className="h-40 animate-pulse rounded-2xl bg-[#1B1C1F]" />
        </div>
      </div>
    );
  }

  if (pageError || !incident) {
    return (
      <div className="rounded-2xl border border-[#F28B82]/30 bg-[#F28B82]/10 p-6">
        <div className="flex items-center gap-2 text-[#F28B82]">
          <Icon name="error" size={22} />
          <h2 className="text-base font-semibold">Unable to load incident</h2>
        </div>
        <p className="mt-1.5 text-sm text-[#E8EAED]/80">{pageError || 'Incident not found'}</p>
        <div className="mt-4 flex gap-3">
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#F28B82] px-4 py-1.5 text-sm font-medium text-[#131314]"
          >
            <Icon name="refresh" size={16} />
            Retry
          </button>
          <Link
            to="/incidents"
            className="rounded-full border border-[#3C4043] bg-[#1B1C1F] px-4 py-1.5 text-sm font-medium text-[#E8EAED]"
          >
            Back to Incidents
          </Link>
        </div>
      </div>
    );
  }

  const isAdmin = user?.role === 'admin';
  const isAssignee = Boolean(incident.assignee && incident.assignee._id === user?._id);
  const canChangeStatus = isAdmin || isAssignee;

  return (
    <div className="space-y-6">
      {/* Top Action Row */}
      <div className="flex items-center justify-between">
        <Link
          to="/incidents"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#9AA0A6] transition hover:text-[#E8EAED]"
        >
          <Icon name="arrow_back" size={17} />
          Back to Incidents
        </Link>
        <button
          type="button"
          onClick={loadAll}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#303134] bg-[#1B1C1F] px-3.5 py-1.5 text-xs font-medium text-[#E8EAED] transition hover:bg-[#282A2F]"
        >
          <Icon name="refresh" size={15} />
          Refresh
        </button>
      </div>

      {/* Optimistic Concurrency 409 Banner */}
      {conflictMessage && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FDD663]/12 p-4 text-sm text-[#FDD663]"
        >
          <div className="flex items-start gap-2.5">
            <Icon name="sync_problem" size={20} className="mt-0.5" />
            <div>
              <p className="font-semibold">Version conflict (409)</p>
              <p className="text-[#E8EAED]/85">{conflictMessage}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#FDD663] px-3.5 py-1.5 text-xs font-semibold text-[#131314] hover:bg-[#FDE293]"
          >
            <Icon name="refresh" size={15} />
            Refresh Latest Version
          </button>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-2xl border border-[#F28B82]/30 bg-[#F28B82]/10 px-4 py-3 text-sm text-[#F28B82]"
        >
          <Icon name="error" size={18} />
          <span>{actionError}</span>
        </div>
      )}

      {/* Incident Overview Card */}
      <section className="rounded-2xl bg-[#1B1C1F] p-6">
        <div className="flex flex-wrap items-center gap-2">
          <SeverityBadge severity={incident.severity} />
          <StatusBadge status={incident.status} />
          <span className="inline-flex items-center gap-1 rounded-full bg-[#24262A] px-2.5 py-0.5 font-mono text-xs text-[#9AA0A6]">
            <Icon name="tag" size={13} />
            v{incident.version}
          </span>
        </div>

        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-[#E8EAED]">
          {incident.title}
        </h1>

        <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[#BDC1C6]">
          {incident.description}
        </p>

        <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-[#303134] pt-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-start gap-2.5">
            <Icon name="dns" size={18} className="mt-0.5 text-[#8AB4F8]" />
            <div>
              <dt className="text-[11px] font-medium uppercase tracking-wider text-[#9AA0A6]">
                Service
              </dt>
              <dd className="mt-0.5 font-medium text-[#E8EAED]">{incident.service}</dd>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Icon name="person" size={18} className="mt-0.5 text-[#8AB4F8]" />
            <div>
              <dt className="text-[11px] font-medium uppercase tracking-wider text-[#9AA0A6]">
                Reported By
              </dt>
              <dd className="mt-0.5 font-medium text-[#E8EAED]">
                {incident.reportedBy?.name || 'Unknown'}
              </dd>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Icon name="assignment_ind" size={18} className="mt-0.5 text-[#8AB4F8]" />
            <div>
              <dt className="text-[11px] font-medium uppercase tracking-wider text-[#9AA0A6]">
                Assignee
              </dt>
              <dd className="mt-0.5 font-medium text-[#E8EAED]">
                {incident.assignee ? incident.assignee.name : 'Unassigned'}
              </dd>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Icon name="schedule" size={18} className="mt-0.5 text-[#8AB4F8]" />
            <div>
              <dt className="text-[11px] font-medium uppercase tracking-wider text-[#9AA0A6]">
                Created
              </dt>
              <dd className="mt-0.5 font-mono text-xs text-[#BDC1C6]">
                {formatDateTime(incident.createdAt)}
              </dd>
            </div>
          </div>
        </dl>

        {incident.status === 'RESOLVED' && (
          <div className="mt-6 space-y-2 rounded-xl bg-[#81C995]/10 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#81C995]">
                <Icon name="task_alt" size={18} filled />
                <span>Resolution Summary</span>
              </div>
              <span className="font-mono text-xs text-[#81C995]/90">
                Resolved {formatDateTime(incident.resolvedAt)}
              </span>
            </div>
            <div className="space-y-1 text-sm text-[#E8EAED]">
              <p>
                <span className="font-medium text-[#81C995]">Root Cause: </span>
                {incident.rootCause}
              </p>
              <p>
                <span className="font-medium text-[#81C995]">Fix Applied: </span>
                {incident.fix}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Action Controls Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Admin Assignment Panel */}
        {isAdmin && (
          <section className="rounded-2xl bg-[#1B1C1F] p-6">
            <div className="flex items-center gap-2">
              <Icon name="manage_accounts" size={20} className="text-[#8AB4F8]" />
              <h2 className="text-base font-semibold text-[#E8EAED]">Assignment (Admin)</h2>
            </div>

            {incident.status === 'RESOLVED' ? (
              <p className="mt-3 text-sm text-[#9AA0A6]">
                This incident is resolved. Reopen it before reassigning to another engineer.
              </p>
            ) : (
              <form onSubmit={handleAssign} className="mt-4 space-y-3">
                <select
                  aria-label="Select engineer to assign"
                  value={selectedAssigneeId}
                  onChange={(e) => setSelectedAssigneeId(e.target.value)}
                  className="block w-full rounded-xl bg-[#24262A] px-3.5 py-2.5 text-sm text-[#E8EAED] focus:border-[#8AB4F8] focus-visible:ring-2 focus-visible:ring-[#8AB4F8] focus-visible:outline-none"
                >
                  <option value="">Select an engineer...</option>
                  {engineers.map((eng) => (
                    <option key={eng._id} value={eng._id}>
                      {eng.name} ({eng.email})
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={busyAction === 'assign' || !selectedAssigneeId}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#8AB4F8] px-4 py-2 text-sm font-medium text-[#131314] transition hover:bg-[#AECBFA] disabled:opacity-50"
                >
                  <Icon name="person_add" size={17} />
                  {busyAction === 'assign'
                    ? 'Saving...'
                    : incident.assignee
                    ? 'Reassign Engineer'
                    : 'Assign Engineer'}
                </button>
              </form>
            )}
          </section>
        )}

        {/* Workflow Status Panel */}
        <section
          className={`rounded-2xl bg-[#1B1C1F] p-6 ${
            !isAdmin ? 'lg:col-span-2' : ''
          }`}
        >
          <div className="flex items-center gap-2">
            <Icon name="swap_horiz" size={20} className="text-[#8AB4F8]" />
            <h2 className="text-base font-semibold text-[#E8EAED]">Workflow Status</h2>
          </div>

          {!canChangeStatus ? (
            <p className="mt-3 text-sm text-[#9AA0A6]">
              Only an admin or the assigned engineer can change this incident&apos;s status. You can
              still post investigation updates below.
            </p>
          ) : incident.status === 'OPEN' ? (
            <div className="mt-4 space-y-3">
              {!incident.assignee ? (
                <p className="flex items-center gap-2 text-sm text-[#FDD663]">
                  <Icon name="info" size={18} />
                  Assign an engineer before moving this incident to INVESTIGATING.
                </p>
              ) : (
                <p className="text-sm text-[#9AA0A6]">
                  Assigned to <strong className="text-[#E8EAED]">{incident.assignee.name}</strong>.
                  Ready to begin investigation.
                </p>
              )}
              <button
                type="button"
                disabled={!incident.assignee || busyAction === 'investigate'}
                onClick={handleStartInvestigation}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#1A73E8] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#1B66C9] disabled:opacity-45"
              >
                <Icon name="troubleshoot" size={18} />
                {busyAction === 'investigate' ? 'Updating...' : 'Move to INVESTIGATING'}
              </button>
            </div>
          ) : incident.status === 'INVESTIGATING' ? (
            <form onSubmit={handleResolve} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="rootCause"
                  className="block text-xs font-medium uppercase tracking-wider text-[#9AA0A6]"
                >
                  Root Cause (required)
                </label>
                <textarea
                  id="rootCause"
                  required
                  rows={2}
                  value={rootCause}
                  onChange={(e) => setRootCause(e.target.value)}
                  placeholder="What caused the incident?"
                  className="mt-1.5 block w-full rounded-xl bg-[#24262A] px-3.5 py-2 text-sm text-[#E8EAED] placeholder:text-[#70757A] focus:border-[#8AB4F8] focus-visible:ring-2 focus-visible:ring-[#8AB4F8] focus-visible:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="fix"
                  className="block text-xs font-medium uppercase tracking-wider text-[#9AA0A6]"
                >
                  Fix Applied (required)
                </label>
                <textarea
                  id="fix"
                  required
                  rows={2}
                  value={fix}
                  onChange={(e) => setFix(e.target.value)}
                  placeholder="How was the issue mitigated or resolved?"
                  className="mt-1.5 block w-full rounded-xl bg-[#24262A] px-3.5 py-2 text-sm text-[#E8EAED] placeholder:text-[#70757A] focus:border-[#8AB4F8] focus-visible:ring-2 focus-visible:ring-[#8AB4F8] focus-visible:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={busyAction === 'resolve'}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#81C995] px-4 py-2 text-sm font-medium text-[#131314] transition hover:bg-[#A8DAB5] disabled:opacity-60"
              >
                <Icon name="check_circle" size={18} filled />
                {busyAction === 'resolve' ? 'Resolving...' : 'Mark as RESOLVED'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleReopen} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="reopenReason"
                  className="block text-xs font-medium uppercase tracking-wider text-[#9AA0A6]"
                >
                  Reason for Reopening (required)
                </label>
                <textarea
                  id="reopenReason"
                  required
                  rows={2}
                  value={reopenReason}
                  onChange={(e) => setReopenReason(e.target.value)}
                  placeholder="Why does this incident need to be reopened?"
                  className="mt-1.5 block w-full rounded-xl bg-[#24262A] px-3.5 py-2 text-sm text-[#E8EAED] placeholder:text-[#70757A] focus:border-[#FDD663] focus-visible:ring-2 focus-visible:ring-[#FDD663] focus-visible:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={busyAction === 'reopen'}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#FDD663] px-4 py-2 text-sm font-medium text-[#131314] transition hover:bg-[#FDE293] disabled:opacity-60"
              >
                <Icon name="replay" size={18} />
                {busyAction === 'reopen' ? 'Reopening...' : 'Reopen Incident'}
              </button>
            </form>
          )}
        </section>
      </div>

      {/* Incident Timeline & Comment Composer */}
      <section className="space-y-6 rounded-2xl bg-[#1B1C1F] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#8AB4F8]/14 text-[#8AB4F8]">
              <Icon name="timeline" size={20} />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#E8EAED]">Incident Timeline</h2>
              <p className="text-xs text-[#9AA0A6]">
                Append-only audit trail grouped by day
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[#24262A] px-3 py-1 font-mono text-xs text-[#BDC1C6]">
            {updates.length} {updates.length === 1 ? 'update' : 'updates'}
          </span>
        </div>

        <IncidentTimeline updates={updates} />

        {/* Add Comment Form */}
        <form onSubmit={handleAddComment} className="space-y-3 border-t border-[#303134] pt-5">
          <label htmlFor="comment" className="block text-xs font-medium text-[#BDC1C6]">
            Add Investigation Update / Comment
          </label>
          <textarea
            id="comment"
            rows={3}
            required
            maxLength={2000}
            value={commentMessage}
            onChange={(e) => setCommentMessage(e.target.value)}
            placeholder="Share logs, root cause hypotheses, metrics, or handoff notes..."
            className="block w-full rounded-xl bg-[#24262A] px-3.5 py-2.5 text-sm text-[#E8EAED] placeholder:text-[#70757A] focus:border-[#8AB4F8] focus-visible:ring-2 focus-visible:ring-[#8AB4F8] focus-visible:outline-none"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busyAction === 'comment' || !commentMessage.trim()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#8AB4F8] px-4 py-2 text-sm font-medium text-[#131314] transition hover:bg-[#AECBFA] disabled:opacity-50"
            >
              <Icon name="send" size={16} />
              {busyAction === 'comment' ? 'Posting...' : 'Post Comment'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
