import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Icon from '../components/Icon';

export default function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register({ name, email, password });
      navigate('/', { replace: true });
    } catch (err) {
      const apiErrors = err.response?.data?.errors;
      if (Array.isArray(apiErrors) && apiErrors.length > 0) {
        setError(apiErrors.map((item) => item.message).join('. '));
      } else {
        setError(err.response?.data?.message || 'Unable to register');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#131314] px-4 py-12">
      <div
        className="pointer-events-none absolute -top-40 left-1/2 h-80 w-[38rem] -translate-x-1/2 rounded-full bg-[#1A73E8]/12 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative w-full max-w-md rounded-3xl bg-[#1B1C1F] p-8 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <img
            src="/pulse-logo.png"
            alt="Pulse"
            className="h-12 w-12 rounded-2xl object-cover shadow-md"
          />
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-[#E8EAED]">
            Register as an Engineer
          </h1>
          <p className="mt-1.5 text-sm text-[#9AA0A6]">
            Join Pulse to report, investigate, and resolve incidents
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-xl bg-[#F28B82]/12 px-3.5 py-2.5 text-sm text-[#F28B82]"
          >
            <Icon name="error" size={18} className="mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="name" className="block text-xs font-medium text-[#BDC1C6]">
              Full Name
            </label>
            <div className="relative mt-1.5">
              <Icon
                name="badge"
                size={18}
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#9AA0A6]"
              />
              <input
                id="name"
                type="text"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="block w-full rounded-xl bg-[#24262A] py-2.5 pr-3.5 pl-10 text-sm text-[#E8EAED] placeholder:text-[#70757A] focus:border-[#8AB4F8] focus-visible:ring-2 focus-visible:ring-[#8AB4F8] focus-visible:outline-none"
                placeholder="Jane Doe"
              />
            </div>
          </div>

          <div>
            <label htmlFor="email" className="block text-xs font-medium text-[#BDC1C6]">
              Work Email
            </label>
            <div className="relative mt-1.5">
              <Icon
                name="mail"
                size={18}
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#9AA0A6]"
              />
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="block w-full rounded-xl bg-[#24262A] py-2.5 pr-3.5 pl-10 text-sm text-[#E8EAED] placeholder:text-[#70757A] focus:border-[#8AB4F8] focus-visible:ring-2 focus-visible:ring-[#8AB4F8] focus-visible:outline-none"
                placeholder="jane@company.com"
              />
            </div>
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-medium text-[#BDC1C6]">
              Password
            </label>
            <div className="relative mt-1.5">
              <Icon
                name="lock"
                size={18}
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#9AA0A6]"
              />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="block w-full rounded-xl bg-[#24262A] py-2.5 pr-10 pl-10 text-sm text-[#E8EAED] placeholder:text-[#70757A] focus:border-[#8AB4F8] focus-visible:ring-2 focus-visible:ring-[#8AB4F8] focus-visible:outline-none"
                placeholder="At least 8 characters"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-1 text-[#9AA0A6] hover:bg-[#282A2F] hover:text-[#E8EAED]"
              >
                <Icon name={showPassword ? 'visibility_off' : 'visibility'} size={18} />
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-[#8AB4F8] px-4 py-2.5 text-sm font-medium text-[#131314] transition hover:bg-[#AECBFA] disabled:opacity-60"
          >
            <Icon
              name={submitting ? 'progress_activity' : 'arrow_forward'}
              size={18}
              className={submitting ? 'animate-spin' : ''}
            />
            {submitting ? 'Creating account...' : 'Create engineer account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#9AA0A6]">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-[#8AB4F8] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
