# Estándares de Código — WardrobeOS

Convenciones técnicas, linters obligatorios y disciplina de calidad para TypeScript.

---

## 1. Tooling y Linters Obligatorios

- **Herramientas:** TypeScript (`tsc --noEmit`) y linter configurado en `package.json`.
- - Prohibido el uso de `any` en interfaces públicas y contratos exportados.
- El código no debe presentar advertencias ni errores en la inspección estática.

---

## 2. Nomenclatura y Organización

- Clases, contratos y tipos en `PascalCase`.
- Funciones, métodos y variables en `camelCase`.
- Constantes inmutables en `SCREAMING_SNAKE_CASE`.
- Archivos y carpetas consistentes con la estructura real del proyecto.

---

## 3. Estándares Transversales y Disciplina de Calidad

- **Trazabilidad de Símbolos (`@sdd`):** Todo símbolo o regla `BR-*` / contrato `CT-*` lleva su ancla semántica en código:
  `// @sdd CT-01` / `// @sdd BR-01` (TS/JS/Dart) o `# @sdd CT-01` / `# @sdd BR-01` (Python).
- **Cero Excepciones Huérfanas:** Las funciones públicas capturan errores de bajo nivel y devuelven tipos cerrados o excepciones tipadas de dominio.
- **Tipado Estricto:** Prohibido el uso de tipos dinámicos o comodines en contratos públicos.
- **Pruebas de Regresión:** Todo fallo o bug detectado requiere al menos un test unitario que lo reproduzca antes de aplicar la corrección.
