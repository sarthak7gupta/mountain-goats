/* biome-ignore-all lint/suspicious/noArrayIndexKey: Seats are fixed ordered slots. */
import { useEffect, useState } from 'react';
import AccountPanel from './components/AccountPanel';
import PublicRooms from './components/PublicRooms';
import type { GameState } from './models';
import type { Action, Expansions } from './multiplayer';
import { request, type ServerConfig, type User } from './platform/api';
import { useRoom } from './platform/useRoom';
import { Goat, GoatDefs } from './play/Goat';
import HeroRange from './play/HeroRange';
import { Icon } from './play/Icon';
import LocalGame from './play/LocalGame';
import PlayScreen, { GOAT_COLORS } from './play/PlayScreen';
import './MultiplayerApp.css';

const key = 'mountain-goats-seat-v1';
const loopback = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])$/;
/** Client routes, relative to wherever the app is mounted (`/` or `/mountain-goats/`). */
type Route = '' | 'pass-and-play' | 'game';
const ROUTE = /(?:pass-and-play|game)\/?$/;
const homePath = () => location.pathname.replace(ROUTE, '');
function go(route: Route, replace = false) {
  const path = homePath() + route;
  if (path === location.pathname) return;
  // An online game keeps its ?room= so the address stays shareable.
  history[replace ? 'replaceState' : 'pushState'](null, '', path + location.search);
}
const onPassAndPlay = () => /pass-and-play\/?$/.test(location.pathname);

