// Browser entry point.
import '@fontsource/cinzel/500.css';
import '@fontsource/cinzel/700.css';
import '@fontsource/im-fell-english/400.css';
import '@fontsource/im-fell-english/400-italic.css';
import './ui/styles/index.css';

import { createApp } from './ui/app';
import { bindInput } from './ui/input';
import { showTitle } from './ui/screens/title';

const app = createApp();
bindInput(app);
showTitle(app);

// Dev builds only: inspect and drive the running game from the browser console (`__app.game`).
if (import.meta.env.DEV) (window as unknown as { __app: typeof app }).__app = app;
