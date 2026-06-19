"use client"
import { useRef, useState } from "react"

interface Props {
  label: string
  hint: string
  value: string | null
  onChange: (content: string | null, fileName: string | null) => void
}

export function SddUploader({ label, hint, value, onChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [fileName, setFileName] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const inputId = label.toLowerCase().replace(/[^a-z0-9]/g, "-") + "-upload"

  function readFile(file: File) {
    const reader = new FileReader()
    reader.onload = (e) => {
      onChange(e.target?.result as string, file.name)
      setFileName(file.name)
    }
    reader.readAsText(file)
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) readFile(file)
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) readFile(file)
  }

  function handleRemove() {
    onChange(null, null)
    setFileName(null)
    if (inputRef.current) inputRef.current.value = ""
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label htmlFor={inputId} className="text-sm font-medium text-gray-700">{label}</label>
        {value && (
          <button onClick={handleRemove} className="text-xs text-gray-400 hover:text-red-500 transition-colors">
            삭제
          </button>
        )}
      </div>
      {value ? (
        <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 flex items-center gap-2">
          <svg className="w-4 h-4 text-green-500 shrink-0" viewBox="0 0 16 16" fill="currentColor">
            <path d="M8 1a7 7 0 100 14A7 7 0 008 1zm3.354 5.354l-4 4a.5.5 0 01-.708 0l-2-2a.5.5 0 11.708-.708L7 9.293l3.646-3.647a.5.5 0 01.708.708z" />
          </svg>
          <span className="text-sm text-green-700 font-medium truncate">{fileName}</span>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          aria-label={hint}
          onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") inputRef.current?.click() }}
          className={`rounded-lg border-2 border-dashed px-4 py-6 text-center cursor-pointer transition-colors ${
            dragging ? "border-indigo-400 bg-indigo-50" : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
          }`}
        >
          <p className="text-sm font-medium text-gray-500">{hint}</p>
          <p className="text-xs text-gray-400 mt-1">클릭하거나 파일을 끌어다 놓으세요</p>
          <input ref={inputRef} id={inputId} type="file" accept=".md,.txt" onChange={handleChange} className="hidden" />
        </div>
      )}
    </div>
  )
}
