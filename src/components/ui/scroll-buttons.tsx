"use client"

import { ArrowUp, ArrowDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useEffect, useState } from "react"

export function ScrollButtons() {
  const [showTopButton, setShowTopButton] = useState(false)

  useEffect(() => {
    const handleScroll = () => {
      // Show "to top" button when scrolled down a bit
      setShowTopButton(window.scrollY > 300)
    }

    window.addEventListener("scroll", handleScroll)
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    })
  }

  const scrollToBottom = () => {
    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: "smooth",
    })
  }

  return (
    <div className="fixed right-4 bottom-4 flex flex-col gap-2 z-50">
      {showTopButton && (
        <Button
          variant="secondary"
          size="icon"
          onClick={scrollToTop}
          className="rounded-full shadow-md"
          aria-label="Scroll to top"
        >
          <ArrowUp className="h-4 w-4" />
        </Button>
      )}
      <Button
        variant="secondary"
        size="icon"
        onClick={scrollToBottom}
        className="rounded-full shadow-md"
        aria-label="Scroll to bottom"
      >
        <ArrowDown className="h-4 w-4" />
      </Button>
    </div>
  )
}

