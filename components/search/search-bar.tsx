'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

export function SearchBar() {
  const router = useRouter()
  const [query, setQuery] = useState('')

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = query.trim()
    if (trimmed.length < 2) return
    router.push(`/search?q=${encodeURIComponent(trimmed)}`)
  }

  return (
    <form onSubmit={handleSubmit} className="relative w-full max-w-sm">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search..."
        maxLength={100}
        className="w-full rounded-full border border-[#E8E0D8] bg-white 
          px-4 py-2 pr-10 text-sm text-[#1A2E22] 
          placeholder:text-[#5C6D5F] focus:border-[#7BAE8A] 
          focus:outline-none focus:ring-2 focus:ring-[#7BAE8A]/20"
      />
      <button
        type="submit"
        className="absolute right-3 top-1/2 -translate-y-1/2 
          text-[#5C6D5F] hover:text-[#1A2E22]"
        aria-label="Search"
      >
        <svg
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>
      </button>
    </form>
  )
}
