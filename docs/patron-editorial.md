# Patrón editorial del hub (voz y forma)

El hub se siente hecho por una máquina cuando **promete en vez de enseñar**, cuando
**todo brilla a la vez** y cuando **cada página repite el mismo esqueleto**. Estas
reglas fijan la voz y la forma para que eso no pase. `docs/visual-rules.md` sigue
mandando en el presupuesto de movimiento; este documento manda en el texto y en la
jerarquía.

## 1. Voz: datos, no promesas

1. **Ningún adjetivo sin número.** Fuera «definitivo», «en tiempo real»,
   «completo», «de otro nivel», «todo lo que necesitas». Si un dato no tiene
   número ni fecha, no se escribe.
2. **Cada bloque dice de dónde sale.** Parche, fecha o fuente, en una línea.
3. **Subtítulo de una frase, máximo 12 palabras.** Si no cabe, sobra texto.
4. **Vocabulario prohibido (tono de landing):** «hub definitivo», «dominar la
   Grieta», «gratis sin tarjeta», «potencia», «desbloquea», «lleva tu juego al
   siguiente nivel».
5. **El título dice qué hay dentro**, no cómo se siente: «Parche 7.1: qué cambió»,
   no «Lo último del Rift».
6. **Español de jugador:** parche, campeón, equipamiento, runa, sube, baja. Se
   escribe «victorias», no «winrate»; se escribe «nivel», no «tier» (los datos del
   juego ya pasan por `lib/gameTerms.ts`).
7. **Los estados vacíos explican el siguiente paso**, no se disculpan:
   «Inicia sesión para ver tus avisos», no «vaya, parece que no hay nada».

## 2. Forma: una firma por página

1. **Un solo gesto grande por página.** `aurora`, `hairline-grid` y la imagen de
   fondo conviven solo en Inicio. Las demás páginas usan fondo plano.
2. **Como mucho dos acentos de color por pantalla.** El resto va en
   `text-muted-foreground` o en `text-[#9FAEDC]`.
3. **Efecto solo si el elemento hace algo.** Si se puede pulsar: `spotlight` y
   `lift`. Si solo informa: `surface-quiet` plano, sin borde giratorio.
4. **Una escala de radio por bloque:** tarjeta `rounded-xl`, panel `rounded-2xl`,
   héroe `rounded-3xl`. No se mezclan dos radios en el mismo grupo.
5. **Bordes antes que sombras.** `border-white/[0.07]` separa; la sombra se reserva
   al elemento flotante (menú, diálogo, botón fijo).
6. **Cabecera de sección única en todo el sitio:** `label` + `h2` + una línea de
   datos. Nunca `label` + `h2` + subtítulo + insignia + CTA a la vez.
7. **Rejilla asimétrica antes que tres columnas idénticas.** Un bloque destacado y
   el resto en columnas menores.
8. **Los datos se leen como datos:** `tabular-nums`, alineados a la derecha en
   tablas, unidad siempre visible (`%`, `oro`, `puntos`).

## 3. Lo que se quita sin preguntar

| Señal | Dónde está hoy | Qué se hace |
| --- | --- | --- |
| Punto verde pulsante junto a «temporada activa» | `Home`, `Comunidad`, `MetaCampeones`, `MetaItems`, `Admin` | Se quita; queda el texto y, si hace falta, la fecha |
| Degradado en el texto del héroe | `Home` | Texto plano con `text-primary` |
| Degradado violeta repetido (`#7C5CD6`, `#6E4BC8`, `#5B3FA8`) | 23 usos | Solo en el logotipo y el botón principal; el resto usa tokens de tono |
| `spotlight` y `lift` en tarjetas que no se pulsan | `Home` | Se quitan; quedan el aura `glow` y el movimiento de las tarjetas clicables |
| Imagen de fondo en la tarjeta CTA final | `Home` | Se quita: el texto ya se sostiene solo |

## 4. Cómo se comprueba

- `npm run check:visual` sigue siendo el límite duro (animaciones, `blur`, `beam`).
- Antes de dar por buena una sección: **si se puede borrar un bloque sin perder un
  dato, se borra.**
- Conteos de referencia al escribir esto (14/12/2026): 74 clases `rounded-2xl`/
  `rounded-3xl` en páginas y componentes de perfil, 166 `border-white/10` en
  páginas, 37 animaciones declaradas en `index.css`. Si un cambio sube esos
  números, necesita un motivo escrito en el PR.
