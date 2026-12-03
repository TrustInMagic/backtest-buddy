'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import './backtest-dashboard.css';

type DirectionState = 'Long+' | 'Long' | 'Neutral' | 'Short' | 'Short+';
type ListKind = 'redFlag' | 'directional';
type TradeDirection = 'Long' | 'Short' | '';
type Environment = 'Neutral' | 'Trumpet' | 'Trend';

type ListItem = {
  id: string;
  name: string;
};

type PersistedDashboard = {
  redFlagItems: ListItem[];
  directionalItems: ListItem[];
  directionStates: Record<string, DirectionState>;
  activeRedFlags: string[];
  tradeThesis: string;
  tradeDirection: TradeDirection;
  tradeTarget: string;
  environment: Environment;
  isThesisConfirmed: boolean;
};

type EditingItem = {
  kind: ListKind;
  id: string;
  name: string;
};

const STORAGE_KEY = 'trade-lab-backtest-dashboard-v1';

const STATES: DirectionState[] = [
  'Long+',
  'Long',
  'Neutral',
  'Short',
  'Short+',
];

const STATE_POINTS: Record<DirectionState, number> = {
  'Long+': 2,
  Long: 1,
  Neutral: 0,
  Short: -1,
  'Short+': -2,
};

const DEFAULT_RED_FLAGS: ListItem[] = [
  { id: 'adr-middle', name: 'ADR middle' },
  { id: 'adr-broken', name: 'ADR broken, no clear direction' },
  { id: 'extended-wdrrb', name: 'Extended WDRRB' },
  { id: 'extended-db', name: 'Extended DB' },
];

const DEFAULT_DIRECTIONAL_ITEMS: ListItem[] = [
  { id: 'w-seq', name: 'W-SEQ' },
  { id: 'd-seq', name: 'D-SEQ' },
  { id: 'models', name: 'Models' },
  { id: 'vwap', name: 'VWAP' },
  { id: 'market-state', name: 'Market State' },
];

