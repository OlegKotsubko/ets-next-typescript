'use client'
import { useEffect, useState } from 'react'

/**
 * Splits items into groups of `perSlide` and moves to the next group every
 * `seconds`, starting over after the last. A single group stays put.
 */
export function useSlides<T>(items: T[], perSlide: number, seconds: number): { slides: T[][]; active: number } {
  const [turn, setTurn] = useState(0)
  const slides: T[][] = []
  for (let i = 0; i < items.length; i += perSlide) slides.push(items.slice(i, i + perSlide))
  const rotates = slides.length > 1

  useEffect(() => {
    if (!rotates) return undefined
    const id = setInterval(() => setTurn((t) => t + 1), seconds * 1000)
    return () => clearInterval(id)
  }, [rotates, seconds])

  return { slides, active: rotates ? turn % slides.length : 0 }
}
