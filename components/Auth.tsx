
import React, { useState } from 'react';
import { login as backendLogin, register as backendRegister } from '../services/backendApi';

interface AuthProps {
  onLogin: (role: 'owner' | 'staff', token: string) => void;
}

const Auth: React.FC<AuthProps> = ({ onLogin }) => {
  const [name, setName] = useState('');
  const [pin, setPin] = useState('');
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setIsProcessing(true);
    try {
      const trimmedName = name.trim();
      const trimmedPin = pin.trim();
      const res = await backendLogin(trimmedName, trimmedPin);
      if (res && res.token) {
        localStorage.setItem('token', res.token);
        const backendRole: 'owner' | 'staff' = res.role === 'admin' ? 'owner' : 'staff';
        onLogin(backendRole, res.token);
      } else {
        setError('Invalid credentials. Please try again.');
      }
    } catch (err: unknown) {
      setError((err instanceof Error ? err.message : null) || 'Login failed.');
    }
    setIsProcessing(false);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setIsProcessing(true);
    try {
      const trimmedName = name.trim();
      const trimmedPin = pin.trim();
      if (!/^\d{4}$/.test(trimmedPin)) {
        setError('PIN must be exactly 4 digits.');
        setIsProcessing(false);
        return;
      }
      const res = await backendRegister(trimmedName, trimmedPin);
      if (res && res.message) {
        setInfo(res.message);
        setMode('login');
        setPin('');
      } else {
        setInfo('Registration completed. Please sign in once your account is approved.');
        setMode('login');
        setPin('');
      }
    } catch (err: unknown) {
      setError((err instanceof Error ? err.message : null) || 'Registration failed.');
    }
    setIsProcessing(false);
  };

  return (
    <div className="min-h-[100dvh] bg-[#ECFDF5] flex flex-col items-center justify-center p-6 font-sans">
      <div className="w-full max-w-sm bg-[#D1FAE5] border border-[#A7F3D0] rounded-2xl p-6 sm:p-8 shadow-sm">
        
        <div className="mb-10 text-center">
          <h1 className="text-[32px] font-bold text-[#0B1715] tracking-tight leading-tight">Eat & Park</h1>
          <p className="text-[#52746A] text-[16px] font-medium mt-2">Sign in to your terminal</p>
        </div>



        <div className="flex items-center justify-center gap-3 mb-8">
          <button
            type="button"
            onClick={() => { setMode('login'); setPin(''); setError(''); setInfo(''); }}
            className={`px-5 py-3 rounded-full font-semibold transition ${mode === 'login' ? 'bg-[#0B1715] text-[#ECFDF5]' : 'bg-[#ECFDF5] text-[#52746A] border border-[#A7F3D0]'}`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => { setMode('register'); setPin(''); setError(''); setInfo(''); }}
            className={`px-5 py-3 rounded-full font-semibold transition ${mode === 'register' ? 'bg-[#0B1715] text-[#ECFDF5]' : 'bg-[#ECFDF5] text-[#52746A] border border-[#A7F3D0]'}`}
          >
            Register
          </button>
        </div>

        <form onSubmit={mode === 'login' ? handleLogin : handleRegister} className="space-y-6">
          <div className="space-y-4">
            <div>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your Name"
                required
                disabled={isProcessing}
                className="w-full h-14 bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg px-4 text-[16px] text-[#0B1715] placeholder-[#52746A]/60 focus:outline-none focus:border-[#06B6D4] focus:ring-1 focus:ring-[#06B6D4] transition-shadow disabled:opacity-50"
              />
            </div>

            <div>
              <input
                type="password"
                inputMode="numeric"
                maxLength={mode === 'register' ? 4 : undefined}
                value={pin}
                onChange={(e) =>
                  setPin(mode === 'register' ? e.target.value.replace(/\D/g, '').slice(0, 4) : e.target.value)
                }
                placeholder={mode === 'register' ? '4-Digit PIN' : 'PIN'}
                required
                disabled={isProcessing}
                className="w-full h-14 bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg px-4 text-[16px] text-[#0B1715] placeholder-[#52746A]/60 focus:outline-none focus:border-[#06B6D4] focus:ring-1 focus:ring-[#06B6D4] transition-shadow disabled:opacity-50"
              />
            </div>

            {error && <p className="text-[#991B1B] text-[14px] font-medium bg-[#FEF2F2] p-3 rounded-lg border border-[#FECACA]">{error}</p>}
            {info && <p className="text-[#064E3B] text-[14px] font-medium bg-[#ECFDF5] p-3 rounded-lg border border-[#A7F3D0]">{info}</p>}
          </div>

          <button
            type="submit"
            disabled={isProcessing || !name.trim() || (mode === 'register' ? pin.length !== 4 : !pin.trim())}
            className="w-full h-14 bg-[#06B6D4] hover:bg-[#0891B2] disabled:opacity-50 text-[#0B1715] rounded-full font-bold text-[16px] transition-colors flex items-center justify-center"
          >
            {isProcessing ? 'Processing...' : mode === 'login' ? 'Continue' : 'Create account'}
          </button>
        </form>

        <div className="text-center mt-6">
          <p className="text-[#52746A] text-[14px]">
            {mode === 'login'
              ? 'Need an account?'
              : 'Already have an account?'}
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'register' : 'login');
                setPin('');
                setError('');
                setInfo('');
              }}
              className="ml-2 text-[#064E3B] font-semibold hover:text-[#0891B2]"
            >
              {mode === 'login' ? 'Register' : 'Login'}
            </button>
          </p>
          {mode === 'register' && (
            <p className="text-[#52746A] text-[12px] mt-2">
              First registered user becomes an admin. Subsequent registrations are sent for admin approval.
            </p>
          )}
        </div>

        <p className="text-center text-[12px] text-[#52746A] mt-10">
          Secure terminal access for authorized personnel only.
        </p>
      </div>
    </div>
  );
};

export default Auth;