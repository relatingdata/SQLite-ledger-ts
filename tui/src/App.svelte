<script lang="ts">
  // The TUI's shell: which screen shows, by the web's route. Every screen
  // is generated from application/application.entities (tui/src/generated)
  // but the Menu; a screen's action that goes to a route (logged in: the
  // session page; a session chosen: the home page) opens that route's
  // screen. The web's own auth and session state, which the shared
  // runtime sets, is kept in the TUI's saved session (session.ts).
  import { Box, Text } from 'sveltui';
  import { auth, session as webSession } from '$lib/state.svelte';
  import { getSession, setSession, whenSessionEnds } from './api.ts';
  import Menu, { type MenuScreenKey } from './screens/Menu.svelte';
  import BusinessStructure from './screens/BusinessStructure.svelte';
  import Payment from './screens/Payment.svelte';
  import Customers from './screens/Customers.svelte';
  import { generatedScreens } from './generated/screens.ts';
  import { inkSoft } from './theme.ts';

  type ScreenState =
    | { name: 'route'; route: string; businessName: string; ledgerName: string }
    | { name: 'menu'; businessName: string; ledgerName: string }
    | { name: MenuScreenKey; businessName: string; ledgerName: string };

  function initialScreen(): ScreenState {
    const s = getSession();
    if (!s) return { name: 'route', route: '/login', businessName: '', ledgerName: '' };
    if (s.businessName && s.ledgerName) return { name: 'menu', businessName: s.businessName, ledgerName: s.ledgerName };
    return { name: 'route', route: '/session', businessName: '', ledgerName: '' };
  }

  let screen: ScreenState = $state(initialScreen());
  // A saved session the backend no longer accepts goes back to logging in.
  whenSessionEnds(() => (screen = { name: 'route', route: '/login', businessName: '', ledgerName: '' }));

  const businessName = () => ('businessName' in screen ? screen.businessName : '');
  const ledgerName = () => ('ledgerName' in screen ? screen.ledgerName : '');

  // Where an action goes: the web's auth and session it set are kept, and
  // the route's screen opens; the home page is the Menu.
  function go(route: string) {
    const current = getSession();
    if (auth.current && (!current || current.token !== auth.current.token)) setSession({ token: auth.current.token, user: auth.current.user });
    const chosen = webSession.current;
    if (chosen && route === '/') {
      const s = getSession();
      if (s) setSession({ ...s, businessName: chosen.businessName, ledgerName: chosen.ledgerName });
      screen = { name: 'menu', businessName: chosen.businessName, ledgerName: chosen.ledgerName };
      return;
    }
    if (route === '/') {
      screen = { name: 'menu', businessName: businessName(), ledgerName: ledgerName() };
      return;
    }
    screen = { name: 'route', route: route.split('?')[0], businessName: businessName(), ledgerName: ledgerName() };
  }

  function backToMenu() {
    if (businessName()) screen = { name: 'menu', businessName: businessName(), ledgerName: ledgerName() };
    else screen = { name: 'route', route: '/session', businessName: '', ledgerName: '' };
  }
</script>

<Box flexDirection="column">
  <Text text="sql-ledger-ts — text user interface" color={inkSoft} dim />
  {#if screen.name === 'route'}
    {@const Generated = generatedScreens[screen.route]}
    {#if Generated}
      {#key screen.route}
        <Generated businessName={screen.businessName} ledgerName={screen.ledgerName} onBack={backToMenu} onGo={go} />
      {/key}
    {:else}
      <Text text={`No screen for ${screen.route} yet.`} color="red" />
    {/if}
  {:else if screen.name === 'menu'}
    <Menu
      businessName={screen.businessName}
      onOpenScreen={(key) => (screen = { name: key, businessName: businessName(), ledgerName: ledgerName() })}
      onOpenGenerated={(route) => go(route)}
    />
  {:else if screen.name === 'business-structure'}
    <BusinessStructure businessName={screen.businessName} onBack={backToMenu} />
  {:else if screen.name === 'payment'}
    <Payment businessName={screen.businessName} ledgerName={screen.ledgerName} onBack={backToMenu} />
  {:else if screen.name === 'customers'}
    <Customers businessName={screen.businessName} onBack={backToMenu} />
  {/if}
</Box>
