"use client"
import { useSession, signOut } from "next-auth/react"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { RepoSelector } from "@/components/RepoSelector"
import { SddUploader } from "@/components/SddUploader"
import { ValidationResultView } from "@/components/ValidationResult"
import type { ValidationResult } from "@/lib/validator"

interface RepoContents {
  fileTree: string[]
  packageJson: string | null
}

export default function DashboardPage() {
  const { data: session, status } = useSession()
  const router = useRouter()

  const [repoContents, setRepoContents] = useState<RepoContents | null>(null)
  const [repoName, setRepoName] = useState("")
  const [techSpec, setTechSpec] = useState<string | null>(null)
  const [prd, setPrd] = useState<string | null>(null)
  const [validating, setValidating] = useState(false)
  const [result, setResult] = useState<ValidationResult | null>(null)
  const [validateError, setValidateError] = useState("")

  useEffect(() => {
    if (status === "unauthenticated") router.push("/")
  }, [status, router])

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-sm text-gray-400">로딩 중...</p>
      </div>
    )
  }

  async function handleValidate() {
    if (!repoContents) return
    setValidating(true)
    setResult(null)
    setValidateError("")
    try {
      const res = await fetch("/api/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ techSpec, prd, ...repoContents }),
      })
      const data: ValidationResult = await res.json()
      setResult(data)
    } catch {
      setValidateError("검증 요청에 실패했어요. 다시 시도해주세요.")
    } finally {
      setValidating(false)
    }
  }

  const canValidate = !!repoContents && (!!techSpec || !!prd)

  return (
    <div className="min-h-screen flex flex-col">
      {/* 헤더 */}
      <header className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center">
            <svg className="w-4 h-4 text-white" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M6 8l2 2 4-4M3.5 3.697A2.28 2.28 0 002 5.8v4.4a2.28 2.28 0 001.5 2.103L8 14l4.5-1.697A2.28 2.28 0 0014 10.2V5.8a2.28 2.28 0 00-1.5-2.103L8 2 3.5 3.697z" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <span className="font-semibold text-gray-900 text-sm">SDD 검증 대시보드</span>
        </div>
        <div className="flex items-center gap-3">
          {session?.user?.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={session.user.image} alt="avatar" className="w-7 h-7 rounded-full" />
          )}
          <span className="text-sm text-gray-600">{session?.user?.name}</span>
          <button
            onClick={() => signOut({ callbackUrl: "/" })}
            className="text-xs text-gray-400 hover:text-gray-700 transition-colors"
          >
            로그아웃
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-5xl mx-auto w-full px-6 py-8 space-y-8">
        {/* Step 1: 레포 선택 */}
        <section className="bg-white rounded-2xl border border-gray-200 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center">1</span>
            <h2 className="font-semibold text-gray-900">레포지토리 선택</h2>
          </div>
          <RepoSelector
            onLoad={(contents, name) => {
              setRepoContents(contents)
              setRepoName(name)
              setResult(null)
            }}
          />
          {repoContents && (
            <div className="rounded-lg bg-gray-50 border border-gray-100 px-4 py-2.5 flex items-center justify-between">
              <span className="text-sm text-gray-700 font-medium">📂 {repoName}</span>
              <span className="text-xs text-gray-400">{repoContents.fileTree.length}개 파일 로드됨</span>
            </div>
          )}
        </section>

        {/* Step 2: SDD 파일 업로드 */}
        <section className="bg-white rounded-2xl border border-gray-200 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center">2</span>
            <h2 className="font-semibold text-gray-900">SDD 파일 업로드</h2>
            <span className="text-xs text-gray-400">PRD.md · TECH_SPEC.md 중 하나 이상 필요</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SddUploader
              label="PRD.md"
              hint="PRD.md 파일을 올려주세요"
              value={prd}
              onChange={(c) => { setPrd(c); setResult(null) }}
            />
            <SddUploader
              label="TECH_SPEC.md"
              hint="TECH_SPEC.md 파일을 올려주세요"
              value={techSpec}
              onChange={(c) => { setTechSpec(c); setResult(null) }}
            />
          </div>
        </section>

        {/* Step 3: 검증 실행 */}
        <div className="flex justify-center">
          <button
            onClick={handleValidate}
            disabled={!canValidate || validating}
            className="px-8 py-3 rounded-xl bg-indigo-600 text-white font-medium hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-sm"
          >
            {validating ? "검증 중..." : "🔍 SDD 준수 검증 시작"}
          </button>
        </div>

        {!canValidate && (
          <p className="text-center text-xs text-gray-400">
            {!repoContents ? "레포를 먼저 불러오세요." : "SDD 파일을 최소 1개 업로드하세요."}
          </p>
        )}
        {validateError && (
          <p className="text-center text-xs text-red-500">{validateError}</p>
        )}

        {/* 결과 */}
        {result && (
          <section className="space-y-4">
            <h2 className="font-semibold text-gray-900">검증 결과</h2>
            <ValidationResultView result={result} />
          </section>
        )}
      </main>
    </div>
  )
}
