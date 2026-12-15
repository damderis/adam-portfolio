import type { Exhibit, Room } from './world';

export function createUI(
  rooms: Room[],
  go: (room: Room, instant?: boolean) => void,
  leave: (href: string, through?: Exhibit) => void,
) {
  const current = document.getElementById('current')!;
  const choose = document.getElementById('choose')!;
  const menu = document.getElementById('destinations')!;
  const buttons = menu.querySelectorAll('button');
  const panel = document.getElementById('detail')!;
  const article = panel.querySelector('article')!;
  const close = document.getElementById('close')!;
  const read = document.getElementById('read')!;
  const help = document.getElementById('help')!;
  const toggle = document.querySelector<HTMLButtonElement>('.theme-toggle')!;
  const root = document.documentElement;
  let active: Exhibit | undefined;
  let roomId = '';

  function syncTheme() {
    toggle.setAttribute('aria-pressed', String(root.dataset.theme === 'dark'));
  }
  syncTheme();
  toggle.onclick = () => {
    const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = theme;
    try { localStorage.setItem('theme', theme); } catch {}
    syncTheme();
  };

  function showMenu(show: boolean) {
    menu.hidden = !show;
    choose.setAttribute('aria-expanded', String(show));
  }
  function dismiss() {
    panel.hidden = true;
    read.hidden = !active;
  }
  function route() {
    const destination = rooms.find(r => r.id === location.hash.slice(1)) ?? rooms[0];
    go(destination, true);
    roomId = '';
    dismiss();
  }
  route();
  window.addEventListener('hashchange', route);
  choose.onclick = () => showMenu(menu.hidden);
  buttons.forEach((button, i) => {
    button.onclick = () => {
      dismiss();
      showMenu(false);
      document.getElementById('scene')!.focus({ preventScroll: true });
      go(rooms[i]);
    };
  });
  document.addEventListener('pointerdown', e => {
    if (!(e.target as Element).closest('#choose, #destinations')) showMenu(false);
  });
  setTimeout(() => { help.hidden = true; }, 8000);

  function line(tag: string, text: string, style = '') {
    const el = document.createElement(tag);
    el.textContent = text;
    el.className = style;
    article.append(el);
    return el;
  }
  // Exhibits with no page in the book (certifications, the How I work sign, Exit) get a short summary.
  function summary(active: Exhibit) {
    if (active.kicker) line('p', active.kicker, 'eyebrow');
    line('h2', active.title).id = 'exhibit-title';
    if (active.summary) line('p', active.summary, 'lede');
    if (active.detail) line('p', active.detail);
    if (active.hard) {
      line('h3', 'The hard part');
      line('p', active.hard);
    }
    if (active.stack) line('p', active.stack, 'label');
    active.facts?.forEach(([key, value]) => {
      line('h3', key);
      line('p', value);
    });
    if (active.items) {
      const list = line('ul', '');
      for (const item of active.items) {
        const li = document.createElement('li');
        li.textContent = item;
        list.append(li);
      }
    }
    for (const { label, href } of active.links ?? []) {
      const link = line('a', label, 'button-link') as HTMLAnchorElement;
      link.href = href;
      if (href.endsWith('.pdf')) link.download = '';
      if (href.startsWith('https://')) {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      }
    }
  }
  function open() {
    if (!active || !panel.hidden) return;
    // The Exit arch is a doorway: no panel, walk out through it.
    if (active.go) { leave(active.go, active); return; }
    showMenu(false);
    article.replaceChildren();
    const page = active.page && document.getElementById('page-' + active.page);
    if (page instanceof HTMLTemplateElement) {
      // The same page as in the book; its first heading labels the panel.
      article.append(page.content.cloneNode(true));
      article.querySelector('h1, h2')?.setAttribute('id', 'exhibit-title');
    } else {
      summary(active);
    }
    read.hidden = true;
    panel.hidden = false;
    panel.scrollTop = 0;
    close.focus({ preventScroll: true });
  }
  read.onclick = open;
  close.onclick = () => { dismiss(); read.focus(); };
  // The HUD's Exit plays the same goodbye; modified clicks still open a new tab as usual.
  document.querySelector('.exit-link')?.addEventListener('click', event => {
    const click = event as MouseEvent;
    if (click.button !== 0 || click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return;
    event.preventDefault();
    dismiss();
    leave('/');
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      if (!menu.hidden) { showMenu(false); choose.focus(); }
      else if (!panel.hidden) close.click();
      return;
    }
    if (event.repeat || event.metaKey || event.ctrlKey || event.altKey || !menu.hidden) return;
    const target = event.target as Element;
    if (target.closest('input, textarea, select, a, [contenteditable]')) return;
    if (event.key === 'Enter' && target.closest('button')) return;
    if (event.key.toLowerCase() === 'e' || event.key === 'Enter') {
      event.preventDefault();
      open();
    }
  });

  return {
    panelOpen: () => !panel.hidden,
    reading: () => panel.hidden ? undefined : active,
    readExhibit(exhibit: Exhibit) {
      active = exhibit;
      dismiss();
      open();
    },
    update(room: Room, exhibit: Exhibit | undefined, moved: boolean) {
      if (moved) help.hidden = true;
      if (roomId !== room.id) {
        current.textContent = room.name;
        roomId = room.id;
        history.replaceState(history.state, '', '#' + roomId);
        for (const button of buttons) {
          if (button.dataset.room === roomId) button.setAttribute('aria-current', 'location');
          else button.removeAttribute('aria-current');
        }
      }
      if (active !== exhibit) {
        active = exhibit;
        read.textContent = exhibit?.go ? 'Press E or tap to exit' : 'Press E or tap to read';
        dismiss();
      }
    },
  };
}
