import { handle } from './_lib/http.js';
import { listCrews } from './_lib/data.js';
export default handle((q) => listCrews({ window: q.window }));
