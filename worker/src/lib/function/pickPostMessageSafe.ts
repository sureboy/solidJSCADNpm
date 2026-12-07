/** 过滤后可直接用于 postMessage 的数据类型 */
export type PostMessageSafeValue =
  | number
  | string
  | boolean
  | PostMessageSafeValue[]
  | { [key: string]: PostMessageSafeValue };

export interface PickPostMessageSafeOptions {
  /** 保留 boolean，默认 true */
  keepBoolean?: boolean;
  /** 保留 null，默认 false */
  keepNull?: boolean;
  /** 只保留有限数字（过滤 NaN / ±Infinity），默认 false */
  finiteOnly?: boolean;
  /** 数组中非法元素用 undefined 占位而非压缩，默认 false */
  arrayKeepHoles?: boolean;
}

const SKIP = Symbol('skip');
type SkipToken = typeof SKIP;

/**
 * 白名单过滤：只保留 number / string / boolean，
 * 以及由它们递归组成的普通对象与数组。
 *
 * 产物可直接用于 postMessage（结构化克隆安全）：
 * - 函数 / symbol / bigint / undefined / null（默认）→ 丢弃
 * - Date / Map / Set / RegExp / ArrayBuffer / TypedArray
 *   / Blob / File / Promise 等非普通对象 → 丢弃
 * - 循环引用 → 保留引用结构，不会报错
 * - 顶层本身不合法时返回 undefined
 */
export function pickPostMessageSafe(
  input: unknown,
  options: PickPostMessageSafeOptions = {}
): PostMessageSafeValue | undefined {
  const {
    keepBoolean = true,   // ← 默认保留 boolean
    keepNull = false,
    finiteOnly = false,
    arrayKeepHoles = false,
  } = options;

  // 记录"原对象 → 新对象"的映射，用于还原循环引用
  const seen = new WeakMap<object, PostMessageSafeValue>();

  function walk(v: unknown): PostMessageSafeValue | SkipToken {
    const t = typeof v;

    // ① 原始类型白名单
    if (t === 'string') return v as string;
    if (t === 'number') {
      return finiteOnly && !Number.isFinite(v as number) ? SKIP : (v as number);
    }
    if (t === 'boolean') return keepBoolean ? (v as boolean) : SKIP;
    if (v === null) return keepNull ? (null as unknown as PostMessageSafeValue) : SKIP;

    // ② 其它原始类型：function / symbol / bigint / undefined → 全部丢弃
    if (t !== 'object') return SKIP;

    // ③ 循环引用
    if (seen.has(v as object)) return seen.get(v as object)!;

    // ④ 数组
    if (Array.isArray(v)) {
      const out: PostMessageSafeValue[] = [];
      seen.set(v, out);
      for (let i = 0; i < v.length; i++) {
        const r = walk(v[i]);
        if (r === SKIP) {
          if (arrayKeepHoles) {
            // 用 undefined 占位，保持索引对齐
            out.push(undefined as unknown as PostMessageSafeValue);
          }
        } else {
          out.push(r);
        }
      }
      return out;
    }

    // ⑤ 只接受普通对象（{} 或 Object.create(null)）
    const proto = Object.getPrototypeOf(v);
    if (proto !== Object.prototype && proto !== null) return SKIP;

    // ⑥ 普通对象：逐字段白名单过滤
    const out: { [key: string]: PostMessageSafeValue } = {};
    seen.set(v as object, out);
    for (const key of Object.keys(v as object)) {
      const r = walk((v as Record<string, unknown>)[key]);
      if (r !== SKIP) out[key] = r;
    }
    return out;
  }

  const result = walk(input);
  return result === SKIP ? undefined : result;
}