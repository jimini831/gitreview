export interface ValidationItem {
  type: "file" | "component" | "api" | "dependency" | "feature"
  item: string
  status: "pass" | "fail" | "warn"
  message: string
}

export interface ValidationResult {
  techSpec: ValidationItem[]
  prd: ValidationItem[]
  summary: { total: number; passed: number; failed: number; score: number }
}

function extractFilePaths(spec: string): string[] {
  const paths: string[] = []
  // 파일 트리 다이어그램 패턴 (├── file.tsx 등)
  const treePattern = /[├└│ ]+([^\s│├└\n]+\.[a-zA-Z]{2,5})/g
  let m: RegExpExecArray | null
  while ((m = treePattern.exec(spec)) !== null) paths.push(m[1])
  // 명시적 경로 패턴 (src/xxx/yyy.ts 등)
  const pathPattern = /(?:src|app|pages|components|lib|utils|hooks|types|api)\/[\w\-\/]+\.\w+/g
  while ((m = pathPattern.exec(spec)) !== null) paths.push(m[0])
  return [...new Set(paths)]
}

function extractComponents(spec: string): string[] {
  const pattern = /\b([A-Z][a-z]+(?:[A-Z][a-z]+)+)\b/g
  const matches = [...spec.matchAll(pattern)].map((m) => m[1])
  return [...new Set(matches)].slice(0, 12)
}

function extractApiRoutes(spec: string): string[] {
  const pattern = /\/api\/[\w\/\-:{}]+/g
  return [...new Set([...spec.matchAll(pattern)].map((m) => m[0]))]
}

function extractDependencies(spec: string): string[] {
  const deps: string[] = []
  const pkgPattern = /[`'"](@?[\w][\w\-\/@.]*)[`'"]/g
  const triggerWords = ["npm install", "yarn add", "pnpm add", "dependencies", "패키지", "라이브러리"]
  for (const line of spec.split("\n")) {
    if (triggerWords.some((w) => line.toLowerCase().includes(w))) {
      let m: RegExpExecArray | null
      const re = new RegExp(pkgPattern.source, "g")
      while ((m = re.exec(line)) !== null) deps.push(m[1])
    }
  }
  return [...new Set(deps)].filter((d) => d.length > 2 && !d.startsWith("http"))
}

function extractFeatures(prd: string): string[] {
  const features: string[] = []
  const headingPattern = /^#{1,3}\s+(.+)$/gm
  const listPattern = /^[\-\*]|\d+\.\s+(.{4,60})$/gm
  const skipWords = ["개요", "목표", "배경", "overview", "goal", "introduction", "목차"]
  let m: RegExpExecArray | null
  while ((m = headingPattern.exec(prd)) !== null) {
    if (!skipWords.some((w) => m![1].toLowerCase().includes(w))) features.push(m[1].trim())
  }
  while ((m = listPattern.exec(prd)) !== null) {
    if (m[1]) features.push(m[1].trim())
  }
  return [...new Set(features)].slice(0, 15)
}

export function validate(
  techSpec: string | null,
  prd: string | null,
  fileTree: string[],
  packageJson: string | null
): ValidationResult {
  const techSpecResults: ValidationItem[] = []
  const prdResults: ValidationItem[] = []

  if (techSpec) {
    // 1. 파일 구조 검증
    for (const file of extractFilePaths(techSpec)) {
      const fileName = file.split("/").pop()!
      const exists = fileTree.some((f) => f.endsWith(fileName) || f.includes(file))
      techSpecResults.push({
        type: "file",
        item: file,
        status: exists ? "pass" : "fail",
        message: exists ? "파일 존재 확인" : "파일 없음",
      })
    }

    // 2. 컴포넌트 검증
    for (const comp of extractComponents(techSpec)) {
      const exists = fileTree.some((f) => f.includes(comp) || f.includes(comp.toLowerCase()))
      techSpecResults.push({
        type: "component",
        item: comp,
        status: exists ? "pass" : "warn",
        message: exists ? "관련 파일 발견" : "파일 미발견 (다른 파일 내 구현 가능)",
      })
    }

    // 3. API 라우트 검증
    for (const route of extractApiRoutes(techSpec)) {
      const routeName = route.replace("/api/", "").replace(/[{}:]/g, "")
      const exists = fileTree.some(
        (f) => f.includes("api") && routeName.split("/").every((p) => !p.startsWith(":") && f.includes(p))
      )
      techSpecResults.push({
        type: "api",
        item: route,
        status: exists ? "pass" : "fail",
        message: exists ? "API 라우트 구현 확인" : "API 라우트 파일 없음",
      })
    }

    // 4. 패키지 의존성 검증
    if (packageJson) {
      try {
        const pkg = JSON.parse(packageJson)
        const allDeps = { ...pkg.dependencies, ...pkg.devDependencies }
        for (const dep of extractDependencies(techSpec)) {
          const exists = dep in allDeps
          techSpecResults.push({
            type: "dependency",
            item: dep,
            status: exists ? "pass" : "fail",
            message: exists ? `${allDeps[dep]} 설치됨` : "package.json에 없음",
          })
        }
      } catch (e) {
        console.warn("package.json 파싱 실패:", e)
      }
    }
  }

  if (prd) {
    for (const feature of extractFeatures(prd)) {
      const keywords = feature.toLowerCase().split(/\s+/).filter((w) => w.length > 2)
      const found = keywords.some((kw) => fileTree.some((f) => f.toLowerCase().includes(kw)))
      prdResults.push({
        type: "feature",
        item: feature,
        status: found ? "pass" : "warn",
        message: found ? "관련 파일 발견" : "관련 파일 불명확 (코드 내부 확인 필요)",
      })
    }
  }

  const all = [...techSpecResults, ...prdResults]
  const passed = all.filter((i) => i.status === "pass").length
  const failed = all.filter((i) => i.status === "fail").length
  return {
    techSpec: techSpecResults,
    prd: prdResults,
    summary: { total: all.length, passed, failed, score: all.length > 0 ? Math.round((passed / all.length) * 100) : 0 },
  }
}
