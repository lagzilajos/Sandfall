// The small login dialog in front of the admin view (F3). While it is open no key reaches the game.
import { verifyLogin, loginDelay } from '../game/adminAuth.js';
import { cap } from './hintView.js';

const CSS = `
#adminlogin { position: fixed; inset: 0; z-index: 60; display: none; align-items: center; justify-content: center; background: rgba(20,12,6,.45); font-family: "Trebuchet MS", system-ui, sans-serif; color: #fff8e6; }
#adminlogin.show { display: flex; }
#adminlogin form { width: 300px; max-width: calc(100vw - 32px); box-sizing: border-box; padding: 16px 20px; display: flex; flex-direction: column; gap: 10px; background: rgba(48,33,20,.94); border: 1px solid rgba(240,210,138,.45); border-radius: 14px; box-shadow: 0 8px 28px rgba(0,0,0,.45); }
#adminlogin h2 { margin: 0; font-size: 13px; letter-spacing: .14em; color: #f0d28a; }
#adminlogin label { display: flex; flex-direction: column; gap: 3px; font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: #d9c08a; }
#adminlogin input { padding: 6px 9px; font: 15px "Trebuchet MS", system-ui, sans-serif; color: #3a2a17; background: #fffaea; border: 1px solid #d9b56a; border-bottom: 3px solid #a9813f; border-radius: 7px; }
#adminlogin input:focus { outline: 2px solid #ffb52e; outline-offset: 1px; }
#adminlogin .msg { min-height: 17px; font-size: 13px; color: #ffb4a0; }
#adminlogin .row { display: flex; justify-content: flex-end; gap: 8px; }
#adminlogin button { display: flex; align-items: center; gap: 6px; padding: 5px 12px; font: 700 13px "Trebuchet MS", system-ui, sans-serif; color: #3a2a17; background: linear-gradient(#fffaea, #f3e2b8); border: 1px solid #d9b56a; border-bottom: 4px solid #a9813f; border-radius: 7px; cursor: pointer; }
#adminlogin button[type=submit] { background: linear-gradient(#ffd36a, #ffb52e); border-color: #c98a1c; }
#adminlogin button:disabled { opacity: .5; cursor: default; }
#adminlogin button .kcap { font-size: 10px; padding: 0 4px; border: 1px solid #a9813f; border-radius: 4px; }
#adminlogin form.shake { animation: al-shake .35s; }
@keyframes al-shake { 20%, 60% { transform: translateX(-9px); } 40%, 80% { transform: translateX(9px); } }
`;

/** `onDone(ok)` runs when the dialog closes: true after a right login, false after Cancel / Esc. */
export function createAdminLogin({ onDone, verify = verifyLogin }) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const root = document.createElement('div'); root.id = 'adminlogin';
  root.innerHTML = `<form role="dialog" aria-modal="true" aria-label="Admin login">
    <h2>ADMIN LOGIN</h2>
    <label>Username<input name="username" type="text" autocomplete="username" autocapitalize="none" spellcheck="false"></label>
    <label>Password<input name="password" type="password" autocomplete="current-password"></label>
    <div class="msg" role="alert"></div>
    <div class="row"><button type="button" class="cancel">Cancel</button><button type="submit">Log in</button></div>
  </form>`;
  document.body.append(root);
  const form = root.querySelector('form'), msg = root.querySelector('.msg');
  const user = form.elements.username, pass = form.elements.password;
  const submit = root.querySelector('[type=submit]'), cancel = root.querySelector('.cancel');
  cancel.append(cap('Esc'));

  let open = false, busy = false, failures = 0, waitUntil = 0, timer = 0, attempt = 0;
  function countdown() {
    clearTimeout(timer);
    const left = waitUntil - Date.now();
    submit.disabled = busy || left > 0;
    if (left > 0) { msg.textContent = `Wrong username or password. Wait ${Math.ceil(left / 1000)} s`; timer = setTimeout(countdown, 200); }
    else if (msg.textContent.includes('Wait')) msg.textContent = 'Wrong username or password';
  }
  function close(ok) {
    if (!open) return;
    open = false; attempt++; busy = false; clearTimeout(timer);
    pass.value = ''; document.activeElement?.blur?.(); root.classList.remove('show');
    onDone(ok);
  }
  cancel.onclick = () => close(false);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy || Date.now() < waitUntil) return;
    const mine = ++attempt;
    busy = true; submit.disabled = true; msg.textContent = 'Checking…';
    let ok = false, broken = false;
    try { ok = await verify(user.value.trim(), pass.value); } catch { broken = true; }
    if (mine !== attempt) return; // cancelled while it was checking
    busy = false;
    if (ok) { failures = 0; close(true); return; }
    pass.value = ''; pass.focus();
    if (broken) { submit.disabled = false; msg.textContent = 'Login needs a secure (https) page'; return; }
    failures++; waitUntil = Date.now() + loginDelay(failures);
    msg.textContent = 'Wrong username or password';
    form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake');
    countdown();
  });
  // Capture on the window: the game's own key listeners never see a key while the dialog is open. The browser's default
  // actions (typing, Tab, Enter submitting the form) still happen.
  addEventListener('keydown', (e) => {
    if (!open) return;
    e.stopImmediatePropagation();
    if (e.code === 'Escape') { e.preventDefault(); close(false); }
    else if (e.code === 'F3') e.preventDefault();
  }, true);

  return {
    get open() { return open; },
    show() {
      if (open) return;
      open = true; form.classList.remove('shake'); msg.textContent = ''; pass.value = ''; submit.disabled = false;
      root.classList.add('show'); countdown(); (user.value ? pass : user).focus();
    },
  };
}
