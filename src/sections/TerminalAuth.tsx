import { useState, type FormEvent } from 'react';
import { CheckIcon } from './parts';
import type { SimAccount } from '../lib/sim';
import { createAccount, isValidEmail } from '../lib/simStore';

/** Fake local login: any email and any password works, nothing leaves the browser, no password is stored. */
export function TerminalAuth({ account, onAuthed }: { account: SimAccount | null; onAuthed: (account: SimAccount) => void }) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const feedback = account && mode === 'login' && !email ? account.email : 'trader@example.com';

  const submitAuth = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!isValidEmail(email)) {
      setAuthError('Enter an email address, like you@example.com. It is not checked or sent anywhere.');
      return;
    }
    if (password.length < 1) {
      setAuthError('Enter any password. It is not checked and not stored.');
      return;
    }
    setAuthError('');
    const clean = email.trim().toLowerCase();
    const result = account && account.email === clean ? account : createAccount(email, name);
    setPassword('');
    onAuthed(result);
  };

  return (
  <form className="panel term-auth" onSubmit={submitAuth} noValidate>
    <div className="micro mono lime">STEP 1 · DEMO LOGIN</div>
    <h3 className="panel-title">OPEN YOUR DEMO ACCOUNT</h3>
    <p className="panel-note">
      Any email and any password works. Nothing is sent anywhere: this is a demo account, stored only in this
      browser, next to your local wallet.
    </p>
    <ul className="auth-facts mono">
      <li>
        <CheckIcon /> No server · no real login
      </li>
      <li>
        <CheckIcon /> Password is never stored
      </li>
      <li>
        <CheckIcon /> Account lives in this browser only
      </li>
    </ul>
    <div className="auth-tabs" role="tablist" aria-label="Demo login mode">
      <button
        type="button"
        role="tab"
        aria-selected={mode === 'login'}
        className={`auth-tab mono ${mode === 'login' ? 'on' : ''}`}
        onClick={() => {
          setMode('login');
          setAuthError('');
        }}
      >
        Log in
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={mode === 'signup'}
        className={`auth-tab mono ${mode === 'signup' ? 'on' : ''}`}
        onClick={() => {
          setMode('signup');
          setAuthError('');
        }}
      >
        Sign up
      </button>
    </div>
    {account && mode === 'login' && <p className="auth-welcome mono">WELCOME BACK · {account.email}</p>}
    <label className="field">
      <span>Email (any works)</span>
      <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={feedback} autoComplete="off" />
    </label>
    {mode === 'signup' && (
      <label className="field">
        <span>Display name (optional)</span>
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="trader" maxLength={40} />
      </label>
    )}
    <label className="field">
      <span>Password (any works)</span>
      <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••" autoComplete="off" />
    </label>
    {authError && (
      <p className="form-error" role="alert">
        {authError}
      </p>
    )}
    <div className="auth-actions">
      <button type="submit" className="btn btn-lime btn-xl">
        {mode === 'login' ? 'Log in to the simulator' : 'Create demo account'} <span aria-hidden="true">→</span>
      </button>
    </div>
    <p className="term-honest mono">
      DEMO ACCOUNT · NOTHING LEAVES YOUR BROWSER
      <br />
      NO REAL AUTH · NO PASSWORD STORED · NO REAL MONEY
    </p>
  </form>
  );
}
