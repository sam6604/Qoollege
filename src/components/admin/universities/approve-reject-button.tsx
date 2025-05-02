"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Loader2 } from "lucide-react"
import toast from "react-hot-toast"
import { fetchWithAuth } from "@/lib/api"
import { useRouter } from "next/navigation"
import { tryCatch } from "@/lib/try-catch"

export default function ApproveRejectButton({ universityId }: { universityId: string }) {
    const [isApproving, setIsApproving] = useState(false)
    const [isRejecting, setIsRejecting] = useState(false)
    const router = useRouter()
    const handleApprove = async () => {
        if (!universityId) {
            toast.error("University ID is missing")
            return
        }

        setIsApproving(true)
        try {

            const response = await fetchWithAuth(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/approve`, {
                method: "POST",
                body: JSON.stringify([universityId])
            }
            )

            if (!response.ok) {
                const errorData = await response.text()
                console.error("Error requesting approval:", errorData)
                throw new Error("Failed to request approval")
            }

            toast.success("Approval request submitted successfully")
            router.refresh();
        } catch (error) {
            console.error("Error requesting approval:", error)
            toast.error("Failed to request approval. Please try again.")
        } finally {
            setIsApproving(false)
        }
    }

    const handleReject = async () => {
        if (!universityId) {
            toast.error("University ID is missing")
            return
        }

        setIsRejecting(true)

        try {
            const response = await fetchWithAuth(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/reject`, {
                method: "POST",
                body: JSON.stringify([universityId])
            })

            if (!response.ok) {
                const errorData = await response.text()
                console.error("Error requesting reject:", errorData)
                throw new Error("Failed to request reject")
            }

            toast.success("Reject request submitted successfully")
            router.refresh();
        } catch (error) {
            console.error("Error rejecting approval:", error)
            toast.error("Failed to reject approval. Please try again.")
        } finally {
            setIsRejecting(false)
        }
    }

    return (
        <div className="flex items-center gap-2 ml-auto">
            <Button variant="outline" onClick={handleReject} disabled={isApproving || isRejecting} className="ml-auto">
                {isRejecting ? (
                    <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Rejecting...
                    </>
                ) : (
                    "Reject"
                )}
            </Button>
            <Button onClick={handleApprove} disabled={isRejecting || isApproving} className="ml-auto">
                {isApproving ? (
                    <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Approving...
                    </>
                ) : (
                    "Approve"
                )}
            </Button>
        </div>
    )
}
