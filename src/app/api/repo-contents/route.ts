import { auth } from "@/auth"
import { NextRequest, NextResponse } from "next/server"

const SKIP = ["node_modules", ".git", ".next", "dist", "build", ".turbo", "coverage", "__pycache__"]

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session?.accessToken) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const owner = searchParams.get("owner")
  const repo = searchParams.get("repo")
  const branch = searchParams.get("branch") ?? "main"
  if (!owner || !repo) return NextResponse.json({ error: "owner, repo 파라미터 필요" }, { status: 400 })

  const headers = { Authorization: `Bearer ${session.accessToken}`, Accept: "application/vnd.github+json" }

  // 브랜치 SHA 조회
  const refRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/refs/heads/${branch}`, { headers })
  if (!refRes.ok) return NextResponse.json({ error: "브랜치를 찾을 수 없음" }, { status: 404 })
  const ref = await refRes.json()
  const sha = ref.object?.sha

  // 전체 파일 트리 조회
  const treeRes = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/git/trees/${sha}?recursive=1`,
    { headers }
  )
  if (!treeRes.ok) return NextResponse.json({ error: "파일 트리 조회 실패" }, { status: 500 })
  const treeData = await treeRes.json()

  const fileTree: string[] = treeData.tree
    .filter((item: { type: string; path: string }) =>
      item.type === "blob" && !SKIP.some((s) => item.path.startsWith(s))
    )
    .map((item: { path: string }) => item.path)

  // package.json 내용 조회
  let packageJson: string | null = null
  if (fileTree.includes("package.json")) {
    const pkgRes = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/contents/package.json`,
      { headers }
    )
    if (pkgRes.ok) {
      const pkgData = await pkgRes.json()
      packageJson = Buffer.from(pkgData.content, "base64").toString("utf-8")
    }
  }

  return NextResponse.json({ fileTree, packageJson })
}
