# 01 — Fundamentos de Diseño — WardrobeOS

Principios visuales y directrices semánticas del sistema. Los valores numéricos viven exclusivamente en `tokens.json`; aquí se especifica **qué significa cada rol**.

---

## 1. Principios Rectores

1. **Contraste antes que estética:** Todo texto cumple WCAG AA (ratio mínimo 4.5:1) sobre su superficie de fondo.
2. **Jerarquía por escala, no por color:** La escala tipográfica y el peso semántico ordenan la lectura visual.
3. **Superficies en capas:** Fondo base (`canvas`), superficie contenedora (`surface`) y elementos elevados (`elevated`). Nada flota sin motivo.
4. **Color semántico acotado:** Paleta optimizada para modo `light`, reservando el color de acento para acciones primarias e interacción.
5. **Movimiento con propósito:** Transiciones cortas (120ms - 240ms) para retroalimentar cambios de estado sin retrasar al usuario.
6. **Foco visible permanente:** El indicador de foco es un requisito funcional de accesibilidad, nunca un adorno prescindible.

---

## 2. Jerarquía de Color por Rol Semántico (`tokens.json`)

| Token | Propósito |
|---|---|
| *(Definir en `tokens.json`)* | Rol semántico |

---

## 3. Tipografía

- Familia tipográfica principal sans-serif de alta densidad de información.
- Familia monoespaciada para logs, datos cuantitativos, claves y comandos.
- Escala tipográfica cerrada: `display`, `title`, `headline`, `body`, `caption`.
- Interlineado mínimo de 1.2 en titulares y 1.4 en texto de lectura continuo.

---

## 4. Forma y Radios

- Radios declarados en tokens: `sm` (4px), `md` (8px), `lg` (12px), `full` (9999px).
- La elevación espacial se transmite mediante contraste cromático de superficies y sombras suaves, no mediante bordes excesivamente gruesos.

---

## 5. Foco y Accesibilidad

- Todo control interactivo es alcanzable con teclado estándar (Tab, Enter, Escape, Flechas) o puntero táctil según WCAG AA.
- El estado de foco es visible con un indicador nítido de alto contraste mientras el elemento permanezca activo.
- El orden de tabulación sigue el flujo visual lógico; nunca se salta contenido ni se atrapa al usuario en un bucle.
- Prohibido depender exclusivamente de estados `hover` para revelar información crítica o disparar acciones principales.
- Todos los iconos con significado funcional cuentan con etiqueta descriptiva accesible (`aria-label`).
