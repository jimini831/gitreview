"use client"
import { useEffect, useState } from "react"

interface Repo {
  id: number
  fullName: string
  name: string
  private: boolean
  defaultBranch: string
  description: string | null
}

interface RepoContents {
  fileTree: string[]
  packageJson: string | null
}

interface Props {
  onLoad: (contents: RepoContents, repoName: string) => void
}

export function RepoSelector({ onLoad }: Props) {
  const [repos, setRepos] = useState<Repo[]>([])
  const [selected, setSelected] = useState<Repo | null>(null)
  const [loading, setLoading] = useState(true)
  const [fetching, setFetching] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    fetch("/api/repos")
      .then((r) => r.json())
      .then((data) => { setRepos(data); setLoading(false) })
      .catch(() => { setError("레포 목록 로드 실패"); setLoading(false) })
  }, [])

  async function handleLoad() {
    if (!selected) return
    setFetching(true)
    setError("")
    try {
      const [owner, repo] = selected.fullName.split("/")
      const res = await fetch(
        `/api/repo-contents?owner=${owner}&repo=${repo}&branch=${selected.defaultBranch}`
      )
      if (!res.ok) throw new Error()
      const data: RepoContents = await res.json()
      onLoad(data, selected.fullName)
    } catch {
      setError("레포 파일 로드에 실패했어요. 권한을 확인해주세요.")
    } finally {
      setFetching(false)
    }
  }

  return (
    <div className="space-y-3">
      <label className="block text-sm font-medium text-gray-700">레포지토리 선택</label>
      {loading ? (
        <p className="text-sm text-gray-400">레포 목록 불러오는 중...</p>
      ) : (
        <div className="flex gap-2">
          <select
            value={selected?.fullName ?? ""}
            onChange={(e) => {
              const repo = repos.find((r) => r.fullName === e.target.value) ?? null
              setSelected(repo)
            }}
            className="flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
          >
            <option value="">레포를 선택하세요...</option>
            {repos.map((r) => (
              <option key={r.id} value={r.fullName}>
                {r.private ? "🔒 " : "📂 "}{r.fullName}
              </option>
            ))}
          </select>
          <button
            onClick={handleLoad}
            disabled={!selected || fetching}
            className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {fetching ? "로딩 중..." : "불러오기"}
          </button>
        </div>
      )}
      {selected && (
        <p className="text-xs text-gray-400">
          기본 브랜치: <span className="font-mono">{selected.defaultBranch}</span>
          {selected.description && ` · ${selected.description}`}
        </p>
      )}
      {error && <p className="text-sm text-red-500">{error}</p>}
    </div>
  )
}
