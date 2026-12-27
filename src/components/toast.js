export function showToast(message, type = 'info', durationMs = 2800) {
  const stack = document.getElementById('toast-stack');
  if (!stack) return;

  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.setAttribute('role', 'status');

  const dot = document.createElement('span');
  dot.className = 'role-dot';
  dot.style.background =
    type === 'success'
      ? 'var(--accent-emerald)'
      : type === 'error'
        ? 'var(--accent-crimson)'
        : 'var(--accent-violet)';

  const text = document.createElement('span');
  text.textContent = message;

  el.append(dot, text);
  while (stack.children.length >= 2) {
    stack.firstElementChild.remove();
  }
  stack.appendChild(el);

  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(4px)';
    el.style.transition = 'opacity 180ms ease, transform 180ms ease';
    setTimeout(() => el.remove(), 200);
  }, durationMs);
}
