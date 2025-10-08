"use client";

import type React from "react";
import { useState } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import toast from "react-hot-toast";
import EducationContent from "./education";
import PreferencesContent from "./interests";
import Work from "./work";
import Interests from "./interests";

interface EducationDetailsProps {
  userData: any; // User data from server
}

const TABS = [
  { id: "education", label: "Education" },
  { id: "interests", label: "Interests" },
  { id: "work", label: "Work Experience" },
];

export default function EducationDetails({ userData }: EducationDetailsProps) {
  // const [files, setFiles] = useState<UploadedFile[]>([]);
  // const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  // const [searchQuery, setSearchQuery] = useState("");
  // const [currentlyStudying, setCurrentlyStudying] = useState(false);

  // const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
  // const ALLOWED_TYPES = [
  //   "application/pdf",
  //   "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  // ];

  // const validateFile = (file: File) => {
  //   if (!ALLOWED_TYPES.includes(file.type)) {
  //     toast.error("Invalid file format. Please upload only PDF or DOCX files.");
  //     return false;
  //   }

  //   if (file.size > MAX_FILE_SIZE) {
  //     toast.error("File too large. File size should be less than 5MB.");
  //     return false;
  //   }

  //   return true;
  // };

  // const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
  //   const file = event.target.files?.[0];
  //   if (!file) return;

  //   if (validateFile(file)) {
  //     const newFile: UploadedFile = {
  //       name: file.name,
  //       size: file.size,
  //       type: file.type,
  //       uploadedAt: new Date(),
  //       url: URL.createObjectURL(file),
  //     };

  //     setFiles([newFile]);
  //     toast.success("Your resume has been uploaded.");
  //   }
  // };

  // const handleDrop = (event: React.DragEvent) => {
  //   event.preventDefault();
  //   const file = event.dataTransfer.files[0];
  //   if (!file) return;

  //   if (validateFile(file)) {
  //     const newFile: UploadedFile = {
  //       name: file.name,
  //       size: file.size,
  //       type: file.type,
  //       uploadedAt: new Date(),
  //       url: URL.createObjectURL(file),
  //     };

  //     setFiles([newFile]);
  //     toast.success("Your resume has been uploaded.");
  //   }
  // };

  // const handleDragOver = (event: React.DragEvent) => {
  //   event.preventDefault();
  // };

  // const removeFile = (index: number) => {
  //   setFiles(files.filter((_, i) => i !== index));
  //   toast.success("File removed.");
  // };

  // const downloadFile = (url: string, fileName: string) => {
  //   const link = document.createElement("a");
  //   link.href = url;
  //   link.download = fileName;
  //   document.body.appendChild(link);
  //   link.click();
  //   document.body.removeChild(link);
  // };

  // const addSkill = (skill: string) => {
  //   if (!selectedSkills.includes(skill)) {
  //     setSelectedSkills([...selectedSkills, skill]);
  //   }
  // };

  // const removeSkill = (skill: string) => {
  //   setSelectedSkills(selectedSkills.filter((s) => s !== skill));
  // };

  return (
    <div className="w-full max-w-7xl">
      <div className="mb-6">
        <h2 className="text-lg font-medium mb-2">Education Details</h2>
        <Tabs defaultValue="education" className="w-full">
          <TabsList className="bg-muted">
            {TABS.map((tab) => (
              <TabsTrigger
                key={tab.id}
                value={tab.id}
                className="data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-none data-[state=active]:border-b-2 border-b-primary rounded-none"
              >
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>

          <div className="mt-6">
            <TabsContent value="education">
              <EducationContent userData={userData} />
            </TabsContent>
            <TabsContent value="interests">
              <Interests />
            </TabsContent>
            <TabsContent value="work">
              <Work userData={userData} />
            </TabsContent>
          </div>
        </Tabs>
      </div>
    </div>
  );
}
