# TECH_SPEC: SDD 검증 대시보드

> PRD 참조: PRD.md

## 1. 기술 스택

| 구분 | 기술 | 버전 | 선정 근거 |
|------|------|------|----------|
| Framework | Next.js | 16.2.9 | App Router + Server Actions로 인증 흐름 단순화 |
| UI Library | React | 19.2.4 | Next.js 기본 의존성 |
| Styling | Tailwind CSS | ^4 | 유틸리티 클래스 기반 빠른 UI 구성 |
| 인증 | NextAuth.js | ^5.0.0-beta.31 | GitHub OAuth 내장 Provider, JWT 세션 관리 |
| 언어 | TypeScript | ^5 | 타입 안전성, 인터페이스 명세 |

---

## 2. 프로젝트 구조

```
sdd-dashboard/
├── src/
│   ├── auth.ts                          # NextAuth 설정 (GitHub Provider, JWT 콜백)
│   ├── app/
│   │   ├── layout.tsx                   # 루트 레이아웃 (SessionProvider 주입)
│   │   ├── page.tsx                     # 로그인 페이지 (GitHub OAuth 버튼)
│   │   ├── globals.css                  # Tailwind 글로벌 스타일
│   │   ├── dashboard/
│   │   │   └── page.tsx                 # 대시보드 메인 페이지 (3단계 워크플로우)
│   │   └── api/
│   │       ├── auth/
│   │       │   └── [...nextauth]/
│   │       │       └── route.ts         # NextAuth 핸들러
│   │       ├── repos/
│   │       │   └── route.ts             # GET: 사용자 레포 목록 조회
│   │       ├── repo-contents/
│   │       │   └── route.ts             # GET: 레포 파일 트리 + package.json 조회
│   │       └── validate/
│   │           └── route.ts             # POST: SDD 준수 검증 실행
│   ├── components/
│   │   ├── RepoSelector.tsx             # 레포 선택 드롭다운 + 불러오기 버튼
│   │   ├── SddUploader.tsx              # 파일 드래그앤드롭 업로더
│   │   ├── ValidationResult.tsx         # 검증 결과 카드 + 점수 링 + 탭 목록
│   │   └── SessionProvider.tsx          # NextAuth SessionProvider 클라이언트 래퍼
│   ├── lib/
│   │   └── validator.ts                 # SDD 준수 검증 로직 (순수 함수)
│   └── types/
│       └── next-auth.d.ts               # Session 타입 확장 (accessToken 추가)
├── .env.local                           # GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET, AUTH_SECRET
├── next.config.ts
└── package.json
```

---

## 3. 구현 명세

### 기능 1: GitHub 로그인 및 저장소 선택 → 구현 명세

> PRD 매핑: 기능 1 — GitHub 계정으로 로그인하여 내 저장소를 선택하고 싶다

#### 3-1. 인증 설정 (`src/auth.ts`)

```typescript
import NextAuth from "next-auth"
import GitHub from "next-auth/providers/github"

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    GitHub({
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
      authorization: { params: { scope: "read:user user:email repo" } },
    }),
  ],
  callbacks: {
    jwt({ token, account }) {
      if (account?.access_token) token.accessToken = account.access_token
      return token
    },
    session({ session, token }) {
      session.accessToken = token.accessToken as string
      return session
    },
  },
})
```

#### 3-2. 로그인 페이지 (`src/app/page.tsx`)

- `auth()` 로 세션 확인 → 이미 로그인된 경우 `/dashboard` 로 `redirect()`
- Server Action으로 `signIn("github", { redirectTo: "/dashboard" })` 호출

#### 3-3. 레포 목록 API (`src/app/api/repos/route.ts`)

```typescript
// GET /api/repos
export async function GET(): Promise<NextResponse>
```

- `auth()` 로 `session.accessToken` 검증 → 없으면 401
- GitHub API `GET /user/repos?sort=updated&per_page=50&type=all` 호출
- 응답 필드 매핑: `full_name → fullName`, `default_branch → defaultBranch`

