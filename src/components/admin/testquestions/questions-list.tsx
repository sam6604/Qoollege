import { getQuestionsWithFilters } from "@/lib/actions/admin/questions";
import { QuestionsTable } from "./questions-table";

interface AssigneeOption {
  value: string;
  label: string;
  email: string;
  questionCount: number;
  checked: boolean;
}

interface QuestionsListProps {
  filters: {
    search?: string;
    skip?: number;
    limit?: number;
    test_type?: string | string[];
    subject?: string | string[];
    category?: string | string[];
    difficulty?: string | string[];
    status?: string | string[];
    needs_cal?: boolean;
    assignee?: string | string[];
  };
  assigneeOptions?: AssigneeOption[];
  isStaff?: boolean;
  currentUserId?: string;
}

export async function QuestionsList({ 
  filters, 
  assigneeOptions = [],
  isStaff = false,
  currentUserId,
}: QuestionsListProps) {
  const questionsData = await getQuestionsWithFilters(filters);

  if (!questionsData) {
    return (
      <div className="mt-4">
        <div className="rounded-md border border-red-200 bg-red-50 p-4">
          <div className="flex">
            <div className="ml-3">
              <h3 className="text-sm font-medium text-red-800">
                Unable to load questions
              </h3>
              <div className="mt-2 text-sm text-red-700">
                <p>Please try again later.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <QuestionsTable
      questionsData={questionsData.data}
      currentFilters={filters}
      totalCount={questionsData.count}
      assigneeOptions={assigneeOptions}
      isStaff={isStaff}
      currentUserId={currentUserId}
    />
  );
}
