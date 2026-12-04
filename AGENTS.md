# Reglas del proyecto

- Español en docs y conversación.
- **Vertical slice mandatorio**: nunca construir pantallas en breadth-first.
  Cada feature termina en algo jugable. Ver ROADMAP.
- No es un clon del PCF: fidelidad de espíritu, no de detalle. Prohibido
  medir diffs contra el original como criterio de aceptación.
- La simulación es determinista por seed — tests reproducibles siempre.
- El usuario trabaja en Windows; desarrollo desacoplado con WMI cuando haya
  procesos largos (patrón conocido del proyecto PCF5).