```typescript
interface Repo {
  id: number
  fullName: string
  name: string
  private: boolean
  defaultBranch: string
  description: string | null
}
```

#### 3-4. 레포 파일 트리 API (`src/app/api/repo-contents/route.ts`)

```typescript
// GET /api/repo-contents?owner={owner}&repo={repo}&branch={branch}
export async function GET(req: NextRequest): Promise<NextResponse>
```

- 쿼리 파라미터: `owner`, `repo`, `branch` (기본값: `"main"`)
- GitHub Git Trees API (`?recursive=1`) 로 전체 파일 목록 조회
- 제외 폴더: `node_modules`, `.git`, `.next`, `dist`, `build`, `.turbo`, `coverage`, `__pycache__`
- `package.json` 존재 시 내용을 Base64 디코딩해서 함께 반환

```typescript
interface RepoContents {
  fileTree: string[]      // 파일 경로 배열
  packageJson: string | null  // package.json 원문 (없으면 null)
}
```

#### 3-5. RepoSelector 컴포넌트 (`src/components/RepoSelector.tsx`)

```typescript
interface Props {
  onLoad: (contents: RepoContents, repoName: string) => void
}

export function RepoSelector({ onLoad }: Props): JSX.Element
```

- 마운트 시 `GET /api/repos` 자동 호출 → `repos` state에 저장
- `<select>` 에서 레포 선택 → `selected` state 갱신
- "불러오기" 버튼 클릭 → `GET /api/repo-contents` 호출 → `onLoad()` 콜백 실행
- 비공개 레포 `🔒`, 공개 레포 `📂` 아이콘으로 구분 표시

**수용 기준 매핑:**

| PRD 수용 기준 | 구현 방법 |
|--------------|----------|
| 로그인 후 저장소 목록 드롭다운 표시 | 마운트 시 `/api/repos` 자동 fetch → `<select>` 렌더링 |
| 저장소 선택 후 불러오기 버튼으로 파일 목록 수집 | "불러오기" 버튼 클릭 → `/api/repo-contents` fetch |
| 미로그인 시 로그인 페이지 이동 | `dashboard/page.tsx` 에서 `useSession` + `router.push("/")` |
| 저장소 읽기 권한만 요청, 쓰기 권한 미요청 | OAuth scope: `"read:user user:email repo"` (쓰기 scope 제외) |

---

### 기능 2: SDD 스펙 파일 업로드 → 구현 명세

> PRD 매핑: 기능 2 — PRD.md와 TECH_SPEC.md 파일을 업로드하고 싶다

#### 3-6. SddUploader 컴포넌트 (`src/components/SddUploader.tsx`)

```typescript
interface Props {
  label: string               // 표시 레이블 ("PRD.md" | "TECH_SPEC.md")
  hint: string                // 드롭존 안내 문구
  value: string | null        // 현재 파일 내용 (없으면 null)
  onChange: (content: string | null, fileName: string | null) => void
}

export function SddUploader({ label, hint, value, onChange }: Props): JSX.Element
```

**핵심 함수:**
```typescript
function readFile(file: File): void
// FileReader.readAsText() 로 파일 텍스트 읽기 → onChange() 콜백 호출

function handleDrop(e: React.DragEvent): void
// e.dataTransfer.files[0] 추출 → readFile() 호출

function handleChange(e: React.ChangeEvent<HTMLInputElement>): void
// input[type=file] onChange → e.target.files[0] 추출 → readFile() 호출

function handleRemove(): void
// onChange(null, null) 호출 → input ref 초기화
```

**상태 관리 (대시보드 페이지 `src/app/dashboard/page.tsx`):**
```typescript
const [techSpec, setTechSpec] = useState<string | null>(null)
const [prd, setPrd] = useState<string | null>(null)
const [result, setResult] = useState<ValidationResult | null>(null)

// 파일 교체 시 결과 초기화
onChange={(c) => { setTechSpec(c); setResult(null) }}
```

