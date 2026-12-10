import { handle } from './_lib/http.js';
import { updates } from './_lib/data.js';
export default handle((q) => updates(q.since));
