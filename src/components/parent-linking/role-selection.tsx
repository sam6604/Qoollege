"use client"

import { useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { GraduationCap, Users } from "lucide-react"
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react"
import { fetchWithAuth } from "@/lib/api"
import toast from "react-hot-toast"
import { getSession } from "next-auth/react"
import Link from "next/link"

export default function RoleSelection() {
    const [selectedRole, setSelectedRole] = useState<string | null>(null)
    const router = useRouter()
    const { data: session, update } = useSession()
    const [isLoading, setIsLoading] = useState(false);

    const roles = [
        {
            id: "STUDENT",
            title: "Student",
            description: "I'm planning my journey to college",
            icon: GraduationCap,
        },
        {
            id: "PARENT",
            title: "Parent",
            description: "I'm helping my child get into college",
            icon: Users,
        },
    ]

    const handleRoleSelect = (roleId: string) => {
        setSelectedRole(roleId)
    }

    const handleContinue = async () => {
        if (!selectedRole) {
            toast.error("Please select a role");
            return;
        }

        if (session?.user?.sub) {
            setIsLoading(true); // Optional: show loading state

            try {
                const response = await fetchWithAuth(
                    `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/user/role-selection`,
                    {
                        method: "POST",
                        body: JSON.stringify({ role: selectedRole }),
                    }
                );

                const result = await response.json();

                if (!response.ok) {
                    toast.error(result.detail || "Failed to assign role");
                    return;
                }

                // This works only if your NextAuth `jwt` callback handles role updates
                await update({
                    roles: [...(session.user.roles || []), selectedRole],
                });

                // Force a page reload to ensure the session is refreshed
                await getSession();

                router.push("/");
            } catch (error) {
                console.error("Role assignment error:", error);
                toast.error("Failed to assign role");
            } finally {
                setIsLoading(false);
            }
        }
    };


    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 to-white flex items-center justify-center p-4">
            <div className="flex items-center flex-col w-full max-w-2xl mx-auto">
                {/* Main Card */}
                <Card className="bg-gray-50 backdrop-blur-sm shadow-lg">
                    <CardContent className="p-8 md:p-12">
                        {/* Header */}
                        <div className="text-center mb-12">
                            <h2 className=" text-3xl md:text-4xl font-bold mb-4">Select Your Role</h2>
                            <p className=" text-lg">How would you like to use Qoollege?</p>
                        </div>

                        {/* Role Options */}
                        <div className="grid md:grid-cols-2 gap-6 mb-8">
                            {roles.map((role) => {
                                const Icon = role.icon
                                const isSelected = selectedRole === role.id

                                return (
                                    <Card
                                        key={role.id}
                                        className={`cursor-pointer shadow-md transition-all duration-300 hover:scale-105 ${isSelected
                                            ? "bg-white border-primary shadow-lg ring-2 ring-primary/20"
                                            : "bg-white border-gray-200 hover:border-gray-300 hover:shadow-lg"
                                            }`}
                                        onClick={() => handleRoleSelect(role.id)}
                                    >
                                        <CardContent className="p-8 text-center">
                                            <div className="mb-6">
                                                <div
                                                    className={`w-16 h-16 mx-auto rounded-full flex items-center justify-center bg-gray-50`}
                                                >
                                                    <Icon className="w-8 h-8 text-primary" />
                                                </div>
                                            </div>
                                            <h3 className="text-xl font-semibold text-gray-900 mb-3">{role.title}</h3>
                                            <p className="text-gray-600 text-sm leading-relaxed">{role.description}</p>
                                        </CardContent>
                                    </Card>
                                )
                            })}
                        </div>

                        {/* Continue Button */}
                        <div className="text-center">
                            <Button
                                onClick={handleContinue}
                                disabled={!selectedRole}
                                size="lg"
                                className={`px-12 py-3 text-lg font-semibold rounded-full transition-all duration-300 ${selectedRole ? "bg-primary shadow-lg hover:shadow-xl" : "cursor-not-allowed"
                                    }`}
                            >
                                Continue
                            </Button>
                        </div>
                    </CardContent>
                </Card>

                {/* Footer */}
                <div className="text-center mt-8">
                    <div className="flex items-center justify-end mx-auto gap-4 text-black/50 text-xs md:text-sm py-4 w-11/12">
                        <Link
                            className=""
                            href={process.env.NEXT_PUBLIC_MARKETING_URL + "/privacy-policy"}
                        >
                            Privacy Policy
                        </Link>
                        <Link
                            className=""
                            href={process.env.NEXT_PUBLIC_MARKETING_URL + "/terms-conditions"}
                        >
                            Terms & Conditions
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    )
}
