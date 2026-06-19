import { NextRequest, NextResponse } from "next/server"
import { validate } from "@/lib/validator"

export async function POST(req: NextRequest) {
  const { techSpec, prd, fileTree, packageJson } = await req.json()
  const result = validate(techSpec ?? null, prd ?? null, fileTree ?? [], packageJson ?? null)
  return NextResponse.json(result)
}
