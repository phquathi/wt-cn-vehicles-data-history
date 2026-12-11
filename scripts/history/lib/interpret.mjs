/**
 * Deterministic semantic interpreter for historical config changes.
 *
 * This is intentionally not a per-change LLM call: it uses the field path,
 * category, change type and numeric delta to generate one concise Chinese
 * explanation for every record at build time. Unknown fields are explained as
 * unknown instead of being given a fabricated effect.
 */

export function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function valueKind(value) {
  if (value === null || value === undefined) return 'null';
  if (Array.isArray(value)) return 'array';
  if (isPlainObject(value)) return 'object';
  return typeof value;
}

export function valueSummary(value) {
  if (value === null || value === undefined) return '空值';
  if (typeof value === 'boolean') return value ? '开启' : '关闭';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '非有限数值';
  if (typeof value === 'string') {
    if (value.length > 100) return `字符串（${value.length} 字符）`;
    return value;
  }
  if (Array.isArray(value)) return `数组（${value.length} 项）`;
  if (isPlainObject(value)) {
    if (value.truncated) return `对象（已截断，${value.preview?.length ?? 0} 字符预览）`;
    return `对象（${Object.keys(value).length} 个键）`;
  }
  return String(value);
}

function numberText(value, unit) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return valueSummary(value);
  const text = Number.isInteger(value) ? value.toLocaleString('zh-CN') : String(value);
  return unit ? `${text} ${unit}` : text;
}

function deltaText(change) {
  if (change.changeType === 'added') return '新增配置';
  if (change.changeType === 'removed') return '移除配置';
  if (change.changeType === 'type_changed') return '字段结构/类型改变';
  const oldValue = change.oldValue;
  const newValue = change.newValue;
  if (typeof oldValue === 'number' && typeof newValue === 'number' && Number.isFinite(oldValue) && Number.isFinite(newValue)) {
    const raw = newValue - oldValue;
    const sign = raw > 0 ? '+' : '';
    const unit = change.unit ? ` ${change.unit}` : '';
    const pct = oldValue !== 0 ? `（${sign}${((raw / Math.abs(oldValue)) * 100).toFixed(1)}%）` : '';
    return `${sign}${Number.isInteger(raw) ? raw.toLocaleString('zh-CN') : raw.toFixed(3)}${unit}${pct}`;
  }
  if (typeof oldValue === 'boolean' && typeof newValue === 'boolean') return oldValue ? '开启 → 关闭' : '关闭 → 开启';
  if (typeof oldValue === 'string' && typeof newValue === 'string') return '字符串变更';
  return `${valueSummary(oldValue)} → ${valueSummary(newValue)}`;
}

function semanticGroup(change) {
  const path = (change.fieldPath || '').toLowerCase();
  const key = (change.fieldKey || '').toLowerCase();
  if (path.includes('vapor') || path.includes('/fx') || path.includes('effect') || path.includes('sound') || path.includes('skin') || path.includes('wingvapors')) return 'visual';
  if (path.startsWith('/damageparts') || path.startsWith('/damageeffects') || path.includes('armor')) return 'protection';
  if (path.includes('commonweapons') || path.includes('weapons') || path.includes('weaponpresets') || path.includes('ammo') || path.includes('shell')) return 'weapons';
  if (path.includes('sensor') || path.includes('radar') || path.includes('rwr') || path.includes('irst') || path.includes('thermal') || path.includes('nightvision') || path.includes('optic')) return 'sensors';
  if (path.includes('aerodynamics') || path.includes('engine') || path.includes('propeller') || path.includes('autopilot') || path.includes('instructor') || path.includes('momentofinertia') || path.startsWith('/mass') || path.includes('/flightmodels/')) return 'flight-model';
  if (path.includes('/vehiclephysics') || path.includes('neutralgearratio') || path.includes('gearratio') || path.includes('/transmission')) return 'mobility';
  if (path.includes('modifications') || path.includes('reqmodification')) return 'progression';
  if (key === 'mass') return 'mass';
  if (key.includes('speed') || key.includes('accel') || key.includes('horsepower') || key.includes('reload') || key.includes('bullets') || key.includes('shotfreq')) return 'performance';
  return change.category || 'unclassified';
}

function numericDirection(change) {
  if (change.direction === 'buff') return '按当前字段方向规则，这是增强向。';
  if (change.direction === 'nerf') return '按当前字段方向规则，这是削弱向。';
  return '该变化不能直接等同于增强或削弱。';
}

