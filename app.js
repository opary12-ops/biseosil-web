/* ── 라파엘라 비서실 · app.js ──────────────────────────────
   탭 전환 · KST 시계 · 오피스 맵 · 정기 알림 D-day · 메모
   모든 저장은 이 브라우저(localStorage)에만 남습니다.
   ────────────────────────────────────────────────────────── */

(() => {
  'use strict';

  /* ── 저장소 (localStorage 실패 시 메모리로 대체) ─────── */
  const mem = new Map();
  const store = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch (e) {
        return mem.has(key) ? mem.get(key) : fallback;
      }
    },
    set(key, value) {
      mem.set(key, value);
      try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* 사생활 보호 모드 등 */ }
    }
  };

  const K = {
    tab: 'rafaela.tab.v1',
    room: 'rafaela.room.v1',
    orders: 'rafaela.orders.v1',
    memos: 'rafaela.memos.v1',
    agenda: 'rafaela.agenda.v1'
  };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  /* ── KST 시계 ────────────────────────────────────────── */
  const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
  const kstFmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    weekday: 'short', hour12: false
  });
  const WEEK_EN = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

  function kstNow(date = new Date()) {
    const p = {};
    for (const part of kstFmt.formatToParts(date)) p[part.type] = part.value;
    return {
      y: +p.year, m: +p.month, d: +p.day,
      h: +p.hour % 24, min: +p.minute,
      wd: WEEK_EN[p.weekday] ?? 0
    };
  }

  const pad = (n) => String(n).padStart(2, '0');

  function clockText() {
    const n = kstNow();
    return `${n.m}월 ${n.d}일 (${WEEK[n.wd]}) ${pad(n.h)}:${pad(n.min)}`;
  }

  const clockEl = $('#clock');
  function tickClock() {
    const n = kstNow();
    const text = clockText();
    clockEl.textContent = text;
    clockEl.setAttribute('datetime', `${n.y}-${pad(n.m)}-${pad(n.d)}T${pad(n.h)}:${pad(n.min)}:00+09:00`);
  }

  /* 마지막 확인 시각 (비서현황) */
  const lastSeenEl = $('#last-seen');
  if (lastSeenEl) lastSeenEl.textContent = `오늘 ${clockText().split(' ').slice(-1)[0]} · 방금 확인`;

  /* ── 탭 ──────────────────────────────────────────────── */
  const tabs = $$('.tab');
  const panels = $$('.panel');

  function showTab(name, { remember = true } = {}) {
    const tab = tabs.find((t) => t.dataset.tab === name) || tabs[0];
    tabs.forEach((t) => {
      const on = t === tab;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
    });
    panels.forEach((p) => {
      const on = p.id === `panel-${tab.dataset.tab}`;
      p.classList.toggle('is-active', on);
      p.hidden = !on;
    });
    if (remember) store.set(K.tab, tab.dataset.tab);
  }

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => showTab(tab.dataset.tab));
    tab.addEventListener('keydown', (e) => {
      const i = tabs.indexOf(tab);
      let next = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = tabs[(i + 1) % tabs.length];
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = tabs[(i - 1 + tabs.length) % tabs.length];
      if (next) { e.preventDefault(); next.focus(); showTab(next.dataset.tab); }
    });
  });

  /* ── 정기 알림 · D-day ───────────────────────────────── */
  const REMINDERS = [
    { day: 6, title: '월간 일정 점검' },
    { day: 15, title: '정기 알림 관리' },
    { day: 23, title: '할 일 체크리스트' }
  ];

  function nextOccurrence(day) {
    const n = kstNow();
    const today = Date.UTC(n.y, n.m - 1, n.d);
    let y = n.y, m = n.m;
    let target = Date.UTC(y, m - 1, day);
    if (today > target || (today === target && n.h >= 9)) {
      m += 1;
      if (m > 12) { m = 1; y += 1; }
      target = Date.UTC(y, m - 1, day);
    }
    return {
      days: Math.round((target - today) / 86400000),
      label: `${m}월 ${day}일`,
      weekday: WEEK[new Date(target).getUTCDay()]
    };
  }

  function ddayText(days) {
    if (days === 0) return '오늘';
    if (days === 1) return '내일';
    return `D-${days}`;
  }

  function renderReminders() {
    $$('#reminder-list .reminder').forEach((li) => {
      const day = Number(li.dataset.day);
      const occ = nextOccurrence(day);
      const badge = $('[data-dday]', li);
      if (!badge) return;
      badge.textContent = ddayText(occ.days);
      badge.classList.toggle('soon', occ.days <= 3);
      badge.title = `다음 알림: ${occ.label} (${occ.weekday}) 오전 9:00`;
    });
  }

  function nextReminderSummary() {
    const all = REMINDERS
      .map((r) => ({ ...r, occ: nextOccurrence(r.day) }))
      .sort((a, b) => a.occ.days - b.occ.days);
    const first = all[0];
    return `${first.occ.label}(${first.occ.weekday}) ${first.title} · ${ddayText(first.occ.days)}`;
  }

  /* ── 지시(오더) ──────────────────────────────────────── */
  let orders = store.get(K.orders, []);

  /* 작업실 탭과 오피스 맵 탭이 같은 목록을 함께 바라봅니다 */
  const ORDER_TARGETS = [
    { list: '#order-list', count: '#work-order-count' },
    { list: '#order-list-office', count: '#office-order-count' }
  ];

  function saveOrders() { store.set(K.orders, orders); }

  function addOrder(text) {
    const clean = text.trim().slice(0, 300);
    if (!clean) return false;
    const n = kstNow();
    orders.push({ id: uid(), text: clean, at: `${n.m}월 ${n.d}일 ${pad(n.h)}:${pad(n.min)}` });
    saveOrders();
    renderOrders();
    renderRoom();
    return true;
  }

  function removeOrder(id) {
    orders = orders.filter((o) => o.id !== id);
    saveOrders();
    renderOrders();
    renderRoom();
  }

  function renderOrders() {
    ORDER_TARGETS.forEach(({ list: sel, count }) => {
      const badge = count ? $(count) : null;
      if (badge) badge.textContent = `${orders.length}건`;

      const list = $(sel);
      if (!list) return;
      list.textContent = '';

      if (!orders.length) {
        const p = document.createElement('li');
        p.className = 'empty-note';
        p.textContent = '아직 남긴 지시가 없습니다. “지휘실에서 지시하기”를 눌러 한 줄 적어 보세요.';
        list.appendChild(p);
        return;
      }

      [...orders].reverse().forEach((o) => {
        const li = document.createElement('li');
        li.className = 'order-item';
        li.dataset.id = o.id;

        const p = document.createElement('p');
        p.textContent = o.text;

        const time = document.createElement('time');
        time.textContent = o.at;

        const copy = document.createElement('button');
        copy.type = 'button';
        copy.className = 'copy';
        copy.textContent = '복사';
        copy.setAttribute('aria-label', `지시 복사: ${o.text}`);
        copy.addEventListener('click', () => copyOrder(o.text, copy));

        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'del';
        del.textContent = '✕';
        del.setAttribute('aria-label', '지시 지우기');
        del.addEventListener('click', () => removeOrder(o.id));

        li.append(p, time, copy, del);
        list.appendChild(li);
      });
    });
  }

  /* 지시 복사 — 피클 채팅에 붙여 넣기 쉽게 */
  function copyOrder(text, btn) {
    const done = (ok) => {
      btn.textContent = ok ? '복사됨' : '복사 실패';
      btn.classList.toggle('is-copied', ok);
      setTimeout(() => {
        btn.textContent = '복사';
        btn.classList.remove('is-copied');
      }, 1600);
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => done(true)).catch(() => done(fallbackCopy(text)));
      return;
    }
    done(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) {
      return false;
    }
  }

  /* 새 지시가 보이도록 그 패널의 목록으로 데려다줍니다 */
  function revealOrders() {
    const panel = $('.panel.is-active');
    if (!panel) return;
    const list = $('.order-list', panel);
    if (!list) return;
    const block = list.closest('.order-block') || list;
    if (typeof block.scrollIntoView === 'function') {
      block.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    const first = $('.order-item', list);
    if (first) {
      first.classList.add('is-new');
      setTimeout(() => first.classList.remove('is-new'), 2600);
    }
  }

  /* ── 오피스 맵 ───────────────────────────────────────── */
  const ROOM_META = {
    meeting: {
      name: '대회의실',
      accent: '#C98A7A',
      soft: '#FBECE6',
      text: '#A9614C',
      status: '안건 3건',
      desc: '여러 사람이 모여 정할 일을 펼쳐 놓는 자리입니다. 오늘은 비서실 대시보드 오픈을 비롯해 세 가지 안건이 올라와 있습니다.'
    },
    desk: {
      name: '지휘실',
      accent: '#7E9DC4',
      soft: '#EBF0F8',
      text: '#5A759C',
      status: '지시 대기 중',
      desc: '라파엘라가 앉아 일하는 책상입니다. 여기서 지시를 내리면 라파엘라가 오늘 할 일로 받아 적고, 바로 아래 지시 목록에 차곡차곡 쌓아 둡니다.'
    },
    lounge: {
      name: '라운지',
      accent: '#7FA98A',
      soft: '#E9F1EB',
      text: '#4C7A5C',
      status: '잠깐 쉬는 중',
      desc: '일이 끝나면 여기서 커피 한 잔. 오늘의 기록을 돌아보고 내일 할 일을 가볍게 정리하는 자리입니다.'
    }
  };

  const agendaDone = store.get(K.agenda, {});
  function meetingItems() {
    return [
      { label: '비서실 대시보드 오픈', value: '오늘 · 마무리 단계' },
      { label: '연결 서비스 점검', value: '이어서 정할 안건' },
      { label: '받은편지함 정리', value: '이어서 정할 안건' }
    ];
  }

  function deskItems() {
    const items = [
      { label: '정기 알림', value: `3건 · 매월 6·15·23일 오전 9시` },
      { label: '다음 정기 알림', value: nextReminderSummary() },
      { label: '오늘 처리 완료', value: '3건 · 받은편지함 정리, 대시보드 다듬기, 알림 등록' }
    ];
    if (orders.length) {
      items.unshift({ label: '받은 지시', value: `${orders.length}건 · 바로 아래 목록` });
    } else {
      items.push({ label: '받은 지시', value: '아직 없음', empty: true });
    }
    return items;
  }

  function loungeItems() {
    return [
      { label: '오늘의 한 줄', value: '비서실이 문을 열었습니다.' },
      { label: '다음 알림', value: nextReminderSummary() },
      { label: '한 잔', value: '따뜻한 아메리카노 ☕' }
    ];
  }

  function itemsFor(room) {
    if (room === 'meeting') return meetingItems();
    if (room === 'desk') return deskItems();
    return loungeItems();
  }

  let currentRoom = ['meeting', 'desk', 'lounge'].includes(store.get(K.room, 'meeting'))
    ? store.get(K.room, 'meeting')
    : 'meeting';

  function renderRoom() {
    const card = $('#room-card');
    if (!card) return;
    const meta = ROOM_META[currentRoom];
    card.style.setProperty('--accent', meta.accent);
    card.style.setProperty('--accent-soft', meta.soft);
    card.style.setProperty('--accent-text', meta.text);

    card.textContent = '';

    const h3 = document.createElement('h3');
    const dot = document.createElement('span');
    dot.className = 'room-dot';
    dot.setAttribute('aria-hidden', 'true');
    h3.append(dot, document.createTextNode(meta.name));
    const st = document.createElement('span');
    st.className = 'room-status';
    st.textContent = meta.status;
    h3.appendChild(st);

    const desc = document.createElement('p');
    desc.className = 'room-desc';
    desc.textContent = meta.desc;

    const ul = document.createElement('ul');
    ul.className = 'room-list';
    itemsFor(currentRoom).forEach((it) => {
      const li = document.createElement('li');
      const label = document.createElement('span');
      label.className = 'label';
      label.textContent = it.label;
      const value = document.createElement('span');
      value.className = it.empty ? 'value empty' : 'value';
      value.textContent = it.value;
      li.append(label, value);
      ul.appendChild(li);
    });

    card.append(h3, desc, ul);

    /* 내용이 바뀔 때 살짝 떠오르게 */
    card.style.animation = 'none';
    void card.offsetWidth;
    card.style.animation = 'roomSwap .26s ease both';
  }

  function selectRoom(room, { remember = true } = {}) {
    currentRoom = room;
    $$('.map-pin').forEach((pin) => {
      const on = pin.dataset.room === room;
      pin.classList.toggle('is-active', on);
      pin.setAttribute('aria-pressed', String(on));
    });
    renderRoom();
    if (remember) store.set(K.room, room);
  }

  $$('.map-pin').forEach((pin) => {
    pin.addEventListener('click', () => selectRoom(pin.dataset.room));
  });

  /* ── 회의실 안건 체크 ────────────────────────────────── */
  $$('.agenda').forEach((card) => {
    const id = card.dataset.id;
    const btn = $('.check', card);
    const done = !!agendaDone[id];
    btn.setAttribute('aria-pressed', String(done));
    card.classList.toggle('is-done', done);
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('aria-pressed') !== 'true';
      btn.setAttribute('aria-pressed', String(next));
      card.classList.toggle('is-done', next);
      agendaDone[id] = next;
      store.set(K.agenda, agendaDone);
    });
  });

  /* ── 지시 모달 ───────────────────────────────────────── */
  const modal = $('#order-modal');
  const orderInput = $('#order-input');
  let lastFocus = null;

  function openModal() {
    lastFocus = document.activeElement;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(() => orderInput.focus(), 60);
  }

  function closeModal() {
    modal.hidden = true;
    document.body.style.overflow = '';
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  }

  $('#open-order')?.addEventListener('click', openModal);
  $('#open-order-office')?.addEventListener('click', openModal);
  $$('[data-close]', modal).forEach((el) => el.addEventListener('click', closeModal));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.hidden) closeModal();
  });

  $$('.quick').forEach((q) => {
    q.addEventListener('click', () => {
      orderInput.value = q.textContent.trim();
      orderInput.focus();
    });
  });

  $('#order-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (addOrder(orderInput.value)) {
      orderInput.value = '';
      closeModal();
      setTimeout(revealOrders, 90);
    } else {
      orderInput.focus();
    }
  });

  /* ── 메모 ────────────────────────────────────────────── */
  const DEFAULT_MEMOS = [
    { text: '매월 6일 일정 점검 알림 — 그대로 두기', done: false },
    { text: '연결 서비스 점검은 주말에 마무리', done: false },
    { text: '비서실 대시보드: 회의실 안건부터 하나씩 정리', done: false }
  ];

  let memos = store.get(K.memos, null);
  if (!Array.isArray(memos)) {
    memos = DEFAULT_MEMOS.map((m) => ({ id: uid(), at: '오늘', ...m }));
    store.set(K.memos, memos);
  }

  function saveMemos() { store.set(K.memos, memos); }

  function renderMemos() {
    const list = $('#memo-list');
    if (!list) return;
    list.textContent = '';

    if (!memos.length) {
      const li = document.createElement('li');
      li.className = 'empty-note';
      li.textContent = '메모가 없습니다. 위에 한 줄 적어 두세요.';
      list.appendChild(li);
      return;
    }

    memos.forEach((m) => {
      const li = document.createElement('li');
      li.className = 'memo-item' + (m.done ? ' is-done' : '');

      const check = document.createElement('button');
      check.type = 'button';
      check.className = 'check';
      check.setAttribute('aria-pressed', String(!!m.done));
      check.setAttribute('aria-label', `메모 완료 표시: ${m.text}`);
      check.addEventListener('click', () => {
        m.done = !m.done;
        saveMemos();
        renderMemos();
      });

      const body = document.createElement('div');
      body.style.flex = '1 1 auto';
      body.style.minWidth = '0';
      const text = document.createElement('p');
      text.className = 'memo-text';
      text.textContent = m.text;
      const meta = document.createElement('p');
      meta.className = 'memo-meta';
      meta.textContent = m.at ? `${m.at} 적음` : '적음';
      body.append(text, meta);

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'del';
      del.textContent = '✕';
      del.setAttribute('aria-label', `메모 삭제: ${m.text}`);
      del.addEventListener('click', () => {
        memos = memos.filter((x) => x.id !== m.id);
        saveMemos();
        renderMemos();
      });

      li.append(check, body, del);
      list.appendChild(li);
    });
  }

  $('#memo-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('#memo-input');
    const text = input.value.trim();
    if (!text) { input.focus(); return; }
    const n = kstNow();
    memos.unshift({ id: uid(), text: text.slice(0, 120), done: false, at: `${n.m}월 ${n.d}일 ${pad(n.h)}:${pad(n.min)}` });
    saveMemos();
    renderMemos();
    input.value = '';
    input.focus();
  });

  /* ── 시작 ────────────────────────────────────────────── */
  tickClock();
  setInterval(tickClock, 1000 * 5);
  renderReminders();
  renderOrders();
  renderRoom();
  renderMemos();
  selectRoom(currentRoom, { remember: false });
  showTab(store.get(K.tab, 'office'), { remember: false });
})();
