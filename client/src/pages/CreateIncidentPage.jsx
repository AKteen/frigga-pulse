import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createIncident } from '../api/incidents';
import Icon from '../components/Icon';
import { extractErrorMessage } from '../utils/format';

const SEVERITY_OPTIONS = [
  {
    value: 'SEV1',
    label: 'SEV1 — Critical',
    desc: 'Service unavailable or severe customer impact',
    icon: 'emergency_home',
    activeCls: 'border-[#F28B82] bg-[#F28B82]/12 text-[#F28B82]',
  },
  {
    value: 'SEV2',
    label: 'SEV2 — Major',
    desc: 'Degraded core flow affecting a subset of users',
    icon: 'warning',
    activeCls: 'border-[#FDD663] bg-[#FDD663]/12 text-[#FDD663]',
  },
  {
    value: 'SEV3',
    label: 'SEV3 — Minor',
    desc: 'Non-critical feature malfunction or minor issue',
    icon: 'info',
    activeCls: 'border-[#8AB4F8] bg-[#8AB4F8]/12 text-[#8AB4F8]',
  },
];

export default function CreateIncidentPage() {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [service, setService] = useState('');
  const [severity, setSeverity] = useState('SEV2');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const incident = await createIncident({
        title,
        service,
        severity,
        description,
      });
      navigate(`/incidents/${incident._id}`, { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to create incident'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#E8EAED]">Report Incident</h1>
          <p className="mt-0.5 text-sm text-[#9AA0A6]">
            New incidents start in OPEN status and await assignment by an admin.
          </p>
        </div>
        <Link
          to="/incidents"
          className="inline-flex items-center gap-1 text-sm font-medium text-[#9AA0A6] hover:text-[#E8EAED]"
        >
          <Icon name="arrow_back" size={16} />
          Back to list
        </Link>
      </div>

      <div className="rounded-2xl bg-[#1B1C1F] p-6">
        {error && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2 rounded-xl border border-[#F28B82]/30 bg-[#F28B82]/10 px-3.5 py-2.5 text-sm text-[#F28B82]"
          >
            <Icon name="error" size={18} className="mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="title" className="block text-xs font-medium text-[#BDC1C6]">
              Incident Title
            </label>
            <input
              id="title"
              type="text"
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Payment service returning HTTP 500 errors"
              className="mt-1.5 block w-full rounded-xl bg-[#24262A] px-3.5 py-2.5 text-sm text-[#E8EAED] placeholder:text-[#70757A] focus:border-[#8AB4F8] focus-visible:ring-2 focus-visible:ring-[#8AB4F8] focus-visible:outline-none"
            />
          </div>

          <div>
            <label htmlFor="service" className="block text-xs font-medium text-[#BDC1C6]">
              Affected Service
            </label>
            <div className="relative mt-1.5">
              <Icon
                name="dns"
                size={18}
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#9AA0A6]"
              />
              <input
                id="service"
                type="text"
                required
                maxLength={100}
                value={service}
                onChange={(e) => setService(e.target.value)}
                placeholder="e.g., payments, auth, checkout"
                className="block w-full rounded-xl bg-[#24262A] py-2.5 pr-3.5 pl-10 text-sm text-[#E8EAED] placeholder:text-[#70757A] focus:border-[#8AB4F8] focus-visible:ring-2 focus-visible:ring-[#8AB4F8] focus-visible:outline-none"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#BDC1C6]">Severity Level</span>
            <div className="mt-1.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {SEVERITY_OPTIONS.map((opt) => {
                const selected = severity === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setSeverity(opt.value)}
                    className={`flex flex-col items-start rounded-xl p-3.5 text-left transition ${
                      selected
                        ? 'bg-[#282A2F] ring-2 ring-[#8AB4F8]/60 text-[#E8EAED]'
                        : 'bg-[#24262A] text-[#9AA0A6] hover:bg-[#282A2F] hover:text-[#E8EAED]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-sm font-semibold">
                      <Icon name={opt.icon} size={18} filled={selected} />
                      <span>{opt.label}</span>
                    </div>
                    <span className="mt-1 text-xs opacity-80">{opt.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="description" className="block text-xs font-medium text-[#BDC1C6]">
              Description &amp; Impact
            </label>
            <textarea
              id="description"
              required
              rows={5}
              maxLength={5000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe impact, error rates, affected regions, and initial observations..."
              className="mt-1.5 block w-full rounded-xl bg-[#24262A] px-3.5 py-2.5 text-sm text-[#E8EAED] placeholder:text-[#70757A] focus:border-[#8AB4F8] focus-visible:ring-2 focus-visible:ring-[#8AB4F8] focus-visible:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Link
              to="/incidents"
              className="rounded-full border border-[#3C4043] px-4 py-2 text-sm font-medium text-[#BDC1C6] transition hover:bg-[#282A2F] hover:text-[#E8EAED]"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#8AB4F8] px-5 py-2 text-sm font-medium text-[#131314] transition hover:bg-[#AECBFA] disabled:opacity-60"
            >
              <Icon
                name={submitting ? 'progress_activity' : 'send'}
                size={17}
                className={submitting ? 'animate-spin' : ''}
              />
              {submitting ? 'Creating...' : 'Create Incident'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
