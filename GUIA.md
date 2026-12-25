# Finanzas · guía de instalación

Una app de control de gastos que se instala en el iPhone como cualquier app, es gratis, no usa IA y funciona sola:

- **Santander y Trade Republic** → se descargan cada mañana a través de Enable Banking (open banking, gratis para tus propias cuentas).
- **Cobee** → un Atajo de iPhone apunta cada pago con Apple Pay en ~1 minuto.
- **Efectivo** → botón ＋ en la app o un Atajo de un toque.
- **Tricount** → importas el CSV y solo cuenta tu parte.
- **Histórico 2022–2026** → ya convertido desde tu Excel (`finanzas-datos/historico.json`).

## Cómo está montado

```
finanzas/          → repo PÚBLICO  · la app (solo código, ningún dato tuyo) · GitHub Pages
finanzas-datos/    → repo PRIVADO  · tus datos + una tarea automática (GitHub Actions)
```

La tarea automática del repo privado descarga sus scripts de la web de la app cada vez que se ejecuta. Así, al actualizar la app, también se actualiza ella.

## 1. Preparar los archivos en el iPhone

1. Mantén pulsado `finanzas-movil.zip` → **Guardar en Archivos**.
2. En la app **Archivos**, toca el zip: se crea la carpeta `finanzas-movil` con dos carpetas dentro, `finanzas` y `finanzas-datos`.

## 2. Subir la app (repo público)

1. En Safari entra en github.com (crea tu cuenta si no la tienes). Si ves menús recortados, toca **aA → Solicitar sitio web de escritorio**.
2. Ve a github.com/new y crea el repo `finanzas`: **Public** y marca **Add a README file** → Create repository.
3. En el repo: **Add file → Upload files → choose your files**.
4. Elige **Explorar → finanzas-movil → finanzas → Seleccionar** y marca **todos** los archivos (son 21) → **Abrir**.
5. Espera a que terminen de subir y pulsa **Commit changes**.
6. **Settings → Pages** → Branch: **main**, carpeta **/(root)** → **Save**.
7. En 1–2 minutos la app estará en `https://TU-USUARIO.github.io/finanzas/`. Ábrela en Safari → Compartir → **Añadir a pantalla de inicio**. Arranca en modo demo.

## 3. Crear el repo de datos (privado)

1. github.com/new → `finanzas-datos` → **Private** y marca **Add a README file** → Create.
2. **Add file → Upload files** → elige `finanzas-movil/finanzas-datos/historico.json` → **Commit changes**.
3. **Add file → Create new file**. En el nombre escribe exactamente `.github/workflows/finanzas.yml` (al escribir cada `/` se crea la carpeta). En el contenido pega el texto de `finanzas.yml.txt`: ábrelo en Archivos, mantén pulsado → Seleccionar todo → Copiar. Pulsa **Commit changes**.
4. **Settings → Actions → General → Workflow permissions → Read and write permissions → Save**.
5. **Settings → Secrets and variables → Actions → pestaña Variables → New repository variable**: nombre `APP_URL`, valor `https://TU-USUARIO.github.io/finanzas/` (con la `/` final).
6. Comprueba que funciona: **Actions → Finanzas → Run workflow**. Al terminar en verde, `historico.json` se habrá movido solo a la carpeta `data/`.

## 4. Conectar la app a tus datos

1. github.com → tu foto → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
   - Repository access: **Only select repositories → finanzas-datos**.
   - Permisos (Repository permissions): **Contents: Read and write** y **Actions: Read and write**.
2. Copia el token (empieza por `github_pat_`).
3. En la app: ⚙️ → **Conexión de datos → GitHub** → tu usuario, `finanzas-datos` y el token → Guardar.

Ya verás tu histórico desde 2022 en **Análisis**.

## 5. Actualizar la app más adelante

Cuando haya cambios te paso solo los archivos que cambian. Súbelos igual que en el paso 2 (Upload files) y GitHub reemplaza los antiguos. La próxima vez que abras la app verás **«✨ Hay una versión nueva — toca para actualizar»**. Tus datos no se tocan y la tarea automática se actualiza sola.

Para automatizar también esto, conecta más adelante GitHub a Claude y lo subo yo directamente.

## 6. Bancos con Enable Banking (15 min, una vez)

1. Regístrate en **enablebanking.com** (Control Panel).
2. **Applications → Register new application**:
   - Environment: **Production**.
   - Redirect URL: la URL de tu app (`https://TU-USUARIO.github.io/finanzas/`).
   - Marca «Generate private key in the browser»: se descargará un archivo `.pem` en Archivos → Descargas. Guárdalo bien.
   - Desde el iPhone, para copiar su contenido: en Archivos, mantén pulsado el `.pem` → Renombrar → cámbiale la extensión a `.txt`, ábrelo, selecciona todo y copia.
   - En privacy/terms puedes poner la misma URL de la app.