function createId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }

  return `item-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function isDirectionState(value: unknown): value is DirectionState {
  return typeof value === 'string' && STATES.includes(value as DirectionState);
}

function pointsLabel(points: number) {
  if (points > 0) return `+${points}`;
  if (points < 0) return `−${Math.abs(points)}`;
  return '0';
}

function readDashboard(value: unknown): PersistedDashboard | null {
  if (!value || typeof value !== 'object') return null;

  const data = value as Partial<PersistedDashboard>;

  const validItems = (items: unknown): items is ListItem[] =>
    Array.isArray(items) &&
    items.every(
      (item) =>
        !!item &&
        typeof item === 'object' &&
        typeof (item as ListItem).id === 'string' &&
        typeof (item as ListItem).name === 'string',
    );

  if (!validItems(data.redFlagItems) || !validItems(data.directionalItems)) {
    return null;
  }

  const directionStates: Record<string, DirectionState> = {};

  if (data.directionStates && typeof data.directionStates === 'object') {
    for (const [id, state] of Object.entries(data.directionStates)) {
      if (isDirectionState(state)) {
        directionStates[id] = state;
      }
    }
  }

  const activeRedFlags = Array.isArray(data.activeRedFlags)
    ? data.activeRedFlags.filter((id): id is string => typeof id === 'string')
    : [];

  const tradeThesis =
    typeof data.tradeThesis === 'string' ? data.tradeThesis : '';

  const tradeTarget =
    typeof data.tradeTarget === 'string' ? data.tradeTarget : '';

  const tradeDirection: TradeDirection =
    data.tradeDirection === 'Long' || data.tradeDirection === 'Short'
      ? data.tradeDirection
      : '';

  const environment: Environment =
    data.environment === 'Trumpet' || data.environment === 'Trend'
      ? data.environment
      : 'Neutral';

  const isThesisConfirmed =
    data.isThesisConfirmed === true &&
    tradeThesis.trim().length > 0 &&
    tradeTarget.trim().length > 0 &&
    tradeDirection !== '' &&
    environment !== 'Neutral';

  return {
    redFlagItems: data.redFlagItems,
    directionalItems: data.directionalItems,
    directionStates,
    activeRedFlags,
    tradeThesis,
    tradeDirection,
    tradeTarget,
    environment,
    isThesisConfirmed,
  };
}

export default function Home() {
  const [redFlagItems, setRedFlagItems] =
    useState<ListItem[]>(DEFAULT_RED_FLAGS);

  const [directionalItems, setDirectionalItems] = useState<ListItem[]>(
    DEFAULT_DIRECTIONAL_ITEMS,
  );

  const [directionStates, setDirectionStates] = useState<
    Record<string, DirectionState>
  >({});

  const [activeRedFlags, setActiveRedFlags] = useState<string[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);

  // Trade thesis.
  const [tradeThesis, setTradeThesis] = useState('');
  const [tradeDirection, setTradeDirection] = useState<TradeDirection>('');
  const [tradeTarget, setTradeTarget] = useState('');
  const [environment, setEnvironment] = useState<Environment>('Neutral');

  const [isThesisConfirmed, setIsThesisConfirmed] = useState(false);

  // Snapshot.
  const dashboardRef = useRef<HTMLElement>(null);
  const [isSnapshotting, setIsSnapshotting] = useState(false);
  const [snapshotMessage, setSnapshotMessage] = useState('');

  // List manager.
  const [isManagerOpen, setIsManagerOpen] = useState(false);
  const [newRedFlagName, setNewRedFlagName] = useState('');
  const [newDirectionalName, setNewDirectionalName] = useState('');
  const [editingItem, setEditingItem] = useState<EditingItem | null>(null);
  const [editName, setEditName] = useState('');

  // Load saved dashboard data.
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);

      if (stored) {
        const parsed = readDashboard(JSON.parse(stored));

        if (parsed) {
          setRedFlagItems(parsed.redFlagItems);
          setDirectionalItems(parsed.directionalItems);
          setDirectionStates(parsed.directionStates);
          setActiveRedFlags(parsed.activeRedFlags);

          setTradeThesis(parsed.tradeThesis);
          setTradeDirection(parsed.tradeDirection);
          setTradeTarget(parsed.tradeTarget);
          setEnvironment(parsed.environment);
          setIsThesisConfirmed(parsed.isThesisConfirmed);
        }
      }
    } catch (error) {
      console.error('Could not load the saved backtest dashboard.', error);
    } finally {
      setIsHydrated(true);
    }
  }, []);

  // Save dashboard data automatically.
  useEffect(() => {
    if (!isHydrated) return;

    const data: PersistedDashboard = {
      redFlagItems,
      directionalItems,
      directionStates,
      activeRedFlags,
      tradeThesis,
      tradeDirection,
      tradeTarget,
      environment,
      isThesisConfirmed,
    };

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
      console.error('Could not save the backtest dashboard.', error);
    }
  }, [
    activeRedFlags,
    directionalItems,
    directionStates,
    environment,
    isHydrated,
    isThesisConfirmed,
    redFlagItems,
    tradeDirection,
    tradeTarget,
    tradeThesis,
  ]);

  // Calculate directional score.
  const totalScore = useMemo(
    () =>
      directionalItems.reduce(
        (sum, item) =>
          sum + STATE_POINTS[directionStates[item.id] ?? 'Neutral'],
        0,
      ),
    [directionalItems, directionStates],
  );

  const maxScore = directionalItems.length * 2;

  const scorePosition =
    maxScore === 0 ? 50 : ((totalScore + maxScore) / (maxScore * 2)) * 100;

  const bias = totalScore > 0 ? 'Long' : totalScore < 0 ? 'Short' : 'Neutral';

  const activeRedFlagItems = redFlagItems.filter((item) =>
    activeRedFlags.includes(item.id),
  );

  const activeRedFlagCount = activeRedFlagItems.length;

  // Determine whether the thesis contains all required information.
  const canConfirmThesis =
    tradeThesis.trim().length > 0 &&
    tradeDirection !== '' &&
    tradeTarget.trim().length > 0 &&
    environment !== 'Neutral';

  // Thesis field updates.
  function updateTradeThesis(value: string) {
    setTradeThesis(value);
    setIsThesisConfirmed(false);
  }

  function updateTradeDirection(value: TradeDirection) {
    setTradeDirection(value);
    setIsThesisConfirmed(false);
  }

  function updateTradeTarget(value: string) {
    setTradeTarget(value);
    setIsThesisConfirmed(false);
  }

  function updateEnvironment(value: Environment) {
    setEnvironment(value);
    setIsThesisConfirmed(false);
  }

  // Reset ONLY the Trade Thesis fields and its confirmation state.
  // Directional scores, red flags and customized lists remain untouched.
  function resetTradeThesis() {
    setTradeThesis('');
    setTradeDirection('');
    setTradeTarget('');
    setEnvironment('Neutral');
    setIsThesisConfirmed(false);
  }

  // Confirm the thesis.
  function confirmTradeThesis(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!canConfirmThesis) return;

    setIsThesisConfirmed(true);
  }

  // Unlock the thesis for review.
  // This action is completely independent of form submission.
  function reviewTradeThesis() {
    setIsThesisConfirmed(false);
    setSnapshotMessage('');
  }

  // Capture the complete dashboard and copy it ONLY to the clipboard.
  // There is deliberately no download or file-save fallback.
  async function copySnapshot() {
    const dashboard = dashboardRef.current;

    if (!dashboard || isSnapshotting) return;

    if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
      setSnapshotMessage(
        'Image clipboard copying is not supported in this browser.',
      );
      return;
    }

    setIsSnapshotting(true);
    setSnapshotMessage('');

    try {
      // Wait for fonts and the latest React render.
      await document.fonts.ready;

      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => resolve());
        });
      });

      // Use browser-based rendering for better CSS fidelity.
      const { toBlob } = await import('html-to-image');

      const blob = await toBlob(dashboard, {
        pixelRatio: 2,
        backgroundColor: '#080b12',
        cacheBust: true,

        // Exclude snapshot controls, status messages and the modal.
        filter: (node) => {
          if (!(node instanceof Element)) return true;

          return !node.matches(
            '[data-snapshot-ignore="true"], .bt-modal-backdrop',
          );
        },
      });

      if (!blob || blob.size === 0) {
        throw new Error('The generated snapshot is empty.');
      }

      // Copy the PNG directly to the clipboard. Never download it.
      await navigator.clipboard.write([
        new ClipboardItem({
          'image/png': blob,
        }),
      ]);

      setSnapshotMessage('Full dashboard copied to clipboard!');
    } catch (error) {
      console.error('Snapshot clipboard copy failed:', error);

      if (error instanceof DOMException && error.name === 'NotAllowedError') {
        setSnapshotMessage(
          'Clipboard permission denied. Allow clipboard access and try again.',
        );
      } else {
        setSnapshotMessage(
          'Could not copy snapshot. Check browser clipboard permissions.',
        );
      }
    } finally {
      setIsSnapshotting(false);
    }
  }

  function setItemState(id: string, state: DirectionState) {
    setDirectionStates((current) => ({
      ...current,
      [id]: state,
    }));
  }

  function toggleRedFlag(id: string) {
    setActiveRedFlags((current) =>
      current.includes(id)
        ? current.filter((flagId) => flagId !== id)
        : [...current, id],
    );
  }

  // Reset the current trade without deleting customized lists.
  function startNewTrade() {
    setDirectionStates({});
    setActiveRedFlags([]);

    setTradeThesis('');
    setTradeDirection('');
    setTradeTarget('');
    setEnvironment('Neutral');
    setIsThesisConfirmed(false);

    setIsManagerOpen(false);
  }

  function addItem(kind: ListKind, event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const name = (
      kind === 'redFlag' ? newRedFlagName : newDirectionalName
    ).trim();

    if (!name) return;

    const item = {
      id: createId(),
      name,
    };

    if (kind === 'redFlag') {
      setRedFlagItems((current) => [...current, item]);
      setNewRedFlagName('');
    } else {
      setDirectionalItems((current) => [...current, item]);
      setNewDirectionalName('');

      setDirectionStates((current) => ({
        ...current,
        [item.id]: 'Neutral',
      }));
    }
  }

  function beginEdit(kind: ListKind, item: ListItem) {
    setEditingItem({
      kind,
      id: item.id,
      name: item.name,
    });

    setEditName(item.name);
  }

  function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const name = editName.trim();

    if (!editingItem || !name) return;

    const update = (items: ListItem[]) =>
      items.map((item) =>
        item.id === editingItem.id ? { ...item, name } : item,
      );

    if (editingItem.kind === 'redFlag') {
      setRedFlagItems(update);
    } else {
      setDirectionalItems(update);
    }

    setEditingItem(null);
    setEditName('');
  }

  function removeItem(kind: ListKind, id: string) {
    if (kind === 'redFlag') {
      setRedFlagItems((current) => current.filter((item) => item.id !== id));

      setActiveRedFlags((current) => current.filter((flagId) => flagId !== id));
    } else {
      setDirectionalItems((current) =>
        current.filter((item) => item.id !== id),
      );

      setDirectionStates((current) => {
        const next = { ...current };
        delete next[id];
        return next;
      });
    }

    if (editingItem?.id === id) {
      setEditingItem(null);
    }
  }

  return (
    <main className='bt-app' ref={dashboardRef}>
      <div className='bt-shell'>
        {/* TOP BAR */}
        <header className='bt-topbar'>
          <a
            className='bt-brand'
            href='#top'
            aria-label='Trade Lab dashboard home'
          >
            <span className='bt-brand-mark'>
              <span />
            </span>

            <span className='bt-brand-copy'>
              <strong>
                TRADE<span>LAB</span>
              </strong>
              <small>TRADE WORKSPACE</small>
            </span>
          </a>

          <div className='bt-top-actions'>
            <span className='bt-save-status'>
              <span
                className={`bt-status-dot ${isHydrated ? 'is-ready' : ''}`}
              />
              {isHydrated ? 'Saved locally' : 'Loading workspace'}
            </span>

            {snapshotMessage && (
              <span
                className='bt-snapshot-status'
                role='status'
                data-snapshot-ignore='true'
              >
                {snapshotMessage}
              </span>
            )}

            <button
              type='button'
              className='bt-button bt-button-quiet bt-snapshot-button'
              onClick={copySnapshot}
              disabled={isSnapshotting}
              data-snapshot-ignore='true'
            >
              <span className='bt-button-symbol'>▧</span>
              {isSnapshotting ? 'Creating...' : 'Copy snapshot'}
            </button>

            <button
              type='button'
              className='bt-button bt-button-quiet'
              onClick={() => setIsManagerOpen(true)}
            >
              <span className='bt-button-symbol'>⚙</span>
              Manage lists
            </button>

            <button
              type='button'
              className='bt-button bt-button-primary'
              onClick={startNewTrade}
            >
              <span className='bt-button-symbol'>↻</span>
              New trade
            </button>
          </div>
        </header>

        {/* PAGE HEADING */}
        <section className='bt-page-heading' id='top'>
          <div>
            <div className='bt-eyebrow'>
              <span /> LIVE CHECKLIST
            </div>

            <h1>
              Trade <span>dashboard</span>
            </h1>

            <p>
              Score the directional picture. Track the conditions that deserve
              caution.
            </p>
          </div>

          <div className='bt-session-chip'>
            <span className='bt-session-icon'>◷</span>
            <span>
              <small>WORKSPACE</small>
              <strong>Current trade</strong>
            </span>
          </div>
        </section>

        {/* DIRECTIONAL SCORE CARD */}
        <section className='bt-score-card' aria-label='Directional score'>
          <div className='bt-score-main'>
            <div className='bt-section-kicker'>
              DIRECTIONAL READ
              <span className='bt-live-pill'>
                <i /> LIVE SCORE
              </span>
            </div>

            <div className='bt-score-line'>
              <div className={`bt-score-number ${bias.toLowerCase()}`}>
                {totalScore > 0 ? '+' : totalScore < 0 ? '−' : ''}
                {Math.abs(totalScore)}
              </div>

              <div className='bt-score-outcome'>
                <span className={`bt-bias-pill ${bias.toLowerCase()}`}>
                  <span className='bt-bias-arrow'>
                    {bias === 'Long' ? '↗' : bias === 'Short' ? '↘' : '—'}
                  </span>

                  {bias === 'Neutral' ? 'Neutral' : `${bias} bias`}
                </span>

                <p>
                  {bias === 'Neutral'
                    ? 'No directional edge from the current tags.'
                    : bias === 'Long'
                      ? 'Your directional inputs currently lean bullish.'
                      : 'Your directional inputs currently lean bearish.'}
                </p>
              </div>
            </div>

            <div className='bt-score-meter-wrap'>
              <div className='bt-score-meter-labels'>
                <span>SHORT</span>
                <span>NEUTRAL</span>
                <span>LONG</span>
              </div>

              <div className='bt-score-meter'>
                <div className='bt-meter-center' />

                <div
                  className={`bt-meter-marker ${bias.toLowerCase()}`}
                  style={{
                    left: `${Math.min(100, Math.max(0, scorePosition))}%`,
                  }}
                />
              </div>

              <div className='bt-score-range'>
                <span>−{maxScore}</span>
                <span>0</span>
                <span>+{maxScore}</span>
              </div>
            </div>
          </div>

          <div className='bt-score-divider' />

          {/* RIGHT SIDE: SCORE STATS AND ACTIVE RED FLAGS */}
          <div className='bt-score-side'>
            <div className='bt-side-stats'>
              <div className='bt-side-stat'>
                <span className='bt-stat-icon violet'>∑</span>

                <div>
                  <small>NET SCORE</small>
                  <strong>
                    {pointsLabel(totalScore)} <em>/ {maxScore}</em>
                  </strong>
                </div>
              </div>

              <div className='bt-side-stat'>
                <span className='bt-stat-icon amber'>!</span>

                <div>
                  <small>ACTIVE RED FLAGS</small>
                  <strong>
                    {activeRedFlagCount} <em>/ {redFlagItems.length}</em>
                  </strong>
                </div>
              </div>
            </div>

            <div className='bt-active-flags'>
              <div className='bt-active-flags-heading'>
                <span className='bt-active-flags-icon'>⚑</span>
                RED FLAGS ON
              </div>

              {activeRedFlagItems.length > 0 ? (
                <div className='bt-active-flag-list'>
                  {activeRedFlagItems.map((item) => (
                    <div className='bt-active-flag' key={item.id}>
                      <span className='bt-flag-glyph'>⚑</span>
                      <span>{item.name}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className='bt-no-active-flags'>No active red flags</div>
              )}
            </div>

            <div className='bt-score-note'>
              Red Flags are a separate caution checklist and do not alter your
              directional score.
            </div>
          </div>
        </section>

        {/* MAIN CHECKLISTS */}
        <div className='bt-content-grid'>
          {/* DIRECTIONAL LIST */}
          <section className='bt-panel bt-direction-panel'>
            <div className='bt-panel-heading'>
              <div className='bt-panel-title-wrap'>
                <div className='bt-panel-icon direction-icon'>↗</div>

                <div>
                  <div className='bt-panel-title-line'>
                    <h2>Directional list</h2>
                    <span className='bt-count-tag'>
                      {directionalItems.length} FACTORS
                    </span>
                  </div>

                  <p>Tag each factor to calculate your directional bias.</p>
                </div>
              </div>

              <span className='bt-panel-hint'>SELECT ONE STATE</span>
            </div>

            {directionalItems.length === 0 ? (
              <div className='bt-empty-state'>
                <span>＋</span>
                <strong>No directional factors yet</strong>
                <p>Add factors using Manage lists to start scoring.</p>
              </div>
            ) : (
              <div className='bt-direction-list'>
                {directionalItems.map((item, index) => {
                  const selected = directionStates[item.id] ?? 'Neutral';

                  const points = STATE_POINTS[selected];

                  return (
                    <div className='bt-direction-row' key={item.id}>
                      <div className='bt-factor-name'>
                        <span className='bt-factor-index'>
                          {String(index + 1).padStart(2, '0')}
                        </span>

                        <strong>{item.name}</strong>
                      </div>

                      <div
                        className='bt-state-control'
                        role='group'
                        aria-label={`${item.name} directional state`}
                      >
                        {STATES.map((state) => (
                          <button
                            type='button'
                            key={state}
                            className={`bt-state-button state-${state
                              .toLowerCase()
                              .replace('+', 'plus')} ${
                              selected === state ? 'is-selected' : ''
                            }`}
                            onClick={() => setItemState(item.id, state)}
                            aria-pressed={selected === state}
                            title={`${state}: ${pointsLabel(
                              STATE_POINTS[state],
                            )} points`}
                          >
                            <span>{state}</span>
                            <small>{pointsLabel(STATE_POINTS[state])}</small>
                          </button>
                        ))}
                      </div>

                      <div
                        className={`bt-factor-points ${
                          points > 0
                            ? 'positive'
                            : points < 0
                              ? 'negative'
                              : 'zero'
                        }`}
                      >
                        {pointsLabel(points)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className='bt-panel-footer'>
              <span>
                <i className='bt-footer-dot long-dot' /> Bullish points
              </span>

              <span>
                <i className='bt-footer-dot neutral-dot' /> Neutral = 0
              </span>

              <span>
                <i className='bt-footer-dot short-dot' /> Bearish points
              </span>
            </div>
          </section>

          {/* RED FLAGS LIST */}
          <section className='bt-panel bt-red-panel'>
            <div className='bt-panel-heading'>
              <div className='bt-panel-title-wrap'>
                <div className='bt-panel-icon red-icon'>!</div>

                <div>
                  <div className='bt-panel-title-line'>
                    <h2>Red flags</h2>
                    <span className='bt-count-tag'>
                      {redFlagItems.length} CHECKS
                    </span>
                  </div>

                  <p>Mark conditions that call for extra caution.</p>
                </div>
              </div>

              <span className='bt-flag-counter'>
                <b>{activeRedFlagCount}</b> ACTIVE
              </span>
            </div>

            {redFlagItems.length === 0 ? (
              <div className='bt-empty-state bt-empty-red'>
                <span>＋</span>
                <strong>No red flags configured</strong>
                <p>Add caution conditions using Manage lists.</p>
              </div>
            ) : (
              <div className='bt-red-list'>
                {redFlagItems.map((item, index) => {
                  const active = activeRedFlags.includes(item.id);

                  return (
                    <button
                      type='button'
                      key={item.id}
                      className={`bt-red-row ${active ? 'is-active' : ''}`}
                      onClick={() => toggleRedFlag(item.id)}
                      aria-pressed={active}
                    >
                      <span className='bt-red-index'>
                        {String(index + 1).padStart(2, '0')}
                      </span>

                      <span className='bt-red-name'>{item.name}</span>

                      <span className={`bt-toggle ${active ? 'is-on' : ''}`}>
                        <i />
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className='bt-red-footnote'>
              <span className='bt-info-icon'>i</span>

              <span>
                Red flags are reminders, not score modifiers. Review them before
                taking a trade.
              </span>
            </div>
          </section>
        </div>

        {/* SCORING MODEL FOOTER */}
        <footer className='bt-bottom-bar'>
          <div className='bt-method-note'>
            <span className='bt-method-icon'>⌁</span>

            <span>
              <strong>SCORING MODEL</strong> Long+ = +2 · Long = +1 · Neutral =
              0 · Short = −1 · Short+ = −2
            </span>
          </div>
        </footer>

        {/* TRADE THESIS */}
        <section className='bt-panel bt-thesis-panel'>
          <div className='bt-panel-heading bt-thesis-heading'>
            <div className='bt-panel-title-wrap'>
              <div className='bt-panel-icon thesis-icon'>✎</div>

              <div>
                <div className='bt-panel-title-line'>
                  <h2>Trade Thesis</h2>
                  <span className='bt-required-tag'>REQUIRED BEFORE TRADE</span>
                </div>

                <p>
                  Define your reasoning, direction, target and market
                  environment before committing to a trade.
                </p>
              </div>
            </div>

            <span
              className={`bt-thesis-status ${
                isThesisConfirmed
                  ? 'is-confirmed'
                  : canConfirmThesis
                    ? 'is-ready'
                    : 'is-incomplete'
              }`}
            >
              <i />
              {isThesisConfirmed
                ? 'THESIS CONFIRMED'
                : canConfirmThesis
                  ? 'READY TO CONFIRM'
                  : 'INCOMPLETE'}
            </span>
          </div>

          {/* 
            IMPORTANT:
            The key forces React to create a fresh form whenever
            the thesis changes between locked and editable modes.
          */}
          <form
            key={isThesisConfirmed ? 'locked-thesis' : 'editable-thesis'}
            id='trade-thesis-form'
            className='bt-thesis-form'
            onSubmit={confirmTradeThesis}
          >
            {/* THESIS TEXT */}
            <div className='bt-thesis-field bt-thesis-narrative'>
              <label htmlFor='trade-thesis'>
                TRADE THESIS <span className='bt-required-star'>*</span>
              </label>

              <textarea
                id='trade-thesis'
                value={tradeThesis}
                onChange={(event) => updateTradeThesis(event.target.value)}
                placeholder='Explain why you are considering this trade. What is the setup, what confirms your idea, and what would invalidate it?'
                rows={4}
                required
                disabled={isThesisConfirmed}
              />

              <span className='bt-field-help'>
                Write your reasoning before taking the trade. This will be saved
                with your current backtest.
              </span>
            </div>

            <div className='bt-thesis-fields'>
              {/* DIRECTION */}
              <div className='bt-thesis-field'>
                <div className='bt-thesis-label'>
                  Direction <span className='bt-required-star'>*</span>
                </div>

                <div className='bt-choice-group bt-direction-choice'>
                  {(['Long', 'Short'] as const).map((direction) => (
                    <button
                      type='button'
                      key={direction}
                      className={`bt-choice-button ${
                        tradeDirection === direction
                          ? direction === 'Long'
                            ? 'is-long'
                            : 'is-short'
                          : ''
                      }`}
                      onClick={() =>
                        updateTradeDirection(
                          tradeDirection === direction ? '' : direction,
                        )
                      }
                      aria-pressed={tradeDirection === direction}
                      disabled={isThesisConfirmed}
                    >
                      <span>{direction === 'Long' ? '↗' : '↘'}</span>
                      {direction}
                    </button>
                  ))}
                </div>

                <span className='bt-field-help'>Choose Long or Short.</span>
              </div>

              {/* TARGET */}
              <div className='bt-thesis-field'>
                <label className='bt-thesis-label' htmlFor='trade-target'>
                  Target <span className='bt-required-star'>*</span>
                </label>

                <input
                  id='trade-target'
                  type='text'
                  inputMode='decimal'
                  value={tradeTarget}
                  onChange={(event) => updateTradeTarget(event.target.value)}
                  placeholder='e.g. D2 Low or ADR high'
                  required
                  disabled={isThesisConfirmed}
                />

                <span className='bt-field-help'>
                  Enter your intended price or target level.
                </span>
              </div>

              {/* ENVIRONMENT */}
              <div className='bt-thesis-field'>
                <div className='bt-thesis-label'>
                  Environment <span className='bt-required-star'>*</span>
                </div>

                <div className='bt-choice-group bt-environment-choice'>
                  {(['Neutral', 'Trumpet', 'Trend'] as const).map((value) => (
                    <button
                      type='button'
                      key={value}
                      className={`bt-choice-button environment-${value.toLowerCase()} ${
                        environment === value ? 'is-selected' : ''
                      }`}
                      onClick={() => updateEnvironment(value)}
                      aria-pressed={environment === value}
                      disabled={isThesisConfirmed}
                    >
                      {value}
                    </button>
                  ))}
                </div>

                <span className='bt-field-help'>
                  Select Trumpet or Trend. Neutral is the default.
                </span>
              </div>
            </div>
          </form>

          {/*
            IMPORTANT:
            The footer and Unlock button are OUTSIDE the form.
            Unlock therefore cannot submit the form.
          */}
          <div className='bt-thesis-footer'>
            <div className='bt-thesis-guidance'>
              {isThesisConfirmed ? (
                <span className='bt-confirmed-message'>
                  <span>✓</span>
                  Your trade thesis is confirmed and locked.
                </span>
              ) : (
                <span>
                  Complete all four fields and select an environment to confirm
                  your thesis.
                </span>
              )}
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-end',
                gap: '10px',
                flexWrap: 'wrap',
              }}
            >
              <button
                type='button'
                onClick={resetTradeThesis}
                aria-label='Reset Trade Thesis section'
                title='Clear only the Trade Thesis fields'
                style={{
                  minHeight: '40px',
                  padding: '10px 13px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '7px',
                  border: '1px solid rgba(255, 119, 124, 0.28)',
                  borderRadius: '8px',
                  background: 'rgba(255, 119, 124, 0.07)',
                  color: '#ffadad',
                  fontSize: '12px',
                  fontWeight: 600,
                  lineHeight: 1.2,
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                  transition: 'background 0.18s ease, border-color 0.18s ease',
                }}
              >
                <span aria-hidden='true'>↻</span> Reset thesis
              </button>

              {isThesisConfirmed ? (
                <button
                  type='button'
                  className='bt-button bt-thesis-submit is-confirmed'
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    reviewTradeThesis();
                  }}
                >
                  <span>✎</span> Unlock Thesis
                </button>
              ) : (
                <button
                  type='submit'
                  form='trade-thesis-form'
                  className='bt-button bt-thesis-submit'
                  disabled={!canConfirmThesis}
                >
                  Confirm thesis <span>↗</span>
                </button>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* LIST MANAGER MODAL */}
      {isManagerOpen && (
        <div
          className='bt-modal-backdrop'
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setIsManagerOpen(false);
            }
          }}
        >
          <section
            className='bt-manager-modal'
            role='dialog'
            aria-modal='true'
            aria-labelledby='manager-title'
          >
            <div className='bt-modal-header'>
              <div>
                <div className='bt-eyebrow'>
                  <span /> WORKSPACE SETTINGS
                </div>

                <h2 id='manager-title'>Manage your lists</h2>

                <p>
                  Customize the factors and caution checks used in each trade.
                </p>
              </div>

              <button
                type='button'
                className='bt-modal-close'
                onClick={() => setIsManagerOpen(false)}
                aria-label='Close list manager'
              >
                ×
              </button>
            </div>

            <div className='bt-manager-columns'>
              {/* RED FLAG MANAGER */}
              <section className='bt-manager-section'>
                <div className='bt-manager-section-heading'>
                  <div className='bt-panel-icon red-icon'>!</div>

                  <div>
                    <h3>Red flags</h3>
                    <p>{redFlagItems.length} items configured</p>
                  </div>
                </div>

                <div className='bt-manager-list'>
                  {redFlagItems.map((item) => (
                    <div className='bt-manager-item' key={item.id}>
                      {editingItem?.kind === 'redFlag' &&
                      editingItem.id === item.id ? (
                        <form className='bt-inline-edit' onSubmit={saveEdit}>
                          <input
                            autoFocus
                            value={editName}
                            onChange={(event) =>
                              setEditName(event.target.value)
                            }
                            aria-label='Edit red flag name'
                          />

                          <button type='submit' disabled={!editName.trim()}>
                            Save
                          </button>

                          <button
                            type='button'
                            className='bt-cancel-edit'
                            onClick={() => setEditingItem(null)}
                          >
                            Cancel
                          </button>
                        </form>
                      ) : (
                        <>
                          <span>{item.name}</span>

                          <div className='bt-manager-actions'>
                            <button
                              type='button'
                              onClick={() => beginEdit('redFlag', item)}
                              aria-label={`Edit ${item.name}`}
                            >
                              ✎
                            </button>

                            <button
                              type='button'
                              className='remove'
                              onClick={() => removeItem('redFlag', item.id)}
                              aria-label={`Remove ${item.name}`}
                            >
                              ×
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>

                <form
                  className='bt-add-form'
                  onSubmit={(event) => addItem('redFlag', event)}
                >
                  <input
                    value={newRedFlagName}
                    onChange={(event) => setNewRedFlagName(event.target.value)}
                    placeholder='Add a red flag...'
                    aria-label='New red flag name'
                  />

                  <button type='submit' disabled={!newRedFlagName.trim()}>
                    ＋ Add
                  </button>
                </form>
              </section>

              {/* DIRECTIONAL MANAGER */}
              <section className='bt-manager-section'>
                <div className='bt-manager-section-heading'>
                  <div className='bt-panel-icon direction-icon'>↗</div>

                  <div>
                    <h3>Directional factors</h3>
                    <p>{directionalItems.length} items configured</p>
                  </div>
                </div>

                <div className='bt-manager-list'>
                  {directionalItems.map((item) => (
                    <div className='bt-manager-item' key={item.id}>
                      {editingItem?.kind === 'directional' &&
                      editingItem.id === item.id ? (
                        <form className='bt-inline-edit' onSubmit={saveEdit}>
                          <input
                            autoFocus
                            value={editName}
                            onChange={(event) =>
                              setEditName(event.target.value)
                            }
                            aria-label='Edit directional factor name'
                          />

                          <button type='submit' disabled={!editName.trim()}>
                            Save
                          </button>

                          <button
                            type='button'
                            className='bt-cancel-edit'
                            onClick={() => setEditingItem(null)}
                          >
                            Cancel
                          </button>
                        </form>
                      ) : (
                        <>
                          <span>{item.name}</span>

                          <div className='bt-manager-actions'>
                            <button
                              type='button'
                              onClick={() => beginEdit('directional', item)}
                              aria-label={`Edit ${item.name}`}
                            >
                              ✎
                            </button>

                            <button
                              type='button'
                              className='remove'
                              onClick={() => removeItem('directional', item.id)}
                              aria-label={`Remove ${item.name}`}
                            >
                              ×
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>

                <form
                  className='bt-add-form'
                  onSubmit={(event) => addItem('directional', event)}
                >
                  <input
                    value={newDirectionalName}
                    onChange={(event) =>
                      setNewDirectionalName(event.target.value)
                    }
                    placeholder='Add a directional factor...'
                    aria-label='New directional factor name'
                  />

                  <button type='submit' disabled={!newDirectionalName.trim()}>
                    ＋ Add
                  </button>
                </form>
              </section>
            </div>

            <div className='bt-modal-footer'>
              <span>
                <span className='bt-local-icon'>◉</span>
                Changes save automatically in this browser.
              </span>

              <button
                type='button'
                className='bt-button bt-button-primary'
                onClick={() => setIsManagerOpen(false)}
              >
                Done
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
