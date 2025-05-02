"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Award,
  FileText,
  School,
  Target,
  User,
  Users,
  RefreshCw,
  BookCheck,
  NotebookPen,
  Notebook,
} from "lucide-react";
import type { Essay } from "./essay-genie";
import { motion } from "framer-motion";

interface EssayCardProps {
  essay: Essay;
  onClick: () => void;
}

export function EssayCard({ essay, onClick }: EssayCardProps) {
  const getIcon = () => {
    switch (essay.icon) {
      case "User":
        return <User className="h-5 w-5" />;
      case "FileText":
        return <FileText className="h-5 w-5" />;
      case "Award":
        return <Award className="h-5 w-5" />;
      case "Target":
        return <Target className="h-5 w-5" />;
      case "Users":
        return <Users className="h-5 w-5" />;
      case "School":
        return <School className="h-5 w-5" />;
      default:
        return <FileText className="h-5 w-5" />;
    }
  };

  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 20 },
        visible: { opacity: 1, y: 0 },
      }}
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.98 }}
      transition={{ duration: 0.2 }}
    >
      <Card className="h-full flex flex-col transition-all hover:shadow-md">
        <CardHeader>
          <div className="flex items-center gap-2">
            <motion.div
              className="bg-primary/10 p-2 rounded-full"
              whileHover={{ rotate: 10 }}
              transition={{ type: "spring", stiffness: 400, damping: 10 }}
            >
              {getIcon()}
            </motion.div>
            <CardTitle className="text-lg">{essay.title}</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="flex-grow">
          <CardDescription className="text-sm">
            {essay.description}
          </CardDescription>
        </CardContent>
        <CardFooter>
          <Button onClick={onClick} className="w-full flex items-center gap-2">
            {essay.submissionStatus ? (
              <>
                {essay.submissionStatus === "IN_PROGRESS" ? (
                  <>
                    <NotebookPen className="h-4 w-4" />
                    Resume
                  </>
                ) : (
                  <>
                    <BookCheck className="h-4 w-4" />
                    View
                  </>
                )}
              </>
            ) : (
              <>
                <Notebook className="h-4 w-4" />
                Start
              </>
            )}
          </Button>
        </CardFooter>
      </Card>
    </motion.div>
  );
}
