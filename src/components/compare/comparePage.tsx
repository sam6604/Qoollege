"use client"

import { useState, useEffect, useRef } from "react"
import type { University } from "@/types/university"
import { useSearchParams, useRouter } from "next/navigation"
import Loader from "@/components/ui/loader"
import { Building2, MapPin, Phone, Mail, X, ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { StudentCosts } from "@/components/dashboard/universities/compare-card"
import { SearchResult } from "@/components/dashboard/universities/search-results"
import { cn } from "@/lib/utils"

export default function ComparePage({ universities }: { universities: University[] }) {
    const [selectedUniversities, setSelectedUniversities] = useState<University[]>([])
    const [currentIndex, setCurrentIndex] = useState(0)
    const containerRef = useRef<HTMLDivElement>(null)
    const searchParams = useSearchParams()
    const router = useRouter()

    useEffect(() => {
        const uuid1 = searchParams.get("uuid1")
        const uuid2 = searchParams.get("uuid2")

        if (uuid1 && uuid2) {
            const selected = universities.filter((uni) => uni.uuid === uuid1 || uni.uuid === uuid2)
            if (selected.length === 2) {
                setSelectedUniversities(selected)
            }
        }
    }, [searchParams, universities])

    const handleSelect = (university: University) => {
        setSelectedUniversities((prev) => {
            if (prev.some((u) => u.uuid === university.uuid)) {
                return prev.filter((u) => u.uuid !== university.uuid)
            }
            if (prev.length < 2) {
                const newSelection = [...prev, university]


                if (newSelection.length === 2) {
                    const [first, second] = newSelection
                    router.push(`?uuid1=${first.uuid}&uuid2=${second.uuid}`)
                }
                return newSelection
            }
            return prev
        })
    }

    const handleDeselect = (uuid: string) => {
        const newSelection = selectedUniversities.filter((u) => u.uuid !== uuid)
        setSelectedUniversities(newSelection)

        if (newSelection.length === 2) {
            router.push(`?uuid1=${newSelection[0].uuid}&uuid2=${newSelection[1].uuid}`)
        } else {
            router.push("?")
        }
    }

    const scrollToIndex = (index: number) => {
        if (containerRef.current) {
            const containerWidth = containerRef.current.offsetWidth
            containerRef.current.scrollTo({
                left: index * containerWidth,
                behavior: "smooth",
            })
            setCurrentIndex(index)
        }
    }

    const handleScroll = () => {
        if (containerRef.current) {
            const containerWidth = containerRef.current.offsetWidth
            const scrollPosition = containerRef.current.scrollLeft
            const newIndex = Math.round(scrollPosition / containerWidth)
            setCurrentIndex(newIndex)
        }
    }

    useEffect(() => {
        const container = containerRef.current
        if (container) {
            container.addEventListener("scroll", handleScroll)
            return () => container.removeEventListener("scroll", handleScroll)
        }
    }, [])



    return (
        <div className="max-w-7xl h-full mx-auto p-4 md:p-6 lg:p-8">
            <h1 className="text-2xl font-bold mb-4">Compare Universities</h1>

            {selectedUniversities.length < 2 && (
                <p className="text-muted-foreground text-center mt-3 mb-3">Please select two universities to compare.</p>
            )}

            {selectedUniversities.length < 2 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                    {universities.map((uni) => (
                        <button
                            key={uni.uuid}
                            onClick={() => handleSelect(uni)}
                            className={cn(
                                "p-4 border rounded-lg shadow-sm transition",
                                selectedUniversities.some((u) => u.uuid === uni.uuid) ? "border-blue-500" : "hover:shadow-md",
                            )}
                        >
                            {uni.universityName}
                        </button>
                    ))}
                </div>
            )}

            {selectedUniversities.length === 2 && (
                <div className="relative">
                    {/* Desktop View - Grid Layout */}
                    <div className="hidden md:grid md:grid-cols-2 gap-6">
                        {selectedUniversities.map((uni) => (
                            <UniversityCard key={uni.uuid} university={uni} onDeselect={handleDeselect} isMobile={false} />
                        ))}
                    </div>

                    {/* Mobile View - Full Width Side Scroll */}
                    <div className="md:hidden">
                        {/* Navigation Controls */}
                        <div className="flex justify-between mb-4">
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => scrollToIndex(Math.max(0, currentIndex - 1))}
                                className="flex items-center gap-1"
                                disabled={currentIndex === 0}
                            >
                                <ChevronLeft className="h-4 w-4" /> Previous
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => scrollToIndex(Math.min(selectedUniversities.length - 1, currentIndex + 1))}
                                className="flex items-center gap-1"
                                disabled={currentIndex === selectedUniversities.length - 1}
                            >
                                Next <ChevronRight className="h-4 w-4" />
                            </Button>
                        </div>

                        {/* Scrollable Container */}
                        <div ref={containerRef} className="flex overflow-x-auto snap-x snap-mandatory scrollbar-hide">
                            {selectedUniversities.map((uni, index) => (
                                <UniversityCard
                                    key={uni.uuid}
                                    university={uni}
                                    onDeselect={handleDeselect}
                                    isMobile={true}
                                    index={index}
                                    total={selectedUniversities.length}
                                />
                            ))}
                        </div>

                        {/* Scroll indicator dots */}
                        {/* <div className="flex justify-center gap-2 mt-4">
                            {selectedUniversities.map((_, index) => (
                                <div
                                    key={index}
                                    className={cn("h-2 w-2 rounded-full", index === currentIndex ? "bg-primary" : "bg-gray-300")}
                                />
                            ))}
                        </div> */}
                    </div>
                </div>
            )}
        </div>
    )
}

