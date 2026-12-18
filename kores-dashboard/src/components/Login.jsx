import React, { useState } from 'react';
import { Mail, LockKeyhole, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { loginRequest } from '../utils/api.js';

function CargoShipIcon({ className = 'w-10 h-10' }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M18 10H30V18H18V10Z" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M21 6H27V10H21V6Z" fill="currentColor" />
      <path d="M11 18H37L34 26H14L11 18Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M16 18V22M24 18V22M32 18V22" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M6 27L24 22L42 27L38 35C36.8 36.2 35.1 37 33.3 37H14.7C12.9 37 11.2 36.2 10 35L6 27Z" fill="currentColor" />
      <path d="M7 40C10.5 42 14 42 17.5 40C21 38 24.5 38 28 40C31.5 42 35 42 38.5 40L41 38.8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [forgotNotice, setForgotNotice] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await loginRequest(email.trim(), password);
      onLogin(user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-white font-sans">
      {/* LEFT PANEL (60% width) */}
      <div
        className="relative lg:w-[60%] min-h-[280px] lg:min-h-screen flex flex-col justify-between p-6 sm:p-10 lg:p-12 xl:p-14 overflow-hidden text-white"
        style={{
          backgroundColor: '#0B192C',
          backgroundImage:
            'radial-gradient(circle at 66% 38%, rgba(30, 74, 130, 0.55) 0%, rgba(11, 25, 44, 0.92) 55%, #071120 100%)',
        }}
      >
        {/* High-tech Glowing Global Shipping Route Map SVG */}
        <svg
          className="absolute inset-0 w-full h-full opacity-55 pointer-events-none select-none"
          viewBox="0 0 960 640"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
        >
          <defs>
            <pattern id="fineDotMatrix" x="0" y="0" width="10" height="10" patternUnits="userSpaceOnUse">
              <circle cx="1.8" cy="1.8" r="1" fill="#60A5FA" fillOpacity="0.42" />
            </pattern>
            <radialGradient id="nauticalNodeGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#E0F2FE" stopOpacity="1" />
              <stop offset="35%" stopColor="#38BDF8" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0" />
            </radialGradient>
            <mask id="worldContinentsMask">
              <path d="M105,120 C165,85 265,92 290,148 C310,192 255,245 222,282 C200,308 162,302 140,265 C112,218 70,152 105,120 Z" fill="white" />
              <path d="M245,325 C288,320 336,356 330,425 C325,490 282,548 256,542 C234,536 222,462 218,408 C214,362 218,330 245,325 Z" fill="white" />
              <path d="M440,128 C500,100 578,112 600,160 C610,192 572,226 524,232 C480,236 430,205 426,172 C422,150 428,136 440,128 Z" fill="white" />
              <path d="M470,258 C528,248 588,275 598,335 C608,400 570,485 532,496 C500,502 474,442 458,382 C442,324 438,270 470,258 Z" fill="white" />
              <path d="M598,122 C688,95 815,108 864,172 C900,220 868,300 802,326 C738,352 652,330 618,272 C586,214 566,138 598,122 Z" fill="white" />
              <path d="M770,400 C824,390 878,418 878,466 C878,508 830,535 786,518 C748,502 738,422 770,400 Z" fill="white" />
            </mask>
          </defs>

          <rect width="960" height="640" fill="url(#fineDotMatrix)" mask="url(#worldContinentsMask)" />

          {/* Curved Arc Transit Lines */}
          <path d="M248,216 Q460,96 664,228" stroke="#7DD3FC" strokeOpacity="0.55" strokeWidth="1.4" />
          <path d="M518,184 Q640,155 744,260" stroke="#93C5FD" strokeOpacity="0.5" strokeWidth="1.3" />
          <path d="M664,228 Q732,352 710,482" stroke="#38BDF8" strokeOpacity="0.6" strokeWidth="1.4" />
          <path d="M302,390 Q512,485 710,482" stroke="#60A5FA" strokeOpacity="0.4" strokeWidth="1.2" />
          <path d="M530,315 Q636,282 812,454" stroke="#93C5FD" strokeOpacity="0.4" strokeWidth="1.2" />
          <path d="M180,250 Q330,190 518,184" stroke="#38BDF8" strokeOpacity="0.35" strokeWidth="1.1" strokeDasharray="4 4" />

          {/* Glowing Nautical Nodes */}
          <circle cx="664" cy="228" r="28" fill="url(#nauticalNodeGlow)" />
          <circle cx="664" cy="228" r="4" fill="#F0F9FF" />
          <circle cx="710" cy="482" r="22" fill="url(#nauticalNodeGlow)" />
          <circle cx="710" cy="482" r="3.2" fill="#BAE6FD" />
          <circle cx="702" cy="360" r="16" fill="url(#nauticalNodeGlow)" />
          <circle cx="702" cy="360" r="2.8" fill="#BAE6FD" />
          <circle cx="248" cy="216" r="16" fill="url(#nauticalNodeGlow)" />
          <circle cx="248" cy="216" r="2.8" fill="#93C5FD" />
          <circle cx="518" cy="184" r="14" fill="url(#nauticalNodeGlow)" />
          <circle cx="518" cy="184" r="2.5" fill="#93C5FD" />
          <circle cx="812" cy="454" r="14" fill="url(#nauticalNodeGlow)" />
          <circle cx="812" cy="454" r="2.5" fill="#BAE6FD" />
        </svg>

        {/* TOP HEADER BAR: Balanced White Capsule Badges */}
        <div className="relative z-10 flex flex-wrap items-center gap-4">
          {/* Left Capsule: Kangaroo Logo */}
          <div className="h-14 sm:h-16 bg-white rounded-full px-5 sm:px-6 flex items-center justify-center shadow-lg border border-white/30">
            <img
              src="/kangaroo-logo.jpg"
              alt="Kangaro Logistics Pvt. Ltd."
              className="h-9 sm:h-11 w-auto object-contain"
            />
          </div>

          {/* Right Capsule: KORES Logo */}
          <div className="h-14 sm:h-16 bg-white rounded-full px-5 sm:px-6 flex items-center justify-center shadow-lg border border-white/30">
            <img
              src="/kores-logo.png"
              alt="Kores - Where Value is Tradition"
              className="h-9 sm:h-11 w-auto object-contain"
            />
          </div>
        </div>

        {/* CENTER TEXT */}
        <div className="relative z-10 my-auto py-8 lg:py-0 max-w-xl space-y-4">
          <h2 className="text-3xl sm:text-4xl lg:text-[44px] font-bold tracking-tight leading-[1.12] text-white">
            Global Shipment
            <br />
            Control, Simplified.
          </h2>
          <p className="text-sm sm:text-base text-blue-100/80 max-w-md leading-relaxed">
            Real-time container tracking, milestone visibility &amp; logistics intelligence.
          </p>
        </div>

        {/* Subtle bottom accent */}
        <div className="relative z-10 hidden lg:flex items-center gap-2 text-xs text-blue-200/50">
          <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" />
          <span>Connected Maritime &amp; Inland Freight Network</span>
        </div>
      </div>

      {/* RIGHT PANEL (40% width): Clean Pure White */}
      <div className="lg:w-[40%] flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-12 bg-white">
        <form onSubmit={submit} className="w-full max-w-sm space-y-5">
          {/* TOP: Detailed Navy Cargo Ship Icon + Bold KORES */}
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-[#0B192C] text-white flex items-center justify-center flex-shrink-0 shadow-sm">
              <CargoShipIcon className="w-8 h-8 text-white" />
            </div>
            <span className="text-3xl font-extrabold tracking-tight text-[#0B192C]">KORES</span>
          </div>

          <div>
            <h1 className="text-xl font-bold text-text-primary">Sign in to your shipment dashboard</h1>
            <p className="text-xs text-text-secondary mt-1">
              Enter your credentials to access active shipments.
            </p>
          </div>

          <div className="space-y-4">
            {/* Email Address */}
            <label className="block">
              <span className="text-xs font-semibold text-text-primary">Email address</span>
              <span className="relative block mt-1.5">
                <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  className="input pl-9 h-10 text-sm border-gray-200 focus:ring-[#0B192C]"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                />
              </span>
            </label>

            {/* Password */}
            <label className="block">
              <span className="text-xs font-semibold text-text-primary">Password</span>
              <span className="relative block mt-1.5">
                <LockKeyhole size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  className="input pl-9 pr-10 h-10 text-sm border-gray-200 focus:ring-[#0B192C]"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-text-primary transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </span>
            </label>

            {/* Remember Me & Forgot Password */}
            <div className="flex items-center justify-between text-xs pt-0.5">
              <label className="inline-flex items-center gap-2 text-text-secondary cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-gray-300 text-[#0B192C] focus:ring-[#0B192C]"
                />
                <span>Remember me</span>
              </label>
              <button
                type="button"
                onClick={() => setForgotNotice((v) => !v)}
                className="text-accent hover:text-blue-700 font-medium transition-colors"
              >
                Forgot password?
              </button>
            </div>
          </div>

          {forgotNotice && (
            <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 p-3 rounded-lg">
              Please contact your KORES administrator to reset your password.
            </p>
          )}

          {error && (
            <p className="text-xs text-danger bg-red-50 border border-red-100 p-3 rounded-lg">
              {error}
            </p>
          )}

          {/* Wide Prominent Dark Navy Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-lg bg-[#0B192C] hover:bg-[#142947] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 shadow-sm"
          >
            <span>{loading ? 'Signing in…' : 'Sign in'}</span>
            {!loading && <ArrowRight size={16} />}
          </button>

          {/* Footer */}
          <p className="text-xs text-center text-text-secondary pt-2">
            Kangaroo Logistics Private Limited
          </p>
        </form>
      </div>
    </div>
  );
}
