"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Loader2 } from "lucide-react"
import toast from "react-hot-toast"
import { fetchWithAuth } from "@/lib/api"
import { useRouter } from "next/navigation"

export default function ApprovalButton({ universityId }: { universityId: string }) {
    const [isLoading, setIsLoading] = useState(false)
    const router = useRouter()
    const handleRequestApproval = async () => {
        if (!universityId) {
            toast.error("University ID is missing")
            return
        }

        setIsLoading(true)
        try {

            const response = await fetchWithAuth(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/request-approval`, {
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
            setIsLoading(false)
        }
    }

    return (
        <Button onClick={handleRequestApproval} disabled={isLoading} className="ml-auto">
            {isLoading ? (
                <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Requesting...
                </>
            ) : (
                "Request for Approval"
            )}
        </Button>
    )
}
