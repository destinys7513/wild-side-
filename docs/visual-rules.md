# Reglas visuales del hub (bloque 5)

Estas reglas evitan que el hub se sature. Se comprueban con
`npm run check:visual` (`scripts/check-visual-budget.mjs`).

La voz y la jerarquía están en `docs/patron-editorial.md`: ese documento decide
qué se escribe y qué se quita; este decide cuánto se mueve.

## Presupuesto de movimiento

| Elemento | Máximo | Motivo |
| --- | --- | --- |
| Bordes giratorios siempre encendidos (`beam="always"`) | 1 | Animar `--angle` en un degradado cónico repinta en cada frame. Solo la tarjeta destacada. |
| `filter: blur()` | 0 | Se sustituye por máscaras radiales: mismo borde suave sin repintar. |
| Animaciones declaradas en `index.css` | 40 | Más de eso deja de leerse como un sistema y empieza a distraer. |
| Foco del ratón (`spotlight`) | Sin límite | Es un degradado con `opacity` 0 → 1: no repinta el contenido. |
| Inclinación (`tilt`) | 1 por rejilla | Con más de una el puntero parece que tiembla. |

## Reglas de uso

1. **Una sola idea por tarjeta.** `glow`, `beam` y `spotlight` pueden convivir;
   `tilt` y `lift` no (los dos escriben `transform`).
2. **El movimiento se activa con el puntero.** Nada animado que no esté en
   pantalla ni quieto esperando: `animation-play-state: paused` por defecto.
3. **Todo respeta `prefers-reduced-motion`.** Cada animación nueva necesita su
   línea en el bloque de reducción de movimiento de `index.css`.
4. **Los colores vienen de tokens.** Usa `--tone-violet`, `--tone-blue`,
   `--tone-gold`, `--tone-emerald`, `--tone-rose` o `--tone-slate`; no escribas
   un hexadecimal nuevo dentro de una página.
5. **Texto de marca con `text-primary`.** Esa clase usa `--primary-text`
   (claro). `--primary` queda para rellenos: sobre el fondo oscuro no se lee.
6. **El relleno sale de un token.** `--ui-pad` es el relleno base de `Card`.
   Ninguna página fija su relleno a mano.
7. **Nada de librerías nuevas de componentes.** `src/components/visual/Card.tsx`
   ya envuelve `.surface`: otra librería duplicaría la misma capa.
8. **Antes de añadir, mira la captura de rendimiento.** Si un efecto necesita
   `will-change` en más de diez nodos, no entra.