3. En la aplicación creada pulsa **Activate by linking accounts** y vincula Santander y Trade Republic (esto activa el modo gratuito restringido a tus cuentas).
4. Copia el **Application ID**.
5. En GitHub, repo `finanzas-datos` → **Settings → Secrets and variables → Actions**:
   - Secret `EB_APP_ID` = el Application ID.
   - Secret `EB_PRIVATE_KEY` = todo el contenido del `.pem` (incluidas las líneas BEGIN/END).
   - Pestaña Variables → `APP_URL` = la URL de tu app **acabada en /** (`https://TU-USUARIO.github.io/finanzas/`).
6. En la app: ⚙️ → **Bancos → Conectar** Santander. Espera ~1 minuto, pulsa «Abrir Santander», autoriza y vuelve. Repite con Trade Republic.

> Si al volver del banco se abre Safari en vez de la app, no pasa nada: copia el código que aparece y pégalo en la app en Ajustes → Bancos.

El permiso dura 90–180 días según el banco (lo marca la ley PSD2). La app te avisa 14 días antes; renovar es pulsar «Renovar».

Si Trade Republic no aparece en Enable Banking, usa **Importar → Extracto CSV** con el export de la app de Trade Republic.

## 7. Atajo de tarjetas: Cobee, Santander crédito y Trade Republic (5 min)

Crea otro token fine-grained solo para el Atajo: repo `finanzas-datos`, permiso **Contents: Read and write**.

En el iPhone: **Atajos → Automatización → ＋ → Transacción**:
- Tarjeta: marca **Cobee**, **Santander crédito** y **Trade Republic**. **No** marques la de débito de Santander: esa ya llega por el banco.
- **Ejecutar inmediatamente**.
- Acción **Obtener contenido de URL**:
  - URL: `https://api.github.com/repos/TU-USUARIO/finanzas-datos/dispatches`
  - Método: **POST**
  - Cabeceras: `Authorization` = `Bearer TU_TOKEN_DEL_ATAJO`, `Accept` = `application/vnd.github+json`
  - Cuerpo: **JSON** → `event_type` (texto) = `gasto`; `client_payload` (diccionario) con `importe` = variable *Importe*, `comercio` = *Comercio*, `tarjeta` = *Tarjeta*.

La app sabe a qué cuenta va cada pago por el nombre de la tarjeta en Wallet (si contiene «Cobee», «Trade» o «Santander/crédito»). Si una tarjeta tiene otro nombre, añade `cuenta` al `client_payload` con `cobee`, `santander-credito` o `trade-republic`.

**Cada tarjeta entra por una sola vía:** cuenta Santander → banco; Santander crédito, Trade Republic y Cobee → atajo; efectivo → atajo manual; Tricount → solo lo que pagaron otros. La «liquidación de las tarjetas de crédito» de principio de mes no cuenta como gasto, y la app comprueba que coincida con los pagos de la tarjeta del mes anterior. Si un pago llega por el atajo y también por el banco, se cuenta una sola vez.

Para el **efectivo**: atajo normal «Gasto efectivo» con dos «Pedir entrada» (importe y concepto) y la misma petición con `tarjeta` = `efectivo`. Ponlo en la pantalla de inicio o en el botón de Acción.

Campos opcionales del `client_payload`: `categoria` (`comer/cafes`), `nota`, `fecha` (`2026-12-13`), `tipo` (`ingreso`).

## 8. Me deben (adelantos y Bizums)

- **Un gasto puntual** (un taxi, una cena): al apuntarlo o al tocar el cargo del banco, elige tu parte (½, ⅓…) y escribe quién te debe: «Ana y Bea». Cada una queda pendiente con su importe.
- **Gasto dividido**: al apuntar o editar un gasto y elegir ½, ⅓… la parte de los demás aparece sola en 💸 Me deben como «¿Quién te debe?». Toca 👤 para poner nombres, con importes si quieres: `Carla, Paco 21, Ainhoa 90,5`.
- **Algo que adelantas cada mes** (Wellhub): ⚙️ → Me deben → Adelantos de cada mes → `Wellhub`, «Paco 21; Carla 56; Ainhoa 90,5», texto del cargo `wellhub`, día 3. Cada mes el cargo del banco se apunta solo con tu parte y la app espera el Bizum de Lucía.
- **Detección del cobro**: un Bizum o transferencia con el nombre de la persona y el mismo importe se marca solo como cobrado y cuenta como reembolso, no como ingreso. También puedes tocar ✓.
- **Si no llega en 7 días** (lo eliges): aviso en la app y botón 💬 para mandarle un recordatorio por WhatsApp.
- **Aviso aunque no abras la app**: cada mañana la tarea de GitHub crea un aviso en tu repo y te llega a la app de GitHub (activa sus notificaciones) y por email. Si prefieres una notificación push más limpia, instala la app gratuita **ntfy**, suscríbete a un tema con nombre raro (p. ej. `finanzas-cris-8k2q`) y crea la variable `NTFY_TOPIC` con ese nombre en el repo `finanzas-datos`.

## 9. Cobee

Cobee funciona como un monedero: cada mes entran 220 € (descontados de tu sueldo antes de impuestos) y lo que no gastas se acumula. En ⚙️ → Cobee pon la recarga, el día y **el saldo que tiene hoy la tarjeta**. En Inicio verás cada mes recarga, gastado, lo que sobra y el saldo acumulado. El saldo también cuenta en Patrimonio.

Los 220 € cuentan como ingreso (es parte de tu sueldo, aunque no llegue a la nómina) y lo que pagas con la tarjeta cuenta como gasto.

## 10. Ajustar a tu gusto

- **Perfil y fechas**: la *fecha de inicio* separa el histórico del Excel (antes) de los movimientos reales (después). Por defecto, el 1 del mes en que empiezas.
- **Reglas**: ya hay ~30 (Mercadona, Lidl, Repsol, Renfe, Cabify, iCloud, Wellhub, Zara, Druni, Iberdrola, Ryanair…). Al editar un movimiento del banco puedes marcar «Aplicar siempre» y se crea la regla sola. Una regla puede fijar tu parte (½, ⅓) para gastos que siempre compartes, como la luz.
- **Presupuestos** por categoría (verás tu media de 3 meses al lado).
- **Recurrentes**: la app detecta suscripciones repetidas y te las sugiere.
- **Patrimonio**: saldos del banco automáticos; MyInvestor y efectivo a mano; objetivos de ahorro con aportaciones.

## Estructura de categorías propuesta

| Antes (Excel) | Ahora |
|---|---|
| Piso | 🏠 Casa: alquiler, suministros, muebles y hogar |
| Supermercados | 🛒 Supermercado: Mercadona, Lidl, Aldi, frutería, otros |
| Extras / Gastos fijos | 🔁 Fijos y suscripciones: móvil, iCloud, streaming, entreno, seguros, obligaciones |
| Transporte + Moto + Taxi | 🚗 Transporte |
| Restaurantes | 🍝 Comer fuera |
| Cosas random | se reparte en 🎬 Ocio, 👗 Ropa y cuidado, 🎁 Regalos, 🏠 Hogar |
| Hobby, Viajes | 🎨 Hobbies, ✈️ Viajes (+ alojamiento) |
| — | 🩺 Salud y 📚 Formación, separadas |
| Ingresos | 💰 Nómina, Cobee, intereses, clases, ventas, familia |
| Myinvestor / Sp500 | 🌱 Inversión (no cuenta como gasto) |

Todo se puede renombrar, recolorear y ampliar en ⚙️ → Categorías.

Nuevo respecto al Excel: cada gasto guarda **total y tu parte** (adiós a los `/3`), los **Bizum de vuelta** cuentan como reembolso (no como ingreso) y los **traspasos entre tus cuentas** se detectan solos y no cuentan.

## Volver a generar el histórico

Si cambias el Excel, pídeme que lo vuelva a convertir y sube el nuevo `historico.json` a la raíz del repo de datos.

Las fórmulas de sueldo de 2025–2026 con una parte entre paréntesis (p. ej. `=1720.62+(220)`) se han separado como «Cobee y extras»; el resto, como nómina.

## Bizums que te hacen (devoluciones)

Un Bizum recibido no cuenta como ingreso. En Inicio, en **↩️ Bizums por asignar**, la app te propone de qué restarlo: toca ✓ si acierta, o toca el Bizum para elegir otra cosa.
- **Un gasto**: baja ese gasto, en el mes en que lo pagaste.
- **Una categoría**: baja la categoría en el mes del Bizum. Úsalo si la compra no está apuntada.
- **De nada**: ni ingreso ni descuento.

Si ya habías dividido el gasto («¿Compartido?») o la persona estaba en 💸 Me deben, no se resta dos veces.