**수용 기준 매핑:**

| PRD 수용 기준 | 구현 방법 |
|--------------|----------|
| PRD/TECH_SPEC 각각 독립 업로드 | SddUploader 2개 독립 인스턴스, 각자 state 관리 |
| 하나만 업로드해도 검증 가능 | `canValidate = !!repoContents && (!!techSpec \|\| !!prd)` |
| 드래그앤드롭 또는 클릭으로 업로드 | `handleDrop()` + `inputRef.current?.click()` 두 경로 모두 `readFile()` 호출 |
| 저장소 미선택 시 검증 버튼 비활성화 | `disabled={!canValidate \|\| validating}` |

---

### 기능 3: SDD 준수 여부 검증 및 결과 시각화 → 구현 명세

> PRD 매핑: 기능 3 — 저장소가 SDD 구조를 준수하는지 검증 결과를 시각적으로 확인하고 싶다

#### 3-7. 검증 API (`src/app/api/validate/route.ts`)

```typescript
// POST /api/validate
// Body: { techSpec, prd, fileTree, packageJson }
export async function POST(req: NextRequest): Promise<NextResponse>
```

- `validate()` 순수 함수 호출 후 결과 반환
- 인증 불필요 (검증은 업로드된 텍스트만 처리, 개인정보 없음)

#### 3-8. 검증 로직 (`src/lib/validator.ts`)

```typescript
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

export function validate(
  techSpec: string | null,
  prd: string | null,
  fileTree: string[],
  packageJson: string | null
): ValidationResult
```

**TECH_SPEC 검증 4단계:**

| 단계 | 함수 | 매칭 방법 |
|------|------|----------|
| 파일 구조 | `extractFilePaths(spec)` | 파일 트리 다이어그램 패턴 + 명시적 경로 패턴 정규식 |
| 컴포넌트 | `extractComponents(spec)` | PascalCase 패턴 추출 (최대 12개) |
| API 라우트 | `extractApiRoutes(spec)` | `/api/...` 경로 패턴 추출 |
| 패키지 의존성 | `extractDependencies(spec)` | `npm install` 등 트리거 줄에서 패키지명 추출 |

**PRD 검증:**
- `extractFeatures(prd)`: `##` 헤딩 + 목록 아이템에서 기능명 추출 (최대 15개)
- 기능명 키워드가 fileTree 경로에 포함되면 `pass`, 아니면 `warn`

**점수 계산:**
```typescript
score = Math.round((passed / total) * 100)
// pass 건수 / 전체 건수 × 100 (warn은 실패로 계산)
```

#### 3-9. ValidationResultView 컴포넌트 (`src/components/ValidationResult.tsx`)

```typescript
export function ValidationResultView({ result }: { result: ValidationResult }): JSX.Element
```

**ScoreRing 서브컴포넌트:**
```typescript
function ScoreRing({ score }: { score: number }): JSX.Element
// SVG 원형 프로그레스바
// score >= 70 → 초록(#22c55e), >= 40 → 노랑(#f59e0b), < 40 → 빨강(#ef4444)
```

**ItemCard 서브컴포넌트:**
```typescript
function ItemCard({ item }: { item: ValidationItem }): JSX.Element
// pass → 초록 배경, fail → 빨강 배경, warn → 노랑 배경
// 타입 배지(파일/컴포넌트/API/패키지/기능) + 항목명 + 메시지
```

**탭 전환:**
```typescript
const [tab, setTab] = useState<"techSpec" | "prd">("techSpec")
// TECH_SPEC 탭 / PRD 탭 토글
```

**수용 기준 매핑:**

