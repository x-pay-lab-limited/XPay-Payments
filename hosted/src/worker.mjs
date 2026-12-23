import { serve } from './core.mjs';
import landing from './index.html';
import logo from './logo.svg';
export default { async fetch(request) { return serve(request,{landing,logo}); } };
