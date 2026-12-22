import Icon from './Icon';

const SEVERITY_META = {
  SEV1: {
    cls: 'bg-[#F28B82]/18 text-[#F28B82]',
    icon: 'emergency_home',
  },
  SEV2: {
    cls: 'bg-[#FDD663]/18 text-[#FDD663]',
    icon: 'warning',
  },
  SEV3: {
    cls: 'bg-[#8AB4F8]/18 text-[#8AB4F8]',
    icon: 'info',
  },
};

const STATUS_META = {
  OPEN: {
    cls: 'bg-[#F28B82]/16 text-[#F6AEA9]',
    icon: 'radio_button_checked',
  },
  INVESTIGATING: {
    cls: 'bg-[#8AB4F8]/18 text-[#A8C7FA]',
    icon: 'troubleshoot',
  },
  RESOLVED: {
    cls: 'bg-[#81C995]/18 text-[#81C995]',
    icon: 'check_circle',
  },
};

const UPDATE_TYPE_META = {
  COMMENT: {
    cls: 'bg-[#2E3036] text-[#BDC1C6]',
    icon: 'chat_bubble',
  },
  ASSIGNMENT: {
    cls: 'bg-[#8AB4F8]/18 text-[#8AB4F8]',
    icon: 'person_add',
  },
  STATUS: {
    cls: 'bg-[#A8C7FA]/18 text-[#A8C7FA]',
    icon: 'swap_horiz',
  },
  RESOLUTION: {
    cls: 'bg-[#81C995]/18 text-[#81C995]',
    icon: 'task_alt',
  },
  REOPEN: {
    cls: 'bg-[#FDD663]/18 text-[#FDD663]',
    icon: 'replay',
  },
};

export function SeverityBadge({ severity }) {
  const meta = SEVERITY_META[severity] || {
    cls: 'bg-[#2E3036] text-[#BDC1C6]',
    icon: 'label',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium tracking-wide ${meta.cls}`}
    >
      <Icon name={meta.icon} size={14} filled />
      {severity}
    </span>
  );
}

export function StatusBadge({ status }) {
  const meta = STATUS_META[status] || {
    cls: 'bg-[#2E3036] text-[#BDC1C6]',
    icon: 'circle',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium tracking-wide ${meta.cls}`}
    >
      <Icon name={meta.icon} size={14} filled />
      {status}
    </span>
  );
}

export function UpdateTypeBadge({ type }) {
  const meta = UPDATE_TYPE_META[type] || {
    cls: 'bg-[#2E3036] text-[#BDC1C6]',
    icon: 'history',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium tracking-wide ${meta.cls}`}
    >
      <Icon name={meta.icon} size={13} />
      {type}
    </span>
  );
}
