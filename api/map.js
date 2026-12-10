import { handle } from './_lib/http.js';
import { mapSnapshot } from './_lib/data.js';
export default handle((q) => mapSnapshot({ window: q.window, branch: q.branch, crew: q.crew }));
