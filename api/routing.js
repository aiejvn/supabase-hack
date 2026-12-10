import { handle } from './_lib/http.js';
import { routing } from './_lib/data.js';
export default handle((q) => routing(q.country, q.finding));
