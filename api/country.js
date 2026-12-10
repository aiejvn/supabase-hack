import { handle } from './_lib/http.js';
import { getCountry } from './_lib/data.js';
export default handle((q) => getCountry(q.iso2, q.window));
