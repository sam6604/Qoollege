import { db } from "@/db/db";
import * as schema from "@/db/schema";
import { desc, count, eq } from "drizzle-orm";
import { GraduationCap, Bot, PenTool } from "lucide-react";

interface UserWithCounts {
  id: string;
  name: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string;
  createdAt: string;
  submittedAt: string | null;
  recommendationsCount: number;
  ollieConversationsCount: number;
  essaySubmissionsCount: number;
}

async function getUsersWithCounts(): Promise<UserWithCounts[]> {
  // Get all users ordered by submission date (newest first), with users without submission at the end
  const users = await db
    .select({
      id: schema.user.id,
      name: schema.user.name,
      firstName: schema.user.firstName,
      lastName: schema.user.lastName,
      email: schema.user.email,
      createdAt: schema.user.createdAt,
      submittedAt: schema.user.submittedAt,
    })
    .from(schema.user)
    .orderBy(desc(schema.user.submittedAt), desc(schema.user.createdAt));

  // For each user, get the counts
  const usersWithCounts = await Promise.all(
    users.map(async (user) => {
      // Get recommendations count
      const [recommendationsResult] = await db
        .select({ count: count() })
        .from(schema.recommendation)
        .where(eq(schema.recommendation.userId, user.id));

      // Get Ollie chat messages count
      const [ollieResult] = await db
        .select({ count: count() })
        .from(schema.chatMessage)
        .where(eq(schema.chatMessage.userId, user.id));

      // Get Essay Genie submissions count (PIQ submissions)
      const [essayResult] = await db
        .select({ count: count() })
        .from(schema.piqSubmissions)
        .where(eq(schema.piqSubmissions.userId, user.id));

      return {
        ...user,
        recommendationsCount: recommendationsResult?.count || 0,
        ollieConversationsCount: ollieResult?.count || 0,
        essaySubmissionsCount: essayResult?.count || 0,
      };
    })
  );

  return usersWithCounts;
}

export default async function UsersDashboardServer() {
  const users = await getUsersWithCounts();

  return (
    <div className="flex-1 flex overflow-hidden py-4 gap-4 min-h-0">
      {/* Left side - Student list (320px width) */}
      <div className="w-80 flex flex-col bg-white rounded-lg border shadow-sm min-h-0">
        {/* Header - fixed at top */}
        <div className="flex-shrink-0 p-4 border-b bg-gray-50 rounded-t-lg">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-700">Students</h3>
            <span className="text-xs text-gray-500">{users.length} total</span>
          </div>

          {/* Search placeholder - will be implemented in client component */}
          <div className="relative mb-3">
            <div className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4">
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
            </div>
            <input
              placeholder="Search name or email (min 2 chars)..."
              className="w-full pl-10 pr-3 py-2 h-8 text-xs border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              disabled
            />
          </div>

          {/* Stats legend */}
          <div className="text-xs text-gray-400 mb-3">
            <div className="flex items-center gap-3 justify-center">
              <div className="flex items-center gap-1">
                <GraduationCap className="h-3 w-3 text-blue-500" />
                <span>Reco</span>
              </div>
              <div className="flex items-center gap-1">
                <Bot className="h-3 w-3 text-green-500" />
                <span>Ollie</span>
              </div>
              <div className="flex items-center gap-1">
                <PenTool className="h-3 w-3 text-purple-500" />
                <span>Essay</span>
              </div>
            </div>
          </div>

          {/* Pagination placeholder - will be implemented in client component */}
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-1">
              <button
                className="h-6 w-6 p-0 border border-gray-300 rounded text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                disabled
              >
                ‹
              </button>
              <span className="font-mono text-xs px-2">1/1</span>
              <button
                className="h-6 w-6 p-0 border border-gray-300 rounded text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                disabled
              >
                ›
              </button>
            </div>

            <select
              className="h-6 w-16 text-xs border border-gray-300 rounded px-1"
              disabled
            >
              <option value="50">50</option>
            </select>
          </div>
        </div>

        {/* Student list - scrollable */}
        <div className="flex-1 overflow-auto min-h-0">
          <div className="p-2 space-y-1">
            {users.length === 0 ? (
              <div className="flex justify-center items-center h-64">
                <span className="text-sm text-gray-500">No users found</span>
              </div>
            ) : (
              users.map((user) => {
                const submittedDate = user.submittedAt
                  ? new Date(user.submittedAt)
                  : null;
                const formattedDate = submittedDate
                  ? `${submittedDate
                      .getDate()
                      .toString()
                      .padStart(2, "0")}/${(submittedDate.getMonth() + 1)
                      .toString()
                      .padStart(2, "0")}/${submittedDate
                      .getFullYear()
                      .toString()
                      .slice(-2)}`
                  : "N/A";

                const displayName = user.name || 
                  (user.firstName && user.lastName 
                    ? `${user.firstName} ${user.lastName}` 
                    : user.email);

                return (
                  <div
                    key={user.id}
                    className="p-3 rounded-md cursor-pointer transition-all duration-200 hover:bg-gray-50 border border-transparent hover:border-gray-200"
                  >
                    <div className="space-y-1">
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium text-gray-900 truncate">
                            {displayName}
                          </p>
                          <p className="text-xs text-gray-500 truncate">
                            {user.email}
                          </p>
                        </div>
                        <span className="text-xs text-gray-400 ml-2 flex-shrink-0">
                          {formattedDate}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1">
                          <GraduationCap className="h-3 w-3 text-blue-500" />
                          <span className="text-xs text-gray-600">
                            {user.recommendationsCount}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Bot className="h-3 w-3 text-green-500" />
                          <span className="text-xs text-gray-600">
                            {user.ollieConversationsCount}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <PenTool className="h-3 w-3 text-purple-500" />
                          <span className="text-xs text-gray-600">
                            {user.essaySubmissionsCount}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Right side - Tab content placeholder (75% width) */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        <div className="flex flex-col h-full">
          {/* Tab navigation - fixed at top */}
          <div className="grid w-full grid-cols-3 mb-4 flex-shrink-0">
            <button className="text-xs py-2 px-4 border-b-2 border-blue-500 text-blue-600 font-medium">
              Overview & Recommendations
            </button>
            <button className="text-xs py-2 px-4 border-b-2 border-transparent text-gray-500 hover:text-gray-700">
              Ollie
            </button>
            <button className="text-xs py-2 px-4 border-b-2 border-transparent text-gray-500 hover:text-gray-700">
              Essay Genie
            </button>
          </div>

          {/* Tab content - placeholder */}
          <div className="flex-1 overflow-hidden min-h-0">
            <div className="h-full w-full flex items-center justify-center bg-gray-50 rounded-lg">
              <div className="text-center">
                <p className="text-sm text-gray-500 mb-2">
                  Select a user to view details
                </p>
                <p className="text-xs text-gray-400">
                  Client-side tabs will be implemented in Task 2
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
