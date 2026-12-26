# Sistema de Diseño y Tokens — WardrobeOS

Principios visuales, consumo de tokens semánticos y reglas de interfaz de usuario.

---

## 1. Fuente de Verdad de Diseño

La única autoridad para colores, espacios, tipografías y bordes es `.ai-harness/design-system/tokens.json`.

- **Framework visual:** Implementación acoplado a **Tailwind CSS**.
- **Prohibición absoluta:** Cero valores literales (códigos HEX `#1E40AF`, píxeles hardcodeados) en componentes de interfaz.
- **Tema:** Soporte nativo para modo `light`.

---

## 2. Componentes Clave Declarados

- **`Barra de navegación adaptativa (barra inferior móvil / barra lateral compacta escritorio)`**: Componente semántico desacoplado que consume tokens semánticos.
- **`Cuadrícula de armario 1:1 sobre fondo blanco con filtros rápidos`**: Componente semántico desacoplado que consume tokens semánticos.
- **`Cola de revisión rápida tipo cartas (móvil) y tabla editable por lotes (escritorio)`**: Componente semántico desacoplado que consume tokens semánticos.
- **`Collage visual flat-lay por capas con sustitución manual de slots`**: Componente semántico desacoplado que consume tokens semánticos.
- **`Panel de administración de usuarios y caché de tendencias`**: Componente semántico desacoplado que consume tokens semánticos.

---

## 3. Accesibilidad y Foco

- Contraste cromático mínimo según WCAG AA (mínimo 4.5:1 en texto principal).
- Navegación accesible por teclado y puntero táctil con indicadores de foco visibles.
- Todo estado interactivo (hover, focus, disabled, active) se deriva de los tokens semánticos de estado.
