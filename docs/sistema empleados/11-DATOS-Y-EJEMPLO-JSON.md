# 11 — Modelo de datos y ejemplos

Los siguientes fragmentos son ejemplos de contrato, no implementación final. Adaptar nombres y estructura al modelo real del repositorio.

## Definición de aprendizaje
```json
{
  "id": "scout.statistical.player-comparison",
  "employeeType": "scout",
  "tree": "statistical-analysis",
  "branch": "player-comparison",
  "name": "Comparación contextual de jugadores",
  "tier": "advanced",
  "prerequisites": {
    "all": ["scout.statistical.fundamentals"],
    "any": ["scout.observation.technical", "scout.observation.tactical"]
  },
  "compatibilityTags": ["compatible", "data-analysis"],
  "exclusiveGroup": null,
  "cost": 180000,
  "durationWeeks": 18,
  "effects": [
    {
      "consumer": "club.scouting",
      "effect": "report.contextualComparison",
      "magnitude": 0.12,
      "capGroup": "scouting-report-quality"
    }
  ],
  "unlocks": ["scout.statistical.undervalued-detection"]
}
```

## Exclusividad de maestría
```json
{
  "exclusiveGroup": "assistant.manager-orientation",
  "exclusiveScope": "mastery",
  "choices": [
    "assistant.mastery.dressing-room-director",
    "assistant.mastery.global-club-analyst"
  ],
  "allowSharedFundamentals": true
}
```

## Sinergia entre empleados
```json
{
  "id": "synergy.physio-psychology-return",
  "participants": [
    {
      "employeeType": "physiotherapist",
      "requiredKnowledge": ["physio.readaptation.advanced"]
    },
    {
      "employeeType": "sports-psychologist",
      "requiredKnowledge": ["psychology.adaptation.competitive-return"]
    }
  ],
  "effect": {
    "consumer": "club.injuryModel",
    "effect": "returnToTraining.coordination",
    "magnitude": 0.08,
    "capGroup": "readaptation-coordination"
  }
}
```

## Estado del empleado
```json
{
  "employeeId": "staff-001",
  "employeeType": "physiotherapist",
  "innateTraits": ["meticulous", "recovery-affinity"],
  "experience": 7,
  "acquiredKnowledge": [
    "physio.recovery.fundamentals",
    "physio.load-management.basic"
  ],
  "activeResearch": {
    "knowledgeId": "physio.recovery.match-congestion",
    "startedWeek": 14,
    "progressWeeks": 5,
    "paidAmount": 42000
  },
  "exclusiveChoices": [],
  "contract": {
    "salaryPerWeek": 9500,
    "contractUntil": 2029
  }
}
```

## Requisitos técnicos
- IDs estables y versionados.
- Validación de referencias y ausencia de ciclos.
- Migraciones de partidas guardadas.
- Catálogo separado del estado de partida.
- Efectos tipados, no strings libres sin validador.
- Compatibilidad hacia atrás con partidas antiguas.
- Registro de nodos eliminados o sustituidos para migrar saves.
