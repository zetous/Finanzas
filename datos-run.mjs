// Punto de entrada único de la tarea automática del repo de datos.
// La tarea descarga estos scripts de la web de la app en cada ejecución,
// así que cuando se actualiza la app también se actualizan ellos.
import { existsSync, renameSync, mkdirSync } from 'node:fs';

// historico.json se sube a la raíz desde el móvil; lo movemos a data/
if (existsSync('historico.json') && !existsSync('data/historico.json')) {
  mkdirSync('data', { recursive: true });
  renameSync('historico.json', 'data/historico.json');
  console.log('historico.json movido a data/');
}

const evento = process.env.GITHUB_EVENT_NAME;
const accion = process.env.ACCION || 'sync';

if (evento === 'repository_dispatch') {
  await import('./inbox.mjs');               // pago enviado por un Atajo
} else if (accion === 'iniciar') {
  await import('./link.mjs');                // conectar banco, paso 1
} else if (accion === 'finalizar') {
  await import('./link.mjs');                // conectar banco, paso 2
  await import('./sync.mjs');
  await import('./avisos.mjs');
} else {
  await import('./sync.mjs');                // diario o "Sincronizar ahora"
  await import('./avisos.mjs');
}
