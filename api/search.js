import { handle } from './_lib/http.js';
import { search } from './_lib/data.js';
export default handle((q) => search(q.q));
