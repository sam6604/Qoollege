import { Calendar, GraduationCap, Hash, Mail, Phone, Users, Copy, Check, Trash2 } from "lucide-react";
import { User } from "@/types/user";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import toast from "react-hot-toast";
import { useSession } from "next-auth/react";
import { fetchWithAuth } from "@/lib/api";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export default function DetailsTab({ userDetails, onUserDeleted }: { userDetails: User, onUserDeleted?: () => void }) {
    const [copiedEmail, setCopiedEmail] = useState(false);
    const [copiedId, setCopiedId] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const { data: session } = useSession();

    const handleCopy = (text: string, type: 'email' | 'id') => {
        navigator.clipboard.writeText(text);
        if (type === 'email') {
            setCopiedEmail(true);
            toast.success('Email copied to clipboard');
            setTimeout(() => setCopiedEmail(false), 2000);
        } else {
            setCopiedId(true);
            toast.success('User ID copied to clipboard');
            setTimeout(() => setCopiedId(false), 2000);
        }
    };

    const handleDeleteUser = async () => {
        if (!userDetails?.id) return;
        
        setIsDeleting(true);
        try {
            const response = await fetchWithAuth(
                `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/${userDetails.id}`,
                {
                    method: 'DELETE',
                }
            );

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.detail || 'Failed to delete user');
            }

            toast.success('User deleted successfully');
            if (onUserDeleted) {
                onUserDeleted();
            }
        } catch (error) {
            console.error('Delete user error:', error);
            toast.error(error instanceof Error ? error.message : 'Failed to delete user');
        } finally {
            setIsDeleting(false);
        }
    };

    // Check if current user is superuser
    const isSuperuser = session?.user?.roles?.includes("SUPERUSER");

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
        <Card className="h-full shadow-sm border">
            <CardContent className="p-3">
                    {/* User Profile Section */}
                    <div className="flex items-start space-x-3">
                        <Avatar className="h-12 w-12">
                            <AvatarImage
                                src={`/placeholder.svg?height=64&width=64`}
                                alt={`${userDetails.first_name} ${userDetails.last_name}`}
                            />
                            <AvatarFallback className="text-sm">
                                {(userDetails?.first_name?.[0] || "") + (userDetails?.last_name?.[0] || "")}
                            </AvatarFallback>
                        </Avatar>
                        <div className="flex-1">
                            <h2 className="text-lg font-bold text-gray-900">
                                {userDetails?.first_name} {userDetails?.last_name}
                            </h2>
                            <div className="mt-2 grid grid-cols-1 md:grid-cols-3 gap-3">
                                <div className="flex items-center text-gray-600 group">
                                    <Mail className="h-3.5 w-3.5 mr-2 shrink-0" />
                                    <div className="min-w-0 flex-1">
                                        <span className="text-xs text-gray-500">Email</span>
                                        <div className="flex items-center gap-1">
                                            <p className="text-xs font-medium truncate">{userDetails?.email || "N/A"}</p>
                                            {userDetails?.email && (
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    className="h-4 w-4 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                                                    onClick={() => handleCopy(userDetails.email, 'email')}
                                                >
                                                    {copiedEmail ? (
                                                        <Check className="h-3 w-3 text-green-500" />
                                                    ) : (
                                                        <Copy className="h-3 w-3" />
                                                    )}
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center text-gray-600">
                                    <Users className="h-3.5 w-3.5 mr-2 shrink-0" />
                                    <div className="min-w-0">
                                        <span className="text-xs text-gray-500">Gender</span>
                                        <p className="text-xs font-medium capitalize">{userDetails?.gender || "N/A"}</p>
                                    </div>
                                </div>

                                <div className="flex items-center text-gray-600">
                                    <Calendar className="h-3.5 w-3.5 mr-2 shrink-0" />
                                    <div className="min-w-0">
                                        <span className="text-xs text-gray-500">DOB</span>
                                        <p className="text-xs font-medium">
                                            {userDetails?.date_of_birth
                                                ? new Date(userDetails.date_of_birth).toLocaleDateString()
                                                : "N/A"}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center text-gray-600 group">
                                    <Hash className="h-3.5 w-3.5 mr-2 shrink-0" />
                                    <div className="min-w-0 flex-1">
                                        <span className="text-xs text-gray-500">User ID</span>
                                        <div className="flex items-center gap-1">
                                            <p className="text-xs font-mono truncate">{userDetails?.id || "N/A"}</p>
                                            {userDetails?.id && (
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    className="h-4 w-4 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                                                    onClick={() => handleCopy(userDetails.id, 'id')}
                                                >
                                                    {copiedId ? (
                                                        <Check className="h-3 w-3 text-green-500" />
                                                    ) : (
                                                        <Copy className="h-3 w-3" />
                                                    )}
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center text-gray-600">
                                    <Phone className="h-3.5 w-3.5 mr-2 shrink-0" />
                                    <div className="min-w-0">
                                        <span className="text-xs text-gray-500">Phone</span>
                                        <p className="text-xs font-medium">{userDetails?.phone_number || "N/A"}</p>
                                    </div>
                                </div>

                                <div className="flex items-center text-gray-600">
                                    <Users className="h-3.5 w-3.5 mr-2 shrink-0" />
                                    <div className="min-w-0">
                                        <span className="text-xs text-gray-500">Parent Email</span>
                                        <p className="text-xs font-medium truncate">{userDetails?.parent_email || "N/A"}</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Delete Button - Only visible to superusers */}
                    {isSuperuser && (
                        <div className="mt-4 pt-4 border-t border-gray-200">
                            <div className="flex justify-end">
                                <AlertDialog>
                                    <AlertDialogTrigger asChild>
                                        <Button
                                            variant="destructive"
                                            size="sm"
                                            disabled={isDeleting}
                                            className="bg-red-500 hover:bg-red-600"
                                        >
                                            <Trash2 className="h-4 w-4 mr-2" />
                                            {isDeleting ? 'Deleting...' : 'Delete User'}
                                        </Button>
                                    </AlertDialogTrigger>
                                    <AlertDialogContent className="max-w-2xl">
                                        <AlertDialogHeader>
                                            <AlertDialogTitle className="text-red-600">Delete User</AlertDialogTitle>
                                            <AlertDialogDescription className="space-y-3">
                                                <div>
                                                    Are you sure you want to delete user <strong>{userDetails?.first_name} {userDetails?.last_name}</strong> ({userDetails?.email})?
                                                </div>
                                                
                                                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                                                    <h4 className="font-semibold text-yellow-800 mb-2">⚠️ What will happen:</h4>
                                                    
                                                    <div className="space-y-2 text-sm">
                                                        <div>
                                                            <strong className="text-blue-700">📚 Universities (Transferred to you):</strong>
                                                            <ul className="ml-4 mt-1 text-gray-600">
                                                                <li>• Universities assigned/approved by this user</li>
                                                                <li>• Universities created/updated by this user</li>
                                                            </ul>
                                                        </div>
                                                        
                                                        <div>
                                                            <strong className="text-red-700">🗑️ Data to be Deleted:</strong>
                                                            <ul className="ml-4 mt-1 text-gray-600">
                                                                <li>• All tasks assigned to or created by this user</li>
                                                                <li>• All tests created by this user</li>
                                                                <li>• All comments authored by this user</li>
                                                                <li>• User's works, interests, education records</li>
                                                                <li>• Chat messages, recommendations, roles</li>
                                                                <li>• PIQ submissions, test responses</li>
                                                                <li>• Parent-student relationships</li>
                                                            </ul>
                                                        </div>
                                                    </div>
                                                </div>
                                                
                                                <div className="text-red-600 font-medium">
                                                    This action cannot be undone!
                                                </div>
                                            </AlertDialogDescription>
                                        </AlertDialogHeader>
                                        <AlertDialogFooter>
                                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                                            <AlertDialogAction
                                                onClick={handleDeleteUser}
                                                className="bg-red-500 hover:bg-red-600"
                                                disabled={isDeleting}
                                            >
                                                {isDeleting ? 'Deleting...' : 'Delete User'}
                                            </AlertDialogAction>
                                        </AlertDialogFooter>
                                    </AlertDialogContent>
                                </AlertDialog>
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>
    )
}
