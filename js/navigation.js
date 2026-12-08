const more = document.querySelector('.more-nav');

document.addEventListener('click', e => {
  if (more?.open && !more.contains(e.target)) more.open = false;
});

document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  document.querySelectorAll('[data-tip]:hover, [data-tip]:focus-visible').forEach(el => {
    el.classList.add('tip-dismissed');
    el.addEventListener('pointerleave', () => el.classList.remove('tip-dismissed'), { once: true });
    el.addEventListener('blur', () => el.classList.remove('tip-dismissed'), { once: true });
  });
  if (more?.open) {
    more.open = false;
    more.querySelector('summary')?.focus();
  }
});
