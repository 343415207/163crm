"use client";

/**
 * 国风空状态：云纹 SVG + 文案（装饰线可用浅灰，文字用 AA 级三级灰）
 */
export function CloudEmpty({ text = "暂无内容" }: { text?: string }) {
  return (
    <div style={{ padding: "32px 0", textAlign: "center" }}>
      <svg width="96" height="44" viewBox="0 0 96 44" aria-hidden style={{ opacity: 0.5 }}>
        <g fill="none" stroke="#A69C8D" strokeWidth="1.6" strokeLinecap="round">
          <path d="M14 30 a8 8 0 1 1 3 -15 a10 10 0 0 1 19 -3 a8 8 0 0 1 10 8 a7 7 0 1 1 2 10 z" />
          <path d="M64 34 a6 6 0 1 1 2.5 -11 a7 7 0 0 1 13 1 a5.5 5.5 0 1 1 1.5 10 z" opacity="0.6" />
        </g>
        <circle cx="48" cy="12" r="1.6" fill="#C9A227" />
        <circle cx="56" cy="8" r="1.1" fill="#C9A227" opacity="0.6" />
      </svg>
      <div style={{ color: "var(--ink-3)", fontSize: 13, marginTop: 10, letterSpacing: 1 }}>{text}</div>
    </div>
  );
}
