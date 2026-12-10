import { handle } from './_lib/http.js';
import { pivot } from './_lib/data.js';
export default handle((q) => pivot(q.value));