export default function MultiplayerApp() {
  const [offline, setOfflineState] = useState(onPassAndPlay);
  const setOffline = (on: boolean) => {
    setOfflineState(on);
    go(on ? 'pass-and-play' : '');
  };
  useEffect(() => {
    const sync = () => setOfflineState(onPassAndPlay());
    addEventListener('popstate', sync);
    return () => removeEventListener('popstate', sync);
  }, []);
  const [name, setName] = useState('');
  const [invited] = useState(
    () => new URLSearchParams(location.search).get('room')?.toUpperCase() || ''
  );
  const [code, setCode] = useState(invited);
  const [joining, setJoining] = useState(!!invited);
  const [capacity, setCapacity] = useState(4);
  const [publicRoom, setPublicRoom] = useState(false);
  const [bigMountain, setBig] = useState(false);
  const [greenValley, setValley] = useState(false);
  const [available, setAvailable] = useState(false);
  // Sync only once the server mode and account are known, so a 401 is read correctly.
  const [configured, setConfigured] = useState(false);
  const [serverMode, setServerMode] = useState('lan');
  const [login, setLogin] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [notice, setNotice] = useState('');
  const [lanUrls, setLanUrls] = useState<string[]>([]);
  const {
    session,
    room,
    connected,
    busy,
    error,
    setError,
    run,
    forget,
    create,
    join,
    resume,
    start,
    act: action,
  } = useRoom<GameState, Expansions, Action>({
    storageKey: key,
    enabled: configured && !offline,
    account: { login, user },
    onSignedOut: () => setUser(null),
  });
  useEffect(() => {
    request<ServerConfig>('/config')
      .then((config) => {
        setAvailable(true);
        setServerMode(config.mode);
        setLanUrls(Array.isArray(config.lanUrls) ? config.lanUrls : []);
        setLogin(config.login);
        if (!config.login) return null;
        return request<User | null>('/auth/me')
          .then((account) => {
            setUser(account);
            if (account) setName((old) => old || account.username);
          })
          .catch(() => setUser(null));
      })
      .catch(() => setAvailable(false))
      .finally(() => setConfigured(true));
  }, []);
  // In a room: /game. Without one (left, expired, or opened /game cold): back home.
  useEffect(() => {
    if (offline) return;
    if (session) go('game', true);
    else if (configured && ROUTE.test(location.pathname)) go('', true);
  }, [session, configured, offline]);
  const game = room?.state ?? null;
  const myTurn = !!game && !game.gameOver && game.currentPlayerIndex === room?.you;
  useEffect(() => {
    // Tell a player in another tab or app that the game is waiting on them.
    if (offline || !myTurn) return;
    const previous = document.title;
    document.title = 'Your move · Mountain Goats';
    navigator.vibrate?.(120);
    return () => {
      document.title = previous;
    };
  }, [myTurn, offline]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 4000);
    return () => clearTimeout(timer);
  }, [notice]);
  function enter(joining: boolean) {
    return joining
      ? join(code, name)
      : create({ name, capacity, bigMountain, greenValley, public: publicRoom });
  }
  function signedIn(account: User | null) {
    setUser(account);
    if (account) setName((old) => old || account.username);
    setError('');
  }
  async function signOut() {
    await run(async () => {
      await request('/auth/logout', { data: {} });
      setUser(null);
      forget();
    });
  }
  function leave() {
    if (
      !window.confirm(
        login && user
          ? 'Leave this room on this device? You can resume it later from your account.'
          : 'Leave this room on this browser? Your seat cannot be recovered after leaving.'
      )
    )
      return;
    forget();
  }
  const accountPanel = (
    <AccountPanel
      user={user}
      onUser={signedIn}
      onResume={(summary) => void resume({ code: summary.code, token: summary.token })}
      onError={setError}
    />
  );
  const mine = !!game && game.currentPlayerIndex === room?.you && !game.gameOver;
  const canAct = mine && connected && !busy;
  // Opened on the host itself: invite with an address other devices can reach.
  const inviteOrigin =
    loopback.test(location.hostname) && lanUrls[0] ? lanUrls[0] : location.origin;
  const invite = room ? `${inviteOrigin}${homePath()}?room=${room.code}` : '';
  return (
    <div className="expedition">
      <GoatDefs />
      <a className="skip" href="#play">
        Skip to game
      </a>
      <header className="expedition-header">
        <a href={homePath()} className="brand">
          <Goat color={GOAT_COLORS.yellow} initial="" className="brand-mark" />
          Mountain Goats
        </a>
        <div className="header-links">
          {login && user && <span className="account-chip">Signed in as {user.username}</span>}
          {/* Outside a room the account panel has its own sign-in and sign-out controls. */}
          {login && user && session && (
            <button type="button" className="text-button" onClick={() => void signOut()}>
              Sign out
            </button>
          )}
          {login && !user && !room && (
            <a href="#account" className="header-cta">
              Sign in
            </a>
          )}
          <button type="button" className="text-button" onClick={() => setOffline(!offline)}>
            {offline ? 'Multiplayer' : 'Pass & play'}
          </button>
          <a href="https://www.yucata.de/en/Rules/MountainGoats" target="_blank" rel="noreferrer">
            Rules <Icon name="external" />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </div>
      </header>
      {error && (
        <div role="alert" className="error">
          {error}
          <button type="button" onClick={() => setError('')} aria-label="Dismiss error">
            <Icon name="close" />
          </button>
        </div>
      )}
      {notice && (
        <p role="status" className="notice">
          {notice}
        </p>
      )}
      {offline ? (
        <LocalGame onExit={() => setOffline(false)} />
      ) : !session ? (
        <main id="play" className="welcome">
          <section className="intro">
            <h1>The next summit is yours.</h1>
            <p className="intro-sub">
              Roll four dice, pick your mountain, climb past your friends. One shared board, a seat
              on every device.
            </p>
            <p className="intro-facts">2–5 players · about 20 minutes · free</p>
            <HeroRange />
          </section>
          <div className="welcome-side">
            {login && !user && accountPanel}
            <section className="panel start-card" aria-labelledby="start-title">
              <h2 id="start-title">{invited ? `Join room ${invited}` : 'Start a game'}</h2>
              {!available ? (
                <>
                  <p>
                    To host on your Wi-Fi, run these commands on a computer, then open the printed
                    network link on every device.
                  </p>
                  <pre>
                    pnpm install
                    <br />
                    pnpm build
                    <br />
                    pnpm host
                  </pre>
                  <p className="fine">
                    The host must stay on. Everyone must use the same network. Guest Wi-Fi may block
                    connections.
                  </p>
                  <label>
                    Host address
                    <input type="url" placeholder="http://192.168.1.10:3000" id="lan-address" />
                  </label>
                  <button
                    type="button"
                    className="primary"
                    onClick={() => {
                      const input = (document.getElementById('lan-address') as HTMLInputElement)
                        .value;
                      try {
                        const url = new URL(input);
                        if (!['http:', 'https:'].includes(url.protocol)) throw new Error();
                        location.assign(url.origin);
                      } catch {
                        setError('Enter a full http:// or https:// host address.');
                      }
                    }}
                  >
                    Open host
                  </button>
                </>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void enter(joining);
                  }}
                >
                  <fieldset className="segmented">
                    <legend className="sr-only">How do you want to play?</legend>
                    <label className={joining ? '' : 'on'}>
                      <input
                        type="radio"
                        name="start-mode"
                        checked={!joining}
                        onChange={() => setJoining(false)}
                      />
                      New room
                    </label>
                    <label className={joining ? 'on' : ''}>
                      <input
                        type="radio"
                        name="start-mode"
                        checked={joining}
                        onChange={() => setJoining(true)}
                      />
                      Join with code
                    </label>
                  </fieldset>
                  <label>
                    Your name
                    <input
                      required
                      maxLength={30}
                      autoComplete="nickname"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Trail name"
                    />
                  </label>
                  {joining ? (
                    <label>
                      Room code
                      <input
                        required
                        maxLength={12}
                        autoCapitalize="characters"
                        spellCheck={false}
                        value={code}
                        onChange={(e) => setCode(e.target.value.toUpperCase())}
                        placeholder="e.g. 8C2F4A9D1B30"
                      />
                    </label>
                  ) : (
                    <>
                      <label className="inline">
                        Seats
                        <select
                          value={capacity}
                          onChange={(e) => setCapacity(Number(e.target.value))}
                        >
                          {[2, 3, 4, 5].map((n) => (
                            <option key={n}>{n}</option>
                          ))}
                        </select>
                      </label>
                      <fieldset className="options">
                        <legend className="sr-only">Room options</legend>
                        <label className="check">
                          <input
                            type="checkbox"
                            checked={bigMountain}
                            onChange={(e) => setBig(e.target.checked)}
                          />
                          Big Mountain <small>spaces 11–24</small>
                        </label>
                        <label className="check">
                          <input
                            type="checkbox"
                            checked={greenValley}
                            onChange={(e) => setValley(e.target.checked)}
                          />
                          Green Valley <small>score empty summits</small>
                        </label>
                        <label className="check">
                          <input
                            type="checkbox"
                            checked={publicRoom}
                            onChange={(e) => setPublicRoom(e.target.checked)}
                          />
                          Public room <small>listed until it starts</small>
                        </label>
                      </fieldset>
                    </>
                  )}
                  <button className="primary" disabled={busy || (login && !user)} type="submit">
                    {busy
                      ? 'Connecting…'
                      : login && !user
                        ? 'Sign in to continue'
                        : joining
                          ? 'Join the expedition'
                          : 'Create a room'}{' '}
                    <Icon name="right" />
                  </button>
                </form>
              )}
              <button
                type="button"
                className="text-button local-link"
                onClick={() => setOffline(true)}
              >
                No network? Play on one device <Icon name="right" />
              </button>
            </section>
            {login && user && accountPanel}
            {available && (
              <PublicRooms
                onJoin={(c) => {
                  setCode(c);
                  setJoining(true);
                }}
                requiresLogin={login}
              />
            )}
          </div>
        </main>
      ) : !room ? (
        <main id="play" className="lobby panel">
          <h1>Reconnecting to base camp…</h1>
          <p>
            {login && !user
              ? 'Sign in to the account that holds this seat.'
              : serverMode === 'online'
                ? 'Check your connection. Your seat is saved.'
                : 'Keep the host running and check your connection.'}
          </p>
          {login && !user && (
            <AccountPanel
              user={user}
              onUser={signedIn}
              onResume={(summary) => void resume({ code: summary.code, token: summary.token })}
              onError={setError}
            />
          )}
          <button type="button" className="secondary" onClick={leave}>
            Forget this seat
          </button>
        </main>
      ) : !game ? (
        <main id="play" className="lobby panel">
          <h1>Your expedition starts here.</h1>
          <p className="room-stamp">
            Room <b>{room.code}</b>
          </p>
          <p>Share this link. Everyone joins from their own device.</p>
          <label>
            Join link
            <input readOnly value={invite} onFocus={(e) => e.target.select()} />
          </label>
          <div className="invite-actions">
            <button
              type="button"
              className="primary"
              onClick={() => {
                navigator.clipboard
                  ?.writeText(invite)
                  .then(() => setNotice('Invite link copied.'))
                  .catch(() => setNotice('Select and copy the invite link above.'));
              }}
            >
              Copy invite link
            </button>
            {typeof navigator.share === 'function' && (
              <button
                type="button"
                className="secondary"
                onClick={() =>
                  void navigator
                    .share({ title: 'Join my Mountain Goats room', url: invite })
                    .catch(() => {})
                }
              >
                Share…
              </button>
            )}
          </div>
          <ol className="seat-list">
            {Array.from({ length: room.capacity }, (_, i) => {
              const seat = room.seats[i];
              return seat ? (
                <li key={i}>
                  <span className="seat-no">{i + 1}</span>
                  {seat.name} {i === room.you && <small>(you)</small>}{' '}
                  {i === 0 && <small>· host</small>}
                </li>
              ) : (
                <li key={i} className="open-seat">
                  <span className="seat-no">{i + 1}</span>
                  Open seat — waiting for a player
                </li>
              );
            })}
          </ol>
          <p className="fine">
            {room.seats.length}/{room.capacity} seats ·{' '}
            {room.options.bigMountain ? 'Big Mountain' : 'Base game'}{' '}
            {room.options.greenValley && '+ Green Valley'}
          </p>
          <div className="invite-actions">
            {room.you === 0 ? (
              <button
                type="button"
                className="primary"
                disabled={busy || room.seats.length < 2 || !connected}
                onClick={() => void start()}
              >
                {room.seats.length < 2
                  ? 'Waiting for another player…'
                  : `Start with ${room.seats.length} players`}
              </button>
            ) : (
              <p>Waiting for the host to start…</p>
            )}
            <button type="button" className="text-button" onClick={leave}>
              Leave room
            </button>
          </div>
        </main>
      ) : (
        <main id="play" className="in-game">
          <PlayScreen
            game={game}
            you={room.you}
            canAct={canAct}
            act={(a) => void action(a)}
            change={`${room.code}:${room.revision}`}
            status={`Room ${room.code} · Round ${game.currentTurn} · ${connected ? 'connected' : 'reconnecting…'}`}
            leaveLabel="Leave room"
            onLeave={leave}
            finishLabel="Back to base camp"
            onFinish={() => forget()}
          />
        </main>
      )}
      <footer>Mountain Goats · A game by Stefan Risthaus · Unofficial fan implementation</footer>
    </div>
  );
}