| PRD 수용 기준 | 구현 방법 |
|--------------|----------|
| 스펙 파일과 파일 구조 대조 후 항목별 PASS/FAIL/WARN 표시 | ItemCard 컴포넌트 status별 색상 분기 (초록/빨강/노랑) |
| TECH_SPEC 기준 파일 경로·컴포넌트·API·패키지 의존성 각각 검증 | `extractFilePaths()`, `extractComponents()`, `extractApiRoutes()`, `extractDependencies()` 4단계 분리 |
| PRD 기준 기능이 저장소 파일 구조에서 발견되는지 검증 | `extractFeatures()` → 키워드와 fileTree 경로 비교 |
| SDD 준수율 0~100점 시각화 + 통과/실패 건수 요약 | `ScoreRing` SVG 원형 프로그레스바 + summary 텍스트 |

---

## 4. 데이터 모델

```typescript
// 세션 타입 확장 (src/types/next-auth.d.ts)
declare module "next-auth" {
  interface Session {
    accessToken: string
  }
}

// 레포지토리
interface Repo {
  id: number
  fullName: string        // "owner/repo-name"
  name: string
  private: boolean
  defaultBranch: string
  description: string | null
}

// 레포 콘텐츠
interface RepoContents {
  fileTree: string[]       // 파일 경로 배열 (node_modules 등 제외)
  packageJson: string | null
}

// 검증 항목
interface ValidationItem {
  type: "file" | "component" | "api" | "dependency" | "feature"
  item: string             // 검증 대상 (파일경로, 컴포넌트명, API경로 등)
  status: "pass" | "fail" | "warn"
  message: string          // 사람이 읽는 결과 메시지
}

// 검증 결과
interface ValidationResult {
  techSpec: ValidationItem[]
  prd: ValidationItem[]
  summary: {
    total: number
    passed: number
    failed: number
    score: number          // 0~100 정수
  }
}
```

---

## 5. API 명세

| Method | Endpoint | 설명 | Request | Response |
|--------|----------|------|---------|----------|
| GET | `/api/repos` | 사용자 레포 목록 | - | `Repo[]` |
| GET | `/api/repo-contents` | 파일 트리 조회 | `?owner=&repo=&branch=` | `RepoContents` |
| POST | `/api/validate` | SDD 검증 실행 | `{ techSpec, prd, fileTree, packageJson }` | `ValidationResult` |
| GET/POST | `/api/auth/[...nextauth]` | NextAuth 핸들러 | - | - |

---

## 6. 환경변수

| 변수명 | 설명 | 필수 |
|--------|------|------|
| `GITHUB_CLIENT_ID` | GitHub OAuth App Client ID | ✅ |
| `GITHUB_CLIENT_SECRET` | GitHub OAuth App Client Secret | ✅ |
| `AUTH_SECRET` | NextAuth JWT 서명 시크릿 | ✅ |

---

## 7. 검증 매트릭스

| PRD 기능 | TECH_SPEC 구현 | 핵심 파일 | 테스트 기준 |
|----------|---------------|----------|-----------|
| GitHub 로그인 및 저장소 선택 | NextAuth GitHub Provider + `/api/repos` + `/api/repo-contents` + `RepoSelector` | `auth.ts`, `api/repos/route.ts`, `api/repo-contents/route.ts`, `RepoSelector.tsx` | 로그인 후 저장소 목록 표시 여부, 선택 후 파일 트리 수집 여부, 미로그인 시 리다이렉트 여부 |
| SDD 스펙 파일 업로드 | `SddUploader` (드래그앤드롭 + 클릭, 각각 독립 인스턴스) | `SddUploader.tsx`, `dashboard/page.tsx` | 드래그앤드롭·클릭 업로드 동작 여부, 하나만 업로드 시 검증 버튼 활성화 여부, 파일 교체 시 결과 초기화 여부 |
| SDD 준수 여부 검증 및 결과 시각화 | `validate()` 순수 함수 + `/api/validate` + `ValidationResultView` + `ScoreRing` | `validator.ts`, `api/validate/route.ts`, `ValidationResult.tsx` | PASS/FAIL/WARN 항목 색상 구분 표시, 준수율 0~100점 원형 시각화, TECH_SPEC·PRD 탭 전환 동작 |
