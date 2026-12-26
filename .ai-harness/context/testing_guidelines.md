# Directrices de Testing — WardrobeOS

Estrategia de verificación, pirámide de pruebas y ejecución determinista.

---

## 1. Comando de Ejecución

La suite de pruebas automatizadas se ejecuta mediante:

```bash
pnpm test
```

---

## 2. Niveles de Prueba

1. **Unitarias (`tests/unit/`):**
   - Validan lógica de negocio pura, algoritmos y reglas de invariantes.
   - Ejecución ultrarrápida en memoria; cero I/O a servicios externos reales.
2. **Integración (`tests/integration/`):**
   - Validan la comunicación entre módulos y el flujo de orquestación.
   - Uso de almacenamiento aislado (Cloud Firestore + Cloudflare R2 (imágenes WebP)) o mocks deterministas en memoria.
3. **Fixtures Deterministas (`tests/fixtures/`):**
   - Payloads estáticos reproducibles para pruebas sin dependencia de red.

---

## 3. Criterios de Aceptación de Tests

- **Determinismo:** Ningún test depende de reloj no mockeado, llamadas a internet o estados aleatorios.
- **Aislamiento:** Cada prueba es independiente y puede ejecutarse en cualquier orden.
- **Paridad con OpenSpec:** Cada contrato `CT-*` y flujo del `Mapa de Implementación` debe contar con su archivo de pruebas existente en disco (verificado por `sync-sdd`).
