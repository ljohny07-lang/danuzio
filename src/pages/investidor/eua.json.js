// Cópia pública dos dados dos EUA: se o FRED falhar numa publicação, a seguinte lê daqui o último dado bom.
import { euaNaPublicacao } from '../../lib/eua.js';
export const GET = async () => new Response(JSON.stringify(await euaNaPublicacao()));