interface UniversityCardProps {
    university: University
    onDeselect: (uuid: string) => void
    isMobile: boolean
    index?: number
    total?: number
}

function UniversityCard({ university, onDeselect, isMobile, index, total }: UniversityCardProps) {
    return (
        <div
            className={cn(
                "border h-full rounded-lg p-6 shadow-sm transition",
                isMobile ? "min-w-full w-full flex-shrink-0 snap-center" : "hover:shadow-md",
                "flex flex-col h-full relative",
            )}
        >
            {isMobile && (
                <div className="sticky top-16 bg-white z-10 pt-4 pb-2 px-2 rounded-md bg-slate-200">
                    <div className="flex justify-between items-center mb-4">
                        <span className="text-sm font-medium text-muted-foreground">
                            {index! + 1} of {total}
                        </span>
                        <button
                            onClick={() => onDeselect(university.uuid)}
                            className="text-gray-500 hover:text-red-500 transition"
                            aria-label="Remove university"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>
                    <h2 className={cn("font-bold mb-2", "text-2xl")}>{university.universityName}</h2>
                </div>
            )}

            {!isMobile && (
                <div className="sticky top-16 bg-white z-10 pt-4 pb-2 px-2 rounded-md bg-slate-200">
                    <button
                        onClick={() => onDeselect(university.uuid)}
                        className="absolute top-4 right-4 text-gray-500 hover:text-red-500 transition"
                    >
                        <X className="w-5 h-5" />
                    </button>
                    <h2 className={cn("font-bold mb-2", isMobile ? "text-2xl" : "text-xl")}>{university.universityName}</h2>
                </div>
            )}

            <div className="flex items-center text-muted-foreground mb-4">
                <Building2 className={cn("mr-2", isMobile ? "w-5 h-5" : "w-4 h-4")} />
                {university.academicData.typeOfSchool}
            </div>

            <div className={cn("space-y-3", isMobile && "space-y-4 mb-6")}>
                <div className="flex items-center space-x-3">
                    <Phone className="w-5 h-5 text-blue-500 flex-shrink-0" />
                    <a href={`tel:${university.contactInformation.phone}`} className="text-blue-600 hover:underline">
                        {university.contactInformation.phone}
                    </a>
                </div>
                <div className="flex items-center space-x-3">
                    <Mail className="w-5 h-5 text-green-500 flex-shrink-0" />
                    <a href={`mailto:${university.contactInformation.email}`} className="text-blue-600 hover:underline">
                        {university.contactInformation.email}
                    </a>
                </div>
                <div className="flex items-start space-x-3">
                    <MapPin className="w-5 h-5 text-red-500 mt-1 flex-shrink-0" />
                    <address className="not-italic">{university.contactInformation.address}</address>
                </div>
            </div>

            <h3 className={cn("font-medium", isMobile ? "text-xl mb-3" : "text-lg mt-6")}>Major Offerings</h3>
            <div className={cn("border rounded-lg divide-y", isMobile ? "mb-6" : "mt-2")}>
                {university.admissions.majorOfferings.map((program, index) => (
                    <SearchResult key={index} programName={program} graduationRate={55} />
                ))}
            </div>

            <StudentCosts university={university} />

            <div className={cn("mt-auto", isMobile ? "pt-6" : "pt-4")}>
                <a href={university.officialWebsite || "#"} target="_blank" rel="noopener noreferrer">
                    <Button className="w-full">Visit Website</Button>
                </a>
            </div>
        </div>
    )
}

