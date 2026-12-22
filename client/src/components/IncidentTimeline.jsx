import Icon from './Icon';
import { UpdateTypeBadge } from './Badges';
import { formatDateTime } from '../utils/format';

const EVENT_ICON_MAP = {
  COMMENT: { icon: 'chat_bubble', color: 'text-[#BDC1C6]' },
  ASSIGNMENT: { icon: 'person_add', color: 'text-[#8AB4F8]' },
  STATUS: { icon: 'swap_horiz', color: 'text-[#A8C7FA]' },
  RESOLUTION: { icon: 'task_alt', color: 'text-[#81C995]' },
  REOPEN: { icon: 'replay', color: 'text-[#FDD663]' },
};

function getInitials(name = 'System') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SY';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getDayLabel(dateInput) {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return 'Activity';

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diffDays = Math.round((startOfToday - startOfTarget) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  });
}

function groupUpdatesByDay(updates) {
  const groups = [];
  const groupMap = new Map();

  for (const entry of updates) {
    const label = getDayLabel(entry.createdAt);
    if (!groupMap.has(label)) {
      const group = { label, items: [] };
      groupMap.set(label, group);
      groups.push(group);
    }
    groupMap.get(label).items.push(entry);
  }

  return groups;
}

/**
 * Day-grouped vertical activity timeline adapted from 21st.dev Activity Timeline (id 28340)
 * using Material 3 Dark surfaces and Google Material Symbols icons.
 */
export default function IncidentTimeline({ updates = [] }) {
  if (updates.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl bg-[#24262A]/70 px-6 py-10 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#282A2F] text-[#9AA0A6]">
          <Icon name="history" size={22} />
        </div>
        <p className="mt-3 text-sm font-medium text-[#E8EAED]">No timeline events yet</p>
        <p className="mt-1 text-xs text-[#9AA0A6]">
          Assignments, status transitions, resolutions, reopenings, and comments will appear here.
        </p>
      </div>
    );
  }

  const dayGroups = groupUpdatesByDay(updates);

  return (
    <div className="flex flex-col gap-6">
      {dayGroups.map((group) => (
        <div key={group.label} className="flex flex-col gap-4">
          {/* Day separator marker */}
          <div className="flex items-center gap-3">
            <span className="h-px flex-1 bg-[#303134]" aria-hidden="true" />
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#9AA0A6]">
              {group.label}
            </span>
            <span className="h-px flex-1 bg-[#303134]" aria-hidden="true" />
          </div>

          <ol className="relative flex flex-col gap-5">
            <span
              className="absolute top-4 bottom-4 left-[18px] w-px bg-[#303134]"
              aria-hidden="true"
            />

            {group.items.map((entry) => {
              const actorName = entry.authorId?.name || 'System';
              const actorRole = entry.authorId?.role;
              const eventMeta = EVENT_ICON_MAP[entry.type] || {
                icon: 'history',
                color: 'text-[#9AA0A6]',
              };

              return (
                <li key={entry._id} className="relative flex items-start gap-3.5">
                  {/* Avatar + corner event icon */}
                  <span className="relative mt-0.5 shrink-0">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#24262A] text-xs font-semibold text-[#E8EAED]">
                      {getInitials(actorName)}
                    </span>
                    <span
                      className={`absolute -right-1 -bottom-1 flex h-5 w-5 items-center justify-center rounded-full border border-[#303134] bg-[#1B1C1F] ${eventMeta.color}`}
                    >
                      <Icon name={eventMeta.icon} size={12} filled />
                    </span>
                  </span>

                  {/* Event content card */}
                  <div className="min-w-0 flex-1 rounded-xl bg-[#24262A]/80 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-[#E8EAED]">{actorName}</span>
                        {actorRole && (
                          <span className="rounded-full bg-[#282A2F] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-[#9AA0A6]">
                            {actorRole}
                          </span>
                        )}
                        <UpdateTypeBadge type={entry.type} />
                      </div>
                      <span className="font-mono text-[11px] tabular-nums text-[#9AA0A6]">
                        {formatDateTime(entry.createdAt)}
                      </span>
                    </div>

                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#E8EAED]/90">
                      {entry.message}
                    </p>

                    {entry.type === 'RESOLUTION' && entry.newValue && (
                      <div className="mt-3 space-y-1.5 rounded-lg bg-[#81C995]/10 p-3 text-xs text-[#E8EAED]">
                        <p>
                          <span className="font-medium text-[#81C995]">Root Cause: </span>
                          {entry.newValue.rootCause}
                        </p>
                        <p>
                          <span className="font-medium text-[#81C995]">Fix Applied: </span>
                          {entry.newValue.fix}
                        </p>
                      </div>
                    )}

                    {entry.type === 'REOPEN' && entry.previousValue && (
                      <div className="mt-3 space-y-1.5 rounded-lg bg-[#FDD663]/10 p-3 text-xs text-[#E8EAED]">
                        <p className="font-medium text-[#FDD663]">
                          Preserved previous resolution
                        </p>
                        <p className="text-[#BDC1C6]">
                          <span className="font-medium text-[#E8EAED]">Previous Root Cause: </span>
                          {entry.previousValue.rootCause || '—'}
                        </p>
                        <p className="text-[#BDC1C6]">
                          <span className="font-medium text-[#E8EAED]">Previous Fix: </span>
                          {entry.previousValue.fix || '—'}
                        </p>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      ))}
    </div>
  );
}