export function interpretChange(change) {
  const group = semanticGroup(change);
  const key = (change.fieldKey || '').toLowerCase();
  const type = change.changeType;
  const oldText = numberText(change.oldValue, change.unit) || change.oldText || '—';
  const newText = numberText(change.newValue, change.unit) || change.newText || '—';
  const delta = deltaText(change);
  let impact = '配置调整';
  let explanation = '';

  if (type === 'added' || type === 'removed') {
    impact = '结构变化';
    const verb = type === 'added' ? '新增' : '移除';
    const value = change.newValue ?? change.oldValue;
    const kind = valueKind(value);
    if (kind === 'object') {
      explanation = `${verb}了一个对象（${Object.keys(value).length} 个键）。这是结构变化，不能仅凭条目数量判断强弱。`;
    } else if (kind === 'array') {
      explanation = `${verb}了一个数组（${value.length} 项）。这是结构变化，不能仅凭条目数量判断强弱。`;
    } else {
      explanation = `${verb}了一个配置项（${valueSummary(value)}）。这是结构变化，不能仅凭条目数量判断强弱。`;
    }
  } else if (type === 'type_changed') {
    impact = '类型/结构变化';
    explanation = `字段从 ${valueSummary(change.oldValue)} 变为 ${valueSummary(change.newValue)}；可能是格式迁移或真实结构变化，未自动判断强弱。`;
  } else if (typeof change.oldValue === 'number' && typeof change.newValue === 'number') {
    impact = '数值调整';
    if (group === 'visual') {
      explanation = `视觉/音效参数由 ${oldText} 变为 ${newText}，变化 ${delta}。该字段通常只影响表现，不作为性能强弱依据。`;
    } else if (key === 'armorthickness') {
      explanation = `装甲厚度由 ${oldText} 变为 ${newText}，变化 ${delta}。厚度变化通常影响该部件防护，但实际效果还受倾角、复合装甲和覆盖影响。`;
    } else if (key === 'armorclass') {
      explanation = `装甲材质由 ${oldText} 变为 ${newText}。材质会改变等效防护，仅凭名称不能判断强弱。`;
    } else if (key === 'hp') {
      explanation = `结构耐久由 ${oldText} 变为 ${newText}，变化 ${delta}。这影响部件存活，需结合损伤模型判断。`;
    } else if (key === 'mass') {
      explanation = `质量由 ${oldText} 变为 ${newText}，变化 ${delta}。质量变化会影响加速、操控和碰撞，不能单看数值判定强弱。`;
    } else if (key === 'bullets') {
      explanation = `弹药数量由 ${oldText} 变为 ${newText}，变化 ${delta}。这影响持续火力，属于较直接的配置变化。`;
    } else if (key.includes('reload')) {
      explanation = `装填时间由 ${oldText} 变为 ${newText}，变化 ${delta}。装填时间降低通常提升射速，但需结合火炮与弹药类型。`;
    } else if (key.includes('speed') || key.includes('accel') || key.includes('horsepower')) {
      explanation = `机动/动力参数由 ${oldText} 变为 ${newText}，变化 ${delta}。这会参与加速或极速计算，实际手感还取决于重量与传动。`;
    } else if (group === 'flight-model') {
      explanation = `飞行模型参数由 ${oldText} 变为 ${newText}，变化 ${delta}。该字段参与气动/动力/操控计算，具体影响取决于整机配置，不能单独判定强弱。`;
    } else if (group === 'mobility') {
      explanation = `机动/传动参数由 ${oldText} 变为 ${newText}，变化 ${delta}。这会影响加速、转向或传动匹配，具体手感取决于整车/整机配置。`;
    } else if (group === 'weapons') {
      explanation = `武器/弹药参数由 ${oldText} 变为 ${newText}，变化 ${delta}。这是具体性能字段变化，需结合武器与目标判断。`;
    } else if (group === 'protection') {
      explanation = `装甲/损伤参数由 ${oldText} 变为 ${newText}，变化 ${delta}。属于防护配置变化，实际效果需结合部件与命中角度。`;
    } else if (group === 'sensors') {
      explanation = `传感器参数由 ${oldText} 变为 ${newText}，变化 ${delta}。这会影响探测或瞄准能力，需结合设备类型。`;
    } else if (group === 'unclassified') {
      explanation = `字段由 ${oldText} 变为 ${newText}，变化 ${delta}。该字段属于未分类配置，尚未建立专用语义规则，不自动判断强弱。`;
    } else {
      explanation = `字段由 ${oldText} 变为 ${newText}，变化 ${delta}。${numericDirection(change)}`;
    }
  } else if (typeof change.oldValue === 'boolean' && typeof change.newValue === 'boolean') {
    impact = '开关变化';
    explanation = `配置由 ${oldValueText(change.oldValue)} 变为 ${oldValueText(change.newValue)}；这是布尔开关变化，实际影响取决于该开关控制的系统。`;
  } else if (typeof change.oldValue === 'string' || typeof change.newValue === 'string') {
    impact = '引用/文本变化';
    if (key === 'blk' || key.includes('file') || key.includes('path')) {
      explanation = `引用文件由 ${oldText} 变为 ${newText}；这是关联关系变化，实际性能取决于被引用的文件。`;
    } else {
      explanation = `配置值由 ${oldText} 变为 ${newText}；这是文本/枚举变化，未自动判断强弱。`;
    }
  } else {
    explanation = `配置结构变化：${valueSummary(change.oldValue)} → ${valueSummary(change.newValue)}；未建立专用语义规则，保留原始值。`;
  }

  if (change.direction === 'buff' || change.direction === 'nerf') {
    explanation += numericDirection(change);
  }

  return {
    impact,
    delta,
    interpretation: explanation,
  };
}

function oldValueText(value) {
  return value ? '开启' : '关闭';
}
