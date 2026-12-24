// Runs in every mock before its own code. `view` says what to draw: { version, dark, device, ...the round's options }.
(() => {
  const query = Object.fromEntries(new URLSearchParams(location.search));
  const { at, top, bottom, ...rest } = query;
  window.view = { ...rest, version: Number(query.version ?? 1), dark: query.dark === '1' };
  const root = document.documentElement;
  root.classList.toggle('dark', view.dark);
  root.style.colorScheme = view.dark ? 'dark' : 'light';
  root.style.setProperty('--safe-top', `${top ?? 0}px`);
  root.style.setProperty('--safe-bottom', `${bottom ?? 0}px`);
  // ?at=600 holds every animation at 600 ms, for a screenshot of that moment.
  if (at !== undefined) {
    const held = new WeakSet();
    const hold = () => {
      for (const animation of document.getAnimations()) {
        if (held.has(animation)) continue;
        held.add(animation);
        animation.pause();
        animation.currentTime = Number(at);
      }
      requestAnimationFrame(hold);
    };
    requestAnimationFrame(hold);
  }
})();
