<script lang="ts">
  // The TUI's shell: which screen shows, by the web's route. Every screen
  // is generated from application/application.entities (tui/src/generated);
  // a screen's action that goes to a route (logged in: the session page;
  // a session chosen: the home page) opens that route's screen. The TUI
  // has no sidebar, so its home page is the Menu (/menu). The web's auth
  // and session state the screens set is kept between runs (session.ts).
  import { Box, Text } from 'sveltui';
  import { auth, session } from '$lib/state.svelte';
  import { keepSession, startsLoggedIn, startsInBusiness } from './session.ts';
  import { generatedScreens } from './generated/screens.ts';
  import { inkSoft } from './theme.ts';

  const HOME = '/menu';
  let route = $state(startsInBusiness() ? HOME : startsLoggedIn() ? '/session' : '/login');
  let query = $state('');
  // A route the TUI has no screen for, said under the screen still open.
  let notice = $state('');

  // Logged out, or refused by the backend (which clears auth): log in again.
  $effect(() => {
    if (!auth.current && route !== '/login') {
      keepSession();
      route = '/login';
    }
  });

  // Where an action goes: the auth and session it set are kept, and the
  // route's screen opens; the home page is the Menu.
  function go(to: string) {
    keepSession();
    const [path, q = ''] = to.split('?');
    const target = path === '/' ? HOME : path;
    if (!generatedScreens[target]) {
      notice = `${to}: the text user interface has no screen for this yet.`;
      return;
    }
    notice = '';
    route = target;
    query = q;
  }

  function back() {
    notice = '';
    route = session.current ? HOME : '/session';
    query = '';
  }
</script>

<Box flexDirection="column">
  <Text text="sql-ledger-ts — text user interface" color={inkSoft} dim />
  <!-- The notice is in the screen's key: a row added below a mounted
       screen would draw blank (docs/tui-design.md, "Running on Svelte 5.56"). -->
  {#key `${route}?${query}\u0000${notice}`}
    {@const Generated = generatedScreens[route]}
    <Generated businessName={session.current?.businessName ?? ''} ledgerName={session.current?.ledgerName ?? ''} onBack={back} onGo={go} {query} />
    {#if notice}<Text text={notice} color={inkSoft} />{/if}
  {/key}
</Box>
