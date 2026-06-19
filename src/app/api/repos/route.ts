import { auth } from "@/auth"
import { NextResponse } from "next/server"

export async function GET() {
  const session = await auth()
  if (!session?.accessToken) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const res = await fetch(
    "https://api.github.com/user/repos?sort=updated&per_page=50&type=all",
    { headers: { Authorization: `Bearer ${session.accessToken}`, Accept: "application/vnd.github+json" } }
  )

  if (!res.ok) return NextResponse.json({ error: "GitHub API 오류" }, { status: res.status })

  const repos = await res.json()
  return NextResponse.json(
    repos.map((r: { id: number; full_name: string; name: string; private: boolean; default_branch: string; description: string | null; updated_at: string }) => ({
      id: r.id,
      fullName: r.full_name,
      name: r.name,
      private: r.private,
      defaultBranch: r.default_branch,
      description: r.description,
      updatedAt: r.updated_at,
    }))
  )
}
