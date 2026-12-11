# Field glossary batch instructions

You are producing a **one-time semantic glossary** for observed War Thunder Datamine config field identities. The goal is intuitive Chinese explanations that will be applied to every concrete value change. This is a batch cache: each identity gets one explanation, not one explanation per change.

## Input

Read exactly one assigned chunk:

`data/history/field-glossary/input/chunk-XX.json`

Each field identity has:

- `id`: `root|leaf`, for example `Aerodynamics|AfterCritDeclineCoeff` or `DamageParts|armorThickness`
- `root`, `key`
- `category` (Chinese)
- `count` (observed changes)
- `changeTypes` (added/removed/modified/type_changed)
- `samplePaths` (normalized)
- `samples` (2 concrete old/new examples; these are examples only, not the explanation to repeat)

## Output

Write exactly one file:

`data/history/field-glossary/output/chunk-XX.json`

Shape:

```json
{
  "chunk": 1,
  "entries": [
    {
      "id": "Aerodynamics|AfterCritDeclineCoeff",
      "label": "临界后升力衰减",
      "plain": "描述飞机超过临界迎角后升力下降快慢的气动系数。",
      "effect": "数值变化会影响临界迎角后的升力衰减和操控余量；具体手感还取决于整机气动与重量。",
      "impactKind": "aerodynamics",
      "confidence": "high"
    }
  ]
}
```

Rules:

1. Include **every** input `id` exactly once, in input order. Do not omit, merge, rename, or add ids.
2. `label`: 4–12 Chinese characters, intuitive, suitable as a card title. Do not use raw English when a Chinese label is possible.
3. `plain`: 1 short sentence explaining what the field controls. Infer from `root`, `key`, `category`, `samplePaths`, change types and samples.
4. `effect`: 1 short sentence explaining what a change generally means / what it can affect, with a caveat. Do **not** claim exact real-world performance, exact armour effectiveness, exact DPS, or a definite buff/nerf.
5. Avoid repeating a generic sentence for every entry. Vary wording by field family. For trivial structural fields, say clearly that it is a structure/reference change.
6. `impactKind` must be one of: `armor`, `firepower`, `mobility`, `sensor`, `aerodynamics`, `structure`, `reference`, `visual`, `progression`, `unknown`.
7. `confidence`: `high` for self-evident field names; `medium` for inferred families; `low` for opaque names such as `ATA0`, `Test`, unexplained flags.
8. For opaque/low-confidence fields, do not invent a meaning. Use a cautious description, e.g. "字段名不足以确定具体用途，按原始配置保留。"
9. Do not include old/new concrete values in `plain` or `effect`; they will be inserted separately by the template.
10. Chinese output only (field identifiers may remain in backticks or plain text if needed). Keep JSON valid.
11. Work through all entries; if the file is large, use local scripts to split/join and validate, but write the complete single file. Do not spawn nested agents.
12. Do not modify any file outside your assigned output file.

## Quality examples

Good:
- `DamageParts|armorThickness`: label "装甲厚度"; plain "该损伤部件的装甲厚度。"; effect "厚度变化会影响该部位防护，但实际效果还受倾角、复合装甲和覆盖影响。"
- `Aerodynamics|OswaldsEfficiencyNumber`: label "奥斯瓦尔德效率"; plain "描述机翼诱导阻力随升力变化的效率系数。"; effect "变化会影响诱导阻力和盘旋效率，具体手感取决于整机气动。"
- `DamageEffects|part`: label "损伤特效部件"; plain "命中或摧毁时使用的损伤特效部件条目。"; effect "属于表现层结构变化，通常不作为性能强弱依据。"

Bad:
- "该字段从 1 变为 2，增强。" (does not explain field; concrete values should not be baked in)
- "提高 10% 穿深。" (fabricated precise effect)
- "未知。" (too unhelpful; give a cautious structural explanation when possible)
