import { handle } from './_lib/http.js';
import { getCrew } from './_lib/data.js';
export default handle((q) => getCrew(q.id));
