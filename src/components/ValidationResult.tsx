"use client"
import { useState } from "react"
import type { ValidationResult, ValidationItem } from "@/lib/validator"

const TYPE_LABEL: Record<ValidationItem["type"], string> = {
  file: "파일",
  component: "컴포넌트",
  api: "API",
  dependency: "패키지",
  feature: "기능",
}

const STATUS_STYLE: Record<ValidationItem["status"], string> = {
  pass: "bg-green-100 text-green-700",
  fail: "bg-red-100 text-red-700",
  warn: "bg-yellow-100 text-yellow-700",
}

const STATUS_ICON: Record<ValidationItem["status"], string> = { pass: "✓", fail: "✗", warn: "△" }

function ItemCard({ item }: { item: ValidationItem }) {
  return (
    <div className={`flex items-start gap-3 px-4 py-3 rounded-lg border ${
      item.status === "pass" ? "border-green-100 bg-green-50/50" :
      item.status === "fail" ? "border-red-100 bg-red-50/50" :
      "border-yellow-100 bg-yellow-50/50"
    }`}>
      <span className={`mt-0.5 shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold ${STATUS_STYLE[item.status]}`}>
        {STATUS_ICON[item.status]}
      </span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs px-1.5 py-0.5 rounded bg-gray-100 text-gray-500 font-medium">
            {TYPE_LABEL[item.type]}
          </span>
          <code className="text-sm font-mono text-gray-800 break-all">{item.item}</code>
        </div>
        <p className="text-xs text-gray-500 mt-0.5">{item.message}</p>
      </div>
    </div>
  )
}

function ScoreRing({ score }: { score: number }) {
  const r = 36
  const circ = 2 * Math.PI * r
  const dash = (score / 100) * circ
  const color = score >= 70 ? "#22c55e" : score >= 40 ? "#f59e0b" : "#ef4444"

  return (
    <svg width="96" height="96" viewBox="0 0 96 96">
      <circle cx="48" cy="48" r={r} fill="none" stroke="#e5e7eb" strokeWidth="8" />
      <circle
        cx="48" cy="48" r={r} fill="none" stroke={color} strokeWidth="8"
        strokeDasharray={`${dash} ${circ}`} strokeLinecap="round"
        transform="rotate(-90 48 48)" style={{ transition: "stroke-dasharray 0.6s ease" }}
      />
      <text x="48" y="53" textAnchor="middle" fontSize="18" fontWeight="bold" fill={color}>
        {score}
      </text>
    </svg>
  )
}

export function ValidationResultView({ result }: { result: ValidationResult }) {
  const [tab, setTab] = useState<"techSpec" | "prd">("techSpec")
  const { summary } = result
  const items = tab === "techSpec" ? result.techSpec : result.prd

  return (
    <div className="space-y-6">
      {/* 점수 카드 */}
      <div className="rounded-2xl border border-gray-200 bg-white p-6 flex items-center gap-6">
        <ScoreRing score={summary.score} />
        <div>
          <p className="text-2xl font-bold text-gray-900">{summary.score}점</p>
          <p className="text-sm text-gray-500 mt-0.5">
            {summary.total}개 항목 중 <span className="text-green-600 font-medium">{summary.passed}개 통과</span>
            {summary.failed > 0 && <>, <span className="text-red-500 font-medium">{summary.failed}개 실패</span></>}
          </p>
          <p className="text-xs text-gray-400 mt-1">
            {summary.score >= 70 ? "✅ SDD 준수율 양호" : summary.score >= 40 ? "⚠️ 일부 항목 미구현" : "❌ SDD 준수율 낮음"}
          </p>
        </div>
      </div>

      {/* 탭 */}
      <div className="flex border-b border-gray-200">
        {(["techSpec", "prd"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px ${
              tab === t ? "border-indigo-500 text-indigo-600" : "border-transparent text-gray-500 hover:text-gray-700"
            }`}
          >
            {t === "techSpec" ? `TECH_SPEC (${result.techSpec.length})` : `PRD (${result.prd.length})`}
          </button>
        ))}
      </div>

      {/* 결과 목록 */}
      <div className="space-y-2">
        {items.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-8">
            {tab === "techSpec" ? "TECH_SPEC.md를 업로드하면 결과가 표시됩니다." : "PRD.md를 업로드하면 결과가 표시됩니다."}
          </p>
        ) : (
          items.map((item, i) => <ItemCard key={i} item={item} />)
        )}
      </div>
    </div>
  )
}
