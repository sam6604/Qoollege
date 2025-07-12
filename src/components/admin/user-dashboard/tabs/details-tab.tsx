import { Calendar, GraduationCap, Hash, Mail, Phone, Users } from "lucide-react";
import { User } from "@/types/user";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";

export default function DetailsTab({ userDetails }: { userDetails: User }) {

    if (!userDetails) {
        return (
            <>
                <div className="flex items-center gap-2 mb-4">
                    <GraduationCap className="h-5 w-5 text-blue-600" />
                    <h3 className="text-lg font-semibold">User Details</h3>
                </div>
                <p className="text-gray-600">User Details will be displayed here.</p>
                <div className="mt-4 p-4 bg-blue-50 rounded-lg">
                    <p className="text-sm text-blue-800">No User Details available yet.</p>
                </div>
            </>
        )
    }
    return (
        <>
            <Card className="shadow-md border-l-4 border-l-primary rounded-md pl-2">
                <CardContent className="space-y-6 mt-4">
                    {/* User Profile Section */}
                    <div className="flex items-start space-x-4 ">
                        <Avatar className="h-16 w-16">
                            <AvatarImage
                                src={`/placeholder.svg?height=64&width=64`}
                                alt={`${userDetails.first_name} ${userDetails.last_name}`}
                            />
                            <AvatarFallback className="text-lg">
                                {(userDetails?.first_name?.[0] || "") + (userDetails?.last_name?.[0] || "")}
                            </AvatarFallback>
                        </Avatar>
                        <div className="flex-1">
                            <h2 className="text-2xl font-bold text-gray-900 ">
                                {userDetails?.first_name} {userDetails?.last_name}
                            </h2>
                            <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4">
                                {/* Left Column */}
                                <div className="space-y-3">
                                    <div className="flex items-center text-gray-600">
                                        <Mail className="h-4 w-4 mr-2 flex-shrink-0" />
                                        <div>
                                            <span className="text-xs text-gray-500 block">Email</span>
                                            <span className="text-sm">{userDetails?.email || "N/A"}</span>
                                        </div>
                                    </div>

                                    <div className="flex items-center text-gray-600">
                                        <Users className="h-4 w-4 mr-2 flex-shrink-0" />
                                        <div>
                                            <span className="text-xs text-gray-500 block">Gender</span>
                                            <span className="text-sm capitalize">{userDetails?.gender || "N/A"}</span>
                                        </div>
                                    </div>

                                    <div className="flex items-center text-gray-600">
                                        <Calendar className="h-4 w-4 mr-2 flex-shrink-0" />
                                        <div>
                                            <span className="text-xs text-gray-500 block">Date of Birth</span>
                                            <span className="text-sm">
                                                {userDetails?.date_of_birth
                                                    ? new Date(userDetails.date_of_birth).toLocaleDateString()
                                                    : "N/A"}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {/* Right Column */}
                                <div className="space-y-3">
                                    <div className="flex items-center text-gray-600">
                                        <Hash className="h-4 w-4 mr-2 flex-shrink-0" />
                                        <div>
                                            <span className="text-xs text-gray-500 block">User ID</span>
                                            <span className="text-sm font-mono">{userDetails?.id || "N/A"}</span>
                                        </div>
                                    </div>

                                    <div className="flex items-center text-gray-600">
                                        <Phone className="h-4 w-4 mr-2 flex-shrink-0" />
                                        <div>
                                            <span className="text-xs text-gray-500 block">Phone Number</span>
                                            <span className="text-sm">{userDetails?.phone_number || "N/A"}</span>
                                        </div>
                                    </div>

                                    <div className="flex items-center text-gray-600">
                                        <Users className="h-4 w-4 mr-2 flex-shrink-0" />
                                        <div>
                                            <span className="text-xs text-gray-500 block">Parent Email</span>
                                            <span className="text-sm">{userDetails?.parent_email || "N/A"}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </>
    )
}
